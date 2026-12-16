"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  History,
  KeyRound,
  LogOut,
  MessageCircle,
  Package,
  RefreshCw,
  UsersRound,
} from "lucide-react";
import {
  api,
  errorMessage,
  getSession,
  setSession,
  unwrap,
  type Audit,
  type Inventory,
  type Movement,
  type Order,
  type Product,
  type Session,
} from "@/lib/api";
import type { components } from "@/lib/api-schema";
import type { CatalogSuggestions } from "@/lib/catalog-suggestions";
import { number } from "@/lib/money";
import { SimpleHeader } from "../simple-header";
import { InventoryPanel } from "./inventory-panel";
import { OrdersPanel } from "./orders-panel";
import { CatalogPanel } from "./catalog-panel";
import { HistoryPanel } from "./history-panel";
import { StaffPanel, StaffPassword } from "./staff-panel";

const SupportInbox = dynamic(
  () => import("./support-inbox").then((module) => module.SupportInbox),
  {
    loading: () => <p role="status">در حال دریافت صندوق پشتیبانی…</p>,
  },
);

const tabs = [
  { id: "inventory", title: "انبار و موجودی", icon: Boxes },
  { id: "orders", title: "سفارش‌ها", icon: ClipboardList },
  { id: "catalog", title: "محصولات و قیمت", icon: Package },
  { id: "support", title: "پشتیبانی مشتریان", icon: MessageCircle },
  { id: "history", title: "گردش و رویدادها", icon: History },
  { id: "team", title: "حساب‌های کارکنان", icon: UsersRound },
  { id: "account", title: "حساب من", icon: KeyRound },
] as const;
type Tab = (typeof tabs)[number]["id"];
type PanelData =
  | { tab: "inventory"; items: Inventory[] }
  | { tab: "orders"; items: Order[] }
  | { tab: "catalog"; items: Product[] }
  | { tab: "history"; items: Audit[]; movements: Movement[] }
  | { tab: "team"; items: components["schemas"]["StaffAccount"][] };
const pageSize = 20;

