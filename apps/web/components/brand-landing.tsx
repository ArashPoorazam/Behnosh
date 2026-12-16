"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ShowcaseStage } from "./showcase-stage";
import { BrandFooter } from "./brand-shell";
import { MaltStory } from "./malt-story";
import { Bubbles } from "./brand-bubbles";
import { ProductUniverse } from "./product-universe";
import { brands, brandPath } from "@/lib/brand-content";
import { useHomeBackground } from "./use-home-background";
import { useFooterMotion } from "./use-footer-motion";
import { useHomeScroll } from "./use-home-scroll";
import { HomeHeader } from "./home-header";
import { HomeReel } from "./home-reel";
import { CAN_HERO_SCRUB } from "@/lib/can-hero-motion";
export default function BrandLanding() {
  const root = useRef<HTMLDivElement>(null),
    progress = useRef(0);
  useHomeBackground(root);
  useFooterMotion(root);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      {
        desktop: "(min-width: 801px)",
        motion: "(prefers-reduced-motion: no-preference)",
      },
      ({ conditions }) => {
        if (!conditions?.motion) return;
        const desktop = conditions.desktop;
        const ctx = gsap.context(() => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: ".brand-hero",
              start: "top top",
              end: "bottom bottom",
              scrub: desktop ? CAN_HERO_SCRUB : 0.3,
            },
          });
          if (desktop) {
            tl.to(progress, { current: 1, duration: 1, ease: "none" }, 0);
            // Share the cans' scrubbed timeline so reversing the scroll also
            // hides each line, without changing the existing can choreography.
            tl.fromTo(
              ".can-gather-line > span",
              { y: 0, yPercent: 110, opacity: 0 },
              {
                y: 0,
                yPercent: 0,
                opacity: 1,
                duration: 0.12,
                stagger: 0.11,
                ease: "power2.out",
              },
              0.6,
            );
          } else {
            tl.to(
              progress,
              { current: 1, duration: 0.72, ease: "none" },
              0.18,
            ).to({}, { duration: 0.1 }, 0.9);
          }
          gsap.from(".cap-link", {
            y: 90,
            opacity: 0,
            rotation: -20,
            stagger: 0.1,
            scrollTrigger: {
              trigger: ".cap-grid",
              start: "top 85%",
              end: "top 45%",
              scrub: 0.7,
            },
          });
          gsap.from(".heritage-products img", {
            x: (i) => -160 - i * 65,
            opacity: 0,
            rotation: 0,
            stagger: 0.16,
            duration: 1.5,
            ease: "power1.out",
            scrollTrigger: {
              trigger: ".heritage",
              start: "top 80%",
              end: "bottom 75%",
              scrub: 1.4,
            },
          });
          gsap.utils
            .toArray<HTMLElement>(".scroll-write:not(.universe-statement)")
            .forEach((el) => {
              gsap.fromTo(
                el,
                { "--ink": "0%" },
                {
                  "--ink": "100%",
                  ease: "none",
                  scrollTrigger: {
                    trigger: el,
                    start: "top 85%",
                    end: "top 40%",
                    scrub: 0.7,
                  },
                },
              );
            });
        }, root);
        return () => {
          ctx.revert();
          progress.current = 0;
        };
      },
    );
    return () => media.revert();
  }, []);
  useHomeScroll();
  return (
    <div ref={root} className="brand-site brand-homepage">
      <HomeHeader />
      <main id="main">
        <HomeReel />
        <div className="opening-world">
          <section
            id="can-story"
            className="brand-hero"
            aria-labelledby="brand-title"
          >
            <div className="brand-hero-surface">
              <h1 id="brand-title" className="sr-only">
                بهنوش، یک دنیا طعم
              </h1>
              <ShowcaseStage
                hero
                enterFromSides
                referenceMotion
                progress={progress}
              />
              <div className="can-gather-copy">
                <h2>
                  {[
                    "از مالت تا میوه.",
                    "طعم‌های متفاوت.",
                    "انتخاب با شما.",
                  ].map((line) => (
                    <span className="can-gather-line" key={line}>
                      <span>{line}</span>{" "}
                    </span>
                  ))}
                </h2>
              </div>
            </div>
          </section>
          <div className="sky-world">
            <Bubbles />
            <ProductUniverse />
            <section
              id="brands"
              className="brand-families"
              aria-labelledby="families-title"
            >
              <div className="brand-reveal">
                <h2 id="families-title" className="scroll-write">
                  بر‌ندهای خاص ما
                </h2>
              </div>
              <div className="cap-grid">
                {brands.map((b, i) => (
                  <Link
                    className="cap-link"
                    key={b.slug}
                    href={brandPath(b.slug)}
                    style={{ "--delay": `${-i * 1.3}s` } as CSSProperties}
                  >
                    <img
                      src={`/assets/brand/${b.slug}.png`}
                      alt={`ورود به دنیای ${b.name}`}
                      width="250"
                      height="250"
                      loading="lazy"
                    />
                    <h3>{b.name}</h3>
                    <span>{b.caption} ↖</span>
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </div>
        <MaltStory />
        <section
          id="heritage"
          className="heritage"
          aria-labelledby="heritage-title"
        >
          <div className="heritage-products">
            <span className="heritage-year" aria-hidden="true">
              ۶۰
            </span>
            {["121", "122", "123", "124"].map((id, i) => (
              <img
                key={id}
                src={`/assets/catalog/${id}-v1.webp`}
                alt={`مالشعیر بهنوش ${i % 2 ? "لیمو" : "کلاسیک"} ${i < 2 ? "شیشه" : "پت"}`}
                loading="lazy"
              />
            ))}
            <span className="heritage-caption">
              چهار انتخاب آشنا. شصت سال خاطره
            </span>
          </div>
          <div className="heritage-copy brand-reveal">
            <h2 id="heritage-title" className="scroll-write">
              بهنوش، ۶۰ سال کیفیت،
              <br />
              طعم خاطره و همراهی
            </h2>
            <p>
              بعضی نام‌ها فراتر از یک برند، بخشی از خاطرات نسل‌ها می‌شوند. بهنوش
              با شش دهه تجربه، اصالت و نوآوری، جایگاهی ماندگار در صنعت نوشیدنی
              ایران ساخته است.
            </p>
            <p>
              داستان بهنوش، داستان شصت سال تلاش برای خلق سبدی متنوع از محصولات
              نوشیدنی است؛ محصولاتی که با بهره‌گیری از دانش، فناوری و تجربه،
              برای پاسخ‌گویی به سلیقه‌ها و نیازهای گوناگون مصرف‌کنندگان تولید
              می‌شوند.
            </p>
            <p>
              از لحظه‌های ساده روزمره تا دورهمی‌ها و جشن‌های خاطره‌انگیز، بهنوش
              در کنار نسل‌های مختلف ایرانی بوده و امروز با تکیه بر میراث ارزشمند
              گذشته، توسعه محصولات و نوآوری، مسیر خود را به سوی آینده ادامه
              می‌دهد.
            </p>
            <strong>بهنوش؛ ۶۰ سال تجربه، یک دنیا طعم، یک عمر خاطره</strong>
          </div>
        </section>
      </main>
      <BrandFooter />
    </div>
  );
}
