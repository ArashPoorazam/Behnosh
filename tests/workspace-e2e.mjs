import { chromium, expect } from "@playwright/test";

// These scenarios exercise local UI states without modifying any warehouse or account.
const base = process.env.APP_ORIGIN || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const button = (name) => page.getByRole("button", { name, exact: true });
const session = {
  admin: false,
  csrf: "workspace-test",
  staff: {
    username: "warehouse",
    name: "انباردار",
    permissions: ["inventory"],
  },
};
const product = {
  variant_id: "lemon",
  product_name: "دلستر لیمویی",
  variant_name: "بسته ۶ عددی",
  sku: "LD-06",
  reserved: 3,
};
const inventory = [
  {
    ...product,
    warehouse_id: "tehran",
    warehouse_name: "انبار تهران",
    on_hand: 12,
    available: 9,
  },
  {
    ...product,
    warehouse_id: "karaj",
    warehouse_name: "انبار کرج",
    on_hand: 3,
    available: 0,
  },
];
let submitted;
let conflict = true;
await page.route("**/api/v1/**", async (route) => {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  if (path === "/api/v1/session") return route.fulfill({ json: session });
  if (path === "/api/v1/catalog") return route.fulfill({ json: [] });
  if (path === "/api/v1/admin/inventory") {
    if (request.method() === "GET") return route.fulfill({ json: inventory });
    submitted = request.postDataJSON();
    if (conflict)
      return route.fulfill({
        status: 409,
        json: { error: { message: "موجودی تغییر کرده است" } },
      });
    inventory[0].on_hand += submitted.delta;
    inventory[0].available += submitted.delta;
    return route.fulfill({ json: { ok: true } });
  }
  errors.push("Unexpected request " + path);
  return route.abort();
});
try {
  await page.goto(base + "/staff");
  await expect(
    page.getByRole("heading", { name: "موجودی انبارها" }),
  ).toBeVisible();
  await expect(page.locator(".workspace-sidebar nav button")).toHaveCount(2);
  await expect(button("حساب‌های کارکنان")).toHaveCount(0);
  await button("جمع کردن نوار کناری").click();
  await button("باز کردن نوار کناری").click();
  await button("آزاد").click();
  const rows = page.locator(".stock-table tbody tr");
  await expect(rows.first()).toContainText("انبار کرج");
  await button("آزاد").click();
  await expect(rows.first()).toContainText("انبار تهران");
  await page.getByLabel("وضعیت موجودی").selectOption("empty");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("انتخاب انبار").selectOption("tehran");
  await button("پاک کردن فیلترها").click();
  await expect(rows).toHaveCount(2);
  console.log("PASS inventory-only permissions, sorting and filter reset");
  await page.setViewportSize({ width: 360, height: 800 });
  await button("باز کردن منوی فضای کار").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button("باز کردن منوی فضای کار")).toBeFocused();
  await page.getByRole("searchbox").fill("ld ۰۶");
  await page.getByLabel("انتخاب انبار").selectOption("tehran");
  await expect(rows).toHaveCount(1);
  await button("اصلاح موجودی").click();
  const dialog = page.getByRole("dialog");
  const amount = dialog.getByLabel(/تغییر موجودی/);
  await expect(amount).toBeFocused();
  await amount.fill("−۱۰");
  const save = button("ثبت تغییر و سند انبار");
  await expect(save).toBeDisabled();
  await expect(dialog.getByRole("alert")).toContainText("۹");
  await page.keyboard.press("Escape");
  await expect(button("اصلاح موجودی")).toBeFocused();
  await button("اصلاح موجودی").click();
  await amount.fill("−۲");
  await expect(dialog.locator(".stock-preview")).toContainText("۱۰");
  await dialog.getByLabel("دلیل تغییر").fill("اصلاح شمارش");
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText(
    "موجودی تغییر کرده است",
  );
  expect(submitted).toEqual({
    warehouse_id: "tehran",
    variant_id: "lemon",
    delta: -2,
    reason: "اصلاح شمارش",
  });
  conflict = false;
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(rows.locator(".stock-free")).toHaveText("۷");
  await expect(page.getByRole("searchbox")).toHaveValue("ld ۰۶");
  console.log(
    "PASS mobile focus, Persian pack codes, reservation limits, save failure, retry and refresh",
  );
  for (const width of [320, 390, 768, 821, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto(base + "/admin");
  await expect(
    page.getByRole("link", { name: "ورود به فضای کار کارکنان" }),
  ).toBeVisible();
  await expect(page.locator(".admin-workspace")).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log("PASS responsive layout and non-admin sign-in routing");
} finally {
  await browser.close();
}
