import Dexie, { type Table } from "dexie";
import { z } from "zod";
import otter from "../content/otter.json";
import ramen from "../content/ramen.json";
import ship from "../content/ship.json";
import common from "../content/dictionary.json";
import otterImg from "./otter.webp";
import ramenImg from "./ramen.webp";
import shipImg from "./ship.webp";

const occurrence = z.object({
  id: z.string(),
  word: z.string(),
  lemma: z.string().optional(),
  pos: z.string().optional(),
  start: z.number().int(),
  end: z.number().int(),
  meaning: z.string().optional(),
  sense: z.string().optional(),
});
const sentence = z.object({
  id: z.string(),
  paragraphId: z.string(),
  start: z.number().int(),
  end: z.number().int(),
  text: z.string(),
  translation: z.string().min(1),
  occurrenceIds: z.array(z.string()),
});
export type Sentence = z.infer<typeof sentence>;
const paragraph = z
  .object({
    id: z.string(),
    text: z.string(),
    sentences: z.array(sentence),
    occurrences: z.array(occurrence),
  })
  .refine(
    (p) =>
      p.sentences.map((s) => s.text).join(" ") === p.text &&
      p.sentences.every(
        (s) =>
          s.paragraphId === p.id &&
          p.text.slice(s.start, s.end) === s.text &&
          s.occurrenceIds.join() ===
            p.occurrences
              .filter((o) => o.start >= s.start && o.end <= s.end)
              .map((o) => o.id)
              .join(),
      ) &&
      p.occurrences.every(
        (o) => p.text.slice(o.start, o.end).toLowerCase() === o.word,
      ),
  );
const schema = z.object({
  schemaVersion: z.literal(2),
  revision: z.number(),
  id: z.string(),
  level: z.string(),
  category: z.string(),
  title: z.string(),
  titleZh: z.string(),
  paragraphs: z.array(paragraph),
});
const newBooks = Object.values(
  import.meta.glob("../content/second/*.json", {
    eager: true,
    import: "default",
  }),
);
const art = import.meta.glob<string>("./second/*.webp", {
  eager: true,
  import: "default",
});
export const library = [otter, ramen, ship, ...newBooks].map((a) =>
  schema.parse(a),
);
export const covers: Record<string, string> = {
  otter: otterImg,
  ramen: ramenImg,
  ship: shipImg,
  ...Object.fromEntries(
    Object.entries(art).map(([key, path]) => [
      key.split("/").pop()!.split(".")[0],
      path,
    ]),
  ),
};
export type Article = (typeof library)[number];
export type Paragraph = Article["paragraphs"][number];
export const count = (a: Article) =>
  a.paragraphs.reduce(
    (s, p) => s + p.occurrences.filter((o) => !o.word.includes(" ")).length,
    0,
  );
const dictionary: Record<string, typeof common.key> = common;
export function term(p: Paragraph, start: number, end: number) {
  const surface = p.text.slice(start, end),
    word = surface.toLowerCase().replace(/\s+/g, " ");
  const o = p.occurrences.find((o) => o.start === start && o.end === end),
    d = dictionary[word];
  const key = p.id + "-" + start + "-" + end;
  return {
    key,
    pid: p.id,
    start,
    end,
    surface,
    context: p.text,
    lemma: o?.lemma ?? d?.lemma ?? word,
    pos:
      o?.pos ??
      o?.sense?.split(".")[1] ??
      d?.pos ??
      (word.includes(" ") ? "片語" : "單字"),
    meaning: o?.meaning ?? d?.meaning ?? "詞義待補充",
    vocabularyId:
      o?.sense ?? d?.id ?? (o ? "phrase:" + word : "pending:" + word),
  };
}
export type Term = ReturnType<typeof term>;
export type Mark = Term & { created: number };
export type Session = {
  article: Article;
  id: string;
  started: number;
  position: number;
  anchor?: { pid: string; start: number; top: number };
  previousArticle?: unknown;
  done?: number;
  marks: Mark[];
  collected?: Mark[];
};
export type State = { sessions: Record<string, Session>; size: number };
export const initial: State = { sessions: {}, size: 22 };
type Event =
  | {
      action: "翻譯";
      session: string;
      at: number;
      articleId: string;
      revision: number;
      sentenceId: string;
    }
  | {
      session: string;
      at: number;
      action: "查詢" | "標記" | "取消";
      term: Term;
    };
