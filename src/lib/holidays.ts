// The next dates of the holidays our guides cover, worked out offline from the Hebrew calendar
// (Israel schedule), so holiday pages update themselves every year with no editing.
//   front matter "holiday: purim" + "{year}" in the title  →  "Purim 2027 in Tel Aviv"
//   [[dates: purim]] in the body                          →  the "when is it" box
import { HebrewCalendar } from "@hebcal/core";

export type HolidayKey = "purim" | "passover" | "independence" | "high-holidays" | "hanukkah" | "christmas" | "halloween";
type Line = { en: string; he: string; from: Date; to?: Date; eve?: boolean };
export type Occurrence = { key: HolidayKey; year: number; main: Date; lines: Line[] };

const DAY = 864e5;
const hebcal = (from: Date, days: number) =>
  HebrewCalendar.calendar({ start: from, end: new Date(from.getTime() + days * DAY), il: true });
const find = (evs: ReturnType<typeof hebcal>, re: RegExp, after?: Date) =>
  evs.find((e) => re.test(e.getDesc()) && (!after || e.getDate().greg().getTime() >= after.getTime() - DAY / 2))?.getDate().greg();
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12));
const noon = (d: Date) => utc(d.getFullYear(), d.getMonth(), d.getDate());

/** The next time the holiday happens (or the one happening now). */
export const nextOccurrence = (key: HolidayKey, now = new Date()): Occurrence | null => {
  // Look from a few days back, so a page still shows this year's dates while the holiday is on.
  const from = new Date(now.getTime() - 9 * DAY);
  if (key === "christmas") {
    const y = now.getMonth() === 0 && now.getDate() <= 7 ? now.getFullYear() - 1 : now.getFullYear();
    return { key, year: y, main: utc(y, 11, 25), lines: [
      { en: "Christmas Eve", he: "ערב חג המולד", from: utc(y, 11, 24) },
      { en: "Christmas Day", he: "חג המולד", from: utc(y, 11, 25) },
      { en: "New Year's Eve (Sylvester)", he: "סילבסטר", from: utc(y, 11, 31) },
      { en: "New Year's Day", he: "1 בינואר", from: utc(y + 1, 0, 1) },
      { en: "Orthodox Christmas", he: "חג המולד האורתודוקסי", from: utc(y + 1, 0, 7) },
    ] };
  }
  if (key === "halloween") {
    const y = now.getMonth() === 10 && now.getDate() > 2 || now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    return { key, year: y, main: utc(y, 9, 31), lines: [{ en: "Halloween", he: "ליל כל הקדושים", from: utc(y, 9, 31) }] };
  }
  const evs = hebcal(from, 420);
  const at = (re: RegExp, after?: Date) => { const d = find(evs, re, after); return d ? noon(d) : undefined; };
  let lines: Line[] = [], main: Date | undefined;
  if (key === "purim") {
    main = at(/^Purim$/);
    if (main) lines = [
      { en: "Purim", he: "פורים", from: new Date(main.getTime() - DAY), to: main, eve: true },
      { en: "Shushan Purim (Jerusalem)", he: "שושן פורים (ירושלים)", from: new Date(main.getTime() + DAY) },
    ];
  } else if (key === "passover") {
    main = at(/^Pesach I$/);
    const last = main && at(/^Pesach VII$/, main);
    if (main) lines = [
      { en: "Seder night", he: "ליל הסדר", from: new Date(main.getTime() - DAY), eve: true },
      { en: "First day (like Shabbat)", he: "החג הראשון", from: main },
      ...(last ? [{ en: "Holiday week (chol hamoed)", he: "חול המועד", from: new Date(main.getTime() + DAY), to: new Date(last.getTime() - DAY) },
        { en: "Last day (like Shabbat)", he: "שביעי של פסח", from: last }] : []),
    ];
  } else if (key === "independence") {
    main = at(/^Yom HaAtzma/);
    const mem = main && at(/^Yom HaZikaron$/, new Date(main.getTime() - 3 * DAY));
    if (main) lines = [
      ...(mem ? [{ en: "Memorial Day (Yom HaZikaron)", he: "יום הזיכרון", from: new Date(mem.getTime() - DAY), to: mem, eve: true }] : []),
      { en: "Independence Day (Yom Ha'atzmaut)", he: "יום העצמאות", from: new Date(main.getTime() - DAY), to: main, eve: true },
    ];
  } else if (key === "high-holidays") {
    main = at(/^Rosh Hashana \d/);
    const yk = main && at(/^Yom Kippur$/, main), suk = main && at(/^Sukkot I$/, main), sa = main && at(/^Shmini Atzeret$/, main);
    const rh2 = main && at(/^Rosh Hashana II$/, main);
    if (main) lines = [
      { en: "Rosh Hashanah", he: "ראש השנה", from: new Date(main.getTime() - DAY), to: rh2 ?? main, eve: true },
      ...(yk ? [{ en: "Yom Kippur", he: "יום כיפור", from: new Date(yk.getTime() - DAY), to: yk, eve: true }] : []),
      ...(suk ? [{ en: "Sukkot", he: "סוכות", from: new Date(suk.getTime() - DAY), to: sa ? new Date(sa.getTime() - DAY) : suk, eve: true }] : []),
      ...(sa ? [{ en: "Simchat Torah (Shemini Atzeret)", he: "שמחת תורה", from: new Date(sa.getTime() - DAY), to: sa, eve: true }] : []),
    ];
  } else if (key === "hanukkah") {
    const first = at(/^Chanukah: 1 Candle$/);
    const end = first && at(/^Chanukah: 8th Day$/, first);
    main = first;
    if (first) lines = [{ en: "Hanukkah (first candle to last day)", he: "חנוכה (נר ראשון עד היום האחרון)", from: first, to: end, eve: true }];
  }
  if (!main) return null;
  return { key, year: main.getUTCFullYear(), main, lines };
};

const fmt = (d: Date, lang: "en" | "he") =>
  new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);

/** One line of the dates box, in words. */
export const lineText = (l: Line, lang: "en" | "he") => {
  const he = lang === "he";
  if (l.eve) return he
    ? `מערב ${fmt(l.from, "he")}${l.to ? ` ועד ${fmt(l.to, "he")}` : ""}`
    : `From the evening of ${fmt(l.from, "en")}${l.to ? ` to ${fmt(l.to, "en")}` : ""}`;
  return l.to ? `${fmt(l.from, lang)} ${he ? "עד" : "to"} ${fmt(l.to, lang)}` : fmt(l.from, lang);
};

/** Replace {year} with the year of the next occurrence. */
export const withYear = (s: string, key?: string, now = new Date()) =>
  key && s.includes("{year}") ? s.replace(/\{year\}/g, String(nextOccurrence(key as HolidayKey, now)?.year ?? now.getFullYear())) : s;
