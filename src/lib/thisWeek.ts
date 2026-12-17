// "This week in Tel Aviv": the next seven days from the events feed, grouped for reading.
// Shared by src/pages/ThisWeek.tsx and the build-time HTML (src/seo/render.ts).
import type { FeedEvent } from "@/lib/live/sources";
import { nextOccurrence, lineText, type HolidayKey } from "@/lib/holidays";

const TZ = "Asia/Jerusalem";
const DAY = 864e5;
const dayKey = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(ms));

export type WeekSection = { id: string; en: string; he: string; events: FeedEvent[] };
export type Week = { from: number; to: number; days: { key: string; events: FeedEvent[] }[]; sections: WeekSection[]; holidays: { en: string; he: string; when: string; whenHe: string; slug: string }[]; total: number };

const SECTIONS: { id: string; en: string; he: string; test: (e: FeedEvent) => boolean; max: number }[] = [
  { id: "free", en: "Free this week", he: "בחינם השבוע", test: (e) => e.free, max: 8 },
  { id: "music", en: "Concerts and live music", he: "הופעות ומוזיקה חיה", test: (e) => e.category === "music", max: 10 },
  { id: "comedy", en: "Comedy and stand-up", he: "קומדיה וסטנדאפ", test: (e) => e.category === "comedy", max: 6 },
  { id: "party", en: "Parties and nightlife", he: "מסיבות וחיי לילה", test: (e) => e.category === "party", max: 6 },
  { id: "culture", en: "Theatre, art and talks", he: "תיאטרון, אמנות והרצאות", test: (e) => ["theatre", "art", "talk", "festival"].includes(e.category), max: 8 },
  { id: "markets", en: "Markets and fairs", he: "שווקים ויריד", test: (e) => e.category === "market", max: 6 },
  { id: "family", en: "With kids", he: "עם ילדים", test: (e) => e.category === "family", max: 6 },
  { id: "meetups", en: "Meetups and talks for newcomers", he: "מפגשים", test: (e) => e.category === "meetup", max: 6 },
];
const HOLIDAY_PAGES: [HolidayKey, string][] = [
  ["purim", "purim-tel-aviv"], ["passover", "passover-tel-aviv"], ["independence", "independence-day-tel-aviv"],
  ["high-holidays", "high-holidays-tel-aviv"], ["hanukkah", "hanukkah-tel-aviv"], ["christmas", "christmas-new-year-tel-aviv"], ["halloween", "halloween-tel-aviv"],
];

export const weekOf = (events: FeedEvent[], now = new Date()): Week => {
  const from = now.getTime(), to = from + 7 * DAY;
  const list = events
    .filter((e) => e.category !== "community")
    .filter((e) => { const s = Date.parse(e.start), en = Date.parse(e.end ?? e.start); return s < to && en > from; })
    .sort((a, b) => a.start.localeCompare(b.start));
  // One of each title per day, so a show running every night doesn't crowd out everything else.
  const seen = new Set<string>();
  const uniq = list.filter((e) => { const k = `${e.title.toLowerCase()}|${dayKey(Date.parse(e.start))}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const keys = Array.from({ length: 7 }, (_, i) => dayKey(from + i * DAY));
  const days = keys.map((key) => ({ key, events: uniq.filter((e) => dayKey(Math.max(Date.parse(e.start), from)) === key).slice(0, 12) }));
  const used = new Set<string>();
  const sections = SECTIONS.map((s) => {
    const evs = uniq.filter((e) => s.test(e) && (s.id === "free" || !used.has(e.id))).filter((e, i, a) => a.findIndex((x) => x.title === e.title) === i).slice(0, s.max);
    evs.forEach((e) => used.add(e.id));
    return { id: s.id, en: s.en, he: s.he, events: evs };
  }).filter((s) => s.events.length);
  const holidays = HOLIDAY_PAGES.flatMap(([k, slug]) => {
    const o = nextOccurrence(k, now);
    return (o?.lines ?? []).filter((l) => { const t = l.from.getTime(), e = (l.to ?? l.from).getTime() + DAY; return t < to && e > from; })
      .map((l) => ({ en: l.en, he: l.he, when: lineText(l, "en"), whenHe: lineText(l, "he"), slug }));
  });
  return { from, to, days, sections, holidays, total: uniq.length };
};

export const weekLabel = (w: Week, lang: "en" | "he" = "en") => {
  const f = new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long", timeZone: TZ });
  const y = new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: TZ }).format(new Date(w.to - DAY));
  return `${f.format(new Date(w.from))} – ${f.format(new Date(w.to - DAY))} ${y}`;
};

export const dayLabel = (key: string, lang: "en" | "he" = "en") =>
  new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));

export const timeOf = (e: FeedEvent) =>
  e.allDay ? "" : new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(e.start));
