import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

export function useHomeScroll() {
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      "(any-pointer: fine) and (prefers-reduced-motion: no-preference)",
      () => {
        const lenis = new Lenis({
          autoRaf: true,
          lerp: 0.18,
          syncTouch: false,
          stopInertiaOnNavigate: true,
          virtualScroll: ({ deltaX, deltaY, event }) => {
            if (
              event.type !== "wheel" ||
              event.defaultPrevented ||
              event.ctrlKey ||
              event.shiftKey ||
              Math.abs(deltaX) >= Math.abs(deltaY)
            )
              return false;

            // Reverse from what is on screen instead of working through queued distance.
            if ((lenis.targetScroll - lenis.actualScroll) * deltaY < 0) {
              lenis.reset();
            }
            return true;
          },
        });
        lenis.on("scroll", () => ScrollTrigger.update());

        // Let native links, keyboard scrolling and controls take over immediately.
        const interrupt = () => {
          if (lenis.isScrolling === "smooth") lenis.reset();
        };
        window.addEventListener("pointerdown", interrupt, true);
        window.addEventListener("keydown", interrupt, true);

        return () => {
          window.removeEventListener("pointerdown", interrupt, true);
          window.removeEventListener("keydown", interrupt, true);
          lenis.destroy();
        };
      },
    );
    return () => media.revert();
  }, []);
}
