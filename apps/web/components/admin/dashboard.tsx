"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { CalendarDays, RefreshCw, X, CheckCircle2 } from "lucide-react";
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
import { SignIn } from "./sign-in";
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

  async function authenticate(credentials?: {
    username: string;
    password: string;
  }) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = credentials
        ? await api.POST("/api/v1/login", { body: credentials })
        : await api.POST("/api/v1/logout");
      const next = unwrap(result);
      setSession(next);
      updateSession(next);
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
        onSignOut={() => void authenticate()}
        onAccessChanged={() => void refreshSession(true)}
      />
    );
  }

  return (
    <SignIn
      staffWorkspace={staffWorkspace}
      loading={loading}
      busy={busy}
      error={error}
      staff={session?.staff}
      authenticate={authenticate}
    />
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

  async function run(
    operation: () => Promise<void>,
    reportError: (message: string) => void = setError,
  ) {
    if (busy || loading) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await operation();
      setNotice("تغییرات ثبت شد");
      if (section === "catalog") {
        await reload();
      } else {
        setRefreshKey((n) => n + 1);
      }
    } catch (e) {
      reportError(errorMessage(e));
      onAccessChanged();
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function refresh() {
    onAccessChanged();
    setRefreshKey((n) => n + 1);
  }

  function changePage(next: number) {
    setOffset(next);
    setData(undefined);
    setNotice("");
    window.scrollTo({ top: 0, behavior: "instant" });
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
        onRefresh={refresh}
        onSignOut={onSignOut}
      />
      <main
        id="main"
        className="admin-workspace-main"
        tabIndex={-1}
        aria-label={currentTab.title}
      >
        <header className="workspace-heading">
          <h1>{currentTab.title}</h1>
          <div className="workspace-heading-tools">
            <span className="workspace-date">
              <CalendarDays size={18} aria-hidden="true" />
              {new Intl.DateTimeFormat("fa-IR", {
                dateStyle: "full",
                timeZone: "Asia/Tehran",
              }).format(new Date())}
            </span>
            {section !== "account" && (
              <button
                className="icon-button"
                disabled={busy || loading}
                onClick={refresh}
                aria-label="تازه‌سازی اطلاعات"
                title="تازه‌سازی اطلاعات"
              >
                <RefreshCw size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </header>
        {[sessionError, error].filter(Boolean).map((message, index) => (
          <p role="alert" className="error-message" key={index}>
            {message}
          </p>
        ))}
        {notice && (
          <div role="status" className="workspace-toast">
            <CheckCircle2 size={18} aria-hidden="true" />
            {notice}
            <button
              type="button"
              aria-label="بستن پیام"
              onClick={() => setNotice("")}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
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
            <InventoryPanel inventory={panel.items} run={run} />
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
              onClick={() => changePage(offset - pageSize)}
            >
              قبلی
            </button>
            <span>{number(offset / pageSize + 1)}</span>
            <button
              disabled={busy || waiting || !hasNext}
              onClick={() => changePage(offset + pageSize)}
            >
              بعدی
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
