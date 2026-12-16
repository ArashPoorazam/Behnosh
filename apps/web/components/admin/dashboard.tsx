"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  Clock3,
  LogOut,
  PackageCheck,
  Warehouse,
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
import { BrandMark } from "../brand-shell";
import { InventoryPanel } from "./inventory-panel";
import { OrdersPanel } from "./orders-panel";
import { CatalogPanel } from "./catalog-panel";
import { HistoryPanel } from "./history-panel";
import { StaffPanel, StaffPassword } from "./staff-panel";
import {
  WorkspaceNavigation,
  workspaceSections,
  type SectionId,
} from "./workspace-navigation";

const SupportInbox = dynamic(
  () => import("./support-inbox").then((module) => module.SupportInbox),
  {
    loading: () => <p role="status">در حال دریافت صندوق پشتیبانی…</p>,
  },
);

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

  if (!loading && allowed) {
    return (
      <Workspace
        key={session.staff?.username}
        session={session}
        staffWorkspace={staffWorkspace}
        catalogOptions={catalogOptions}
        sessionError={error}
        signingOut={busy}
        onSignOut={() => void authenticate(false)}
        onAccessChanged={() => void refreshSession(true)}
      />
    );
  }

  return (
    <main id="main" className="admin-shell workspace-signin" tabIndex={-1}>
      <div className="workspace-signin-card">
        <Link
          href="/"
          className="workspace-signin-brand"
          aria-label="بهنوش، خانه"
        >
          <BrandMark />
        </Link>
        {error && (
          <div role="alert" className="error-message">
            {error}
          </div>
        )}
        {loading ? (
          <p className="loading" role="status">
            در حال بررسی دسترسی…
          </p>
        ) : session?.staff ? (
          <section className="admin-form login-form">
            <h1>حساب کارکنان</h1>
            <p>
              با حساب <bdi>{session.staff.username}</bdi> وارد شده‌اید.
            </p>
            <Link href="/staff" className="button dark">
              ورود به فضای کار کارکنان
            </Link>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => void authenticate(false)}
            >
              <LogOut size={16} aria-hidden="true" /> خروج
            </button>
          </section>
        ) : (
          <form
            className="admin-form login-form"
            onSubmit={(event) => {
              event.preventDefault();
              void authenticate(true);
            }}
          >
            <h1>{staffWorkspace ? "ورود کارکنان" : "ورود مدیر"}</h1>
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
        <Link href="/products" className="workspace-signin-store">
          بازگشت به فروشگاه <ArrowLeft size={16} aria-hidden="true" />
        </Link>
      </div>
    </main>
  );
}

function Workspace({
  session,
  staffWorkspace,
  catalogOptions,
  sessionError,
  signingOut,
  onSignOut,
  onAccessChanged,
}: {
  session: Session;
  staffWorkspace: boolean;
  catalogOptions: CatalogSuggestions;
  sessionError: string;
  signingOut: boolean;
  onSignOut: () => void;
  onAccessChanged: () => void;
}) {
  const [tab, setTab] = useState<SectionId>("inventory");
  const [data, setData] = useState<PanelData>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const visibleTabs = workspaceSections.filter(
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
      if (section === "catalog") {
        await reload();
      } else {
        setRefreshKey((n) => n + 1);
      }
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
    <div className="admin-shell admin-workspace">
      <WorkspaceNavigation
        sections={visibleTabs}
        current={section}
        staffName={session.staff?.name || session.staff?.username || ""}
        isAdmin={session.admin}
        staffWorkspace={staffWorkspace}
        busy={busy}
        signingOut={signingOut}
        refreshing={loading}
        onSelect={(id) => {
          if (id === section) return;
          setTab(id);
          setData(undefined);
          setLoading(false);
          setOffset(0);
          setNotice("");
          setError("");
          window.scrollTo({ top: 0, behavior: "instant" });
        }}
        onRefresh={() => {
          onAccessChanged();
          setRefreshKey((n) => n + 1);
        }}
        onSignOut={onSignOut}
      />
      <main
        id="main"
        className="admin-workspace-main"
        tabIndex={-1}
        aria-label={currentTab.title}
      >
        {[sessionError, error].filter(Boolean).map((message, index) => (
          <p role="alert" className="error-message" key={index}>
            {message}
          </p>
        ))}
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
                  <PackageCheck size={20} aria-hidden="true" />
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
                  <Clock3 size={20} aria-hidden="true" />
                  <span>در انتظار پرداخت</span>
                  <strong>
                    {number(
                      panel.items.reduce((sum, item) => sum + item.reserved, 0),
                    )}
                  </strong>
                  <small>بسته رزروشده</small>
                </div>
                <div>
                  <Warehouse size={20} aria-hidden="true" />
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
              busy={busy || waiting}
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
      </main>
    </div>
  );
}
