"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { dadliFlavors, posterUrl } from "@/lib/showcase";
import { BrandHeader } from "./brand-header";
import { BrandPurchase } from "./brand-purchase";
import { DadliDisplayStage } from "./dadli-display-stage";
import { FlavorSelector } from "./flavor-selector";

const sourceIds = ["199", "198", "197", "194", "195", "131", "196"];
const motionTargets = ".dadli-bottle, .dadli-shelf-slot";

function isHiddenShelfItem(target: HTMLElement, spotlightReady: boolean) {
  return (
    target.getAttribute("aria-selected") === "true" ||
    (spotlightReady && target.dataset.spotlight === "true")
  );
}

export function DadliShowroom() {
  const showroom = useRef<HTMLDivElement>(null);
  const beforeSwap = useRef<Map<HTMLElement, DOMRect> | null>(null);
  const [selected, setSelected] = useState(0);
  const flavor = dadliFlavors[selected];

  function selectFlavor(next: number) {
    if (next === selected) return;
    const layout = showroom.current;
    if (
      layout &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const spotlightReady = !!layout.querySelector(
        '.dadli-display-stage[data-ready="true"]',
      );
      // Capture what's on screen, including bottles still moving from the last pick.
      beforeSwap.current = new Map(
        Array.from(layout.querySelectorAll<HTMLElement>(motionTargets))
          .filter((target) => !isHiddenShelfItem(target, spotlightReady))
          .map((target) => [target, target.getBoundingClientRect()]),
      );
    }
    setSelected(next);
  }

  useLayoutEffect(() => {
    const previousRects = beforeSwap.current;
    beforeSwap.current = null;
    if (!previousRects) return;

    // Measure the new CSS grid positions after removing the previous transforms.
    for (const target of previousRects.keys()) {
      target.getAnimations().forEach((animation) => animation.cancel());
    }
    const spotlightReady = !!showroom.current?.querySelector(
      '.dadli-display-stage[data-ready="true"]',
    );
    const moves = Array.from(previousRects)
      .filter(([target]) => !isHiddenShelfItem(target, spotlightReady))
      .map(([target, before]) => ({
        target,
        before,
        after: target.getBoundingClientRect(),
      }));

    for (const { target, before, after } of moves) {
      const x = before.x + before.width / 2 - (after.x + after.width / 2);
      const y = before.y + before.height / 2 - (after.y + after.height / 2);
      const scale = before.height / after.height;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5 && Math.abs(1 - scale) < 0.01)
        continue;

      const incoming = target.dataset.spotlight === "true";
      const shelfShift = !incoming && Math.abs(1 - scale) < 0.01;
      const fromShelf = incoming && scale < 0.53;
      const duration = incoming ? 640 : shelfShift ? 330 : 460;
      const animation = target.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${scale})` },
          { transform: "translate(0, 0) scale(1)" },
        ],
        {
          duration,
          delay: fromShelf ? 80 : shelfShift ? 150 : 0,
          easing: incoming
            ? "cubic-bezier(.28,.65,.24,1)"
            : "cubic-bezier(.42,0,.24,1)",
          fill: "backwards",
        },
      );
      target.dataset.inMotion = "";
      const finish = () => {
        // A canceled animation may already have been replaced by the next pick.
        if (target.getAnimations().length) return;
        delete target.dataset.inMotion;
      };
      animation.onfinish = finish;
      animation.oncancel = finish;
    }
  }, [selected]);

  useLayoutEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const layout = showroom.current;
    const stopMotion = () => {
      layout?.querySelectorAll(motionTargets).forEach((target) => {
        target.getAnimations().forEach((animation) => animation.cancel());
      });
    };
    const updatePreference = (event: MediaQueryListEvent) => {
      if (event.matches) stopMotion();
    };
    media.addEventListener("change", updatePreference);
    return () => {
      stopMotion();
      media.removeEventListener("change", updatePreference);
    };
  }, []);

  return (
    <div
      className="dadli-showroom"
      style={
        {
          "--flavor-bg": flavor.color,
          "--flavor-ink": flavor.ink,
        } as CSSProperties
      }
    >
      <BrandHeader slug="dadli" />
      <div className="dadli-showroom-layout" ref={showroom}>
        <div className="dadli-display" aria-hidden="true">
          <div className="dadli-display-halo" />
          <span className="dadli-display-wordmark" dir="ltr">
            DADLI
          </span>
          <div className="dadli-display-plinth" />
          <DadliDisplayStage
            asset={`dadli-${flavor.id}`}
            fruit={flavor.fruit}
          />
        </div>
        <FlavorSelector shelf selected={selected} onSelect={selectFlavor} />
        <section
          className="dadli-details"
          id="flavor-panel"
          role="tabpanel"
          aria-labelledby={`flavor-tab-${selected}`}
        >
          <span className="dadli-category">نوشیدنی گازدار میوه‌ای دادلی</span>
          <h1 className="dadli-flavor-name">
            {flavor.name}
            <span lang="en" dir="ltr">
              {flavor.latin}
            </span>
          </h1>
          <p className="dadli-product-meta">
            ۲۵۰ میلی‌لیتر <span>بطری شیشه‌ای</span>
          </p>
          <BrandPurchase sourceId={sourceIds[selected]} />
        </section>
        {dadliFlavors.map((item, index) => (
          <div
            key={item.id}
            className="dadli-bottle"
            data-dadli-bottle={item.id}
            data-spotlight={index === selected}
            style={
              {
                "--shelf-column": index < selected ? index + 1 : index,
              } as CSSProperties
            }
            aria-hidden="true"
          >
            <img
              src={posterUrl(`dadli-${item.id}`)}
              alt=""
              width={800}
              height={1000}
              fetchPriority={index === 0 ? "high" : undefined}
              draggable={false}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
