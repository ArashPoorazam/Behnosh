"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ChevronDown, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { useCommerce } from "@/lib/use-commerce";
import { number } from "@/lib/money";
import {
  categoryLabels,
  emptyFilters,
  filterCatalog,
  joinCatalog,
  type CatalogEntry,
  type CatalogFilters,
} from "@/lib/all-products";
import { BrandMark } from "./brand-shell";
import { CartDrawer } from "./cart-drawer";
import { CatalogCard } from "./catalog-card";
import { CatalogFiltersPanel } from "./catalog-filters";
import { CatalogOpening } from "./catalog-opening";
import { HomeHeader } from "./home-header";

const PAGE_SIZE = 24;

export function AllProducts({
  entries,
  initialFilters = emptyFilters,
  featuredProductId,
}: {
  entries: CatalogEntry[];
  initialFilters?: CatalogFilters;
  featuredProductId?: string;
}) {
  const commerce = useCommerce();
  const [cartOpen, setCartOpen] = useState(false);
  const [filters, setFilters] = useState<CatalogFilters>(initialFilters);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const search = useRef<HTMLInputElement>(null);
  const adding = useRef(false);
  const cartOpener = useRef<HTMLElement | null>(null);
  const items = useMemo(
    () => joinCatalog(entries, commerce.products),
    [entries, commerce.products],
  );
  const results = useMemo(() => {
    const matches = filterCatalog(items, filters);
    if (
      featuredProductId &&
      filters.sort === "catalog" &&
      filters.category === initialFilters.category &&
      filters.brand === initialFilters.brand
    ) {
      const index = matches.findIndex(
        (item) => item.sourceId === featuredProductId,
      );
      if (index > 0) matches.unshift(...matches.splice(index, 1));
    }
    return matches;
  }, [
    items,
    filters,
    featuredProductId,
    initialFilters.category,
    initialFilters.brand,
  ]);
  const cartCount = commerce.cart.items.reduce(
    (total, item) => total + item.quantity,
    0,
  );
  const update = (next: Partial<CatalogFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setVisible(PAGE_SIZE);
  };
  const reset = () => {
    setFilters(emptyFilters);
    setVisible(PAGE_SIZE);
  };
  const add = async (id: string) => {
    if (adding.current) return;
    cartOpener.current = document.activeElement as HTMLElement;
    adding.current = true;
    try {
      const current =
        commerce.cart.items.find((item) => item.variant_id === id)?.quantity ??
        0;
      if (await commerce.setQuantity(id, current + 1)) setCartOpen(true);
    } finally {
      adding.current = false;
    }
  };
  const activeFilters = [
    {
      key: "category",
      label: categoryLabels[filters.category] ?? filters.category,
    },
    { key: "brand", label: filters.brand },
    { key: "packaging", label: filters.packaging },
    { key: "available", label: filters.available ? "فقط موجودها" : "" },
  ] as const;
  return (
    <div className="all-products-page">
      <HomeHeader
        navigation={null}
        trackScroll={false}
        action={
          <div className="catalog-header-actions">
            <Link
              href="/orders"
              className="catalog-header-icon"
              aria-label="حساب کاربری و سفارش‌های من"
              title="حساب کاربری و سفارش‌های من"
            >
              <UserRound size={20} aria-hidden="true" />
            </Link>
            <button
              className="catalog-header-icon catalog-cart"
              onClick={(event) => {
                cartOpener.current = event.currentTarget;
                setCartOpen(true);
              }}
              aria-label="باز کردن سبد خرید"
              aria-describedby="catalog-cart-status"
              aria-haspopup="dialog"
              title="سبد خرید"
            >
              <ShoppingBag size={22} aria-hidden="true" />
              {cartCount > 0 && (
                <b className="catalog-cart-badge" aria-hidden="true">
                  {number(cartCount)}
                </b>
              )}
            </button>
            <span id="catalog-cart-status" className="sr-only" role="status">
              {cartCount > 0
                ? `${number(cartCount)} کالا در سبد خرید`
                : "سبد خرید خالی است"}
            </span>
          </div>
        }
      />
      <main id="main">
        <CatalogOpening
          query={filters.query}
          searchRef={search}
          onQueryChange={(query) => update({ query })}
        />
        <div className="shelf-layout">
          <CatalogFiltersPanel
            entries={entries}
            filters={filters}
            expanded={filtersExpanded}
            onToggle={() => setFiltersExpanded((value) => !value)}
            onChange={update}
            onReset={reset}
          />
          <section className="shelf-results" aria-labelledby="results-heading">
            <div className="shelf-results-toolbar">
              <div>
                <h1 id="results-heading">
                  {filters.category
                    ? (categoryLabels[filters.category] ?? filters.category)
                    : "همه نوشیدنی‌ها"}
                </h1>
                <p role="status" aria-live="polite">
                  {number(results.length)} محصول
                  {filters.query
                    ? ` برای «${filters.query}»`
                    : " برای کشف کردن"}
                </p>
              </div>
              <div className="shelf-select shelf-sort">
                <label className="sr-only" htmlFor="catalog-sort">
                  مرتب‌سازی
                </label>
                <select
                  id="catalog-sort"
                  value={filters.sort}
                  onChange={(e) => update({ sort: e.target.value })}
                >
                  <option value="catalog">چیدمان کاتالوگ</option>
                  <option value="price-up">قیمت: کم به زیاد</option>
                  <option value="price-down">قیمت: زیاد به کم</option>
                  <option value="name">نام محصول</option>
                </select>
                <ChevronDown size={16} />
              </div>
            </div>
            {activeFilters.some((filter) => filter.label) && (
              <div className="shelf-active-filters">
                {activeFilters
                  .filter((filter) => filter.label)
                  .map((filter) => (
                    <button
                      key={filter.key}
                      onClick={() =>
                        update({
                          [filter.key]: filter.key === "available" ? false : "",
                        })
                      }
                      aria-label={`حذف فیلتر ${filter.label}`}
                    >
                      {filter.label}
                      <X size={14} />
                    </button>
                  ))}
              </div>
            )}
            <p className="shelf-demo-note">
              این فروشگاه نمایشی است؛ قیمت‌ها، موجودی و پرداخت واقعی نیستند.
            </p>
            {commerce.error && (
              <div role="alert" className="shelf-error">
                {commerce.error}
                <button onClick={() => void commerce.reload()}>
                  تلاش دوباره
                </button>
              </div>
            )}
            {results.length ? (
              <>
                <div className="shelf-grid" aria-busy={commerce.loading}>
                  {results.slice(0, visible).map((item) => (
                    <CatalogCard
                      key={item.sourceId}
                      item={item}
                      cart={commerce.cart}
                      busy={commerce.busy}
                      loading={commerce.loading}
                      onAdd={add}
                    />
                  ))}
                </div>
                <div className="shelf-load-more">
                  <p>
                    {number(Math.min(visible, results.length))} از{" "}
                    {number(results.length)} محصول
                  </p>
                  <div className="shelf-progress" aria-hidden="true">
                    <span
                      style={{
                        width: `${Math.min(visible / results.length, 1) * 100}%`,
                      }}
                    />
                  </div>
                  {visible < results.length && (
                    <button
                      className="button dark"
                      onClick={() => setVisible((count) => count + PAGE_SIZE)}
                    >
                      دیدن طعم‌های بیشتر <ChevronDown size={18} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="shelf-no-results">
                <Search size={40} />
                <h3>این طعم را پیدا نکردیم.</h3>
                <p>یک نام دیگر امتحان کن یا فیلترها را کمتر کن.</p>
                <button
                  className="button dark"
                  onClick={() => {
                    reset();
                    search.current?.focus();
                  }}
                >
                  نمایش همه محصولات
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
      <footer className="shelf-footer">
        <Link href="/" className="shelf-home" aria-label="بهنوش، خانه">
          <BrandMark />
        </Link>
        <p>یک جرعه، یک حال‌وهوای تازه</p>
        <Link href="/orders">پیگیری سفارش‌ها</Link>
      </footer>
      <CartDrawer
        opener={cartOpener}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={commerce.cart}
        busy={commerce.busy}
        error={commerce.error}
        onQuantity={commerce.setQuantity}
        onCheckedOut={() => void commerce.reload()}
      />
    </div>
  );
}
