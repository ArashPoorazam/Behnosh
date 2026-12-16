"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { brands, brandPath } from "@/lib/brand-content";
import { useBrandCommerce } from "./brand-commerce";
import { HeaderCommerceActions } from "./header-commerce-actions";

export function BrandHeader({ slug }: { slug: string }) {
  const { cart, openCart } = useBrandCommerce();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navId = useId();
  const cartCount = cart.items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  useEffect(() => {
    if (!menuOpen) return;
    const dismissMenu = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target))
        setMenuOpen(false);
    };
    document.addEventListener("pointerdown", dismissMenu);
    return () => document.removeEventListener("pointerdown", dismissMenu);
  }, [menuOpen]);

  return (
    <header className="campaign-header">
      <Link
        href="/"
        className="campaign-brand-home header-underline"
        aria-label="بهنوش، خانه"
      >
        <span lang="en" dir="ltr">
          BEHNOUSH
        </span>
      </Link>
      <div
        ref={menu}
        className="campaign-menu"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setMenuOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !menuOpen) return;
          setMenuOpen(false);
          menuButton.current?.focus();
        }}
      >
        <button
          ref={menuButton}
          type="button"
          className="campaign-menu-toggle header-underline"
          aria-expanded={menuOpen}
          aria-controls={navId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          برندها
          <ChevronDown size={14} aria-hidden="true" />
        </button>
        <nav id={navId} className="campaign-nav" aria-label="برندهای بهنوش">
          {brands.map((item) => (
            <Link
              key={item.slug}
              href={brandPath(item.slug)}
              className="header-underline"
              aria-current={item.slug === slug ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      </div>
      <HeaderCommerceActions
        cartCount={cartCount}
        onOpenCart={openCart}
        underline
      />
    </header>
  );
}
