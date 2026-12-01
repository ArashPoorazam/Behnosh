"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ellipsis, X } from "lucide-react";
import { BrandMark } from "./brand-shell";

export function HomeHeader({
  action,
  navigation,
  trackScroll = true,
}: {
  action?: ReactNode;
  navigation?: ReactNode;
  trackScroll?: boolean;
}) {
  const isHome = usePathname() === "/";
  const homePath = isHome ? "" : "/";
  const [menu, setMenu] = useState(false);
  const [visible, setVisible] = useState(true);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const hasNavigation = navigation !== null;
  const isHidden = trackScroll && !visible && !menu;

  useEffect(() => {
    if (!trackScroll) return;
    let last = window.scrollY;
    let accumulated = 0;
    let frame = 0;
    const element = header.current;
    const page = element?.closest(".brand-homepage");
    const sections = page
      ? Array.from(
          page.querySelectorAll<HTMLElement>("section[id], footer[id]"),
        )
      : [];
    const updateColor = () => {
      frame = 0;
      if (!element || !sections.length) return;
      // Sample at the controls' resting position, even while the header is hidden.
      const sampleY = element.offsetHeight / 2;
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top > sampleY) break;
        active = section;
      }
      element.style.setProperty("--header-ink", getComputedStyle(active).color);
    };
    const scheduleColor = () => {
      if (!frame) frame = requestAnimationFrame(updateColor);
    };
    const onScroll = () => {
      const next = Math.max(0, window.scrollY);
      const delta = next - last;
      accumulated =
        Math.sign(delta) === Math.sign(accumulated)
          ? accumulated + delta
          : delta;
      if (next < 80 || accumulated < -12) setVisible(true);
      else if (accumulated > 24) setVisible(false);
      scheduleColor();
      last = next;
    };
    const observer = new ResizeObserver(scheduleColor);
    if (element) observer.observe(element);
    for (const section of sections) observer.observe(section);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", scheduleColor);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleColor);
      element?.style.removeProperty("--header-ink");
    };
  }, [isHome, trackScroll]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <header
      ref={header}
      className={`brand-header home-header${isHidden ? " is-hidden" : ""}`}
      data-home={isHome}
    >
      <div className="home-header-wrapper">
        <Link href="/" className="brand-home" aria-label="بهنوش، خانه">
          <BrandMark />
          <span className="home-wordmark">بهنوش</span>
        </Link>
        {hasNavigation && (
          <nav
            id="brand-nav"
            className={menu ? "open" : ""}
            aria-label="ناوبری اصلی"
            onClick={() => setMenu(false)}
          >
            {navigation ?? (
              <>
                <a href={`${homePath}#brands`}>خانواده بهنوش</a>
                <a href={`${homePath}#heritage`}>داستان ما</a>
                <a href={`${homePath}#news`}>اخبار بهنوش</a>
                <a href={`${homePath}#contact`}>ارتباط با ما</a>
              </>
            )}
          </nav>
        )}
        {action ?? (
          <Link className="brand-shop" href="/products">
            کشف محصولات
          </Link>
        )}
        {hasNavigation && (
          <button
            ref={menuButton}
            className="brand-menu"
            aria-label={menu ? "بستن فهرست" : "فهرست"}
            aria-expanded={menu}
            aria-controls="brand-nav"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X aria-hidden="true" /> : <Ellipsis aria-hidden="true" />}
          </button>
        )}
      </div>
    </header>
  );
}
