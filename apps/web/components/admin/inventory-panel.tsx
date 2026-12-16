"use client";
import { WorkspaceSearch } from "./workspace-search";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Package,
  PencilLine,
  Plus,
} from "lucide-react";
import { api, unwrap, type Inventory } from "@/lib/api";
import { number } from "@/lib/money";
import { normalizeSearch } from "@/lib/all-products";
import { customProductImage, productPoster } from "@/lib/catalog-display";
import { WorkspaceDialog, type RunOperation } from "./workspace-dialog";

const columns = [
  { key: "on_hand", title: "موجود" },
  { key: "reserved", title: "رزرو" },
  { key: "available", title: "آزاد" },
] as const;
type Quantity = (typeof columns)[number]["key"];

function usePackImages() {
  const [images, setImages] = useState(() => new Map<string, string>());
  useEffect(() => {
    const controller = new AbortController();
    // Public product photos are optional, including for inventory-only accounts.
    api
      .GET("/api/v1/catalog", { signal: controller.signal })
      .then(({ data }) => {
        if (!data || controller.signal.aborted) return;
        const next = new Map<string, string>();
        for (const product of data) {
          const src =
            customProductImage(product) ||
            (product.asset && !product.asset.startsWith("managed-")
              ? productPoster(product.asset)
              : undefined);
          if (src)
            for (const variant of product.variants) next.set(variant.id, src);
        }
        setImages(next);
      })
      .catch(() => {
        /* The stock list still works without photos. */
      });
    return () => controller.abort();
  }, []);
  return images;
}

function Pack({ item, src }: { item: Inventory; src?: string }) {
  return (
    <div className="stock-pack">
      <span className="stock-thumb">
        {src ? (
          <img alt="" src={src} width={44} height={44} loading="lazy" />
        ) : (
          <Package size={18} aria-hidden="true" />
        )}
      </span>
      <div>
        <bdi>{item.product_name}</bdi>
        <small>
          <bdi>{item.variant_name}</bdi> · <bdi dir="ltr">{item.sku}</bdi>
        </small>
      </div>
    </div>
  );
}

