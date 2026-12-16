package app

import (
	"behnosh/api/internal/store"
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"slices"
	"testing"
)

func TestEditImportedCatalogProductAndAddPack(t *testing.T) {
	f := setup(t)
	snapshot, err := store.LoadCatalog("../../catalog/products.json", "../../..")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.ImportCatalog(t.Context(), f.db, snapshot, false); err != nil {
		t.Fatal(err)
	}
	admin := f.shopper(t)
	status, body := admin.call(t, "POST", "/login", map[string]string{
		"username": "admin", "password": "integration-password",
	})
	admin.csrf = expectJSON[Session](t, status, body, 200).CSRF

	const id = "behnoush-118"
	isProduct := func(p Product) bool { return p.ID == id }
	status, body = admin.call(t, "GET", "/admin/catalog", nil)
	products := expectJSON[[]Product](t, status, body, 200)
	index := slices.IndexFunc(products, isProduct)
	if len(products) != 107 || index < 0 || products[index].Details.Flavor != "لیمو" || len(products[index].Variants) != 0 {
		t.Fatal("the admin catalog should include imported products without offers")
	}

	active := true
	pack := catalogVariantInput{
		RequestKey: "166093c6-11aa-46e7-959a-26262432f5e1",
		SKU:        "TEST-LEMON-30", Name: "بسته ۳۰ عددی", Units: 30, Price: 9000000, Active: &active,
	}
	input := map[string]any{
		"name": "دلستر لیمویی ویژه", "description": "عرضه آزمایشی", "brand": "دلستر",
		"category": "نوشیدنی مالت بدون الکل", "flavor": "لیمو", "packaging": "شیشه", "volume_ml": 320, "active": true,
		"background_color": "#e4d7f0", "variants": []catalogVariantInput{pack},
	}
	image := []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a}
	path := "/admin/catalog/" + id
	status, body = uploadCatalogProduct(t, admin, "PATCH", path, input, image)
	expectJSON[map[string]bool](t, status, body, 200)
	status, body = uploadCatalogProduct(t, admin, "PATCH", path, input, nil)
	expectJSON[map[string]bool](t, status, body, 200)

	shopper := f.shopper(t)
	status, body = shopper.call(t, "GET", "/catalog", nil)
	products = expectJSON[[]Product](t, status, body, 200)
	index = slices.IndexFunc(products, isProduct)
	if index < 0 {
		t.Fatal("edited product was missing from public catalog")
	}
	product := products[index]
	if product.Name != input["name"] || product.Asset != "catalog-118" || product.Details.BackgroundColor != "#e4d7f0" ||
		!product.Details.HasCustomImage || len(product.Variants) != 1 || product.Variants[0].Units != 30 || product.Variants[0].Available != 0 {
		t.Fatalf("unexpected edited product: %+v", product)
	}
	if status, body := shopper.call(t, "GET", "/catalog/images/"+id, nil); status != 200 || !bytes.Equal(body, image) {
		t.Fatal("the uploaded photo did not survive a repeated save")
	}
	var warehouses int
	if err := f.db.QueryRow(t.Context(), "SELECT count(*) FROM inventory_balances WHERE variant_id=$1", product.Variants[0].ID).Scan(&warehouses); err != nil || warehouses != 2 {
		t.Fatalf("new pack balances in %d warehouses: %v", warehouses, err)
	}

	pack.ID, pack.RequestKey = product.Variants[0].ID, ""
	pack.Price = 9500000
	input["variants"] = []catalogVariantInput{pack}
	input["background_color"] = ""
	status, body = uploadCatalogProduct(t, admin, "PATCH", path, input, nil)
	expectJSON[map[string]bool](t, status, body, 200)
	status, body = shopper.call(t, "GET", "/catalog", nil)
	products = expectJSON[[]Product](t, status, body, 200)
	index = slices.IndexFunc(products, isProduct)
	if index < 0 || products[index].Variants[0].Price != pack.Price || products[index].Details.BackgroundColor != "" {
		t.Fatal("price update or default color reset did not persist")
	}
}

