"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ellipsis, X } from "lucide-react";
import { BrandMark } from "./brand-shell";

export function HomeHeader() {
  const [menu, setMenu] = useState(false);
  const [visible, setVisible] = useState(true);
  const [overReel, setOverReel] = useState(true);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let last = window.scrollY;
    let accumulated = 0;
    let reelHeight = window.innerHeight;
    const reel = document.getElementById("brand-reel");
    const measure = () => {
      reelHeight = reel?.offsetHeight ?? window.innerHeight;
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
      setOverReel(next < reelHeight - 100);
      last = next;
    };
    const observer = new ResizeObserver(measure);
    if (reel) observer.observe(reel);
    measure();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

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
      className={`brand-header home-header${visible || menu ? "" : " is-hidden"}`}
      data-over-reel={overReel}
    >
      <div className="home-header-wrapper">
        <Link href="/" className="brand-home" aria-label="بهنوش، خانه">
          <BrandMark />
          <span className="home-wordmark">بهنوش</span>
        </Link>
        <nav
          id="brand-nav"
          className={menu ? "open" : ""}
          aria-label="ناوبری اصلی"
        >
          <a onClick={() => setMenu(false)} href="#brands">
            خانواده بهنوش
          </a>
          <a onClick={() => setMenu(false)} href="#heritage">
            داستان ما
          </a>
          <a onClick={() => setMenu(false)} href="#news">
            اخبار بهنوش
          </a>
          <a onClick={() => setMenu(false)} href="#contact">
            ارتباط با ما
          </a>
        </nav>
        <Link className="brand-shop" href="/products">
          کشف محصولات
        </Link>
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
      </div>
    </header>
  );
}