export function InventoryPanel({
  inventory,
  run,
}: {
  inventory: Inventory[];
  run: RunOperation;
}) {
  const [editor, setEditor] = useState<Inventory | "new">();
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<{ key: Quantity; ascending: boolean }>();
  const images = usePackImages();
  const warehouses = new Map<string, string>();
  let available = 0;
  let reserved = 0;
  for (const item of inventory) {
    warehouses.set(item.warehouse_id, item.warehouse_name);
    available += item.available;
    reserved += item.reserved;
  }
  const query = normalizeSearch(search);
  const rows = inventory.filter(
    (item) =>
      (!warehouse || item.warehouse_id === warehouse) &&
      (status !== "reserved" || item.reserved > 0) &&
      (status !== "available" || item.available > 0) &&
      (status !== "empty" || item.available === 0) &&
      (!query ||
        normalizeSearch(
          [
            item.product_name,
            item.variant_name,
            item.sku,
            item.warehouse_name,
          ].join(" "),
        ).includes(query)),
  );
  if (sort)
    rows.sort(
      (a, b) => (a[sort.key] - b[sort.key]) * (sort.ascending ? 1 : -1),
    );
  const clear = () => {
    setWarehouse("");
    setStatus("");
    setSearch("");
  };
  const close = () => setEditor(undefined);
  return (
    <>
      <dl className="stock-summary" aria-label="خلاصه همه انبارها">
        <div>
          <dt>موجودی قابل فروش</dt>
          <dd>
            {number(available)} <small>بسته</small>
          </dd>
        </div>
        <div>
          <dt>در انتظار پرداخت</dt>
          <dd>
            {number(reserved)} <small>بسته رزروشده</small>
          </dd>
        </div>
        <div>
          <dt>انبارهای فعال</dt>
          <dd>
            {number(warehouses.size)} <small>انبار</small>
          </dd>
        </div>
      </dl>
      <section className="panel stock-panel">
        <div className="stock-tools">
          <div className="stock-title">
            <div>
              <h2>موجودی انبارها</h2>
              <small className="muted">تأمین سفارش از انبار تهران</small>
            </div>
            <button
              type="button"
              className="button dark"
              aria-haspopup="dialog"
              onClick={() => setEditor("new")}
            >
              <Plus size={18} aria-hidden="true" />
              افزودن انبار
            </button>
          </div>
          <div className="stock-filters">
            <WorkspaceSearch
              label="جست‌وجوی محصول یا کد بسته"
              placeholder="نام محصول یا کد بسته"
              value={search}
              onChange={setSearch}
            />
            <select
              value={warehouse}
              aria-label="انتخاب انبار"
              onChange={(event) => setWarehouse(event.target.value)}
            >
              <option value="">همه انبارها</option>
              {Array.from(warehouses, ([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={status}
              aria-label="وضعیت موجودی"
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="available">قابل فروش</option>
              <option value="reserved">دارای رزرو</option>
              <option value="empty">ناموجود</option>
            </select>
            <span role="status">
              {number(rows.length)} از {number(inventory.length)} ردیف
            </span>
          </div>
        </div>
        {rows.length ? (
          <div className="table-wrap">
            <table
              className="stock-table"
              aria-label="موجودی انبارها به تفکیک بسته"
            >
              <thead>
                <tr>
                  <th scope="col">محصول و بسته</th>
                  <th scope="col">انبار</th>
                  {columns.map(({ key, title }) => {
                    const active = sort?.key === key;
                    const Icon = active
                      ? sort.ascending
                        ? ArrowUp
                        : ArrowDown
                      : ArrowUpDown;
                    return (
                      <th
                        scope="col"
                        key={key}
                        aria-sort={
                          active
                            ? sort.ascending
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSort(
                              active && !sort.ascending
                                ? undefined
                                : { key, ascending: !active },
                            )
                          }
                        >
                          {title}
                          <Icon size={16} aria-hidden="true" />
                        </button>
                      </th>
                    );
                  })}
                  <th scope="col">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.warehouse_id + ":" + item.variant_id}>
                    <td>
                      <Pack item={item} src={images.get(item.variant_id)} />
                    </td>
                    <td>
                      <bdi>{item.warehouse_name}</bdi>
                    </td>
                    {columns.map(({ key, title }) => (
                      <td
                        key={key}
                        data-label={title}
                        className={
                          key === "available" ? "stock-free" : undefined
                        }
                        data-empty={key === "available" && item.available === 0}
                      >
                        {number(item[key])}
                      </td>
                    ))}
                    <td>
                      <button
                        className="small-button"
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setEditor(item)}
                      >
                        <PencilLine size={16} aria-hidden="true" />
                        اصلاح موجودی
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="order-empty">
            <p>
              {inventory.length
                ? "موردی با این مشخصات پیدا نشد"
                : "هنوز موجودی ثبت نشده است"}
            </p>
            {inventory.length > 0 && (
              <button type="button" className="small-button" onClick={clear}>
                پاک کردن فیلترها
              </button>
            )}
          </div>
        )}
      </section>
      {editor === "new" ? (
        <NewWarehouse close={close} run={run} />
      ) : (
        editor && (
          <Adjustment
            item={editor}
            src={images.get(editor.variant_id)}
            run={run}
            close={close}
          />
        )
      )}
    </>
  );
}

type EditorProps = { run: RunOperation; close: () => void };
function NewWarehouse({ run, close }: EditorProps) {
  const [name, setName] = useState("");
  return (
    <WorkspaceDialog
      title="افزودن انبار"
      submitLabel="ایجاد انبار"
      run={run}
      close={close}
      save={async () => {
        unwrap(
          await api.POST("/api/v1/admin/warehouses", {
            body: { name: name.trim() },
          }),
        );
      }}
    >
      <p className="muted">
        سفارش‌های نمایشی از انبار تهران تأمین می‌شوند. سایر انبارها برای مدیریت
        موجودی هستند.
      </p>
      <label>
        نام انبار
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={3}
          maxLength={60}
        />
      </label>
    </WorkspaceDialog>
  );
}

function Adjustment({
  item,
  src,
  run,
  close,
}: EditorProps & { item: Inventory; src?: string }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const normalized = amount
    .trim()
    .replace(/−/g, "-")
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
  const delta = Number(normalized);
  const next = item.on_hand + delta;
  const invalid =
    amount !== "" &&
    (!/^[+-]?\d+$/.test(normalized) ||
      !delta ||
      Math.abs(delta) > 10000 ||
      next < item.reserved ||
      next > 1000000);
  return (
    <WorkspaceDialog
      title={`اصلاح موجودی · ${item.warehouse_name}`}
      submitLabel="ثبت تغییر و سند انبار"
      run={run}
      close={close}
      invalid={invalid}
      save={async () => {
        unwrap(
          await api.POST("/api/v1/admin/inventory", {
            body: {
              warehouse_id: item.warehouse_id,
              variant_id: item.variant_id,
              delta,
              reason,
            },
          }),
        );
      }}
    >
      <Pack item={item} src={src} />
      <div className="stock-preview" aria-live="polite">
        <span>
          موجودی فعلی <strong>{number(item.on_hand)}</strong>
        </span>
        <span>
          پس از تغییر <strong>{invalid ? "—" : number(next)}</strong>
        </span>
      </div>
      <label>
        تغییر موجودی (عدد منفی برای خروج)
        <input
          type="text"
          dir="ltr"
          required
          autoComplete="off"
          aria-invalid={invalid}
          maxLength={8}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
      {invalid && (
        <p className="error-message" role="alert">
          {next < item.reserved
            ? `حداکثر ${number(item.available)} بسته قابل خروج است`
            : next > 1000000
              ? "موجودی نمی‌تواند بیشتر از یک میلیون باشد"
              : "یک عدد صحیح غیرصفر بین منفی و مثبت ۱۰٬۰۰۰ وارد کنید"}
        </p>
      )}
      <label>
        دلیل تغییر
        <input
          required
          minLength={3}
          maxLength={180}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="مثلاً دریافت محموله جدید"
        />
      </label>
    </WorkspaceDialog>
  );
}
