"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Headphones, MessageCircle, Minus } from "lucide-react";
import { useScrollVisibility } from "../use-scroll-visibility";
import styles from "./support.module.css";

const SupportChat = dynamic(
  () => import("./support-chat").then((module) => module.SupportChat),
  {
    loading: () => (
      <p className={styles.loading} role="status">
        در حال دریافت گفتگو…
      </p>
    ),
  },
);

export function SupportLauncher() {
  const pathname = usePathname();
  if (/^\/(admin|staff)(\/|$)/.test(pathname)) return null;
  return <StorefrontSupport pathname={pathname} />;
}

function StorefrontSupport({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const visible = useScrollVisibility(pathname);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const viewport = window.visualViewport;
    if (!viewport) return;
    const reposition = () => {
      panel.current?.style.setProperty(
        "--keyboard-inset",
        `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`,
      );
      panel.current?.style.setProperty(
        "--support-viewport",
        `${viewport.height}px`,
      );
    };
    reposition();
    viewport.addEventListener("resize", reposition);
    viewport.addEventListener("scroll", reposition);
    return () => {
      viewport.removeEventListener("resize", reposition);
      viewport.removeEventListener("scroll", reposition);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${styles.launcher}${visible || open ? "" : ` ${styles.launcherHidden}`}`}
        aria-label="گفتگو با پشتیبانی"
        aria-expanded={open}
        aria-controls="behnoush-support"
        onClick={() => {
          if (open) close();
          else {
            setVisited(true);
            setOpen(true);
          }
        }}
      >
        <MessageCircle size={21} aria-hidden="true" />
      </button>
      <section
        id="behnoush-support"
        ref={panel}
        className={styles.widget}
        role="dialog"
        aria-labelledby="behnoush-support-title"
        hidden={!open}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            close();
          }
        }}
      >
        <header className={styles.header}>
          <span className={styles.avatar}>
            <Headphones size={23} aria-hidden="true" />
          </span>
          <div>
            <h2 id="behnoush-support-title">پشتیبانی بهنوش</h2>
            <p>گفتگو با تیم پشتیبانی</p>
          </div>
          <button
            ref={closeButton}
            type="button"
            className={styles.minimize}
            aria-label="بستن گفتگو"
            onClick={close}
          >
            <Minus size={22} aria-hidden="true" />
          </button>
        </header>
        {visited && <SupportChat active={open} />}
      </section>
    </>
  );
}
