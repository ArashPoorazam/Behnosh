"use client";

import { useState } from "react";
import { api, errorMessage, unwrap } from "@/lib/api";
import type { components } from "@/lib/api-schema";

type Account = components["schemas"]["StaffAccount"];
type Permission = Account["permissions"][number];
const permissionNames: Record<Permission, string> = {
  inventory: "انبار و موجودی",
  orders: "سفارش‌ها",
  catalog: "محصولات و قیمت",
  support: "پشتیبانی مشتریان",
};

export function StaffPanel({
  accounts,
  onSave,
}: {
  accounts: Account[];
  onSave: (operation: () => Promise<void>) => Promise<void>;
}) {
  const [editing, setEditing] = useState<string>();
  const account = accounts.find((member) => member.id === editing);

  return (
    <>
      <section className="panel" aria-label="حساب‌های کارکنان">
        <div className="panel-title">
          <button
            type="button"
            className="button dark"
            onClick={() => setEditing("new")}
          >
            افزودن کارمند
          </button>
        </div>
        {accounts.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>نام</th>
                  <th>دسترسی‌ها</th>
                  <th>وضعیت</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((member) => (
                  <tr key={member.id}>
                    <td>
                      {member.name}
                      <small>
                        <bdi>{member.username}</bdi>
                      </small>
                    </td>
                    <td>
                      {member.permissions
                        .map((permission) => permissionNames[permission])
                        .join("، ") || "بدون دسترسی"}
                    </td>
                    <td>{member.active ? "فعال" : "غیرفعال"}</td>
                    <td>
                      <button
                        type="button"
                        className="small-button"
                        onClick={() => setEditing(member.id)}
                      >
                        ویرایش حساب
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">در این صفحه حسابی برای نمایش وجود ندارد.</p>
        )}
      </section>
      {(editing === "new" || account) && (
        <StaffEditor
          key={editing}
          account={account}
          onSave={onSave}
          close={() => setEditing(undefined)}
        />
      )}
    </>
  );
}

function StaffEditor({
  account,
  onSave,
  close,
}: {
  account?: Account;
  onSave: (operation: () => Promise<void>) => Promise<void>;
  close: () => void;
}) {
  const [name, setName] = useState(account?.name || "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [permissions, setPermissions] = useState<Permission[]>(
    account?.permissions || [],
  );
  const [active, setActive] = useState(account?.active ?? true);

  return (
    <form
      className="panel admin-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(async () => {
          if (account) {
            unwrap(
              await api.PATCH("/api/v1/admin/staff/{id}", {
                params: { path: { id: account.id } },
                body: {
                  name,
                  permissions,
                  active,
                  password: password || undefined,
                },
              }),
            );
          } else {
            unwrap(
              await api.POST("/api/v1/admin/staff", {
                body: { username, name, permissions, password },
              }),
            );
          }
          close();
        });
      }}
    >
      <h2>{account ? `ویرایش حساب ${account.name}` : "حساب کارمند جدید"}</h2>
      <label>
        نام نمایشی
        <input
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {!account && (
        <label>
          نام کاربری
          <input
            dir="ltr"
            required
            minLength={3}
            maxLength={80}
            pattern="[A-Za-z0-9._\\-]+"
            autoComplete="off"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
      )}
      <label>
        {account ? "گذرواژه جدید (اختیاری)" : "گذرواژه اولیه"}
        <input
          type="password"
          dir="ltr"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required={!account}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <small>حداقل ۱۲ نویسه</small>
      </label>
      <fieldset className="staff-permissions">
        <legend>دسترسی‌های فضای کار</legend>
        {(Object.keys(permissionNames) as Permission[]).map((permission) => (
          <label key={permission} className="check-label">
            <input
              type="checkbox"
              checked={permissions.includes(permission)}
              onChange={(event) => {
                const enabled = event.target.checked;
                setPermissions((current) =>
                  enabled
                    ? [...current, permission]
                    : current.filter((value) => value !== permission),
                );
              }}
            />
            {permissionNames[permission]}
          </label>
        ))}
      </fieldset>
      {account && (
        <label className="check-label">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />{" "}
          حساب فعال
        </label>
      )}
      <div className="form-actions">
        <button className="button dark">
          {account ? "ذخیره حساب" : "ایجاد حساب"}
        </button>
        <button type="button" className="text-button" onClick={close}>
          انصراف
        </button>
      </div>
    </form>
  );
}

export function StaffPassword() {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setNotice("");
    setError("");
    if (password !== confirmation) {
      setError("تکرار گذرواژه با گذرواژه جدید یکسان نیست.");
      return;
    }
    setBusy(true);
    try {
      unwrap(
        await api.POST("/api/v1/staff/password", {
          body: { current, password },
        }),
      );
      setCurrent("");
      setPassword("");
      setConfirmation("");
      setNotice("گذرواژه تغییر کرد.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="panel admin-form account-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2>تغییر گذرواژه</h2>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      <label>
        گذرواژه فعلی
        <input
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </label>
      <label>
        گذرواژه جدید
        <input
          type="password"
          dir="ltr"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={72}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label>
        تکرار گذرواژه جدید
        <input
          type="password"
          dir="ltr"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={72}
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </label>
      <button className="button dark" disabled={busy}>
        ذخیره گذرواژه
      </button>
    </form>
  );
}
