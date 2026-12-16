package app

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

var skuPattern = regexp.MustCompile(`^[A-Z0-9._-]{3,48}$`)

type ProductDetails struct {
	Brand     string `json:"brand"`
	Category  string `json:"category"`
	Flavor    string `json:"flavor"`
	Packaging string `json:"packaging"`
	Volume    int    `json:"volume_ml"`
	Active    bool   `json:"active"`
}

type catalogProductInput struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Brand       string `json:"brand"`
	Category    string `json:"category"`
	Flavor      string `json:"flavor"`
	Packaging   string `json:"packaging"`
	Volume      int    `json:"volume_ml"`
	Active      *bool  `json:"active"`
}

type catalogVariantInput struct {
	SKU   string `json:"sku"`
	Name  string `json:"name"`
	Units int    `json:"units"`
	Price int64  `json:"price_rial"`
}

func validCatalogText(value string, min, max int) bool {
	length := utf8.RuneCountInString(value)
	return length >= min && length <= max && !strings.ContainsRune(value, 0)
}

func (input *catalogProductInput) validate() error {
	input.Name = strings.TrimSpace(input.Name)
	input.Description = strings.TrimSpace(input.Description)
	input.Brand = strings.TrimSpace(input.Brand)
	input.Category = strings.TrimSpace(input.Category)
	input.Flavor = strings.TrimSpace(input.Flavor)
	input.Packaging = strings.TrimSpace(input.Packaging)
	if !validCatalogText(input.Name, 2, 100) || !validCatalogText(input.Description, 0, 600) ||
		!validCatalogText(input.Brand, 1, 80) || !validCatalogText(input.Category, 1, 80) ||
		!validCatalogText(input.Flavor, 0, 80) || !validCatalogText(input.Packaging, 1, 80) ||
		input.Volume < 1 || input.Volume > 100000 || input.Active == nil {
		return bad("نام، برند، دسته‌بندی، بسته‌بندی و حجم محصول را بررسی کنید.")
	}
	return nil
}

func decodeCatalogProduct(w http.ResponseWriter, r *http.Request, input any) ([]byte, error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxImageBytes+(32<<10))
	if err := r.ParseMultipartForm(maxImageBytes); err != nil {
		return nil, bad("اطلاعات محصول یا تصویر معتبر نیست. حجم تصویر باید حداکثر ۲ مگابایت باشد.")
	}
	defer r.MultipartForm.RemoveAll()
	decoder := json.NewDecoder(strings.NewReader(r.PostForm.Get("product")))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(input); err != nil {
		return nil, bad("اطلاعات محصول معتبر نیست.")
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		return nil, bad("درخواست باید یک محصول داشته باشد.")
	}
	return readImage(r)
}

func lockWarehouseSetup(ctx context.Context, tx pgx.Tx) error {
	// Product and warehouse creation must each see the other's committed rows.
	_, err := tx.Exec(ctx, "LOCK TABLE warehouses IN SHARE ROW EXCLUSIVE MODE")
	return err
}

func catalogCategory(ctx context.Context, tx pgx.Tx, name string) (string, error) {
	_, err := tx.Exec(ctx, "INSERT INTO categories(id,name) VALUES($1,$2) ON CONFLICT(name) DO NOTHING", "managed-"+token(12), name)
	if err != nil {
		return "", err
	}
	var id string
	err = tx.QueryRow(ctx, "SELECT id FROM categories WHERE name=$1", name).Scan(&id)
	return id, err
}

