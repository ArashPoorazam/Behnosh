"""Paint the UV maps for the 240 ml Vitamin C bottle (Pillow with Raqm, NumPy)."""

import argparse
import subprocess
from math import pi
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


def font(family, size, style="Bold"):
    pattern = f"{family}:style={style}"
    filename = subprocess.check_output(
        ["fc-match", "-f", "%{file}", pattern], text=True
    )
    return ImageFont.truetype(filename, size)


def paint_label(output):
    width, height = 2304, 640
    yellow = "#ffce08"
    red = "#b90915"
    ink = "#381a08"
    light = "#fff3cf"
    image = Image.new("RGB", (width, height), yellow)
    draw = ImageDraw.Draw(image)

    latin = lambda size: font("Liberation Sans", size)
    persian = lambda size: font("Vazirmatn", size)
    center = width // 2

    draw.text(
        (center, 67),
        "SYNERGY",
        font=font("Liberation Sans", 49, "Bold Italic"),
        fill=red,
        anchor="mm",
    )
    draw.polygon([(1055, 92), (1117, 86), (1113, 92), (1054, 96)], fill=red)
    emblem = (center - 226, 105, center + 226, 527)
    draw.pieslice(emblem, start=30, end=330, fill=red)
    draw.ellipse((center - 108, 217, center + 108, 415), fill=yellow)

    size = 102
    letters = "VITAMIN"
    letter_widths = [draw.textlength(letter, font=latin(size)) for letter in letters]
    tracking = 11
    x = center - (sum(letter_widths) + tracking * (len(letters) - 1)) / 2
    for letter, advance in zip(letters, letter_widths):
        draw.text(
            (x, 321),
            letter,
            font=latin(size),
            anchor="lm",
            fill=light,
            stroke_width=2,
            stroke_fill=ink,
        )
        x += advance + tracking

    draw.text((1440, 489), "240 mL", font=latin(24), fill=ink, anchor="rm")
    draw.text(
        (center, 558),
        "Carbonated Energy Drink With Vitamins B₂, B₃, B₆ & C",
        font=latin(24),
        fill=ink,
        anchor="mm",
    )
    draw.text(
        (center, 595),
        "نوشابه انرژی‌زای گازدار با ویتامین‌های سی و گروه ب",
        font=persian(23),
        fill=ink,
        anchor="mm",
        direction="rtl",
    )

    # The reference photos only show the front and fragments of the side panels.
    # Use known product facts on the wrap and leave regulatory panels unmarked.
    for x, title, rows in [
        (
            328,
            "VITAMIN C",
            (
                "CARBONATED ENERGY DRINK",
                "C  /  B₂  /  B₃  /  B₆",
                "240 mL  /  GLASS BOTTLE",
                "BEHNOUSH IRAN",
            ),
        ),
        (
            1508,
            "SYNERGY",
            (
                "نوشابه انرژی‌زای گازدار",
                "حاوی ویتامین سی و گروه ب",
                "بطری شیشه‌ای ۲۴۰ میلی‌لیتری",
                "شرکت بهنوش ایران",
            ),
        ),
    ]:
        draw.rounded_rectangle((x, 124, x + 468, 492), radius=13, outline=ink, width=2)
        draw.rectangle((x + 2, 143, x + 466, 217), fill=red)
        draw.text((x + 234, 180), title, font=latin(37), anchor="mm", fill=light)
        for index, row in enumerate(rows):
            y = 257 + index * 64
            row_font = latin(24) if x < center else persian(27)
            if index:
                draw.line((x + 28, y - 32, x + 440, y - 32), fill="#af7417", width=2)
            draw.text((x + 234, y), row, font=row_font, fill=ink, anchor="mm")

    rng = np.random.default_rng(42)
    grain = rng.normal(0, 0.85, (height, width, 1))
    shaded = np.clip(np.asarray(image).astype(float) + grain, 0, 255).astype(np.uint8)
    Image.fromarray(shaded).save(output / "label.png")


def paint_glass(output):
    size = 1024
    u, v = np.meshgrid(np.arange(size) / size, np.arange(size) / size)
    shoulder = np.clip((v - 0.25) / 0.05, 0, 1) * np.clip((0.52 - v) / 0.05, 0, 1)
    heel = np.clip((v - 0.88) / 0.014, 0, 1) * np.clip((0.969 - v) / 0.02, 0, 1)
    # Stagger the molded stippling around the circumference and taper it at both edges.
    rows = (1 - v) * 112
    columns = u * 152 + (np.floor(rows) % 2) * 0.5
    distance = ((columns % 1 - 0.5) * 1.08) ** 2 + (rows % 1 - 0.5) ** 2
    strength = 0.75 + 0.25 * np.sin(u * 18 * pi + v * 103 * pi)
    relief = np.exp(-distance * 15) * (shoulder + heel) * strength
    relief += np.sin(u * 44 * pi + v * 18 * pi) * np.sin(v * 58 * pi) * 0.012
    dy, dx = np.gradient(relief * 1.95)
    normal = np.stack((-dx, dy, np.ones_like(dx)), axis=2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    Image.fromarray(((normal * 0.5 + 0.5) * 255).astype(np.uint8)).save(
        output / "glass-normal.png"
    )

    stops = [0, 0.14, 0.23, 0.43, 0.56, 0.82, 0.90, 0.97, 1]
    tones = [
        [46, 12, 6],
        [70, 21, 9],
        [93, 30, 11],
        [88, 27, 9],
        [74, 20, 7],
        [58, 15, 5],
        [64, 18, 7],
        [35, 8, 4],
        [28, 7, 4],
    ]
    variation = np.sin(u * 16 * pi + v * 11) * 1.4 + relief * 3.2
    glass = np.stack(
        [np.interp(v, stops, channel) + variation for channel in zip(*tones)], axis=2
    )
    Image.fromarray(np.clip(glass, 0, 255).astype(np.uint8)).save(output / "glass.png")


def paint_grain(output):
    rng = np.random.default_rng(7)
    grain = rng.normal(220, 25, (128, 128)).clip(0, 255).astype(np.uint8)
    Image.fromarray(grain).save(output / "grain.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    paint_label(args.output)
    paint_glass(args.output)
    paint_grain(args.output)
