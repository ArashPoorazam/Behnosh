"use client";

import { useEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Separate entrance transforms from the bottle tilt and card hover transforms. */
export function useFooterMotion(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const footer = root.current?.querySelector<HTMLElement>(".brand-footer");
    if (!footer) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        desktop: "(min-width: 801px)",
      },
      ({ conditions }) => {
        if (!conditions?.motion) return;
        const select = gsap.utils.selector(footer);
        gsap.fromTo(
          select(".footer-bottle"),
          { y: conditions.desktop ? 96 : 110, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: footer,
              start: "top bottom",
              end: "clamp(top 38%)",
              scrub: 0.65,
              invalidateOnRefresh: true,
            },
          },
        );
        const text = gsap.timeline({
          defaults: {
            duration: 0.65,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          scrollTrigger: {
            trigger: footer.querySelector(".footer-content"),
            start: "clamp(top 84%)",
            once: true,
          },
        });
        text
          .from(
            select(".footer-contact > *"),
            {
              y: 24,
              opacity: 0,
              stagger: 0.07,
            },
            0,
          )
          .from(
            select(".footer-links > *"),
            {
              y: 24,
              opacity: 0,
              stagger: 0.07,
            },
            0.12,
          );

        const socials = gsap.timeline({
          scrollTrigger: {
            trigger: footer.querySelector(".footer-socials"),
            start: "clamp(top 88%)",
            once: true,
          },
        });
        socials
          .from(select(".footer-socials h3"), {
            y: 16,
            opacity: 0,
            duration: 0.5,
            ease: "power3.out",
            clearProps: "transform,opacity",
          })
          .from(
            select(".footer-social-item"),
            {
              y: 32,
              scale: 0.92,
              opacity: 0,
              duration: 0.65,
              stagger: 0.09,
              ease: "back.out(1.3)",
              clearProps: "transform,opacity",
            },
            0.15,
          );

        // Keyboard navigation must never land on a visually hidden link.
        const revealOnFocus = () => {
          text.progress(1);
          socials.progress(1);
        };
        footer.addEventListener("focusin", revealOnFocus);
        return () => {
          footer.removeEventListener("focusin", revealOnFocus);
        };
      },
      footer,
    );
    return () => media.revert();
  }, [root]);
}
