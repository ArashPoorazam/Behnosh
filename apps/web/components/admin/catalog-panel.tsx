"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { normalizeSearch } from "@/lib/all-products";
import type { CatalogSuggestions } from "@/lib/catalog-suggestions";
import { CatalogProductForm } from "./catalog-product-form";
import { api, unwrap, type Product, type Variant } from "@/lib/api";
import { toman } from "@/lib/money";
function VariantEditor({
  variant,
  productName,
  run,
}: {
  variant: Variant;
  productName: string;
  run: (operation: () => Promise<void>) => Promise<void>;
}) {
  const [name, setName] = useState(variant.name);
  const [price, setPrice] = useState(variant.price_rial);
  const [active, setActive] = useState(variant.active);
  return (
    <form
      className="panel admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          unwrap(
            await api.PATCH("/api/v1/admin/variants/{id}", {
              params: { path: { id: variant.id } },
              body: { name, price_rial: price, active },
            }),
          );
        });
      }}
    >
      <h3>
        {productName} · <bdi>{variant.sku}</bdi>
      </h3>
      <label>
        نام بسته
        <input
          required
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        قیمت دقیق به ریال
        <input
          dir="ltr"
          type="number"
          min="10"
          max="1000000000"
          step="10"
          required
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
        <small>{toman(price)} تومان</small>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />{" "}
        قابل فروش
      </label>
      <button className="button dark">ذخیره محصول</button>
    </form>
  );
}
export function CatalogPanel({
  products,
  suggestions,
  run,
}: {
  products: Product[];
  suggestions: CatalogSuggestions;
  run: (operation: () => Promise<void>) => Promise<void>;
}) {
  const [editing, setEditing] = useState("");
  const [search, setSearch] = useState("");
  const query = normalizeSearch(search);
  const existing = products.find((product) => product.id === editing);
  const close = () => setEditing("");
  if (editing === "new" || existing?.details) {
    return (
      <CatalogProductForm
        key={editing}
        product={existing}
        suggestions={suggestions}
        run={run}
        close={close}
      />
    );
  }
  const visible = products.filter(
    (p) =>
      !query ||
      normalizeSearch(
        [p.name, p.details?.brand, ...p.variants.map((v) => v.sku)].join(" "),
      ).includes(query),
  );
  return (
    <>
      <div className="panel admin-form admin-catalog-controls">
        <label>
          جستجوی محصول یا کد بسته
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button
          type="button"
          className="button dark"
          onClick={() => setEditing("new")}
        >
          <Plus size={18} aria-hidden="true" /> افزودن محصول
        </button>
      </div>
      <p className="demo-banner">
        قیمت جدید فقط در سفارش‌های بعدی اعمال می‌شود. اطلاعات سفارش‌های قبلی
        ثابت می‌ماند.
      </p>
      {!visible.length && <p className="muted">محصولی پیدا نشد.</p>}
      {visible.map((product) => (
        <section key={product.id} className="admin-catalog-product">
          <div className="panel-title">
            <h3>{product.name}</h3>
            {product.details && (
              <div className="admin-product-status">
                <span>{product.details.active ? "منتشر شده" : "پیش‌نویس"}</span>
                <button
                  className="small-button"
                  type="button"
                  onClick={() => setEditing(product.id)}
                >
                  ویرایش مشخصات
                </button>
              </div>
            )}
          </div>
          <div className="catalog-grid">
            {product.variants.map((variant) => (
              <VariantEditor
                key={variant.id}
                variant={variant}
                productName={product.name}
                run={run}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
