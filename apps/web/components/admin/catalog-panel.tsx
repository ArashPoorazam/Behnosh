"use client";
import { WorkspaceSearch } from "./workspace-search";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ChevronLeft, Plus } from "lucide-react";
import { flavorColor, normalizeSearch } from "@/lib/all-products";
import { customProductImage, productPoster } from "@/lib/catalog-display";
import type { CatalogSuggestions } from "@/lib/catalog-suggestions";
import type { Product } from "@/lib/api";
import { number } from "@/lib/money";
import { CatalogProductForm } from "./catalog-product-form";

export function CatalogPanel({
  products,
  suggestions,
  run,
  busy,
}: {
  products: Product[];
  suggestions: CatalogSuggestions;
  run: (operation: () => Promise<void>) => Promise<void>;
  busy: boolean;
}) {
  const [editing, setEditing] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const opener = useRef<HTMLButtonElement>(null);
  const query = normalizeSearch(search);
  const existing = products.find((product) => product.id === editing);
  const close = () => setEditing("");

  useEffect(() => {
    if (editing || busy || !opener.current) return;
    const frame = requestAnimationFrame(() => {
      const trigger = opener.current;
      if (!trigger?.isConnected || trigger.matches(":disabled")) return;
      trigger.focus();
      opener.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, editing]);

  function open(event: MouseEvent<HTMLButtonElement>, productId: string) {
    opener.current = event.currentTarget;
    setEditing(productId);
  }

  const visible = products.filter(
    (product) =>
      (!status || Boolean(product.details?.active) === (status === "active")) &&
      (!query ||
        normalizeSearch(
          [
            product.name,
            product.details?.brand ||
              suggestions.showcase[product.asset]?.brand,
            ...product.variants.map((variant) => variant.sku),
          ].join(" "),
        ).includes(query)),
  );

  return (
    <>
      <div className="panel admin-catalog-controls">
        <WorkspaceSearch
          label="جستجوی محصول یا کد بسته"
          placeholder="نام محصول، برند یا کد بسته"
          value={search}
          onChange={setSearch}
        />
        <select
          aria-label="فیلتر وضعیت محصول"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">همه محصولات</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال و پیش‌نویس</option>
        </select>
        <span className="muted" role="status">
          {number(visible.length)} محصول
        </span>
        <button
          type="button"
          className="button dark"
          onClick={(event) => open(event, "new")}
        >
          <Plus size={18} aria-hidden="true" /> افزودن محصول
        </button>
      </div>
      {visible.length ? (
        <ul className="admin-catalog-list" aria-label="محصولات">
          {visible.map((product) => {
            const details = product.details;
            const metadata = details?.volume_ml
              ? details
              : suggestions.showcase[product.asset];
            const color =
              details?.background_color ??
              flavorColor({
                category: metadata?.category ?? "",
                flavor: metadata?.flavor ?? "",
              });
            const image =
              customProductImage(product, true) ||
              (product.asset && !product.asset.startsWith("managed-")
                ? productPoster(product.asset)
                : undefined);
            return (
              <li key={product.id}>
                <button
                  className="admin-catalog-row"
                  type="button"
                  aria-haspopup="dialog"
                  onClick={(event) => open(event, product.id)}
                >
                  <span
                    className="admin-catalog-thumb"
                    style={{ backgroundColor: color }}
                  >
                    {image && (
                      <img
                        src={image}
                        alt=""
                        width={46}
                        height={46}
                        loading="lazy"
                      />
                    )}
                  </span>
                  <span className="admin-catalog-product">
                    <strong>{product.name}</strong>
                    {metadata?.brand && <small>{metadata.brand}</small>}
                  </span>
                  <span className="admin-catalog-pack-count">
                    {number(product.variants.length)} بسته
                  </span>
                  <span
                    className="admin-catalog-status"
                    data-active={details?.active}
                  >
                    {product.id.startsWith("managed-")
                      ? details?.active
                        ? "منتشر شده"
                        : "پیش‌نویس"
                      : details?.active
                        ? "سفارش فعال"
                        : "سفارش غیرفعال"}
                  </span>
                  <ChevronLeft size={17} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted" role="status">
          محصولی پیدا نشد{" "}
          <button
            className="small-button"
            type="button"
            onClick={() => {
              setStatus("");
              setSearch("");
            }}
          >
            پاک کردن فیلترها
          </button>
        </p>
      )}
      {(editing === "new" || existing) && (
        <CatalogProductForm
          key={editing}
          product={existing}
          suggestions={suggestions}
          run={run}
          busy={busy}
          close={close}
        />
      )}
    </>
  );
}
