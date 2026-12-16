"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animateMaltStory } from "./malt-story-motion";

// Sources: https://behnoushiran.com/درباره-ما and the malt article at https://behnoushiran.com/بلاگ
const chapters = [
  {
    number: "۰۱",
    label: "دانهٔ جو",
    lines: ["قصهٔ یک", "دانهٔ جو"],
    copy: "برای یک جرعه دلستر، اول باید جو جوانه بزند. از همین دانه‌های جوانه‌زده، مالت به دست می‌آید.",
  },
  {
    number: "۰۲",
    label: "رازک",
    lines: ["عطر رازک،", "تلخی ملایم"],
    copy: "شیرینی مالت با تلخی ملایم رازک جور می‌شود. عطر آشنای دلستر هم از همین گل‌های سبز می‌آید.",
  },
  {
    number: "۰۳",
    label: "دلستر",
    lines: ["دلستر یعنی", "«دلخواه»"],
    copy: "بهنوش، نخستین تولیدکنندهٔ ماءالشعیر در ایران، نام دلستر را انتخاب کرد. حالا خیلی‌ها به هر ماءالشعیری می‌گویند دلستر.",
  },
];

const ingredients = ["barley", "hops", "leaf", "splash"] as const;

function MaltStillLife() {
  return (
    <div className="malt-art" aria-hidden="true" dir="ltr">
      {ingredients.map((name) => (
        <img
          key={name}
          className={`malt-${name}`}
          src={`/assets/malt-story/${name}.webp`}
          loading="lazy"
          decoding="async"
          alt=""
        />
      ))}
      <div className="malt-bottle">
        <img
          src="/assets/catalog/152-v1.webp"
          alt=""
          loading="lazy"
          decoding="async"
        />
        <canvas />
      </div>
      <img
        className="malt-splash malt-front"
        src="/assets/malt-story/splash.webp"
        alt=""
        loading="lazy"
        decoding="async"
      />
      <img
        className="malt-sprig"
        src="/assets/malt-story/barley.webp"
        alt=""
        loading="lazy"
        decoding="async"
      />
      <img
        className="malt-bud"
        src="/assets/malt-story/hops.webp"
        alt=""
        loading="lazy"
        decoding="async"
      />
      {Array.from({ length: 14 }, (_, i) => (
        <i className="malt-grain" key={i} />
      ))}
    </div>
  );
}

export function MaltStory() {
  const section = useRef<HTMLElement>(null);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const root = section.current!;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference) and (min-height: 600px) and (min-width: 340px)",
      () => animateMaltStory(root, setChapter),
      root,
    );
    return () => media.revert();
  }, []);

  function jumpTo(index: number) {
    const root = section.current!;
    const stage = root.firstElementChild!;
    const distance = root.offsetHeight - stage.clientHeight;
    window.scrollTo({
      top:
        window.scrollY +
        root.getBoundingClientRect().top +
        (distance * index) / (chapters.length - 1),
      behavior: "smooth",
    });
  }

  return (
    <section
      ref={section}
      id="malt-story"
      className="malt-story"
      aria-labelledby="malt-title"
    >
      <div className="malt-stage">
        <div className="malt-hops-light" aria-hidden="true" />
        <h2 className="sr-only" id="malt-title">
          از جو تا دلستر
        </h2>
        <div className="malt-layout">
          <MaltStillLife />
          <div className="malt-script">
            <div className="malt-chapters">
              {chapters.map(({ label, lines, copy }, i) => (
                <article key={label} data-current={chapter === i || undefined}>
                  <h3>
                    {lines[0]} <span>{lines[1]}</span>
                  </h3>
                  <p>{copy}</p>
                </article>
              ))}
            </div>
            <nav className="malt-index" aria-label="فصل‌های داستان دلستر">
              {chapters.map(({ label, number }, i) => (
                <button
                  key={label}
                  type="button"
                  aria-current={chapter === i ? "step" : undefined}
                  onClick={() => jumpTo(i)}
                >
                  <span aria-hidden="true">{number}</span> {label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
