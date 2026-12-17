import Transfer from "./Transfer";
import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Database,
  ArrowRight,
  ArrowLeft,
  Volume2,
  Highlighter,
  Check,
  Minus,
  Plus,
  X,
  Bookmark,
  MousePointer2,
  NotebookPen,
  BookMarked,
  Languages,
  Feather,
} from "lucide-react";
import {
  library,
  covers,
  count,
  initial,
  read,
  save,
  translate,
  type Sentence,
  lookup,
  term,
  type State,
  type Session,
  type Term,
  type Paragraph,
  type Article,
} from "./data";
import s from "./paper.module.css";

function App() {
  const [state, set] = useState<State>(),
    current = useRef(initial);
  const [error, fail] = useState(false),
    [filter, choose] = useState("全部");
  const [page, route] = useState(location.hash.slice(1));
  const failed = () => fail(true);
  useEffect(() => {
    read()
      .then((v) => {
        current.current = v ?? initial;
        set(current.current);
      })
      .catch(() => {
        failed();
        set(initial);
      });
    const change = () => route(location.hash.slice(1));
    window.addEventListener("hashchange", change);
    history.scrollRestoration = "manual";
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const update = (
    patch: Partial<State>,
    event?: Parameters<typeof save>[1],
  ) => {
    const next = { ...current.current, ...patch };
    current.current = next;
    set(next);
    save(next, event).catch(failed);
  };
  const patchSession = (
    id: string,
    patch: Partial<Session>,
    event?: Parameters<typeof save>[1],
  ) => {
    const sessions = current.current.sessions;
    update(
      { sessions: { ...sessions, [id]: { ...sessions[id], ...patch } } },
      event,
    );
  };
  const active =
    state && Object.hasOwn(state.sessions, page)
      ? state.sessions[page]
      : undefined;
  useLayoutEffect(() => {
    if (!active) window.scrollTo(0, 0);
  }, [!!active]);
  if (!state) return <div className={s.loading}>正在開啟圖書館…</div>;
  const sessions = Object.values(state.sessions),
    done = sessions.filter((x) => x.done);
  const start = (article: Article) => {
    if (!state.sessions[article.id])
      patchSession(article.id, {
        id: crypto.randomUUID(),
        article,
        started: Date.now(),
        position: 0,
        marks: [],
      });
    location.hash = article.id;
    route(article.id);
  };
  return (
    <>
      <header>
        <div className={s.wrap}>
          <a className={s.logo} href="#library">
            <BookOpen size={30} strokeWidth={1.75} />
            個人英文閱讀實驗室
          </a>
          <span className={error ? s.error : s.storage}>
            <Database size={15} />
            {error ? "無法保存，請檢查瀏覽器設定" : "自動儲存於此瀏覽器"}
          </span>
        </div>
      </header>
      {active ? (
        <Reader
          key={active.id}
          session={active}
          size={state.size}
          resize={(size) => update({ size })}
          patch={(obj, e) => patchSession(page, obj, e)}
          failed={failed}
        />
      ) : (
        <main className={s.wrap}>
          <section className={s.top}>
            <h1>文章圖書館</h1>
            <div className={s.stats}>
              <span>
                <BookMarked />
                已讀 <b>{done.length}</b> 篇
              </span>
              <span>
                <Feather />
                已讀 <b>{done.reduce((n, x) => n + count(x.article), 0)}</b> 字
              </span>
              <span>
                <NotebookPen />
                已收錄{" "}
                <b>
                  {
                    new Set(
                      sessions.flatMap((x) =>
                        (x.collected ?? x.marks).map((m) => m.vocabularyId),
                      ),
                    ).size
                  }
                </b>{" "}
                詞
              </span>
            </div>
          </section>
          <nav>
            {["全部", ...new Set(library.map((a) => a.category))].map((c) => (
              <button
                key={c}
                aria-pressed={filter === c}
                onClick={() => choose(c)}
              >
                {c}
              </button>
            ))}
            <small>
              共{" "}
              {
                library.filter(
                  (a) => filter === "全部" || filter === a.category,
                ).length
              }{" "}
              篇
            </small>
          </nav>
          <section className={s.grid}>
            {library
              .filter((a) => filter === "全部" || filter === a.category)
              .map((a) => {
                const x = state.sessions[a.id];
                return (
                  <button
                    className={s.entry}
                    key={a.id}
                    onClick={() => start(a)}
                  >
                    <div className={s.cover}>
                      <img src={covers[a.id]} alt="" />
                    </div>
                    <div className={s.meta}>
                      <strong>{a.level}</strong>
                      {a.category}
                      <i />
                      {count(a)} 字
                      <small>
                        {x?.done ? (
                          <>
                            <Check size={14} />
                            已讀 1 次
                          </>
                        ) : x ? (
                          <>
                            <Bookmark size={14} />
                            閱讀中
                          </>
                        ) : (
                          "未讀"
                        )}
                      </small>
                    </div>
                    <div className={s.title} lang="en">
                      {a.title}
                    </div>
                    <div className={s.zh}>{a.titleZh}</div>
                    <div className={s.go}>
                      {x?.done ? "查看文章" : x ? "繼續閱讀" : "開始閱讀"}{" "}
                      <ArrowRight size={17} />
                    </div>
                  </button>
                );
              })}
          </section>
          <Transfer />
          <aside>
            <MousePointer2 size={17} />
            <span className={s.desktop}>
              停留在句子上看翻譯，點選單字查詞，拖曳選取片語即可收錄。
            </span>
            <span className={s.touch}>
              點句尾圖示看翻譯，輕觸單字查詞，長按選取片語。
            </span>
          </aside>
        </main>
      )}
    </>
  );
}

type Props = {
  session: Session;
  size: number;
  resize: (n: number) => void;
  patch: (p: Partial<Session>, e?: Parameters<typeof save>[1]) => void;
  failed: () => void;
};
type Popup = { value: Term; rect: DOMRect; phrase?: Term; selection?: boolean };
function Reader({ session, size, resize, patch, failed }: Props) {
  const { article: a, marks } = session;
  const [pop, show] = useState<Popup>(),
    [speech, warn] = useState("");

  const panel = useRef<HTMLDivElement>(null),
    tip = useRef<HTMLDivElement>(null);
  const latest = useRef(patch);
  latest.current = patch;
  const [hover, setHover] = useState<{ line: Sentence; el: HTMLElement }>();
  const [expanded, expand] = useState<string[]>([]);
  const timer = useRef(0),
    settle = useRef(0),
    held = useRef(false),
    selected = useRef(false),
    moving = useRef(false);
  const drag = useRef([0, 0]),
    scrolling = useRef(0);
  const mobile = () =>
    matchMedia("(max-width:760px), (hover:none), (pointer:coarse)").matches;
  const leaveTimer = useRef(0);
  function clear() {
    clearTimeout(leaveTimer.current);
    clearTimeout(timer.current);
    setHover(undefined);
  }
  function close() {
    clear();
    clearTimeout(settle.current);
    show(undefined);
    warn("");
  }
  function dismiss() {
    close();
    window.getSelection()?.removeAllRanges();
  }
  function open(value: Term, rect: DOMRect, selection = false, phrase?: Term) {
    clear();
    warn("");
    if (pop?.value.key !== value.key) lookup(session.id, value).catch(failed);
    show({ value, rect, selection, phrase });
  }
  function enter(line: Sentence, el: HTMLElement) {
    clearTimeout(leaveTimer.current);
    if (hover?.line.id === line.id) return;
    if (
      !line.translation ||
      mobile() ||
      pop ||
      held.current ||
      !window.getSelection()?.isCollapsed
    )
      return;
    clear();
    timer.current = window.setTimeout(() => {
      if (
        held.current ||
        !window.getSelection()?.isCollapsed ||
        !el.matches(":hover")
      )
        return;
      setHover({ line, el });
      translate(session, line.id).catch(failed);
    }, 600);
  }
  function flip(line: Sentence) {
    dismiss();
    if (expanded.includes(line.id))
      expand(expanded.filter((id) => id !== line.id));
    else {
      expand([...expanded, line.id]);
      translate(session, line.id).catch(failed);
    }
  }
  useLayoutEffect(() => {
    if (!tip.current || !hover) return;
    const r = hover.el.getBoundingClientRect(),
      box = tip.current;
    if (innerWidth < 1190 && r.top < 105) {
      box.style.fontSize = "15px";
      box.style.lineHeight = "1.5";
      box.style.paddingBlock = "7px";
    }
    const gap = r.top - box.offsetHeight - 8;
    const gutter = (innerWidth - 700) / 2;
    if (gap < 60 && gutter >= 245) {
      box.style.width = Math.min(gutter - 28, 330) + "px";
      box.style.left = innerWidth / 2 + 365 + "px";
      box.style.top =
        Math.max(8, Math.min(innerHeight - box.offsetHeight - 10, r.top)) +
        "px";
    } else {
      box.style.left = (innerWidth - box.offsetWidth) / 2 + "px";
      box.style.top = Math.max(0, gap) + "px";
    }
  }, [hover]);
  const selectionHandler = useRef(() => {});
  selectionHandler.current = select;
  function position() {
    const top = window.scrollY;
    const first = Array.from(
      document.querySelectorAll<HTMLElement>("[data-start]"),
    ).find((el) => el.getBoundingClientRect().top >= 65);
    latest.current({
      position: top,
      anchor:
        first && top > 0
          ? {
              pid: first.dataset.pid!,
              start: Number(first.dataset.start),
              top: first.getBoundingClientRect().top,
            }
          : undefined,
    });
  }
  useLayoutEffect(() => {
    const anchor = session.anchor;
    const el =
      anchor &&
      document.querySelector<HTMLElement>(
        '[data-pid="' + anchor.pid + '"][data-start="' + anchor.start + '"]',
      );
    window.scrollTo(
      0,
      el && anchor
        ? window.scrollY + el.getBoundingClientRect().top - anchor.top
        : session.position,
    );
    let last = window.scrollY,
      frame = 0;
    function scroll() {
      if (last === window.scrollY) return;
      last = window.scrollY;
      scrolling.current = performance.now();
      close();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
    }
    function up() {
      held.current = false;
    }
    function changed() {
      if (!mobile()) return;
      clearTimeout(settle.current);
      if (!window.getSelection()?.isCollapsed) {
        clear();
        settle.current = window.setTimeout(
          () => selectionHandler.current(),
          370,
        );
      }
    }
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    document.addEventListener("selectionchange", changed);
    window.addEventListener("scroll", scroll);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    return () => {
      clearTimeout(leaveTimer.current);
      clearTimeout(timer.current);
      clearTimeout(settle.current);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.removeEventListener("selectionchange", changed);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", key);
      window.speechSynthesis?.cancel();
    };
  }, []);
  useLayoutEffect(() => {
    if (!pop || !panel.current || mobile()) return;
    const el = panel.current,
      r = pop.rect;
    el.style.left =
      Math.max(
        10,
        Math.min(
          innerWidth - el.offsetWidth - 10,
          (r.left + r.right - el.offsetWidth) / 2,
        ),
      ) + "px";
    el.style.top =
      Math.max(
        6,
        r.top - el.offsetHeight > 70
          ? r.top - el.offsetHeight - 5
          : Math.min(innerHeight - el.offsetHeight - 6, r.bottom + 5),
      ) + "px";
  }, [pop, speech, marks]);
  function word(p: Paragraph, start: number, end: number, el: HTMLElement) {
    const index = a.paragraphs.indexOf(p),
      base = a.paragraphs
        .slice(0, index)
        .reduce((n, x) => n + x.text.length + 2, 0);
    const match = marks.find(
      (m, i) =>
        spans[i][0] <= base + start &&
        spans[i][1] >= base + end &&
        m.end - m.start > end - start,
    );
    const ph = p.occurrences.find(
      (o) => o.word.includes(" ") && o.start <= start && o.end >= end,
    );
    open(
      term(p, start, end),
      el.getBoundingClientRect(),
      false,
      match ?? (ph && term(p, ph.start, ph.end)),
    );
  }
  function select() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const parts = Array.from(
      document.querySelectorAll<HTMLElement>("[data-start]"),
    ).filter((el) => range.intersectsNode(el) && sel.containsNode(el, true));
    if (!parts.length) return;
    const first = parts[0],
      last = parts.at(-1)!;
    const p = a.paragraphs.find((p) => p.id === first.dataset.pid)!;
    const endP = a.paragraphs.find((p) => p.id === last.dataset.pid)!;
    let value = term(p, +first.dataset.start!, +last.dataset.end!);
    if (p !== endP) {
      const context = a.paragraphs
        .slice(a.paragraphs.indexOf(p), a.paragraphs.indexOf(endP) + 1)
        .map((x) => x.text)
        .join("\n\n");
      value = term(
        { ...p, text: context },
        +first.dataset.start!,
        context.length - endP.text.length + Number(last.dataset.end),
      );
    }
    selected.current = true;
    open(value, range.getBoundingClientRect(), true);
    if (!mobile()) sel.removeAllRanges();
  }
  function toggle(value: Term) {
    const on = marks.some((m) => m.key === value.key),
      at = Date.now();
    const collected = session.collected ?? marks;
    patch(
      {
        collected: collected.some((m) => m.key === value.key)
          ? collected
          : [...collected, { ...value, created: at }],
        marks: on
          ? marks.filter((m) => m.key !== value.key)
          : [...marks, { ...value, created: at }],
      },
      { session: session.id, term: value, action: on ? "取消" : "標記", at },
    );
    dismiss();
  }
  function speak(value: Term) {
    warn("");
    if (!window.speechSynthesis) {
      warn("此瀏覽器不支援朗讀。");
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(value.surface);
    u.lang = "en-US";
    u.rate = 0.9;
    u.voice =
      speechSynthesis
        .getVoices()
        .find((v) => v.localService && v.lang === "en-US") ?? null;
    u.onerror = (e) => {
      if (!["canceled", "interrupted"].includes(e.error))
        warn("無法播放，請檢查裝置的英文語音設定。");
    };
    speechSynthesis.speak(u);
  }
  function item(v: Term) {
    const marked = marks.some((m) => m.key === v.key);
    return (
      <section key={v.key}>
        <div>
          <b lang="en">{v.surface}</b>
          <button aria-label="發音" title="發音" onClick={() => speak(v)}>
            <Volume2 size={19} />
          </button>
        </div>
        <p>
          {v.lemma !== v.surface.toLowerCase() && (
            <>
              原形 <span lang="en">{v.lemma}</span> ·{" "}
            </>
          )}
          <small>{v.pos}</small> {v.meaning}
        </p>
        <button className={s.mark} onClick={() => toggle(v)}>
          <Highlighter size={16} />
          {marked ? "取消標記" : "標記並收錄"}
        </button>
      </section>
    );
  }
  let offset = 0;
  const spans = marks.map((m) => {
    const start = a.paragraphs
      .slice(
        0,
        a.paragraphs.findIndex((p) => p.id === m.pid),
      )
      .reduce((n, p) => n + p.text.length + 2, 0);
    return [start + m.start, start + m.end];
  });
  return (
    <main
      className={s.reader}

      onPointerDown={(e) => {
        held.current = true;
        moving.current = false;
        selected.current = false;
        drag.current = [e.clientX, e.clientY];
        close();
      }}
      onPointerMove={(e) => {
        if (
          held.current &&
          Math.hypot(e.clientX - drag.current[0], e.clientY - drag.current[1]) >
            9
        )
          moving.current = true;
      }}
      onPointerCancel={() => {
        moving.current = true;
      }}
    >
      <div className={s.bar}>
        <a href="#library">
          <ArrowLeft size={17} />
          回圖書館
        </a>
        <div>
          <button
            disabled={size <= 16}
            aria-label="縮小字級"
            onClick={() => resize(size - 2)}
          >
            <Minus size={16} />
          </button>
          字級 {size}
          <button
            disabled={size >= 32}
            aria-label="放大字級"
            onClick={() => resize(size + 2)}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <article>
        <div className={s.meta}>
          <strong>{a.level}</strong>
          {a.category}
          <i />
          {count(a)} 字
        </div>
        <h1 lang="en">{a.title}</h1>
        <div className={s.zh}>{a.titleZh}</div>
        <div
          className={s.copy}
          style={{ fontSize: size }}
          lang="en"

          onMouseUp={() => {
            if (!mobile()) select();
          }}
        >
          {a.paragraphs.map((p) => {
            const base = offset;
            offset += p.text.length + 2;
            const sentences = p.sentences ?? [
              {
                id: p.id,
                text: p.text,
                translation: "",
                start: 0,
                end: p.text.length,
                paragraphId: p.id,
                occurrenceIds: [],
              },
            ];
            return (
              <p key={p.id}>
                {sentences.map((line, i) => {
                  const tokens = Array.from(
                    line.text.matchAll(
                      /s\/4hana|[a-z]+(?:[-’][a-z]+)*|[^a-z]+/gi,
                    ),
                    (m) => {
                      const start = line.start + m.index!,
                        end = start + m[0].length;
                      const cls = spans.some(
                        ([l, r]) => base + start >= l && base + end <= r,
                      )
                        ? s.paint
                        : undefined;
                      if (!/[a-z]/i.test(m[0]))
                        return (
                          <span key={start} className={cls}>
                            {m[0]}
                          </span>
                        );
                      return (
                        <span
                          key={start}
                          className={cls}
                          data-pid={p.id}
                          data-start={start}
                          data-end={end}
                          onClick={(e) => {
                            if (
                              selected.current ||
                              moving.current ||
                              !window.getSelection()?.isCollapsed ||
                              e.detail > 1 ||
                              (mobile() &&
                                performance.now() - scrolling.current < 100)
                            )
                              return;
                            word(p, start, end, e.currentTarget);
                          }}
                        >
                          {m[0]}
                        </span>
                      );
                    },
                  );
                  const visible = expanded.includes(line.id);
                  return (
                    <span key={line.id}>
                      {i > 0 ? " " : null}
                      <span
                        data-sentence={line.id}
                        className={hover?.line.id === line.id ? s.focus : ""}
                        onMouseEnter={(e) => enter(line, e.currentTarget)}
                        onMouseLeave={() => {
                          clearTimeout(timer.current);
                          leaveTimer.current = window.setTimeout(clear, 85);
                        }}
                      >
                        {tokens.slice(0, -2)}
                        <span className={s.tail}>
                          {tokens.slice(-2)}
                          {line.translation && (
                            <button
                              type="button"
                              aria-label={visible ? "收合翻譯" : "顯示翻譯"}
                              aria-expanded={visible}
                              className={s.icon}
                              onClick={() => flip(line)}
                            >
                              <Languages size={16} />
                            </button>
                          )}
                        </span>
                      </span>
                      {visible && (
                        <span className={s.inline} lang="zh-Hant-TW">
                          {line.translation}
                        </span>
                      )}
                    </span>
                  );
                })}
              </p>
            );
          })}
        </div>
        <footer>
          {session.done ? (
            <span>
              <Check size={17} />
              已完成閱讀
            </span>
          ) : (
            <button onClick={() => patch({ done: Date.now() })}>
              完成閱讀 <Check size={17} />
            </button>
          )}
          <a href="#library">
            回圖書館 <ArrowRight size={16} />
          </a>
        </footer>
      </article>
      {hover && !pop && (
        <div role="tooltip" ref={tip} className={s.tip}>
          {hover.line.translation}
        </div>
      )}
      {pop && (
        <div
          ref={panel}
          className={s.pop}
          onPointerDown={(e) => e.stopPropagation()}
          role="dialog"
          aria-label="詞彙資訊"
        >
          <button className={s.close} aria-label="關閉" onClick={dismiss}>
            <X size={17} />
          </button>
          {item(pop.value)}
          {pop.phrase && item(pop.phrase)}
          {speech && <small role="alert">{speech}</small>}
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
