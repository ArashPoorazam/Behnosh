"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Inbox, Search } from "lucide-react";
import { api, errorMessage, unwrap } from "@/lib/api";
import type { components } from "@/lib/api-schema";
import { date, number } from "@/lib/money";
import { SupportChat } from "../support/support-chat";

type Conversation = components["schemas"]["SupportConversation"];
const pageSize = 20;

export function SupportInbox({ refreshKey }: { refreshKey: number }) {
  const [conversations, setConversations] = useState<Conversation[]>();
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [unread, setUnread] = useState(false);
  const [offset, setOffset] = useState(0);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const refresh = useCallback(() => setVersion((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    async function load() {
      if (pending || signal.aborted || document.visibilityState === "hidden")
        return;
      pending = true;
      try {
        const items = unwrap(
          await api.GET("/api/v1/staff/support", {
            params: {
              query: { q: query || undefined, unread, limit: pageSize, offset },
            },
            signal,
          }),
        );
        if (signal.aborted) return;
        if (offset > 0 && !items.length)
          setOffset((n) => Math.max(0, n - pageSize));
        setConversations(items);
        setError("");
      } catch (e) {
        if (!signal.aborted) setError(errorMessage(e));
      } finally {
        pending = false;
      }
    }
    void load();
    const timer = window.setInterval(load, 5000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [offset, query, unread, version, refreshKey]);

  function selectOffset(value: number) {
    setConversations(undefined);
    setOffset(value);
  }

  return (
    <section
      className="support-inbox"
      aria-label="گفتگوهای مشتریان"
      data-thread-open={Boolean(selected)}
    >
      <div className="support-inbox-list">
        <form
          className="support-search"
          onSubmit={(event) => {
            event.preventDefault();
            if (query === search.trim()) return;
            selectOffset(0);
            setQuery(search.trim());
          }}
        >
          <input
            aria-label="جستجوی گفتگوها"
            placeholder="شناسه یا آخرین پیام"
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit" className="icon-button" aria-label="جستجو">
            <Search size={18} aria-hidden="true" />
          </button>
        </form>
        <div className="support-filters" aria-label="فیلتر گفتگوها">
          {([false, true] as const).map((value) => (
            <button
              type="button"
              className="small-button"
              key={String(value)}
              aria-pressed={unread === value}
              onClick={() => {
                if (value === unread) return;
                selectOffset(0);
                setUnread(value);
              }}
            >
              {value ? "خوانده‌نشده" : "همه گفتگوها"}
            </button>
          ))}
        </div>
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {!conversations && !error && (
          <p className="muted" role="status">
            در حال دریافت گفتگوها…
          </p>
        )}
        {conversations?.length === 0 && (
          <div className="support-no-results" role="status">
            <p>
              {query
                ? "گفتگویی پیدا نشد"
                : unread
                  ? "پیام خوانده‌نشده‌ای ندارید"
                  : "هنوز پیامی دریافت نکرده‌اید"}
            </p>
            {(query || unread) && (
              <button
                className="small-button"
                type="button"
                onClick={() => {
                  setSearch("");
                  setQuery("");
                  setUnread(false);
                  selectOffset(0);
                }}
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>
        )}
        <ul className="support-threads">
          {conversations?.map((thread) => (
            <li key={thread.id}>
              <button
                type="button"
                aria-current={thread.id === selected ? "true" : undefined}
                onClick={() => setSelected(thread.id)}
              >
                <span>
                  <strong>
                    مشتری <bdi>{thread.id.slice(0, 8)}</bdi>
                  </strong>
                  {thread.unread && (
                    <span className="support-unread">جدید</span>
                  )}
                </span>
                <span className="support-preview" dir="auto">
                  {thread.preview || "تصویر پیوست"}
                </span>
                <time dateTime={thread.updated_at}>
                  {date(thread.updated_at)}
                </time>
              </button>
            </li>
          ))}
        </ul>
        {(offset > 0 || conversations?.length === pageSize) && (
          <div className="pagination">
            <button
              disabled={offset === 0}
              onClick={() => selectOffset(offset - pageSize)}
            >
              قبلی
            </button>
            <span>{number(offset / pageSize + 1)}</span>
            <button
              disabled={conversations?.length !== pageSize}
              onClick={() => selectOffset(offset + pageSize)}
            >
              بعدی
            </button>
          </div>
        )}
      </div>
      <div className="support-inbox-thread">
        {selected ? (
          <>
            <header>
              <button
                className="icon-button"
                type="button"
                aria-label="بازگشت به گفتگوها"
                onClick={() => setSelected("")}
              >
                <ArrowRight size={20} aria-hidden="true" />
              </button>
              <h3>
                گفتگو با مشتری <bdi>{selected.slice(0, 8)}</bdi>
              </h3>
            </header>
            <SupportChat
              key={selected}
              conversationId={selected}
              onRead={refresh}
            />
          </>
        ) : (
          <div className="support-empty">
            <Inbox size={29} aria-hidden="true" />
            <p>
              {conversations?.length === 0
                ? "پیام‌های جدید مشتریان اینجا نمایش داده می‌شوند"
                : "برای خواندن پیام‌ها و پاسخ دادن، یک گفتگو را انتخاب کنید"}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
