import { useRef } from "react";
import { Plus, X } from "lucide-react";
import type { Variant } from "@/lib/api";
import { number } from "@/lib/money";

export type PackageField = { key: string; variant?: Variant };

export function CatalogPackageFields({
  packages,
  onAdd,
  onRemove,
}: {
  packages: PackageField[];
  onAdd: () => void;
  onRemove: (key: string) => void;
}) {
  const focusNew = useRef(false);
  return (
    <fieldset className="admin-product-section admin-package-fields">
      <legend>بسته‌های قابل سفارش</legend>
      {packages.length === 0 && (
        <p className="muted">هنوز بسته‌ای ثبت نشده است.</p>
      )}
      {packages.map(({ key, variant }, index) => (
        <fieldset key={key} className="admin-product-fields admin-package">
          <legend>بسته {number(index + 1)}</legend>
          <label>
            نام بسته
            <input
              ref={(input) => {
                if (
                  input &&
                  index === packages.length - 1 &&
                  focusNew.current
                ) {
                  input.focus();
                  focusNew.current = false;
                }
              }}
              name={`${key}-name`}
              required
              minLength={variant ? undefined : 2}
              maxLength={80}
              placeholder="مثلاً بسته ۶ عددی"
              defaultValue={variant?.name}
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
              defaultValue={variant?.sku}
              readOnly={Boolean(variant)}
            />
          </label>
          <label>
            تعداد در بسته
            <input
              type="number"
              name={`${key}-units`}
              min={1}
              max={2147483647}
              required
              defaultValue={variant?.units ?? 1}
              readOnly={Boolean(variant)}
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
              defaultValue={variant?.price_rial}
            />
          </label>
          <label className="check-label">
            <input
              name={`${key}-active`}
              type="checkbox"
              defaultChecked={variant?.active ?? true}
            />
            قابل فروش
          </label>
          {!variant && packages.length > 1 && (
            <button
              type="button"
              className="small-button"
              onClick={() => onRemove(key)}
            >
              <X size={15} aria-hidden="true" /> حذف بسته
            </button>
          )}
        </fieldset>
      ))}
      <button
        type="button"
        className="small-button"
        onClick={() => {
          focusNew.current = true;
          onAdd();
        }}
      >
        <Plus size={16} aria-hidden="true" /> افزودن بسته
      </button>
      <p className="muted">
        برای تعداد جدید، بسته‌ای با کد یکتا اضافه کنید. موجودی بسته‌های جدید را
        در «انبار و موجودی» ثبت کنید.
      </p>
    </fieldset>
  );
}
