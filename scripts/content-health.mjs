// Monthly content check: which guides need a refresh.
//   - guides not updated in 90 days
//   - restaurant/bar/café picks that no longer appear in the city map data (often: closed)
//   - holiday guides whose holiday is coming up in the next 45 days (refresh them now)
//   - short guides (under 500 words)
// Writes public/data/content-health.json (shown on /admin/health) and prints a Markdown summary,
// which the monthly workflow posts as a GitHub issue.
import { readFile, readdir, writeFile } from "node:fs/promises";

const DAY = 864e5;
const now = Date.now();
const dir = "src/content/articles";
const places = (JSON.parse(await readFile("public/data/places.json", "utf8")).places ?? []);
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0591-\u05C7]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const names = places.flatMap((p) => [p.name, p.nameEn].filter(Boolean).map(norm));
const found = (q) => { const n = norm(q); return n && names.some((x) => x === n || x.startsWith(n + " ") || x.endsWith(" " + n) || x.includes(" " + n + " ") || (n.length >= 5 && x.includes(n))); };

// Rough next dates for the holiday guides (exact dates come from src/lib/holidays.ts on the site).
const { HebrewCalendar } = await import("@hebcal/core");
const evs = HebrewCalendar.calendar({ start: new Date(now), end: new Date(now + 400 * DAY), il: true });
const nextOf = { purim: /^Purim$/, passover: /^Pesach I$/, independence: /^Yom HaAtzma/, "high-holidays": /^Rosh Hashana \d/, hanukkah: /^Chanukah: 1 Candle$/ };
const holidayDate = (key) => {
  if (key === "christmas") { const y = new Date(now).getUTCFullYear(); const d = Date.UTC(y, 11, 24); return d >= now - 9 * DAY ? d : Date.UTC(y + 1, 11, 24); }
  if (key === "halloween") { const y = new Date(now).getUTCFullYear(); const d = Date.UTC(y, 9, 31); return d >= now ? d : Date.UTC(y + 1, 9, 31); }
  const e = evs.find((x) => nextOf[key]?.test(x.getDesc()));
  return e ? e.getDate().greg().getTime() : null;
};

const stale = [], missing = [], upcoming = [], short = [];
for (const f of (await readdir(dir)).filter((x) => x.endsWith(".md")).sort()) {
  const raw = await readFile(`${dir}/${f}`, "utf8");
  const [, fm = "", body = ""] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw) ?? [];
  const meta = Object.fromEntries(fm.split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
  const slug = f.replace(/\.md$/, "");
  const last = meta.updated || meta.date;
  const age = Math.floor((now - Date.parse(last)) / DAY);
  const title = meta.title?.replace(/\{year\}/g, "").replace(/\s+/g, " ") ?? slug;
  if (age > 90) stale.push({ slug, title, last, age });
  for (const [, name] of raw.matchAll(/\[\[pick: ([^|\]]+)/g)) if (!found(name.trim())) missing.push({ slug, title, name: name.trim() });
  if (meta.holiday) {
    const d = holidayDate(meta.holiday);
    if (d && d - now < 45 * DAY && d - now > -2 * DAY) upcoming.push({ slug, title, date: new Date(d).toISOString().slice(0, 10), last });
  }
  const words = (body.match(/[\p{L}\p{N}]+/gu) ?? []).length;
  if (words < 500) short.push({ slug, title, words });
}

const report = { generated: new Date(now).toISOString(), stale, missing, upcoming, short };
await writeFile("public/data/content-health.json", JSON.stringify(report, null, 1));

const link = (s) => `[${s.title}](https://telavivnearme.com/magazine/${s.slug})`;
const md = [
  `Monthly content check, ${report.generated.slice(0, 10)}. Full list on https://telavivnearme.com/admin/health`,
  "",
  `### Holidays coming up (refresh these first): ${upcoming.length}`, ...upcoming.map((x) => `- ${link(x)}: holiday on ${x.date}, last updated ${x.last}`),
  "",
  `### Places no longer in the map data (check if closed): ${missing.length}`, ...missing.map((x) => `- **${x.name}** in ${link(x)}`),
  "",
  `### Not updated in 90+ days: ${stale.length}`, ...stale.map((x) => `- ${link(x)}: ${x.age} days (${x.last})`),
  "",
  `### Short guides (under 500 words): ${short.length}`, ...short.map((x) => `- ${link(x)}: ${x.words} words`),
].join("\n");
await writeFile("content-health.md", md);
console.log(md);