export function Dashboard({
  staffWorkspace = false,
  catalogOptions,
}: {
  staffWorkspace?: boolean;
  catalogOptions: CatalogSuggestions;
}) {
  const [session, updateSession] = useState<Session>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const allowed = session?.staff && (staffWorkspace || session.admin);

  const refreshSession = useCallback((fresh = false) => {
    return getSession(fresh)
      .then(updateSession)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    void refreshSession(true).finally(() => setLoading(false));
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshSession(true);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [refreshSession]);

  async function authenticate(enter: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = enter
        ? await api.POST("/api/v1/login", { body: { username, password } })
        : await api.POST("/api/v1/logout");
      const next = unwrap(result);
      setSession(next);
      updateSession(next);
      setPassword("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SimpleHeader />
      <main id="main" className="admin-shell">
        <header className="admin-heading">
          <div>
            <h1 className="page-title">
              {staffWorkspace ? "فضای کار کارکنان" : "مدیریت فروشگاه"}
            </h1>
            {allowed && <p className="muted">{session.staff?.name}</p>}
          </div>
          {session?.staff && (
            <button
              type="button"
              className="button outline"
              disabled={busy}
              onClick={() => void authenticate(false)}
            >
              <LogOut size={17} aria-hidden="true" /> خروج
            </button>
          )}
        </header>
        {error && (
          <div role="alert" className="error-message">
            {error}
          </div>
        )}
        {loading ? (
          <p className="loading" role="status">
            در حال بررسی دسترسی…
          </p>
        ) : allowed ? (
          <Workspace
            key={session.staff?.username}
            session={session}
            staffWorkspace={staffWorkspace}
            catalogOptions={catalogOptions}
            onAccessChanged={() => void refreshSession(true)}
          />
        ) : session?.staff ? (
          <section className="panel login-form">
            <h2>حساب کارکنان</h2>
            <p>
              با حساب <bdi>{session.staff.username}</bdi> وارد شده‌اید.
            </p>
            <Link href="/staff" className="button dark">
              ورود به فضای کار کارکنان
            </Link>
          </section>
        ) : (
          <form
            className="panel admin-form login-form"
            onSubmit={(event) => {
              event.preventDefault();
              void authenticate(true);
            }}
          >
            <h2>{staffWorkspace ? "ورود کارکنان" : "ورود مدیر"}</h2>
            <label>
              نام کاربری
              <input
                dir="ltr"
                autoComplete="username"
                required
                maxLength={80}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
            <label>
              گذرواژه
              <input
                dir="ltr"
                type="password"
                autoComplete="current-password"
                required
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button className="button dark" disabled={busy}>
              {busy
                ? "در حال بررسی…"
                : staffWorkspace
                  ? "ورود به فضای کار"
                  : "ورود به مدیریت"}
            </button>
            <Link
              href={staffWorkspace ? "/admin" : "/staff"}
              className="admin-login-link"
            >
              {staffWorkspace ? "ورود مدیر" : "ورود کارکنان"}
            </Link>
          </form>
        )}
      </main>
    </>
  );
}

function Workspace({
  session,
  staffWorkspace,
  catalogOptions,
  onAccessChanged,
}: {
  session: Session;
  staffWorkspace: boolean;
  catalogOptions: CatalogSuggestions;
  onAccessChanged: () => void;
}) {
  const [tab, setTab] = useState<Tab>("inventory");
  const [data, setData] = useState<PanelData>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const visibleTabs = tabs.filter(
    ({ id }) =>
      id === "account" ||
      (id === "team"
        ? session.admin && !staffWorkspace
        : id === "history"
          ? session.admin
          : session.admin || session.staff?.permissions.includes(id)),
  );
  const currentTab = visibleTabs.find(({ id }) => id === tab) ?? visibleTabs[0];
  const section = currentTab.id;

  const reload = useCallback(
    async (signal?: AbortSignal) => {
      const params = { query: { limit: pageSize, offset } };
      let next: PanelData | undefined;
      switch (section) {
        case "inventory":
          next = {
            tab: section,
            items: unwrap(await api.GET("/api/v1/admin/inventory", { signal })),
          };
          break;
        case "orders":
          next = {
            tab: section,
            items: unwrap(
              await api.GET("/api/v1/admin/orders", { params, signal }),
            ),
          };
          break;
        case "catalog":
          next = {
            tab: section,
            items: unwrap(await api.GET("/api/v1/admin/catalog", { signal })),
          };
          break;
        case "history": {
          const [movements, items] = await Promise.all([
            api.GET("/api/v1/admin/movements", { params, signal }),
            api.GET("/api/v1/admin/audit", { params, signal }),
          ]);
          next = {
            tab: section,
            items: unwrap(items),
            movements: unwrap(movements),
          };
          break;
        }
        case "team":
          next = {
            tab: section,
            items: unwrap(
              await api.GET("/api/v1/admin/staff", { params, signal }),
            ),
          };
          break;
      }
      if (!signal?.aborted) setData(next);
    },
    [offset, section],
  );

  useEffect(() => {
    if (section === "support" || section === "account") return;
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    reload(signal)
      .catch((e) => {
        if (!signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload, section, refreshKey]);

  async function run(operation: () => Promise<void>) {
    if (busy || loading) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await operation();
      setNotice("تغییرات ثبت شد.");
      setRefreshKey((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e));
      onAccessChanged();
    } finally {
      setBusy(false);
    }
  }

  const panel = section === data?.tab ? data : undefined;
  const waiting =
    section !== "support" &&
    section !== "account" &&
    (loading || (!panel && !error));
  const paginated =
    panel?.tab === "orders" ||
    panel?.tab === "history" ||
    panel?.tab === "team";
  const hasNext =
    paginated &&
    (panel.items.length === pageSize ||
      (panel.tab === "history" && panel.movements.length === pageSize));
  return (
    <div className="admin-workspace">
      <nav className="admin-tabs" aria-label="بخش‌های مدیریت">
        {visibleTabs.map((item) => (
          <button
            type="button"
            key={item.id}
            disabled={busy}
            aria-current={section === item.id ? "page" : undefined}
            onClick={() => {
              if (item.id === section) return;
              setTab(item.id);
              setData(undefined);
              setLoading(false);
              setOffset(0);
              setNotice("");
              setError("");
            }}
          >
            <item.icon size={18} aria-hidden="true" />
            {item.title}
          </button>
        ))}
        {staffWorkspace && session.admin && (
          <Link href="/admin" className="admin-login-link">
            مدیریت فروشگاه
          </Link>
        )}
      </nav>
      <div className="admin-workspace-main">
        <div className="admin-toolbar">
          <h2>{currentTab.title}</h2>
          {section !== "account" && (
            <button
              type="button"
              className="icon-button"
              aria-label="تازه‌سازی اطلاعات"
              disabled={busy || loading}
              onClick={() => {
                onAccessChanged();
                setRefreshKey((n) => n + 1);
              }}
            >
              <RefreshCw size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="success-message">
            {notice}
          </p>
        )}
        {waiting && !panel && (
          <p role="status" className="loading">
            در حال دریافت اطلاعات…
          </p>
        )}
        <fieldset
          className="admin-content"
          disabled={busy || waiting}
          aria-busy={busy || waiting}
        >
          {panel?.tab === "inventory" && (
            <>
              <div className="admin-stats">
                <div>
                  <span>موجودی قابل فروش</span>
                  <strong>
                    {number(
                      panel.items.reduce(
                        (sum, item) => sum + item.available,
                        0,
                      ),
                    )}
                  </strong>
                  <small>بسته، همه انبارها</small>
                </div>
                <div>
                  <span>در انتظار پرداخت</span>
                  <strong>
                    {number(
                      panel.items.reduce((sum, item) => sum + item.reserved, 0),
                    )}
                  </strong>
                  <small>بسته رزروشده</small>
                </div>
                <div>
                  <span>انبارهای فعال</span>
                  <strong>
                    {number(
                      new Set(panel.items.map((item) => item.warehouse_id))
                        .size,
                    )}
                  </strong>
                  <small>تأمین سفارش از تهران</small>
                </div>
              </div>
              <InventoryPanel inventory={panel.items} run={run} />
            </>
          )}
          {panel?.tab === "orders" && (
            <OrdersPanel orders={panel.items} run={run} />
          )}
          {panel?.tab === "catalog" && (
            <CatalogPanel
              products={panel.items}
              suggestions={catalogOptions}
              run={run}
            />
          )}
          {panel?.tab === "history" && (
            <HistoryPanel movements={panel.movements} audit={panel.items} />
          )}
          {panel?.tab === "team" && (
            <StaffPanel accounts={panel.items} onSave={run} />
          )}
          {section === "support" && <SupportInbox refreshKey={refreshKey} />}
          {section === "account" && <StaffPassword />}
        </fieldset>
        {paginated && (offset > 0 || hasNext) && (
          <div className="pagination">
            <button
              disabled={offset === 0 || busy || waiting}
              onClick={() => setOffset((n) => n - pageSize)}
            >
              قبلی
            </button>
            <span>{number(offset / pageSize + 1)}</span>
            <button
              disabled={busy || waiting || !hasNext}
              onClick={() => setOffset((n) => n + pageSize)}
            >
              بعدی
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
