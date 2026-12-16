package app

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
)

func (a *App) catalogProducts(ctx context.Context, includeInactive bool) ([]Product, error) {
	rows, err := a.DB.Query(ctx, `
		SELECT p.id, p.name, p.description, coalesce(nullif(p.asset,''), 'catalog-'||s.source_product_id, ''),
			coalesce(v.id,''), coalesce(v.sku,''), coalesce(v.name,''), coalesce(v.units,0), coalesce(v.price_rial,0),
			coalesce(b.on_hand-b.reserved,0), coalesce(v.active,false), m.product_id IS NOT NULL,
			coalesce(m.brand,s.brand,''), CASE WHEN m.product_id IS NULL THEN coalesce(s.category,c.name) ELSE c.name END,
			coalesce(m.flavor,s.flavor,''), coalesce(m.packaging,s.packaging,''), coalesce(m.volume_ml,s.volume_ml,0),
			p.active, coalesce(m.background_color,''), m.image IS NOT NULL
		FROM products p JOIN categories c ON c.id=p.category_id
		LEFT JOIN managed_products m ON m.product_id=p.id
		LEFT JOIN product_sources s ON s.product_id=p.id
		LEFT JOIN variants v ON v.product_id=p.id AND ($1 OR (p.active AND v.active))
		LEFT JOIN inventory_balances b ON b.variant_id=v.id AND b.warehouse_id='tehran'
		WHERE $1 OR (p.active AND v.id IS NOT NULL)
			OR (m.product_id IS NOT NULL AND (p.active OR p.id NOT LIKE 'managed-%'))
		ORDER BY p.id DESC, v.units, v.id`, includeInactive)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	products := []Product{}
	indices := map[string]int{}
	for rows.Next() {
		var p Product
		var v Variant
		var managed bool
		var details ProductDetails
		if err = rows.Scan(&p.ID, &p.Name, &p.Description, &p.Asset, &v.ID, &v.SKU, &v.Name, &v.Units, &v.Price, &v.Available, &v.Active,
			&managed, &details.Brand, &details.Category, &details.Flavor, &details.Packaging, &details.Volume, &details.Active,
			&details.BackgroundColor, &details.HasCustomImage); err != nil {
			return nil, err
		}
		i, ok := indices[p.ID]
		if !ok {
			i = len(products)
			indices[p.ID] = i
			if managed || includeInactive {
				p.Details = &details
			}
			p.Variants = []Variant{}
			products = append(products, p)
		}
		if v.ID != "" {
			products[i].Variants = append(products[i].Variants, v)
		}
	}
	return products, rows.Err()
}
func (a *App) catalog(w http.ResponseWriter, r *http.Request, _ *Session) error {
	products, err := a.catalogProducts(r.Context(), false)
	if err != nil {
		return err
	}
	body, err := json.Marshal(products)
	if err != nil {
		return err
	}
	etag := fmt.Sprintf(`"%x"`, sha256.Sum256(body))
	w.Header().Set("Cache-Control", "public, no-cache")
	w.Header().Set("ETag", etag)
	if r.Header.Get("If-None-Match") == etag {
		w.WriteHeader(304)
		return nil
	}
	write(w, 200, products)
	return nil
}
func (a *App) adminCatalog(w http.ResponseWriter, r *http.Request, _ *Session) error {
	products, err := a.catalogProducts(r.Context(), true)
	if err != nil {
		return err
	}
	write(w, 200, products)
	return nil
}
