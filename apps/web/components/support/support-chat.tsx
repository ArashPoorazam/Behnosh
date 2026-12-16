"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { api, errorMessage, unwrap } from "@/lib/api";
import type { components } from "@/lib/api-schema";
import { date } from "@/lib/money";
import styles from "./support.module.css";

type Message = components["schemas"]["SupportMessage"];
const batchSize = 50;
const time = new Intl.DateTimeFormat("fa-IR", { timeStyle: "short" });

function getMessages(
  id: string | undefined,
  query: { before?: number; after?: number },
  signal?: AbortSignal,
) {
  return id
    ? api
        .GET("/api/v1/staff/support/{id}/messages", {
          params: { path: { id }, query },
          signal,
        })
        .then(unwrap)
    : api
        .GET("/api/v1/support/messages", { params: { query }, signal })
        .then(unwrap);
}

function mergeMessages(current: Message[], incoming: Message[]) {
  if (!incoming.length) return current;
  const messages = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) messages.set(message.id, message);
  return [...messages.values()].sort((a, b) => a.id - b.id);
}

export function SupportChat({
  conversationId,
  active = true,
  onRead,
}: {
  conversationId?: string;
  active?: boolean;
  onRead?: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [image, setImage] = useState<File>();
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [retry, setRetry] = useState(0);
  const key = useRef("");
  const pendingSend = useRef(false);
  const fetchedThrough = useRef(0);
  const readTarget = useRef(0);
  const markedRead = useRef(0);
  const log = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const previousHeight = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    async function refresh() {
      if (pending || signal.aborted || document.visibilityState === "hidden")
        return;
      pending = true;
      try {
        const after = fetchedThrough.current;
        const batch = await getMessages(
          conversationId,
          after ? { after } : {},
          signal,
        );
        if (signal.aborted) return;
        if (!after) setHasOlder(batch.length === batchSize);
        if (batch.length) fetchedThrough.current = batch[batch.length - 1].id;
        setMessages((current) => mergeMessages(current, batch));
        setInitialized(true);
        if (conversationId && document.visibilityState === "visible") {
          const latestIncoming = batch.findLast((message) => !message.staff);
          if (latestIncoming) readTarget.current = latestIncoming.id;
          const target = readTarget.current;
          if (target > markedRead.current) {
            unwrap(
              await api.POST("/api/v1/staff/support/{id}/read", {
                params: { path: { id: conversationId } },
                body: { message_id: target },
                signal,
              }),
            );
            if (signal.aborted) return;
            markedRead.current = target;
            onRead?.();
          }
        }
        setError("");
      } catch (e) {
        if (!signal.aborted) setError(errorMessage(e));
      } finally {
        pending = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 4000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [active, conversationId, onRead, retry]);

  useLayoutEffect(() => {
    const element = log.current;
    if (!element || !active) return;
    if (previousHeight.current !== null) {
      element.scrollTop += element.scrollHeight - previousHeight.current;
      previousHeight.current = null;
    } else if (nearBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [active, messages]);

  async function loadOlder() {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const result = await getMessages(conversationId, {
        before: messages[0].id,
      });
      if (result.length && log.current)
        previousHeight.current = log.current.scrollHeight;
      setMessages((current) => mergeMessages(current, result));
      setHasOlder(result.length === batchSize);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingOlder(false);
    }
  }

  async function send() {
    if (pendingSend.current || (!body.trim() && !image)) return;
    pendingSend.current = true;
    setSending(true);
    setSendError("");
    try {
      key.current ||= crypto.randomUUID();
      const payload = { body, request_key: key.current };
      const form = new FormData();
      form.set("body", body);
      form.set("request_key", key.current);
      if (image) form.set("image", image);
      const request = { body: payload, bodySerializer: () => form };
      const result = unwrap(
        conversationId
          ? await api.POST("/api/v1/staff/support/{id}/messages", {
              ...request,
              params: { path: { id: conversationId } },
            })
          : await api.POST("/api/v1/support/messages", request),
      );
      nearBottom.current = true;
      setMessages((current) => mergeMessages(current, [result]));
      setBody("");
      setImage(undefined);
      key.current = "";
    } catch (e) {
      setSendError(errorMessage(e));
    } finally {
      pendingSend.current = false;
      setSending(false);
    }
  }

  const prefix = conversationId
    ? `/api/v1/staff/support/${conversationId}/messages`
    : "/api/v1/support/messages";
  return (
    <div className={styles.chat}>
      <div
        className={styles.log}
        ref={log}
        role="log"
        aria-label="پیام‌های گفتگو"
        tabIndex={0}
        onScroll={(event) => {
          const element = event.currentTarget;
          nearBottom.current =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            60;
        }}
      >
        {hasOlder && (
          <button
            type="button"
            className={styles.older}
            onClick={() => void loadOlder()}
            disabled={loadingOlder}
          >
            {loadingOlder ? "در حال دریافت…" : "پیام‌های قبلی"}
          </button>
        )}
        {!initialized && !error && <p role="status">در حال دریافت گفتگو…</p>}
        {!conversationId && initialized && (
          <div className={styles.welcome}>
            <strong>سلام، خوش آمدید!</strong>
            <p>
              دربارهٔ محصولات یا سفارش‌تان سؤالی دارید؟ همین‌جا برایمان بنویسید.
            </p>
          </div>
        )}
        {messages.map((message) => {
          const outgoing = message.staff === Boolean(conversationId);
          const src = `${prefix}/${message.id}/image`;
          return (
            <article
              key={message.id}
              className={`${styles.message} ${outgoing ? styles.outgoing : ""}`}
            >
              <span className={styles.sender}>
                {outgoing ? "شما" : message.staff ? "پشتیبانی بهنوش" : "مشتری"}
              </span>
              {message.body && <p dir="auto">{message.body}</p>}
              {message.has_image && (
                <a
                  className={styles.image}
                  href={src}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="باز کردن تصویر پیام"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- Private images require the browser session cookie. */}
                  <img
                    src={src}
                    alt="تصویر پیوست"
                    onLoad={() => {
                      if (nearBottom.current && log.current)
                        log.current.scrollTop = log.current.scrollHeight;
                    }}
                  />
                </a>
              )}
              <time
                dateTime={message.created_at}
                title={date(message.created_at)}
              >
                {time.format(new Date(message.created_at))}
              </time>
            </article>
          );
        })}
      </div>
      {error && (
        <div className={styles.error} role="alert">
          {error}
          <button
            className="text-button"
            onClick={() => setRetry((n) => n + 1)}
          >
            تلاش دوباره
          </button>
        </div>
      )}
      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {sendError && (
          <p className={styles.error} role="alert">
            {sendError}
          </p>
        )}
        {image && (
          <div className={styles.attachment}>
            <bdi>{image.name}</bdi>
            <button
              type="button"
              aria-label="حذف تصویر"
              disabled={sending}
              onClick={() => {
                setImage(undefined);
                key.current = "";
              }}
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className={styles.composeRow}>
          <label className={styles.attach} title="افزودن تصویر">
            <ImagePlus size={21} aria-hidden="true" />
            <input
              type="file"
              aria-label="افزودن تصویر"
              accept="image/jpeg,image/png,image/webp"
              disabled={sending}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (
                  file.size > 2 * 1024 * 1024 ||
                  !["image/jpeg", "image/png", "image/webp"].includes(file.type)
                ) {
                  setSendError(
                    "تصویر باید JPEG، PNG یا WebP و حداکثر ۲ مگابایت باشد.",
                  );
                  return;
                }
                setImage(file);
                key.current = "";
                setSendError("");
              }}
            />
          </label>
          <textarea
            dir="rtl"
            rows={2}
            maxLength={2000}
            aria-label="متن پیام"
            placeholder={
              conversationId ? "پاسخ خود را بنویسید…" : "پیام خود را بنویسید…"
            }
            value={body}
            readOnly={sending}
            onChange={(event) => {
              setBody(event.target.value);
              key.current = "";
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <button
            type="submit"
            className={styles.send}
            aria-label="ارسال پیام"
            disabled={sending || (!body.trim() && !image)}
          >
            <Send size={20} aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
