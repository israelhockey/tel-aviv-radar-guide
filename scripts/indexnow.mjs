// Daily: tell Bing (and the other IndexNow search engines) which pages are new or changed, so they're
// crawled within hours instead of weeks. Sends:
//   - pages in the live sitemap that we've never sent before (data/indexnow-sent.json remembers them)
//   - guides whose "updated" date is in the last few days
//   - the pages that change every day (home, this week, events, construction reports)
// The key file is public/47c44c0a03fe02a0e5627c3c31a953e7.txt.
import { readFile, readdir, writeFile } from "node:fs/promises";

const KEY = "47c44c0a03fe02a0e5627c3c31a953e7";
const HOST = "telavivnearme.com";
const SITE = `https://${HOST}`;
const DAYS = Number(process.env.INDEXNOW_DAYS ?? 2);
const since = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 10);

const xml = await (await fetch(`${SITE}/sitemap.xml`, { headers: { "user-agent": "TelAvivNearMe/1.0 (+https://telavivnearme.com)" } })).text();
const live = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (live.length < 100) { console.log(`Sitemap looks wrong (${live.length} URLs); not sending.`); process.exit(1); }

const sent = new Set(JSON.parse(await readFile("data/indexnow-sent.json", "utf8").catch(() => "[]")));
const out = new Set(live.filter((u) => !sent.has(u)));
for (const f of await readdir("src/content/articles")) {
  const raw = await readFile(`src/content/articles/${f}`, "utf8");
  const upd = /^updated:\s*(\S+)/m.exec(raw)?.[1] ?? /^date:\s*(\S+)/m.exec(raw)?.[1];
  if (upd && upd >= since) out.add(`${SITE}/magazine/${f.replace(/\.md$/, "")}`);
}
for (const u of live) if (/^https:\/\/telavivnearme\.com\/(|this-week|events|free|weekend|magazine|construction-report(\/[a-z-]+)?)$/.test(u)) out.add(u);

const list = [...out].filter((u) => live.includes(u)).slice(0, 10000);
if (!list.length) { console.log("Nothing new to send."); process.exit(0); }
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: list }),
});
console.log(`IndexNow: sent ${list.length} URLs (${list.filter((u) => !sent.has(u)).length} new), status ${res.status} ${res.status >= 300 ? await res.text() : ""}`);
if (res.status >= 300 && res.status !== 429) process.exit(1);
for (const u of list) sent.add(u);
await writeFile("data/indexnow-sent.json", JSON.stringify([...sent].sort()));
