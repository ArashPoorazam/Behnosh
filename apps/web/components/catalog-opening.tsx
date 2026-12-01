"use client";

import Image from "next/image";
import { RotateCw, Search, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  blendRibbonPalette,
  createCatalogRibbon,
  type RibbonPalette,
} from "@/lib/catalog-ribbon";
import styles from "./catalog-opening.module.css";

const lineup = [
  {
    name: "دلستر لیمویی",
    image: "/assets/showcase/can-lemon-v4.webp",
    packaging: "can",
    tint: "#f4dea0",
    swatch: "#e4b54a",
    ribbon: ["#c98579", "#dbb477", "#a5bfad"],
  },
  {
    name: "دادلی بلوتروپیکال",
    image: "/assets/catalog/194-v1.webp",
    packaging: "bottle",
    tint: "#cfebee",
    swatch: "#80bec6",
    ribbon: ["#a3b9a2", "#91bfc4", "#cbb8c0"],
  },
  {
    name: "آلوئه ورا",
    image: "/assets/catalog/127-v1.webp",
    packaging: "bottle",
    tint: "#f5d6da",
    swatch: "#d8879e",
    ribbon: ["#b895a3", "#d9a1a1", "#cab48b"],
  },
  {
    name: "دوغ آبعلی",
    image: "/assets/catalog/150-v1.webp",
    packaging: "bottle",
    tint: "#dce4ef",
    swatch: "#7ea2c8",
    ribbon: ["#a1a9c5", "#97bbc3", "#c2bb99"],
  },
  {
    name: "لیموناد",
    image: "/assets/catalog/137-v1.webp",
    packaging: "can",
    tint: "#e4edc1",
    swatch: "#8cba76",
    ribbon: ["#9db39a", "#b3c577", "#d6b682"],
  },
] as const satisfies readonly {
  name: string;
  image: string;
  packaging: "can" | "bottle";
  tint: string;
  swatch: string;
  ribbon: RibbonPalette;
}[];