const db = new Dexie("personal-reading-lab") as Dexie & {
  state: Table<State, string>;
  events: Table<Event, number>;
};
db.version(1).stores({ state: "", events: "++id,session,action,at" });
// Enrich a matching snapshot only. Never rebase offsets onto a different text.
export async function read() {
  const state = await db.state.get("current");
  for (const session of Object.values(state?.sessions ?? {})) {
    const old = session.article,
      next = library.find((x) => x.id === old.id);
    if (
      next &&
      next.revision === 2 &&
      old.revision === 1 &&
      next.paragraphs.length === old.paragraphs.length &&
      next.paragraphs.every(
        (p, i) =>
          p.id === old.paragraphs[i].id && p.text === old.paragraphs[i].text,
      )
    ) {
      session.previousArticle = old;
      session.article = next;
    }
  }
  return state;
}
export function translate(session: Session, sentenceId: string) {
  return db.events.add({
    session: session.id,
    articleId: session.article.id,
    revision: session.article.revision,
    at: Date.now(),
    action: "翻譯",
    sentenceId,
  });
}
export function save(state: State, event?: Event) {
  return db.transaction("rw", db.state, db.events, async () => {
    await db.state.put(state, "current");
    if (event) await db.events.add(event);
  });
}
export function lookup(session: string, term: Term) {
  return db.events.add({ session, term, action: "查詢", at: Date.now() });
}

const index = z.number().int().nonnegative();
const wordSchema = z.object({
  key: z.string(),
  pid: z.string(),
  start: index,
  end: index,
  surface: z.string().min(1),
  context: z.string(),
  lemma: z.string(),
  pos: z.string(),
  meaning: z.string(),
  vocabularyId: z.string().min(1),
});
const markSchema = wordSchema.extend({ created: index });
const sessionSchema = z.object({
  id: z.string().uuid(),
  article: schema,
  started: index,
  position: z.number().nonnegative(),
  done: index.optional(),
  anchor: z
    .object({ pid: z.string(), start: index, top: z.number() })
    .optional(),
  marks: z.array(markSchema),
  collected: z.array(markSchema).optional(),
  previousArticle: z.unknown().optional(),
});
const identity = { session: z.string(), at: index, id: index.positive() };
const backupSchema = z.object({
  format: z.literal("personal-reading-lab"),
  version: z.literal(1),
  createdAt: index,
  state: z.object({
    size: z.number().int().min(16).max(32).multipleOf(2),
    sessions: z.record(z.string(), sessionSchema),
  }),
  events: z.array(
    z.union([
      z.object({
        ...identity,
        action: z.literal("翻譯"),
        articleId: z.string(),
        revision: index,
        sentenceId: z.string(),
      }),
      z.object({
        ...identity,
        action: z.enum(["查詢", "標記", "取消"]),
        term: wordSchema,
      }),
    ]),
  ),
});
function validTerm(a: Article, t: Term) {
  const i = a.paragraphs.findIndex((p) => p.id === t.pid);
  if (
    i < 0 ||
    t.start >= t.end ||
    t.start >= a.paragraphs[i].text.length ||
    t.key !== t.pid + "-" + t.start + "-" + t.end
  )
    return false;
  let context = a.paragraphs[i].text;
  for (let k = i + 1; context.length < t.end && k < a.paragraphs.length; k++)
    context += "\n\n" + a.paragraphs[k].text;
  return (
    t.context === context &&
    t.end <= context.length &&
    context.slice(t.start, t.end) === t.surface
  );
}
export function validateBackup(input: unknown) {
  const data = backupSchema.parse(input);
  const sessions = new Map<string, Session>();
  for (const [id, s] of Object.entries(data.state.sessions)) {
    const a = library.find((x) => x.id === id);
    if (
      !a ||
      s.article.id !== id ||
      sessions.has(s.id) ||
      JSON.stringify(schema.parse(a)) !== JSON.stringify(s.article)
    )
      throw Error("article");
    if (
      s.anchor &&
      !a.paragraphs.some(
        (p) =>
          p.id === s.anchor!.pid &&
          p.occurrences.some((o) => o.start === s.anchor!.start),
      )
    )
      throw Error("anchor");
    if (![...s.marks, ...(s.collected ?? [])].every((t) => validTerm(a, t)))
      throw Error("mark");
    sessions.set(s.id, s);
  }
  const ids = new Set<number>();
  for (const e of data.events) {
    const a = sessions.get(e.session)?.article;
    if (!a || ids.has(e.id)) throw Error("event");
    ids.add(e.id);
    if (e.action === "翻譯") {
      if (
        e.articleId !== a.id ||
        e.revision !== a.revision ||
        !a.paragraphs.some((p) =>
          p.sentences.some((x) => x.id === e.sentenceId),
        )
      )
        throw Error("sentence");
    } else if (!validTerm(a, e.term)) throw Error("term");
  }
  return data;
}
export async function snapshot() {
  return db.transaction("r", db.state, db.events, async () =>
    validateBackup({
      format: "personal-reading-lab",
      version: 1,
      createdAt: Date.now(),
      state: (await read()) ?? initial,
      events: await db.events.toArray(),
    }),
  );
}
type Backup = ReturnType<typeof validateBackup>;
export async function restoreBackup(input: Backup, original: Backup) {
  const data = validateBackup(input);
  return db.transaction("rw", db.state, db.events, async () => {
    const current = await snapshot();
    if (
      JSON.stringify(current.state) !== JSON.stringify(original.state) ||
      JSON.stringify(current.events) !== JSON.stringify(original.events)
    )
      throw Error("stale");
    await db.events.clear();
    await db.events.bulkAdd(data.events);
    await db.state.put(data.state, "current");
  });
}
