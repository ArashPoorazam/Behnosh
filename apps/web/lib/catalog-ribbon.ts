export type RibbonPalette = readonly [
  shadow: string,
  color: string,
  light: string,
];

export function blendRibbonPalette(
  from: RibbonPalette,
  to: RibbonPalette,
  progress: number,
): RibbonPalette {
  if (progress === 1) return to;

  const blend = (start: string, end: string) => {
    const first = Number.parseInt(start.slice(1), 16);
    const last = Number.parseInt(end.slice(1), 16);
    const channels = [16, 8, 0].map((shift) => {
      const a = (first >> shift) & 255;
      const b = (last >> shift) & 255;
      return Math.round(a + (b - a) * progress)
        .toString(16)
        .padStart(2, "0");
    });
    return `#${channels.join("")}`;
  };

  return [blend(from[0], to[0]), blend(from[1], to[1]), blend(from[2], to[2])];
}

const strandCount = 16;
const segments = 76;
const bubbles = Array.from({ length: 28 }, (_, index) => ({
  x: ((index * 37 + 13) % 103) / 103,
  y: ((index * 19 + 7) % 47) / 47,
  size: index % 8 === 0 ? 17 + (index % 3) * 5 : 2 + ((index * 7) % 15) * 0.6,
  speed: 0.028 + (index % 5) * 0.009,
}));

export function createCatalogRibbon(context: CanvasRenderingContext2D) {
  const sections = Array.from({ length: segments + 1 }, () => ({
    x: 0,
    y: 0,
    fold: 0,
    spread: 0,
    curl: 0,
  }));

  return function draw(
    width: number,
    height: number,
    time: number,
    palette: RibbonPalette,
    pointer: { x: number; y: number; strength: number },
  ) {
    const [shadow, color, light] = palette;
    const span = Math.max(width, height * 1.8);
    const left = (width - span) * 0.5;
    const phase = time * 0.68;
    context.clearRect(0, 0, width, height);

    for (let index = 0; index <= segments; index++) {
      const progress = (index / segments) * 1.16 - 0.08;
      const x = left + span * progress;
      const distance = (x - pointer.x) / height;
      const ripple = Math.exp(-distance * distance * 1.8) * pointer.strength;
      const twist = progress * Math.PI * 1.4 + Math.sin(phase * 0.62) * 0.36;
      const section = sections[index];
      section.x = x;
      section.y =
        height *
        (0.73 -
          progress * 0.42 +
          0.18 * Math.sin(progress * 8.6 + 0.2 + Math.sin(phase * 0.8) * 0.42) +
          0.035 * Math.cos(progress * 16.8 - phase));
      section.y +=
        ripple *
        (Math.sin(distance * 6.2 - phase * 4) * height * 0.082 +
          (pointer.y - section.y) * 0.32);
      section.fold = Math.sin(twist) * height * 0.18;
      section.spread = Math.cos(twist) * height * (0.16 + ripple * 0.09);
      section.curl = Math.sin(twist * 1.75 - phase * 0.7) * height * 0.05;
    }

    const ribbon = context.createLinearGradient(
      left,
      height * 0.74,
      left + span,
      height * 0.23,
    );
    ribbon.addColorStop(0, shadow);
    ribbon.addColorStop(0.13, color);
    ribbon.addColorStop(0.34, light);
    ribbon.addColorStop(0.51, color);
    ribbon.addColorStop(0.66, shadow);
    ribbon.addColorStop(0.86, light);
    ribbon.addColorStop(1, color);

    context.strokeStyle = ribbon;
    context.lineCap = "round";
    for (let strand = 0; strand < strandCount; strand++) {
      const offset = (strand / (strandCount - 1)) * 2 - 1;
      const edge = strand === 0 || strand === strandCount - 1;
      context.lineWidth = edge ? 1.15 : 0.65;
      context.globalAlpha = edge ? 0.55 : 0.22 + 0.22 * Math.abs(offset);
      context.beginPath();
      for (const section of sections) {
        context.lineTo(
          section.x + section.fold * offset,
          section.y + section.spread * offset + section.curl * offset * offset,
        );
      }
      context.stroke();
    }

    for (const bubble of bubbles) {
      const rise = (bubble.y + 1 - ((time * bubble.speed) % 1)) % 1;
      const restX = width * (0.1 + bubble.x * 0.8);
      const offset = (restX - pointer.x) / height;
      const ripple = Math.exp(-offset * offset * 2) * pointer.strength;
      const x = restX + Math.sin(phase + bubble.x * 22) * (9 + ripple * 12);
      const y = height * (0.06 + rise * 0.9) - ripple * 8;
      const radius = bubble.size * Math.min(1, height / 270);
      const glass = context.createRadialGradient(
        x - radius * 0.36,
        y - radius * 0.42,
        0,
        x,
        y,
        radius,
      );
      glass.addColorStop(0, "#fff");
      glass.addColorStop(0.35, "#ffffff80");
      glass.addColorStop(0.82, "#ffffff0d");
      glass.addColorStop(1, "#a1937e40");
      context.fillStyle = glass;
      context.strokeStyle = "#fffdf7";
      context.lineWidth = 0.9;
      context.globalAlpha = Math.sin(rise * Math.PI) * 0.9;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    context.globalAlpha = 1;
  };
}
