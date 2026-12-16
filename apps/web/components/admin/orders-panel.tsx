"use client";

import { useState } from "react";
import {
  ArrowLeft,
  CheckCheck,
  ClipboardList,
  Inbox,
  Package,
  PackageCheck,
  PackageOpen,
  Search,
} from "lucide-react";
import { normalizeSearch } from "@/lib/all-products";
import { api, unwrap, type Order } from "@/lib/api";
import { date, number, orderStatus, toman } from "@/lib/money";

const filters = [
  { id: "all", title: "همه سفارش‌ها", icon: ClipboardList },
  { id: "paid", title: "آماده پردازش", icon: PackageOpen },
  { id: "processing", title: "در حال آماده‌سازی", icon: PackageCheck },
  { id: "shipped", title: "ارسال‌شده", icon: CheckCheck },
] as const;
type Filter = (typeof filters)[number]["id"];

export function OrdersPanel({
  orders,
  run,
}: {
  orders: Order[];
  run: (operation: () => Promise<void>) => Promise<void>;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const query = normalizeSearch(search);
  const visible = orders.filter(
    (order) =>
      (filter === "all" || order.status === filter) &&
      normalizeSearch(order.id).includes(query),
  );

  return (
    <>
      <div
        className="order-filters"
        role="group"
        aria-label="وضعیت سفارش‌های این صفحه"
      >
        {filters.map(({ id, title, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="order-filter"
            data-tone={id}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            <span className="order-filter-icon">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span className="order-filter-copy">
              <span>{title}</span>
              <strong>
                {number(
                  id === "all"
                    ? orders.length
                    : orders.filter((order) => order.status === id).length,
                )}
              </strong>
            </span>
          </button>
        ))}
      </div>
      <section className="panel order-queue" aria-label="فهرست سفارش‌ها">
        <div className="order-queue-tools">
          <div className="order-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="جست‌وجو با شماره سفارش"
              placeholder="جست‌وجو با شماره سفارش"
              maxLength={80}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <p role="status" className="order-result-count">
            {number(visible.length)} از {number(orders.length)} سفارش این صفحه
          </p>
        </div>
        {visible.length === 0 ? (
          <div className="order-empty">
            <span>
              <Inbox size={29} aria-hidden="true" />
            </span>
            <p>
              {orders.length
                ? "سفارشی با این فیلترها پیدا نشد."
                : "سفارشی برای نمایش وجود ندارد."}
            </p>
            {(filter !== "all" || search) && (
              <button
                type="button"
                className="small-button"
                onClick={() => {
                  setFilter("all");
                  setSearch("");
                }}
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="order-table" role="table" aria-label="سفارش‌ها">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">
                    شماره سفارش
                  </th>
                  <th role="columnheader" scope="col">
                    زمان ثبت
                  </th>
                  <th role="columnheader" scope="col">
                    مبلغ
                  </th>
                  <th role="columnheader" scope="col">
                    وضعیت
                  </th>
                  <th role="columnheader" scope="col">
                    عملیات
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visible.map((order) => {
                  const nextStatus =
                    order.status === "paid"
                      ? "processing"
                      : order.status === "processing"
                        ? "shipped"
                        : null;

                  return (
                    <tr role="row" key={order.id}>
                      <td role="cell" className="order-number">
                        <span className="order-number-icon">
                          <Package size={17} aria-hidden="true" />
                        </span>
                        <bdi title={order.id}>{order.id.slice(0, 8)}</bdi>
                      </td>
                      <td role="cell" className="order-date">
                        <time dateTime={order.created_at}>
                          {date(order.created_at)}
                        </time>
                      </td>
                      <td role="cell" className="order-value">
                        <strong>{toman(order.total_rial)}</strong>{" "}
                        <span>تومان</span>
                      </td>
                      <td role="cell" className="order-state">
                        <span className={`status-badge status-${order.status}`}>
                          {orderStatus[order.status]}
                        </span>
                      </td>
                      <td
                        role="cell"
                        className="order-action"
                        data-actionable={Boolean(nextStatus)}
                      >
                        {nextStatus ? (
                          <button
                            type="button"
                            className="small-button order-action-button"
                            onClick={() =>
                              void run(async () => {
                                unwrap(
                                  await api.PATCH("/api/v1/admin/orders/{id}", {
                                    params: { path: { id: order.id } },
                                    body: { status: nextStatus },
                                  }),
                                );
                              })
                            }
                          >
                            {nextStatus === "processing"
                              ? "شروع آماده‌سازی"
                              : "ثبت ارسال"}
                            <ArrowLeft size={15} aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
