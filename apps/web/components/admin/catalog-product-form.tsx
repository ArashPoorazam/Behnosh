"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { api, unwrap, type Product } from "@/lib/api";
import type { components } from "@/lib/api-schema";
import type { CatalogSuggestions } from "@/lib/catalog-suggestions";
import { number } from "@/lib/money";

type Fields = components["schemas"]["CatalogProductInput"];
type Variant = components["schemas"]["CatalogVariantInput"];

export function CatalogProductForm({
  product,
  suggestions,
  run,
  close,
}: {
  product?: Product;
  suggestions: CatalogSuggestions;
  run: (operation: () => Promise<void>) => Promise<void>;
  close: () => void;
}) {
  const requestKey = useRef("");
  const headingId = useId();
  const optionsId = useId();
  const [packages, setPackages] = useState(["first"]);
  const [fileError, setFileError] = useState("");
  const details = product?.details;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (name: string) => String(values.get(name) ?? "");
    const fields: Fields = {
      name: get("name"),
      description: get("description"),
      brand: get("brand"),
      category: get("category"),
      flavor: get("flavor"),
      packaging: get("packaging"),
      volume_ml: Number(get("volume")),
      active: values.has("active"),
    };
    const file = values.get("image");
    const image = file instanceof File && file.size > 0 ? file : undefined;
    setFileError("");
    if (
      (!product && !image) ||
      (image &&
        (image.size > 2 * 1024 * 1024 ||
          !["image/jpeg", "image/png", "image/webp"].includes(image.type)))
    ) {
      setFileError(
        "یک تصویر JPEG، PNG یا WebP با حجم حداکثر ۲ مگابایت انتخاب کنید.",
      );
      return;
    }
    const form = new FormData();
    if (image) form.set("image", image);
    if (product) {
      form.set("product", JSON.stringify(fields));
      void run(async () => {
        unwrap(
          await api.PATCH("/api/v1/admin/catalog/{id}", {
            params: { path: { id: product.id } },
            body: { product: fields },
            bodySerializer: () => form,
          }),
        );
        close();
      });
      return;
    }
    const variants: Variant[] = packages.map((key) => ({
      sku: get(`${key}-sku`),
      name: get(`${key}-name`),
      units: Number(get(`${key}-units`)),
      price_rial: Number(get(`${key}-price`)),
    }));
    requestKey.current ||= crypto.randomUUID();
    const draft = { ...fields, variants, request_key: requestKey.current };
    form.set("product", JSON.stringify(draft));
    void run(async () => {
      unwrap(
        await api.POST("/api/v1/admin/catalog", {
          body: { product: draft, image: image?.name ?? "" },
          bodySerializer: () => form,
        }),
      );
      close();
    });
  }

  return (
    <form
      className="panel admin-form"
      aria-labelledby={headingId}
      onSubmit={submit}
    >
      <h3 id={headingId}>
        {product ? "ویرایش مشخصات محصول" : "افزودن محصول جدید"}
      </h3>
      <div className="admin-product-fields">
        <label>
          نام محصول
          <input
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={product?.name}
          />
        </label>
        <label>
          برند
          <input
            name="brand"
            required
            maxLength={80}
            list={`${optionsId}-brand`}
            defaultValue={details?.brand}
          />
        </label>
        <label>
          دسته‌بندی
          <input
            name="category"
            required
            maxLength={80}
            list={`${optionsId}-category`}
            defaultValue={details?.category}
          />
        </label>
        <label>
          طعم
          <input name="flavor" maxLength={80} defaultValue={details?.flavor} />
        </label>
        <label>
          نوع بسته‌بندی
          <input
            name="packaging"
            required
            maxLength={80}
            list={`${optionsId}-packaging`}
            defaultValue={details?.packaging}
          />
        </label>
        <label>
          حجم (میلی‌لیتر)
          <input
            name="volume"
            type="number"
            min={1}
            max={100000}
            required
            defaultValue={details?.volume_ml}
          />
        </label>
      </div>
      <datalist id={`${optionsId}-brand`}>
        {suggestions.brands.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <datalist id={`${optionsId}-category`}>
        {suggestions.categories.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <datalist id={`${optionsId}-packaging`}>
        {suggestions.packaging.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <label>
        توضیحات کوتاه
        <textarea
          name="description"
          rows={3}
          maxLength={600}
          defaultValue={product?.description}
        />
      </label>
      {product && (
        <img
          className="admin-product-preview"
          src={`/api/v1/admin/catalog/${encodeURIComponent(product.id)}/image`}
          alt={`تصویر ${product.name}`}
          width={112}
          height={112}
        />
      )}
      <label>
        {product ? "جایگزینی تصویر محصول (اختیاری)" : "تصویر محصول"}
        <input
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required={!product}
        />
        <small>JPEG، PNG یا WebP تا ۲ مگابایت</small>
      </label>
      {fileError && (
        <p role="alert" className="error-message">
          {fileError}
        </p>
      )}
      {!product && (
        <fieldset className="admin-package-fields">
          <legend>بسته‌های قابل سفارش</legend>
          {packages.map((key, index) => (
            <fieldset key={key} className="admin-product-fields">
              <legend>بسته {number(index + 1)}</legend>
              <label>
                نام بسته
                <input
                  name={`${key}-name`}
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="مثلاً بسته ۶ عددی"
                />
              </label>
              <label>
                کد یکتای بسته (SKU)
                <input
                  dir="ltr"
                  name={`${key}-sku`}
                  required
                  minLength={3}
                  maxLength={48}
                  pattern={"[A-Za-z0-9._\\-]+"}
                />
              </label>
              <label>
                تعداد در بسته
                <input
                  type="number"
                  name={`${key}-units`}
                  min={1}
                  max={24}
                  required
                  defaultValue={1}
                />
              </label>
              <label>
                قیمت بسته (ریال)
                <input
                  type="number"
                  dir="ltr"
                  name={`${key}-price`}
                  min={10}
                  max={1000000000}
                  step={10}
                  required
                />
              </label>
              {packages.length > 1 && (
                <button
                  className="small-button"
                  type="button"
                  onClick={() =>
                    setPackages((items) => items.filter((id) => id !== key))
                  }
                >
                  <X size={15} aria-hidden="true" /> حذف بسته
                </button>
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className="small-button"
            disabled={packages.length >= 8}
            onClick={() =>
              setPackages((items) => [...items, crypto.randomUUID()])
            }
          >
            <Plus size={16} aria-hidden="true" /> افزودن بسته
          </button>
          <p className="muted">
            پس از ذخیره، موجودی بسته‌ها را در بخش «انبار و موجودی» ثبت کنید.
          </p>
        </fieldset>
      )}
      <label className="check-label">
        <input name="active" type="checkbox" defaultChecked={details?.active} />{" "}
        نمایش در فروشگاه
      </label>
      <div className="form-actions">
        <button className="button dark">
          {product ? "ذخیره مشخصات" : "ثبت محصول"}
        </button>
        <button className="text-button" type="button" onClick={close}>
          انصراف
        </button>
      </div>
    </form>
  );
}