func TestManagedCatalogDraftAndStock(t *testing.T) {
	f := setup(t)
	admin := f.shopper(t)
	status, body := admin.call(t, "POST", "/login", map[string]string{
		"username": "admin", "password": "integration-password",
	})
	admin.csrf = expectJSON[Session](t, status, body, 200).CSRF
	shopper := f.shopper(t)
	input := map[string]any{
		"name": "نوشیدنی آزمایشی", "description": "معرفی نوشیدنی", "brand": "بهنوش",
		"category": "نوشیدنی مالت", "flavor": "آلبالو", "packaging": "قوطی", "volume_ml": 330, "active": false,
		"request_key": "2e14fd84-9c46-4cc7-a291-0581183792ba",
		"variants": []catalogVariantInput{
			{SKU: "TEST-CATALOG-1", Name: "تک قوطی", Units: 1, Price: 500000},
			{SKU: "DL-TR-01", Name: "بسته ۶ عددی", Units: 6, Price: 2800000},
		},
	}
	image := []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a}
	status, _ = uploadCatalogProduct(t, shopper, "POST", "/admin/catalog", input, image)
	if status != 403 {
		t.Fatalf("anonymous product creation returned %d", status)
	}
	status, body = uploadCatalogProduct(t, admin, "POST", "/admin/catalog", input, image)
	expectJSON[map[string]any](t, status, body, 409)
	var leaked bool
	if err := f.db.QueryRow(t.Context(), "SELECT EXISTS(SELECT 1 FROM variants WHERE sku='TEST-CATALOG-1')").Scan(&leaked); err != nil || leaked {
		t.Fatalf("failed product creation left a variant: %t %v", leaked, err)
	}
	input["variants"].([]catalogVariantInput)[1].SKU = "TEST-CATALOG-6"
	status, body = uploadCatalogProduct(t, admin, "POST", "/admin/catalog", input, image)
	created := expectJSON[map[string]string](t, status, body, 201)
	id := created["id"]
	status, body = uploadCatalogProduct(t, admin, "POST", "/admin/catalog", input, image)
	if again := expectJSON[map[string]string](t, status, body, 201); again["id"] != id {
		t.Fatal("product creation was not idempotent")
	}
	status, body = admin.call(t, "GET", "/admin/catalog", nil)
	adminProducts := expectJSON[[]Product](t, status, body, 200)
	testProduct := func(p Product) bool { return p.ID == id }
	index := slices.IndexFunc(adminProducts, testProduct)
	if index < 0 || adminProducts[index].Details.Active || len(adminProducts[index].Variants) != 2 {
		t.Fatal("draft or packages missing in the catalog workspace")
	}
	variant := adminProducts[index].Variants[0]
	status, body = shopper.call(t, "GET", "/catalog", nil)
	if slices.ContainsFunc(expectJSON[[]Product](t, status, body, 200), testProduct) {
		t.Fatal("draft leaked into storefront")
	}
	if status, _ := shopper.call(t, "GET", "/catalog/images/"+id, nil); status != 404 {
		t.Fatal("draft image accessible publicly")
	}

	delete(input, "request_key")
	delete(input, "variants")
	input["active"] = true
	input["name"] = "نوشیدنی منتشرشده"
	status, body = uploadCatalogProduct(t, admin, "PATCH", "/admin/catalog/"+id, input, nil)
	expectJSON[map[string]bool](t, status, body, 200)
	status, body = shopper.call(t, "GET", "/catalog", nil)
	products := expectJSON[[]Product](t, status, body, 200)
	index = slices.IndexFunc(products, testProduct)
	if index < 0 || products[index].Name != input["name"] || products[index].Variants[0].Available != 0 {
		t.Fatal("published product data or opening stock was incorrect")
	}
	if status, body = shopper.call(t, "GET", "/catalog/images/"+id, nil); status != 200 || !bytes.Equal(body, image) {
		t.Fatal("publishing without a replacement lost the product image")
	}
	status, body = admin.call(t, "POST", "/admin/inventory", map[string]any{
		"warehouse_id": "tehran", "variant_id": variant.ID, "delta": 4, "reason": "catalog stock test",
	})
	expectJSON[map[string]bool](t, status, body, 200)
	status, body = shopper.call(t, "PUT", "/cart/items", map[string]any{"variant_id": variant.ID, "quantity": 1})
	if cart := expectJSON[Cart](t, status, body, 200); cart.Total != variant.Price || cart.Items[0].Asset != id {
		t.Fatal("new product did not enter the cart at its authoritative price")
	}
	for _, v := range products[index].Variants {
		status, body := admin.call(t, "PATCH", "/admin/variants/"+v.ID, map[string]any{
			"name": v.Name, "price_rial": v.Price, "active": false,
		})
		expectJSON[map[string]bool](t, status, body, 200)
	}
	status, body = shopper.call(t, "GET", "/catalog", nil)
	products = expectJSON[[]Product](t, status, body, 200)
	index = slices.IndexFunc(products, testProduct)
	if index < 0 || len(products[index].Variants) != 0 {
		t.Fatal("a published product should be visible without inactive offers")
	}
}

func uploadCatalogProduct(t *testing.T, shopper *shopper, method, path string, product any, image []byte) (int, []byte) {
	t.Helper()
	var data bytes.Buffer
	form := multipart.NewWriter(&data)
	payload, err := json.Marshal(product)
	if err != nil {
		t.Fatal(err)
	}
	if err = form.WriteField("product", string(payload)); err != nil {
		t.Fatal(err)
	}
	if image != nil {
		part, err := form.CreateFormFile("image", "product.png")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := part.Write(image); err != nil {
			t.Fatal(err)
		}
	}
	if err := form.Close(); err != nil {
		t.Fatal(err)
	}
	r, err := http.NewRequest(method, shopper.f.server.URL+"/api/v1"+path, &data)
	if err != nil {
		t.Fatal(err)
	}
	r.Header.Set("Content-Type", form.FormDataContentType())
	r.Header.Set("Origin", "http://test.local")
	r.Header.Set("X-CSRF-Token", shopper.csrf)
	r.AddCookie(shopper.cookie)
	response, err := http.DefaultClient.Do(r)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	return response.StatusCode, body
}
