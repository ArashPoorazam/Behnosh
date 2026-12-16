import { chromium, expect } from "@playwright/test";

const base = new URL("/", process.env.APP_ORIGIN || "http://127.0.0.1:3000");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base.href, { waitUntil: "domcontentloaded" });
  const story = page.locator("main > #malt-story");
  await expect(
    page.locator("main > #malt-story + #heritage:last-child"),
  ).toHaveCount(1);
  const home = page.locator(".brand-homepage");
  async function checkBackground(token) {
    const color = await home.evaluate((el, token) => {
      const sample = document.createElement("span");
      sample.style.color = getComputedStyle(el).getPropertyValue(token);
      return sample.style.color;
    }, token);
    await expect(home).toHaveCSS("background-color", color);
  }
  const controls = story.getByRole("button");
  const bottle = story.locator(".malt-bottle");
  await expect(story).toHaveAttribute("data-motion", "");
  for (const surface of [
    story,
    story.locator(".malt-stage"),
    page.locator("#heritage"),
    page.locator("#contact"),
  ]) {
    await expect(surface).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(surface).toHaveCSS("background-image", "none");
  }
  await expect(page.locator("#behnoush-scale, #behnoush-quality")).toHaveCount(
    0,
  );
  await expect(page.locator('a[href="/#malt-story"]')).toHaveCount(2);
  await page.locator('header a[href="/#malt-story"]').click();
  await expect(bottle).toHaveAttribute("data-ready", "", { timeout: 20000 });
  await expect(bottle).toHaveCSS("transform", /matrix/);
  const position = () =>
    story.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return -rect.top / (rect.height - el.firstElementChild.clientHeight);
    });
  async function checkChapter(i) {
    await expect.poll(position).toBeCloseTo(i / 2, 2);
    await checkBackground(["--home-barley", "--home-hops", "--home-honey"][i]);
    await expect(controls.nth(i)).toHaveAttribute("aria-current", "step");
    await expect(story.locator("article").nth(i)).toHaveCSS("opacity", "1");
    await expect(story.locator("article[data-current]")).toHaveCount(1);
    const layout = await story.evaluate((el) => {
      const stage = el.firstElementChild.getBoundingClientRect();
      const visual = el.querySelector(".malt-art").getBoundingClientRect();
      const text = el.querySelector(".malt-script").getBoundingClientRect();
      const product = el.querySelector(".malt-bottle").getBoundingClientRect();
      return {
        stage: stage.top,
        text: [text.top, text.bottom],
        window: [innerWidth, innerHeight],
        centerOffset:
          Math.abs(
            visual.y + visual.height / 2 - product.y - product.height / 2,
          ) / visual.height,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(Math.abs(layout.stage)).toBeLessThan(2);
    expect(layout.text[0]).toBeGreaterThanOrEqual(0);
    expect(layout.text[1]).toBeLessThanOrEqual(layout.window[1]);
    expect(layout.centerOffset).toBeLessThan(0.04);
    expect(layout.overflow).toBeLessThanOrEqual(0);
  }
  await checkChapter(0);
  await controls.nth(1).focus();
  await page.keyboard.press("Enter");
  await checkChapter(1);
  await controls.nth(2).click();
  await checkChapter(2);
  await expect(story.locator(".malt-front")).toHaveCSS("opacity", "1");
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [768, 1024],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
    for (const i of [2, 1, 0]) {
      await story.evaluate((el, i) => {
        const rect = el.getBoundingClientRect();
        scrollTo({
          top:
            scrollY +
            rect.top +
            (i * (rect.height - el.firstElementChild.clientHeight)) / 2,
          behavior: "instant",
        });
      }, i);
      await checkChapter(i);
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await checkBackground("--home-cream");
  await expect(controls.first()).toBeHidden();
  for (const article of await story.locator("article").all())
    await expect(article).toHaveCSS("opacity", "1");
  await expect(bottle.locator("img")).toBeVisible();
  await page.close();

  for (const javaScriptEnabled of [false, true]) {
    const fallback = await browser.newPage({
      javaScriptEnabled,
      viewport: { width: 390, height: 844 },
    });
    fallback.on("pageerror", (error) => errors.push(error.message));
    await fallback.route("**/classic-v1.glb", (route) => route.abort());
    await fallback.goto(new URL("#malt-story", base).href);
    const section = fallback.locator("#malt-story");
    await expect(section.locator(".malt-bottle img")).toBeVisible();
    if (!javaScriptEnabled) {
      await expect(section.locator("article")).toHaveCount(3);
      await expect(section.locator("nav")).toBeHidden();
    } else {
      await section.getByRole("button").last().click();
      await expect(section.locator(".malt-front")).toHaveCSS("opacity", "1");
    }
    await fallback.close();
  }
  expect(errors).toEqual([]);
  console.log(
    "Delster story passed: chapters, anchors, 3D, responsive layouts, reduced motion, no JS and failed model.",
  );
} finally {
  await browser.close();
}
