"use client";

import { useEffect, type RefObject } from "react";
import { gsap } from "gsap";

const chapters = [
  [".product-universe", "--home-mint"],
  [".brand-families", "--home-blue"],
  [".malt-story", "--home-barley"],
  [".heritage", "--home-apricot"],
  [".brand-footer", "--home-blush"],
] as const;

export function useHomeBackground(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const canvas = root.current;
    if (!canvas) return;
    const styles = getComputedStyle(canvas);
    const palette = (token: string) => styles.getPropertyValue(token).trim();
    const cream = palette("--home-cream");
    const sections = chapters.map(([selector, token]) => ({
      element: canvas.querySelector<HTMLElement>(selector)!,
      color: palette(token),
    }));
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastColor = "";
    let bounds: { start: number; end: number; color: string }[] = [];
    const measure = () => {
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      bounds = [];
      for (const { element, color } of sections) {
        const top = element.getBoundingClientRect().top + scrollY;
        bounds.push({
          // A collapsed mobile toolbar can reveal the next section early.
          start: Math.max(bounds.at(-1)?.end ?? 0, top - innerHeight * 0.9),
          end: Math.min(maxScroll, top - innerHeight * 0.2),
          color,
        });

        // Match the three poses of the sticky bottle, including on mobile
        // where the stage's 100svh may differ from the visible window height.
        if (element.matches(".malt-story[data-motion]")) {
          const stage = element.querySelector<HTMLElement>(".malt-stage")!;
          const end = top + element.offsetHeight - stage.offsetHeight;
          const middle = (top + end) / 2;
          bounds.push(
            { start: top, end: middle, color: palette("--home-hops") },
            { start: middle, end, color: palette("--home-honey") },
          );
        }
      }
      schedule();
    };

    const update = () => {
      frame = 0;
      let color = cream;
      if (!motion.matches) {
        for (const { start, end, color: target } of bounds) {
          if (scrollY <= start) break;
          if (scrollY >= end) {
            color = target;
            continue;
          }
          const progress = (scrollY - start) / (end - start);
          const eased = progress * progress * (3 - 2 * progress);
          color = gsap.utils.interpolate(color, target, eased);
          break;
        }
      }
      if (color !== lastColor) {
        canvas.style.setProperty("--home-background", color);
        lastColor = color;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    for (const { element } of sections) observer.observe(element);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    motion.addEventListener("change", schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      motion.removeEventListener("change", schedule);
      canvas.style.removeProperty("--home-background");
    };
  }, [root]);
}