function CatalogStillLife({ featuredIndex }: { featuredIndex: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const packshotGroup = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const pointer = useRef({ x: 0.5, y: 0.5, strength: 0, pulse: 0 });
  const position = useRef({ x: 0.5, y: 0.5, strength: 0 });
  const featured = lineup[featuredIndex];
  const displayedPalette = useRef<RibbonPalette>(featured.ribbon);

  useEffect(() => {
    const surface = stage.current;
    const artwork = canvas.current;
    const packshots = packshotGroup.current;
    const context = artwork?.getContext("2d");
    if (!surface || !artwork || !context || !packshots) return;

    const draw = createCatalogRibbon(context);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const drift = position.current;
    const previousPalette = displayedPalette.current;
    let blend = previousPalette === featured.ribbon ? 1 : 0;
    if (motion.matches) {
      blend = 1;
      displayedPalette.current = featured.ribbon;
    } else if (blend === 0) {
      pointer.current = { x: 0.5, y: 0.44, strength: 0, pulse: 1.15 };
    }
    let width = 0;
    let height = 0;
    let frame = 0;
    let previous = 0;
    let inView = false;

    const render = () => {
      if (!width || !height) return;
      draw(width, height, elapsed.current, displayedPalette.current, {
        x: drift.x * width,
        y: drift.y * height,
        strength: drift.strength,
      });
    };
    const resize = () => {
      width = artwork.clientWidth;
      height = artwork.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.6);
      artwork.width = Math.round(width * ratio);
      artwork.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      render();
    };
    const animate = (now: number) => {
      const step = previous ? Math.min((now - previous) / 1000, 0.04) : 0;
      previous = now;
      elapsed.current += step;
      if (blend < 1) {
        blend = Math.min(1, blend + step / 0.48);
        displayedPalette.current = blendRibbonPalette(
          previousPalette,
          featured.ribbon,
          blend * blend * (3 - 2 * blend),
        );
      }
      const target = pointer.current;
      const ease = 1 - Math.exp(-step * 10);
      target.pulse *= Math.exp(-step * 3);
      drift.x += (target.x - drift.x) * ease;
      drift.y += (target.y - drift.y) * ease;
      drift.strength +=
        (target.strength + target.pulse - drift.strength) * ease;
      packshots.style.translate = `${(drift.x - 0.5) * drift.strength * 18}px ${(drift.y - 0.5) * drift.strength * 12}px`;
      render();
      frame = requestAnimationFrame(animate);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      surface.dataset.inView = String(inView);
      if (motion.matches) {
        blend = 1;
        displayedPalette.current = featured.ribbon;
        elapsed.current = 0;
        drift.strength = 0;
        pointer.current.pulse = 0;
        packshots.style.translate = "";
      }
      render();
      if (inView && !motion.matches) frame = requestAnimationFrame(animate);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(artwork);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    visibilityObserver.observe(surface);
    motion.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      motion.removeEventListener("change", sync);
    };
  }, [featured]);

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    pointer.current.x = (event.clientX - bounds.left) / bounds.width;
    pointer.current.y = (event.clientY - bounds.top) / bounds.height;
    pointer.current.strength = event.pointerType === "touch" ? 0 : 0.75;
  }

  const clearPointer = () => {
    pointer.current.strength = 0;
  };

  return (
    <div
      ref={stage}
      className={styles.stage}
      style={{ "--catalog-tint": featured.tint } as CSSProperties}
      onPointerMove={movePointer}
      onPointerLeave={clearPointer}
      onPointerCancel={clearPointer}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        movePointer(event);
        pointer.current.pulse = 2.2;
      }}
    >
      <div className={styles.lens} aria-hidden="true" />
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <div
        ref={packshotGroup}
        className={styles.lineup}
        role="img"
        aria-label={`ویترین بهنوش، ${featured.name} در مرکز`}
      >
        {lineup.map(({ image, packaging }, index) => (
          <div
            key={image}
            className={styles.pack}
            data-position={
              (index - featuredIndex + lineup.length) % lineup.length
            }
            data-package={packaging}
            style={{ "--float-delay": `${-index * 1.7}s` } as CSSProperties}
          >
            <div className={styles.float}>
              <Image
                src={image}
                alt=""
                className={styles.packshot}
                fetchPriority={index === 0 ? "high" : "auto"}
                fill
                sizes={
                  packaging === "can"
                    ? "(max-width: 760px) 164px, 240px"
                    : "(max-width: 760px) 64px, 100px"
                }
                draggable={false}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CatalogOpening({
  query,
  onQueryChange,
  searchRef,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const [featuredIndex, setFeaturedIndex] = useState(0);

  return (
    <div className={styles.opening}>
      <CatalogStillLife featuredIndex={featuredIndex} />
      <div className={styles.searchBar}>
        <div
          className={styles.searchField}
          role="search"
          aria-label="جست‌وجوی محصولات"
        >
          <Search size={19} aria-hidden="true" />
          <label htmlFor="catalog-search" className="sr-only">
            جست‌وجوی محصولات
          </label>
          <input
            ref={searchRef}
            id="catalog-search"
            type="search"
            placeholder="نام، طعم، برند"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="پاک کردن جست‌وجو"
              onClick={() => {
                onQueryChange("");
                searchRef.current?.focus();
              }}
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="button"
          className={styles.dial}
          aria-label="چرخاندن ویترین نوشیدنی‌ها"
          title="چرخاندن ویترین نوشیدنی‌ها"
          onClick={() =>
            setFeaturedIndex((index) => (index + 1) % lineup.length)
          }
        >
          <span className={styles.swatches} aria-hidden="true">
            {lineup.map((product, index) => (
              <span
                key={product.image}
                data-active={index === featuredIndex}
                style={
                  {
                    "--disc": product.swatch,
                    "--sheen": product.tint,
                  } as CSSProperties
                }
              />
            ))}
          </span>
          <RotateCw size={15} aria-hidden="true" />
        </button>
        <span role="status" className="sr-only">
          {lineup[featuredIndex].name} در مرکز ویترین
        </span>
      </div>
    </div>
  );
}
