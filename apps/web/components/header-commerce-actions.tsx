import Link from "next/link";
import { useId, type MouseEventHandler } from "react";
import { ShoppingBag, UserRound } from "lucide-react";
import { number } from "@/lib/money";

export function HeaderCommerceActions({
  cartCount,
  onOpenCart,
  underline = false,
}: {
  cartCount: number;
  onOpenCart: MouseEventHandler<HTMLButtonElement>;
  underline?: boolean;
}) {
  const statusId = useId();
  const iconClass = underline
    ? "catalog-header-icon header-underline"
    : "catalog-header-icon";

  return (
    <div className="catalog-header-actions">
      <Link
        href="/orders"
        className={iconClass}
        aria-label="حساب کاربری و سفارش‌های من"
        title="حساب کاربری و سفارش‌های من"
      >
        <UserRound size={20} aria-hidden="true" />
      </Link>
      <button
        type="button"
        className={iconClass}
        onClick={onOpenCart}
        aria-label="باز کردن سبد خرید"
        aria-describedby={statusId}
        aria-haspopup="dialog"
        title="سبد خرید"
      >
        <ShoppingBag size={22} aria-hidden="true" />
        {cartCount > 0 && (
          <b className="catalog-cart-badge" aria-hidden="true">
            {number(cartCount)}
          </b>
        )}
      </button>
      <span id={statusId} className="sr-only" role="status">
        {cartCount > 0
          ? `${number(cartCount)} کالا در سبد خرید`
          : "سبد خرید خالی است"}
      </span>
    </div>
  );
}