func (a *App) createCatalogProduct(w http.ResponseWriter, r *http.Request, s *Session) error {
	var input struct {
		catalogProductInput
		RequestKey string                `json:"request_key"`
		Variants   []catalogVariantInput `json:"variants"`
	}
	image, err := decodeCatalogProduct(w, r, &input)
	if err != nil {
		return err
	}
	if err := input.validate(); err != nil {
		return err
	}
	if image == nil || !requestUUID.MatchString(input.RequestKey) || len(input.Variants) < 1 || len(input.Variants) > 8 {
		return bad("یک تصویر و یک تا هشت بسته برای محصول وارد کنید.")
	}
	seen := map[string]bool{}
	for i := range input.Variants {
		v := &input.Variants[i]
		v.SKU = strings.ToUpper(strings.TrimSpace(v.SKU))
		v.Name = strings.TrimSpace(v.Name)
		if !skuPattern.MatchString(v.SKU) || !validCatalogText(v.Name, 2, 80) || v.Units < 1 || v.Units > 24 ||
			!validVariantPrice(v.Price) || seen[v.SKU] {
			return bad("نام، کد یکتای بسته، تعداد و قیمت هر بسته را بررسی کنید.")
		}
		seen[v.SKU] = true
	}

	id := "managed-" + input.RequestKey
	ctx := r.Context()
	err = a.transact(ctx, func(tx pgx.Tx) error {
		if err := lockWarehouseSetup(ctx, tx); err != nil {
			return err
		}
		var exists bool
		if err := tx.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM managed_products WHERE product_id=$1)", id).Scan(&exists); err != nil || exists {
			return err
		}
		category, err := catalogCategory(ctx, tx, input.Category)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO products(id,category_id,slug,name,description,asset,active)
			VALUES($1,$2,$1,$3,$4,$1,$5)`, id, category, input.Name, input.Description, *input.Active); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO managed_products(product_id,brand,flavor,packaging,volume_ml,image)
			VALUES($1,$2,$3,$4,$5,$6)`, id, input.Brand, input.Flavor, input.Packaging, input.Volume, image); err != nil {
			return err
		}
		for _, variant := range input.Variants {
			variantID := token(16)
			result, err := tx.Exec(ctx, `
				INSERT INTO variants(id,product_id,sku,name,units,price_rial)
				VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(sku) DO NOTHING`,
				variantID, id, variant.SKU, variant.Name, variant.Units, variant.Price)
			if err != nil {
				return err
			}
			if result.RowsAffected() == 0 {
				return conflict("کد بسته قبلاً ثبت شده است: " + variant.SKU)
			}
			if _, err := tx.Exec(ctx, "INSERT INTO inventory_balances(warehouse_id,variant_id) SELECT id,$1 FROM warehouses", variantID); err != nil {
				return err
			}
		}
		return recordCatalogChange(r, tx, s, "product.create", id, input.Name)
	})
	if err != nil {
		return err
	}
	write(w, 201, map[string]string{"id": id})
	return nil
}

func (a *App) updateCatalogProduct(w http.ResponseWriter, r *http.Request, s *Session) error {
	var input catalogProductInput
	image, err := decodeCatalogProduct(w, r, &input)
	if err != nil {
		return err
	}
	if err := input.validate(); err != nil {
		return err
	}
	id, ctx := r.PathValue("id"), r.Context()
	err = a.transact(ctx, func(tx pgx.Tx) error {
		var managedID string
		if err := tx.QueryRow(ctx, "SELECT product_id FROM managed_products WHERE product_id=$1 FOR UPDATE", id).Scan(&managedID); err != nil {
			return err
		}
		category, err := catalogCategory(ctx, tx, input.Category)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			UPDATE products SET category_id=$2, name=$3, description=$4, active=$5 WHERE id=$1`,
			id, category, input.Name, input.Description, *input.Active); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			UPDATE managed_products SET brand=$2, flavor=$3, packaging=$4, volume_ml=$5,
				image=coalesce($6,image) WHERE product_id=$1`, id, input.Brand, input.Flavor, input.Packaging, input.Volume, image); err != nil {
			return err
		}
		return recordCatalogChange(r, tx, s, "product.update", id, input.Name)
	})
	if err != nil {
		return err
	}
	write(w, 200, map[string]bool{"ok": true})
	return nil
}

func recordCatalogChange(r *http.Request, tx pgx.Tx, s *Session, action, id, detail string) error {
	if _, err := tx.Exec(r.Context(), "UPDATE catalog_revision SET revision=revision+1"); err != nil {
		return err
	}
	return auditTx(r, tx, s, action, id, detail)
}

func (a *App) catalogImage(w http.ResponseWriter, r *http.Request, s *Session) error {
	var image []byte
	err := a.DB.QueryRow(r.Context(), `
		SELECT m.image FROM managed_products m JOIN products p ON p.id=m.product_id
		WHERE p.id=$1 AND (p.active OR $2)`, r.PathValue("id"), s != nil).Scan(&image)
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound
	}
	if err != nil {
		return err
	}
	if s == nil {
		etag := fmt.Sprintf(`"%x"`, sha256.Sum256(image))
		w.Header().Set("Cache-Control", "public, no-cache")
		w.Header().Set("ETag", etag)
		if r.Header.Get("If-None-Match") == etag {
			w.WriteHeader(304)
			return nil
		}
	}
	w.Header().Set("Content-Type", http.DetectContentType(image))
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	_, _ = w.Write(image)
	return nil
}
