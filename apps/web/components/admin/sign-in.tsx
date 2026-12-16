import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { Session } from "@/lib/api";
import { BrandMark } from "../brand-shell";

export function SignIn({
  staffWorkspace,
  staff,
  loading,
  busy,
  error,
  authenticate,
}: {
  staffWorkspace: boolean;
  staff: Session["staff"];
  loading: boolean;
  busy: boolean;
  error: string;
  authenticate: (credentials?: {
    username: string;
    password: string;
  }) => Promise<void>;
}) {
  const [revealed, setRevealed] = useState(false);
  const Toggle = revealed ? EyeOff : Eye;
  return (
    <main id="main" className="admin-shell workspace-signin" tabIndex={-1}>
      <div className="signin-side">
        <div className="signin-top">
          <Link href="/" className="workspace-brand" aria-label="بهنوش، خانه">
            <BrandMark />
            بهنوش ایران
          </Link>
          <Link href="/products" className="workspace-signin-store">
            <ArrowRight size={18} aria-hidden="true" />
            بازگشت به فروشگاه
          </Link>
        </div>
        <div className="signin-content">
          {error && (
            <div role="alert" className="error-message">
              {error}
            </div>
          )}
          {loading ? (
            <p className="loading" role="status">
              در حال بررسی دسترسی…
            </p>
          ) : staff ? (
            <section className="admin-form login-form">
              <h1>حساب کارکنان</h1>
              <p>
                با حساب <bdi>{staff.username}</bdi> وارد شده‌اید.
              </p>
              <Link href="/staff" className="button dark">
                ورود به فضای کار کارکنان{" "}
                <ArrowLeft size={18} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() => void authenticate()}
              >
                <LogOut size={18} aria-hidden="true" />
                خروج
              </button>
            </section>
          ) : (
            <form
              className="admin-form login-form"
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                setRevealed(false);
                void authenticate({
                  username: String(values.get("username")),
                  password: String(values.get("password")),
                });
              }}
            >
              <div>
                <h1>{staffWorkspace ? "ورود کارکنان" : "ورود مدیر"}</h1>
                <p className="muted">
                  {staffWorkspace
                    ? "برای ورود به فضای کار، اطلاعات حساب خود را وارد کنید."
                    : "برای مدیریت فروشگاه، اطلاعات حساب خود را وارد کنید."}
                </p>
              </div>
              <nav className="signin-roles" aria-label="نوع حساب">
                <Link
                  href="/admin"
                  aria-label="ورود مدیر"
                  aria-current={!staffWorkspace ? "page" : undefined}
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                  مدیر
                </Link>
                <Link
                  href="/staff"
                  aria-label="ورود کارکنان"
                  aria-current={staffWorkspace ? "page" : undefined}
                >
                  <UsersRound size={18} aria-hidden="true" />
                  کارکنان
                </Link>
              </nav>
              <div className="signin-field">
                <label htmlFor="login-name">نام کاربری</label>
                <div>
                  <UserRound size={18} aria-hidden="true" />
                  <input
                    id="login-name"
                    name="username"
                    dir="ltr"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={80}
                  />
                </div>
              </div>
              <div className="signin-field">
                <label htmlFor="login-password">گذرواژه</label>
                <div>
                  <LockKeyhole size={18} aria-hidden="true" />
                  <input
                    id="login-password"
                    name="password"
                    dir="ltr"
                    type={revealed ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    maxLength={72}
                  />
                  <button
                    type="button"
                    aria-label={
                      revealed ? "پنهان کردن گذرواژه" : "نمایش گذرواژه"
                    }
                    onClick={() => setRevealed(!revealed)}
                  >
                    <Toggle size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <button className="button dark" disabled={busy}>
                {busy
                  ? "در حال بررسی…"
                  : staffWorkspace
                    ? "ورود به فضای کار"
                    : "ورود به مدیریت"}
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
            </form>
          )}
        </div>
        <small className="signin-credit">© شرکت بهنوش ایران</small>
      </div>
      <div className="signin-art">
        <img
          alt=""
          src="/assets/brand/warehouse-valley-v1.webp"
          width={1122}
          height={1402}
          fetchPriority="high"
        />
      </div>
    </main>
  );
}
