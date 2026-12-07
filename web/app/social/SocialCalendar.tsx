"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CalendarPost } from "@/lib/socialAdmin";

// The owner's posts calendar: a month like the iPhone Calendar, the chosen day's posts below,
// and a sheet with the post and its buttons. All times are Batumi (UTC+4).
const TZ = 4 * 3_600_000;
const MONTHS = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];
const MONTHS_OF = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];
const WEEK = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const WEEKDAY = [
  "воскресенье",
  "понедельник",
  "вторник",
  "среда",
  "четверг",
  "пятница",
  "суббота",
];
const PLATFORM: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  instagram_story: "Истории",
  threads: "Threads",
  telegram: "Telegram",
  tiktok: "TikTok",
  youtube: "YouTube",
};
const STATUS: Record<string, string> = {
  draft: "Ждёт решения",
  sent: "Ждёт решения",
  approved: "Принят",
  changes: "Правится",
  published: "Вышел",
  reminded: "Выложить вручную",
  cancelled: "Отменён",
  expired: "Не вышел",
  failed: "Ошибка",
};
const WAITING = ["draft", "sent"];
const HIDDEN = ["cancelled", "expired"];

const LEGEND: [string, string][] = [
  ["draft", "ждёт решения"],
  ["approved", "принят"],
  ["published", "вышел"],
  ["changes", "правится"],
  ["failed", "не вышел"],
];
type Request = { busy: boolean; until: string | null };
const SHORT: Record<string, string> = {
  facebook: "FB",
  instagram: "IG",
  instagram_story: "IS",
  threads: "TH",
  telegram: "TG",
  tiktok: "TT",
  youtube: "YT",
};

// Post pictures are 1080×1350 PNGs (~0.7 MB). Supabase hands out a small WebP of a public file
// (/render/image/), so the list loads kilobytes, not megabytes. Anything else stays as it is.
const sized = (url: string, w: number, h?: number) =>
  url.includes("/storage/v1/object/public/") && /\.(png|jpe?g|webp)$/i.test(url)
    ? `${url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")}?width=${w}${h ? `&height=${h}&resize=cover` : ""}&quality=70`
    : url;

