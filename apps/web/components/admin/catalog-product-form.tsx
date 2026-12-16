"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ImageIcon, X } from "lucide-react";
import { api, errorMessage, unwrap, type Product } from "@/lib/api";
import type { components } from "@/lib/api-schema";
import { flavorColor } from "@/lib/all-products";
import { customProductImage, productPoster } from "@/lib/catalog-display";
import type { CatalogSuggestions } from "@/lib/catalog-suggestions";
import {
  CatalogPackageFields,
  type PackageField,
} from "./catalog-package-fields";

type Fields = components["schemas"]["CatalogProductInput"];
type VariantUpdate = components["schemas"]["CatalogVariantUpdate"];

const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageBytes = 2 * 1024 * 1024;

function validImage(image: File) {
  return (
    image.size > 0 &&
    image.size <= maxImageBytes &&
    imageTypes.includes(image.type)
  );
}

export function CatalogProductForm({
  product,
  suggestions,
  run,
  busy,
  close,
}: {
  product?: Product;
  suggestions: CatalogSuggestions;
  run: (operation: () => Promise<void>) => Promise<void>;
  busy: boolean;
  close: () => void;
}) {
  const requestKey = useRef("");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const optionsId = useId();
  const details = product?.details;
  const metadata = details?.volume_ml
    ? details
    : product && suggestions.showcase[product.asset];
  const [packages, setPackages] = useState<PackageField[]>(() =>
    product
      ? product.variants.map((variant) => ({ key: variant.id, variant }))
      : [{ key: "first" }],
  );
  const [category, setCategory] = useState(metadata?.category ?? "");
  const [flavor, setFlavor] = useState(metadata?.flavor ?? "");
  const [color, setColor] = useState(details?.background_color ?? "");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const fallbackColor = flavorColor({ category, flavor });
  const imageURL =
    preview ||
    customProductImage(product, true) ||
    (product?.asset && !product.asset.startsWith("managed-")
      ? productPoster(product.asset)
      : undefined);

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    title.current?.focus();
    return () => modal?.close();
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (name: string) => String(values.get(name) ?? "");
    const fields: Fields = {
      name: get("name"),
      description: get("description"),
      brand: get("brand"),
      category,
      flavor,
      packaging: get("packaging"),
      volume_ml: Number(get("volume")),
      active: values.has("active"),
      background_color: color,
    };
    const file = values.get("image");
    const image = file instanceof File && file.name ? file : undefined;
    if ((!product && !image) || (image && !validImage(image))) {
      setError(
        "یک تصویر JPEG، PNG یا WebP با حجم حداکثر ۲ مگابایت انتخاب کنید.",
      );
      return;
    }
    const form = new FormData();
    if (image) form.set("image", image);
    setError("");

    const readPackage = (key: string) => ({
      sku: get(`${key}-sku`),
      name: get(`${key}-name`),
      units: Number(get(`${key}-units`)),
      price_rial: Number(get(`${key}-price`)),
      active: values.has(`${key}-active`),
    });

    void run(async () => {
      try {
        if (product) {
          const variants = packages.flatMap(
            ({ key, variant }): VariantUpdate[] => {
              const pack = readPackage(key);
              if (!variant) return [{ ...pack, request_key: key }];
              if (
                pack.name === variant.name &&
                pack.price_rial === variant.price_rial &&
                pack.active === variant.active
              )
                return [];
              return [{ ...pack, id: variant.id }];
            },
          );
          const update = { ...fields, variants };
          form.set("product", JSON.stringify(update));
          unwrap(
            await api.PATCH("/api/v1/admin/catalog/{id}", {
              params: { path: { id: product.id } },
              body: { product: update },
              bodySerializer: () => form,
            }),
          );
        } else {
          requestKey.current ||= crypto.randomUUID();
          const draft = {
            ...fields,
            variants: packages.map(({ key }) => readPackage(key)),
            request_key: requestKey.current,
          };
          form.set("product", JSON.stringify(draft));
          unwrap(
            await api.POST("/api/v1/admin/catalog", {
              body: { product: draft, image: image?.name ?? "" },
              bodySerializer: () => form,
            }),
          );
        }
        close();
      } catch (failure) {
        setError(errorMessage(failure));
        throw failure;
      }
    });
  }

  return (
    <dialog
      ref={dialog}
      className="admin-catalog-dialog"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <form className="admin-form admin-product-form" onSubmit={submit}>
        <header className="admin-product-form-header">
          <h2 id={headingId} ref={title} tabIndex={-1}>
            {product ? `ویرایش ${product.name}` : "افزودن محصول جدید"}
          </h2>
          <button
            type="button"
            className="icon-button"
            disabled={busy}
            onClick={close}
            aria-label="بستن"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="admin-product-form-body">
          <fieldset className="admin-product-section admin-product-fields">
            <legend>مشخصات محصول</legend>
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
                defaultValue={metadata?.brand}
              />
            </label>
            <label>
              دسته‌بندی
              <input
                name="category"
                required
                maxLength={80}
                list={`${optionsId}-category`}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
            </label>
            <label>
              طعم
              <input
                name="flavor"
                maxLength={80}
                value={flavor}
                onChange={(event) => setFlavor(event.target.value)}
              />
            </label>
            <label>
              نوع بسته‌بندی
              <input
                name="packaging"
                required
                maxLength={80}
                list={`${optionsId}-packaging`}
                defaultValue={metadata?.packaging}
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
                defaultValue={metadata?.volume_ml}
              />
            </label>
            <label className="admin-product-description">
              توضیحات کوتاه
              <textarea
                name="description"
                rows={3}
                maxLength={600}
                defaultValue={product?.description}
              />
            </label>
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
          </fieldset>
          <fieldset className="admin-product-section admin-product-appearance">
            <legend>عکس و رنگ پس‌زمینه</legend>
            <div
              className="admin-product-preview"
              style={{ backgroundColor: color || fallbackColor }}
            >
              {imageURL ? (
                <img
                  src={imageURL}
                  alt={
                    product ? `تصویر ${product.name}` : "پیش‌نمایش تصویر محصول"
                  }
                  width={128}
                  height={128}
                />
              ) : (
                <ImageIcon size={28} aria-hidden="true" />
              )}
            </div>
            <div className="admin-product-appearance-fields">
              <label>
                {product ? "جایگزینی تصویر محصول" : "تصویر محصول"}
                <input
                  name="image"
                  type="file"
                  accept={imageTypes.join(",")}
                  required={!product}
                  onChange={(event) => {
                    const image = event.target.files?.[0];
                    setPreview(
                      image && validImage(image)
                        ? URL.createObjectURL(image)
                        : "",
                    );
                  }}
                />
                <small>JPEG، PNG یا WebP تا ۲ مگابایت</small>
              </label>
              <div className="admin-product-color">
                <label>
                  رنگ پس‌زمینه
                  <input
                    type="color"
                    value={color || fallbackColor}
                    onChange={(event) => setColor(event.target.value)}
                  />
                </label>
                <button
                  className="small-button"
                  type="button"
                  onClick={() => setColor("")}
                  disabled={!color}
                >
                  رنگ پیش‌فرض
                </button>
              </div>
            </div>
          </fieldset>
          <CatalogPackageFields
            packages={packages}
            onAdd={() => {
              const key = crypto.randomUUID();
              setPackages((items) => [...items, { key }]);
            }}
            onRemove={(key) =>
              setPackages((items) => items.filter((item) => item.key !== key))
            }
          />
          <label className="check-label admin-product-publish">
            <input
              name="active"
              type="checkbox"
              defaultChecked={details?.active}
            />
            {product && !product.id.startsWith("managed-")
              ? "فعال‌سازی سفارش محصول"
              : "نمایش در فروشگاه"}
          </label>
        </div>
        <footer className="admin-product-form-footer">
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="button dark" disabled={busy}>
              {product ? "ذخیره محصول" : "ثبت محصول"}
            </button>
            <button
              className="text-button"
              type="button"
              disabled={busy}
              onClick={close}
            >
              انصراف
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
