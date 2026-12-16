import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function animateMaltStory(
  root: HTMLElement,
  onChapter: (index: number) => void,
) {
  const select = gsap.utils.selector(root);
  const stage = root.querySelector<HTMLElement>(".malt-stage")!;
  const canvas = root.querySelector("canvas")!;
  const bottle = root.querySelector<HTMLElement>(".malt-bottle")!;
  root.dataset.motion = "";

  // A local timeline keeps the label, the two halves of the splash and the
  // fallback photograph on the same axis, including when scrolling in reverse.
  const scene = gsap.timeline({
    paused: true,
    defaults: { duration: 1, ease: "sine.inOut" },
  });
  function orbit(
    selector: string,
    ...poses: [number, number, number, number][]
  ) {
    const objects = select(selector);
    poses.forEach(([x, y, rotation, scale], i) => {
      const pose = {
        x: 0,
        y: 0,
        xPercent: x - 50,
        yPercent: y - 50,
        rotation,
        scale,
      };
      if (i === 0) gsap.set(objects, pose);
      else scene.to(objects, pose, i - 1);
    });
  }

  scene
    .to(select(".malt-hops-light"), { opacity: 1 }, 0)
    .to(select(".malt-hops-light"), { opacity: 0 }, 1);
  orbit(".malt-bottle", [0, 0, 18, 0.96], [1, -2, -15, 0.88], [0, 0, 9, 1.04]);
  orbit(
    ".malt-barley",
    [-57, -43, -66, 1.06],
    [-90, 30, -115, 0.45],
    [-68, 15, -90, 0.64],
  );
  orbit(
    ".malt-sprig",
    [50, 45, 5, 1.01],
    [70, -34, -60, 0.52],
    [58, 52, -15, 0.75],
  );
  orbit(
    ".malt-hops",
    [136, -76, 80, 0.36],
    [78, 4, -26, 1.18],
    [87, -72, -70, 0.62],
  );
  orbit(
    ".malt-leaf",
    [-172, -70, -20, 0.3],
    [105, -83, 38, 1],
    [168, -55, 60, 0.55],
  );
  orbit(
    ".malt-bud",
    [-142, 113, -45, 0.53],
    [-106, 76, 78, 1.18],
    [-156, 100, 128, 0.72],
  );
  orbit(
    ".malt-splash",
    [0, -9, -17, 0.74],
    [0, -17, 17, 0.85],
    [0, -23, -8, 1.05],
  );
  scene.fromTo(
    select(".malt-splash"),
    { opacity: 0 },
    { opacity: 1, duration: 0.62 },
    1.21,
  );
  scene.fromTo(
    select(".malt-hops, .malt-bud, .malt-leaf"),
    { opacity: 0 },
    { opacity: 1, duration: 0.55 },
    0.15,
  );
  scene
    .fromTo(
      select(".malt-barley, .malt-sprig"),
      { opacity: 1 },
      { opacity: 0, duration: 0.6 },
      0.35,
    )
    .to(
      select(".malt-barley, .malt-sprig"),
      { opacity: 1, duration: 0.48 },
      1.15,
    );

  // Offset the kernels in depth around the glass. Near kernels travel faster
  // and cross the silhouette, distant ones pass behind it.
  select(".malt-grain").forEach((grain, i) => {
    const angle = i * 2.4;
    const depth = ((i * 7) % 13) / 13;
    gsap.set(grain, { zIndex: depth > 0.64 ? 4 : 0 });
    for (let step = 0; step <= 4; step++) {
      const a = angle + step * (0.32 + depth * 0.65);
      const close = i === 3 || i === 10;
      const radius = close ? 1090 : 620 + (i % 4) * 145;
      const pose = {
        x: 0,
        y: 0,
        xPercent: -50 + Math.cos(a) * radius,
        yPercent: -50 + Math.sin(a) * radius * 0.93,
        scale: (close ? 2.45 : 0.35 + depth * 0.95) * (step === 2 ? 0.58 : 1),
        rotation: a * 95,
      };
      if (step === 0) gsap.set(grain, pose);
      else
        scene.to(
          grain,
          { ...pose, duration: 0.5, ease: "none" },
          (step - 1) / 2,
        );
    }
  });

  let draw: ((position: number) => void) | undefined;
  let previous = -1;
  function paint(progress: number) {
    const position = progress * 2;
    scene.progress(progress);
    draw?.(position);
    const current = Math.round(position);
    if (previous !== current) {
      previous = current;
      onChapter(current);
    }
  }
  const trigger = ScrollTrigger.create({
    trigger: root,
    start: "top top",
    end: () => `+=${root.offsetHeight - stage.offsetHeight}`,
    onUpdate: (self) => paint(self.progress),
    onRefresh: (self) => paint(self.progress),
  });
  paint(trigger.progress);

  // Do not request a WebGL context, model or renderer on the opening screen.
  const controller = new AbortController();
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!canvas.getContext("webgl2", { alpha: true, antialias: true }))
        return;
      const { signal } = controller;
      import("./malt-bottle")
        .then(({ createMaltBottle }) => createMaltBottle(canvas, signal))
        .then((render) => {
          if (!render || signal.aborted) return;
          draw = render;
          render(trigger.progress * 2);
          bottle.dataset.ready = "";
        })
        .catch(() => {
          // The product photograph remains visible if loading fails.
          delete bottle.dataset.ready;
        });
    },
    { rootMargin: "75% 0px" },
  );
  observer.observe(stage);
  return () => {
    observer.disconnect();
    controller.abort();
    delete bottle.dataset.ready;
    delete root.dataset.motion;
    select(".malt-art > *").forEach((item) => item.removeAttribute("style"));
  };
}