const local = (iso: string) => new Date(new Date(iso).getTime() + TZ);
const dayKey = (iso: string) => local(iso).toISOString().slice(0, 10);
const hhmm = (iso: string) => local(iso).toISOString().slice(11, 16);
const todayKey = () => new Date(Date.now() + TZ).toISOString().slice(0, 10);
const dayTitle = (key: string) => {
  const d = new Date(`${key}T12:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS_OF[d.getUTCMonth()]}, ${WEEKDAY[d.getUTCDay()]}`;
};

// Last day of a month 'YYYY-MM' as 'YYYY-MM-DD'.
const monthEnd = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const addDays = (key: string, n: number) =>
  new Date(new Date(`${key}T12:00:00Z`).getTime() + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

export function SocialCalendar({
  initial,
  initialRequest,
}: {
  initial: CalendarPost[];
  initialRequest: Request;
}) {
  const [posts, setPosts] = useState(initial);
  const [request, setRequest] = useState(initialRequest);
  const [selected, setSelected] = useState(todayKey());
  const [month, setMonth] = useState(() => todayKey().slice(0, 7));
  const [open, setOpen] = useState<CalendarPost | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const visible = useMemo(
    () =>
      showHidden ? posts : posts.filter((p) => !HIDDEN.includes(p.status)),
    [posts, showHidden],
  );
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarPost[]>();
    for (const p of visible) {
      const k = dayKey(p.at);
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return m;
  }, [visible]);
  const lastDay = useMemo(() => {
    const live = posts
      .filter((p) =>
        ["draft", "sent", "approved", "changes"].includes(p.status),
      )
      .map((p) => dayKey(p.at));
    return live.length ? live.sort().at(-1)! : null;
  }, [posts]);

  // The month grid: weeks from Monday, with the neighbouring months' days greyed.
  const cells = useMemo(() => {
    const first = new Date(`${month}-01T12:00:00Z`);
    const shift = (first.getUTCDay() + 6) % 7;
    const start = new Date(first.getTime() - shift * 86_400_000);
    const out: string[] = [];
    for (let i = 0; i < 42; i++)
      out.push(
        new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10),
      );
    return out[35].slice(0, 7) !== month ? out.slice(0, 35) : out;
  }, [month]);

  const moveMonth = (d: number) => {
    const [y, m] = month.split("-").map(Number);
    const n = new Date(Date.UTC(y, m - 1 + d, 1));
    setMonth(n.toISOString().slice(0, 7));
  };
  const goToday = () => {
    setSelected(todayKey());
    setMonth(todayKey().slice(0, 7));
  };

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 2600);
  };

  async function act(body: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/social-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        posts?: CalendarPost[];
        count?: number;
      };
      if (!res.ok) {
        flash(json.error ?? "Не получилось, попробуй ещё раз");
        return false;
      }
      if (json.posts) setPosts(json.posts);
      flash(typeof json.count === "number" ? `${done}: ${json.count}` : done);
      return true;
    } finally {
      setBusy(false);
    }
  }

  // Pulls posts and the request again: what was decided in Telegram shows up here.
  const load = useCallback(async () => {
    const res = await fetch("/api/social-admin", { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as {
      posts?: CalendarPost[];
      request?: Request;
    };
    // Same data as on screen → no re-render (the page asks every minute).
    if (json.posts)
      setPosts((old) =>
        JSON.stringify(old) === JSON.stringify(json.posts) ? old : json.posts!,
      );
    if (json.request)
      setRequest((old) =>
        old.busy === json.request!.busy && old.until === json.request!.until
          ? old
          : json.request!,
      );
    return Boolean(json.posts);
  }, []);

  async function refresh() {
    setBusy(true);
    try {
      if (await load()) flash("Обновлено");
    } finally {
      setBusy(false);
    }
  }

  // By itself: when the page comes back on screen, and every minute while it is open.
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible") load().catch(() => {});
    };
    document.addEventListener("visibilitychange", onShow);
    const timer = setInterval(onShow, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      clearInterval(timer);
    };
  }, [load]);

  async function makePosts(until: string) {
    if (
      !window.confirm(
        `Подготовить посты до ${dayTitle(until)}? Mac делает по неделе за проход (примерно раз в 2 часа), ничего не выйдет без «Принять».`,
      )
    )
      return;
    setBusy(true);
    try {
      const res = await fetch("/api/social-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "requestPosts", until }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        request?: Request;
      };
      if (json.request) setRequest(json.request);
      flash(
        res.ok ? (json.message ?? "Принято") : (json.error ?? "Не получилось"),
      );
    } finally {
      setBusy(false);
    }
  }

  // Swipe left/right over the month to turn it.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) =>
    (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: React.TouchEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy))
      moveMonth(dx < 0 ? 1 : -1);
  };

  const dayPosts = byDay.get(selected) ?? [];
  const waitingToday = dayPosts.filter((p) =>
    WAITING.includes(p.status),
  ).length;
  const [y, m] = month.split("-").map(Number);
  const today = todayKey();
  const waiting = posts.filter(
    (p) => WAITING.includes(p.status) && p.at >= new Date().toISOString(),
  );
  const firstWaiting = waiting.length ? dayKey(waiting[0].at) : null;
  // «Сделать посты»: the shown month has days after the last ready one, and it is not past or too far ahead.
  const end = monthEnd(month);
  const maxDay = addDays(today, 61);
  const target = end > maxDay ? maxDay : end;
  const canMake =
    !request.busy && target >= today && (!lastDay || lastDay < target);

  return (
    <main className="sc">
      <header className="sc-top">
        <div className="sc-nav">
          <button
            className="sc-icon"
            onClick={() => moveMonth(-1)}
            aria-label="Предыдущий месяц"
          >
            ‹
          </button>
          <h1 className="sc-month">
            {MONTHS[m - 1]} <span>{y}</span>
          </h1>
          <button
            className="sc-icon"
            onClick={() => moveMonth(1)}
            aria-label="Следующий месяц"
          >
            ›
          </button>
        </div>
        <div className="sc-tools">
          <button className="sc-link" onClick={goToday}>
            Сегодня
          </button>
          <button
            className="sc-link sc-refresh"
            onClick={refresh}
            disabled={busy}
            aria-label="Обновить"
            title="Обновить"
          >
            ↻
          </button>
        </div>
      </header>

      <div className="sc-summary">
        <p>
          {lastDay ? (
            <>
              Посты готовы до <b>{dayTitle(lastDay)}</b>
            </>
          ) : (
            "Впереди постов нет"
          )}
          {firstWaiting && (
            <>
              {" · "}
              <button
                className="sc-inline"
                onClick={() => {
                  setSelected(firstWaiting);
                  setMonth(firstWaiting.slice(0, 7));
                }}
              >
                ждут решения: {waiting.length}
              </button>
            </>
          )}
        </p>
        {request.busy && (
          <p className="sc-working">
            Mac готовит посты
            {request.until ? ` до ${dayTitle(request.until)}` : " на неделю"}.
            Напишу в Telegram, когда закончит.
          </p>
        )}
        {canMake && (
          <button
            className="sc-btn sc-btn-primary sc-make"
            disabled={busy}
            onClick={() => makePosts(target)}
          >
            Сделать посты до {Number(target.slice(8))}{" "}
            {MONTHS_OF[Number(target.slice(5, 7)) - 1]}
          </button>
        )}
      </div>

      <div className="sc-layout">
        <div className="sc-cal">
          <div
            className="sc-grid"
            role="grid"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {WEEK.map((w) => (
              <div key={w} className="sc-wd">
                {w}
              </div>
            ))}
            {cells.map((k) => {
              const list = byDay.get(k) ?? [];
              const other = k.slice(0, 7) !== month;
              const cls = [
                "sc-day",
                other && "is-other",
                k === today && "is-today",
                lastDay && k > lastDay && k >= today && !other && "is-empty",
                k === selected && "is-sel",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  key={k}
                  className={cls}
                  onClick={() => {
                    setSelected(k);
                    if (other) setMonth(k.slice(0, 7));
                  }}
                >
                  <span className="sc-num">{Number(k.slice(8))}</span>
                  <span className="sc-dots">
                    {list.slice(0, 7).map((p) => (
                      <i key={p.id} className={`sc-dot st-${p.status}`} />
                    ))}
                  </span>
                  <span className="sc-chips">
                    {list.slice(0, 3).map((p) => (
                      <span key={p.id} className={`sc-chip st-${p.status}`}>
                        {hhmm(p.at)} {SHORT[p.platform] ?? p.platform}
                      </span>
                    ))}
                    {list.length > 3 && (
                      <span className="sc-more">ещё {list.length - 3}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="sc-legend">
            {LEGEND.map(([st, label]) => (
              <span key={st}>
                <i className={`sc-dot st-${st}`} /> {label}
              </span>
            ))}
          </div>
        </div>
        <section className="sc-agenda">
          <div className="sc-agenda-head">
            <h2>{dayTitle(selected)}</h2>
            {waitingToday > 0 && (
              <button
                className="sc-btn sc-btn-primary sc-btn-sm"
                disabled={busy}
                onClick={() =>
                  act({ action: "approveDay", day: selected }, "Принято")
                }
              >
                Принять всё ({waitingToday})
              </button>
            )}
          </div>
          {dayPosts.length === 0 && (
            <p className="sc-empty">В этот день постов нет.</p>
          )}
          {dayPosts.map((p) => (
            <button
              key={p.id}
              className={`sc-event pl-${p.platform}`}
              onClick={() => setOpen(p)}
            >
              <span className="sc-time">{hhmm(p.at)}</span>
              <span className="sc-bar" />
              <span className="sc-event-main">
                <span className="sc-event-top">
                  <span className="sc-pl">
                    {PLATFORM[p.platform] ?? p.platform}
                  </span>
                  <span className={`sc-badge st-${p.status}`}>
                    {STATUS[p.status] ?? p.status}
                  </span>
                </span>
                <span className="sc-event-text">
                  {p.body || "(без текста)"}
                </span>
              </span>
              {p.media?.type === "photo" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="sc-thumb"
                  src={sized(p.media.url, 120, 150)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={52}
                  height={65}
                />
              )}
            </button>
          ))}
          <label className="sc-check">
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(e) => setShowHidden(e.target.checked)}
            />{" "}
            Показывать отменённые
          </label>
        </section>
      </div>

      {open && (
        <PostSheet
          key={open.id}
          post={posts.find((x) => x.id === open.id) ?? open}
          busy={busy}
          onClose={() => setOpen(null)}
          onStep={(d) => {
            const list = byDay.get(dayKey(open.at)) ?? [];
            const i = list.findIndex((x) => x.id === open.id);
            const next = list[i + d];
            if (next) setOpen(next);
          }}
          onCopy={async (t) => {
            try {
              await navigator.clipboard.writeText(t);
              flash("Текст скопирован");
            } catch {
              flash("Не получилось скопировать");
            }
          }}
          step={(() => {
            const list = byDay.get(dayKey(open.at)) ?? [];
            const i = list.findIndex((x) => x.id === open.id);
            return {
              prev: i > 0,
              next: i >= 0 && i < list.length - 1,
              pos: `${i + 1} из ${list.length}`,
            };
          })()}
          onAct={async (body, done) => {
            const ok = await act({ ...body, id: open.id }, done);
            if (ok && body.action === "move" && typeof body.at === "string") {
              setSelected(dayKey(body.at));
              setMonth(dayKey(body.at).slice(0, 7));
            }
            return ok;
          }}
        />
      )}
      {toast && <div className="sc-toast">{toast}</div>}
    </main>
  );
}

function PostSheet({
  post,
  busy,
  onClose,
  onAct,
  onStep,
  onCopy,
  step,
}: {
  post: CalendarPost;
  busy: boolean;
  onClose: () => void;
  onAct: (body: Record<string, unknown>, done: string) => Promise<boolean>;
  onStep: (d: number) => void;
  onCopy: (text: string) => void;
  step: { prev: boolean; next: boolean; pos: string };
}) {
  const [mode, setMode] = useState<"view" | "change" | "move">("view");
  const [text, setText] = useState("");
  const [when, setWhen] = useState(() =>
    local(post.at).toISOString().slice(0, 16),
  );
  const [err, setErr] = useState("");
  const can = (a: string) =>
    ({
      approve: WAITING,
      cancel: [...WAITING, "approved", "changes"],
      change: [...WAITING, "approved", "changes"],
      move: [...WAITING, "approved"],
    })[a]!.includes(post.status);

  // Keyboard: Esc closes, ←/→ the neighbouring post of the day (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (mode !== "view") return;
      if (e.key === "ArrowLeft") onStep(-1);
      if (e.key === "ArrowRight") onStep(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onClose, onStep]);

  return (
    <div className="sc-backdrop" onClick={onClose}>
      <div
        className="sc-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Пост #${post.id}`}
      >
        <div className="sc-grab" />
        <div className="sc-sheet-head">
          <div>
            <p className="sc-sheet-title">
              {PLATFORM[post.platform] ?? post.platform} · {hhmm(post.at)}
            </p>
            <p className="sc-sheet-sub">
              {dayTitle(dayKey(post.at))} · #{post.id} ·{" "}
              <span className={`sc-badge st-${post.status}`}>
                {STATUS[post.status] ?? post.status}
              </span>
            </p>
          </div>
          <button className="sc-link" onClick={onClose}>
            Готово
          </button>
        </div>
        {(step.prev || step.next) && (
          <div className="sc-step">
            <button
              className="sc-link"
              disabled={!step.prev}
              onClick={() => onStep(-1)}
            >
              ‹ Пред.
            </button>
            <span>{step.pos}</span>
            <button
              className="sc-link"
              disabled={!step.next}
              onClick={() => onStep(1)}
            >
              След. ›
            </button>
          </div>
        )}

        {post.media &&
          (post.media.type === "photo" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="sc-media"
              src={sized(post.media.url, 900)}
              alt=""
              decoding="async"
            />
          ) : (
            <video
              className="sc-media"
              src={post.media.url}
              controls
              playsInline
              muted
            />
          ))}
        <p className="sc-body">{post.body || "(без текста)"}</p>
        {post.feedback && post.status === "changes" && (
          <p className="sc-note">Просил поменять: {post.feedback}</p>
        )}
        <div className="sc-out">
          {post.body && (
            <button className="sc-link" onClick={() => onCopy(post.body)}>
              Копировать текст
            </button>
          )}
          {post.link && (
            <a
              className="sc-link"
              href={post.link}
              target="_blank"
              rel="noreferrer"
            >
              Открыть пост
            </a>
          )}
        </div>

        {mode === "change" && (
          <div className="sc-form">
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setErr("");
              }}
              placeholder="Текст короче, другая картинка, без хештегов"
              rows={3}
              autoFocus
            />
            {err && <p className="sc-err">{err}</p>}
            <div className="sc-row">
              <button className="sc-btn" onClick={() => setMode("view")}>
                Назад
              </button>
              <button
                className="sc-btn sc-btn-primary"
                disabled={busy}
                onClick={async () => {
                  if (!text.trim()) return setErr("Напиши, что поменять");
                  if (
                    await onAct(
                      { action: "change", text },
                      "Отправлено на правку",
                    )
                  )
                    onClose();
                }}
              >
                Отправить правку
              </button>
            </div>
            <p className="sc-hint">
              Mac перепишет пост и пришлёт новый вариант в Telegram.
            </p>
          </div>
        )}

        {mode === "move" && (
          <div className="sc-form">
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => {
                setWhen(e.target.value);
                setErr("");
              }}
            />
            {err && <p className="sc-err">{err}</p>}
            <div className="sc-row">
              <button className="sc-btn" onClick={() => setMode("view")}>
                Назад
              </button>
              <button
                className="sc-btn sc-btn-primary"
                disabled={busy}
                onClick={async () => {
                  if (!when) return setErr("Выбери дату и время");
                  const at = new Date(`${when}:00+04:00`).toISOString();
                  if (await onAct({ action: "move", at }, "Перенесено"))
                    setMode("view");
                }}
              >
                Перенести
              </button>
            </div>
            <p className="sc-hint">Время по Батуми.</p>
          </div>
        )}

        {mode === "view" && (
          <div className="sc-actions">
            {can("approve") && (
              <button
                className="sc-btn sc-btn-primary"
                disabled={busy}
                onClick={() => onAct({ action: "approve" }, "Принято")}
              >
                Принять
              </button>
            )}
            {can("change") && (
              <button
                className="sc-btn"
                disabled={busy}
                onClick={() => setMode("change")}
              >
                Изменить
              </button>
            )}
            {can("move") && (
              <button
                className="sc-btn"
                disabled={busy}
                onClick={() => setMode("move")}
              >
                Перенести
              </button>
            )}
            {can("cancel") && (
              <button
                className="sc-btn sc-btn-danger"
                disabled={busy}
                onClick={async () => {
                  if (
                    !window.confirm(`Отменить пост #${post.id}? Он не выйдет.`)
                  )
                    return;
                  await onAct({ action: "cancel" }, "Отменён");
                }}
              >
                Отменить
              </button>
            )}
            {!can("approve") && !can("change") && !can("cancel") && (
              <p className="sc-hint">Этот пост уже решён, менять нечего.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
