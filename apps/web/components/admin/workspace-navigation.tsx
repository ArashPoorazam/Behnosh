"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  History,
  KeyRound,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  ShieldCheck,
  Store,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { BrandMark } from "../brand-shell";

export const workspaceSections = [
  { id: "inventory", title: "انبار و موجودی", icon: Boxes },
  { id: "orders", title: "سفارش‌ها", icon: ClipboardList },
  { id: "catalog", title: "محصولات و قیمت", icon: Package },
  { id: "support", title: "پشتیبانی مشتریان", icon: MessageCircle },
  { id: "history", title: "گردش و رویدادها", icon: History },
  { id: "team", title: "حساب‌های کارکنان", icon: UsersRound },
  { id: "account", title: "حساب من", icon: KeyRound },
] as const;

type Section = (typeof workspaceSections)[number];
export type SectionId = Section["id"];

type NavigationProps = {
  sections: Section[];
  current: SectionId;
  staffName: string;
  isAdmin: boolean;
  staffWorkspace: boolean;
  busy: boolean;
  signingOut: boolean;
  refreshing: boolean;
  onSelect: (id: SectionId) => void;
  onRefresh: () => void;
  onSignOut: () => void;
};

const mobileQuery = "(max-width: 820px)";

export function WorkspaceNavigation(props: NavigationProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const ToggleIcon = collapsed ? PanelRightOpen : PanelRightClose;
  const toggleLabel = collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری";

  useEffect(() => {
    const media = window.matchMedia(mobileQuery);
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (!event.matches) drawer.current?.close();
    }
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  function showDrawer() {
    drawer.current?.showModal();
    closeButton.current?.focus();
    setOpen(true);
  }

  return (
    <>
      <aside className="workspace-sidebar" data-collapsed={collapsed}>
        <DrawerContents
          {...props}
          compact={collapsed}
          control={
            <button
              type="button"
              className="workspace-drawer-icon"
              aria-label={toggleLabel}
              aria-expanded={!collapsed}
              title={toggleLabel}
              onClick={() => setCollapsed((value) => !value)}
            >
              <ToggleIcon size={18} aria-hidden="true" />
            </button>
          }
        />
      </aside>
      <div className="workspace-mobile-tools">
        <button
          type="button"
          className="workspace-menu-button"
          aria-label="باز کردن منوی فضای کار"
          aria-controls="workspace-drawer"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={showDrawer}
        >
          <Menu size={18} aria-hidden="true" />
          <span>منو</span>
        </button>
        <span className="workspace-mobile-title">
          {props.sections.find((s) => s.id === props.current)?.title}
        </span>
        {props.current !== "account" && (
          <button
            type="button"
            className="icon-button"
            aria-label="تازه‌سازی اطلاعات"
            disabled={props.busy || props.refreshing}
            onClick={props.onRefresh}
          >
            <RefreshCw size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      <dialog
        ref={drawer}
        id="workspace-drawer"
        className="workspace-drawer"
        aria-label="منوی فضای کار"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) drawer.current?.close();
        }}
      >
        <DrawerContents
          {...props}
          onSelect={(id) => {
            props.onSelect(id);
            drawer.current?.close();
          }}
          control={
            <button
              ref={closeButton}
              type="button"
              className="workspace-drawer-icon"
              aria-label="بستن منو"
              onClick={() => drawer.current?.close()}
            >
              <X size={18} aria-hidden="true" />
            </button>
          }
        />
      </dialog>
    </>
  );
}

function DrawerContents({
  sections,
  current,
  staffName,
  isAdmin,
  staffWorkspace,
  busy,
  signingOut,
  onSelect,
  onSignOut,
  compact = false,
  control,
}: NavigationProps & {
  compact?: boolean;
  control: React.ReactNode;
}) {
  return (
    <div className="workspace-drawer-inner">
      <div className="workspace-drawer-top">
        <Link href="/" className="workspace-brand" aria-label="بهنوش، خانه">
          <BrandMark />
          <span className="workspace-drawer-label">
            بهنوش
            <small>
              {staffWorkspace ? "فضای کار کارکنان" : "مدیریت فروشگاه"}
            </small>
          </span>
        </Link>
        {control}
      </div>
      <nav className="workspace-nav" aria-label="بخش‌های فضای کار">
        {sections.map(({ id, title, icon: Icon }, index) => (
          <Fragment key={id}>
            {(index === 0 ||
              id === "history" ||
              (id === "account" && !isAdmin && index > 0)) && (
              <span className="workspace-group workspace-drawer-label">
                {id === "history"
                  ? "مدیریت"
                  : id === "account"
                    ? "شخصی"
                    : "فروشگاه"}
              </span>
            )}
            <button
              type="button"
              className="workspace-drawer-item"
              disabled={busy}
              aria-current={current === id ? "page" : undefined}
              aria-label={title}
              title={compact ? title : undefined}
              onClick={() => onSelect(id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="workspace-drawer-label">{title}</span>
            </button>
          </Fragment>
        ))}
      </nav>
      <div className="workspace-drawer-footer">
        <div className="workspace-drawer-tools">
          {staffWorkspace && isAdmin && (
            <Link
              href="/admin"
              className="workspace-drawer-item"
              aria-label="مدیریت فروشگاه"
              title={compact ? "مدیریت فروشگاه" : undefined}
            >
              <ShieldCheck size={18} aria-hidden="true" />
              <span className="workspace-drawer-label">مدیریت فروشگاه</span>
            </Link>
          )}
          <Link
            href="/products"
            className="workspace-drawer-item"
            aria-label="بازگشت به فروشگاه"
            title={compact ? "بازگشت به فروشگاه" : undefined}
          >
            <Store size={18} aria-hidden="true" />
            <span className="workspace-drawer-label">بازگشت به فروشگاه</span>
          </Link>
        </div>
        <div className="workspace-profile">
          <span className="workspace-avatar" title={staffName}>
            <UserRound size={18} aria-hidden="true" />
          </span>
          <div className="workspace-profile-copy workspace-drawer-label">
            <strong title={staffName}>
              <bdi>{staffName}</bdi>
            </strong>
            <small>{isAdmin ? "مدیر" : "کارمند"}</small>
          </div>
          <button
            type="button"
            className="workspace-drawer-icon"
            aria-label="خروج"
            title="خروج"
            disabled={signingOut}
            onClick={onSignOut}
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
