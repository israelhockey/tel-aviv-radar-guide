// Monthly construction reports per neighbourhood, from the city's own records.
// Runs nightly after scripts/fetch-build.mjs:
//   public/data/reports/YYYY-MM.json   one file per month; the current month is rewritten every night,
//                                      earlier months are left alone once the month is over
//   public/data/reports/index.json     the list of months
// The first run also backfills the previous months from each permit request's filing date.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const BACKFILL = 6; // months before the current one, built once from filing dates
const read = async (f, fb) => JSON.parse(await readFile(f, "utf8").catch(() => JSON.stringify(fb)));

// Neighbourhood centres, read from the site's own list so the two never drift apart.
const geo = await readFile("src/lib/live/geo.ts", "utf8");
const HOODS = [...geo.matchAll(/\{ en: "([^"]+)", he: "([^"]+)", lat: ([\d.]+), lon: ([\d.]+) \}/g)]
  .map(([, en, he, lat, lon]) => ({ en, he, lat: +lat, lon: +lon, slug: en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }));
const metres = (a, b) => {
  const R = 6371000, t = Math.PI / 180, dLat = (b.lat - a.lat) * t, dLon = (b.lon - a.lon) * t;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const hoodOf = (p) => {
  let best = null, d = Infinity;
  for (const h of HOODS) { const x = metres(p, h); if (x < d) { d = x; best = h; } }
  return d < 1600 ? best : null;
};
const streetOf = (address) => {
  const first = (address ?? "").split(",")[0].trim();
  const m = /^(.*?)\s+\d+\S*$/.exec(first);
  return (m ? m[1] : first).trim() || null;
};
const firstAddress = (a) => (a ?? "").split(",").map((s) => s.trim()).filter(Boolean)[0];
const monthOf = (ms) => new Date(ms + 2 * 3600e3).toISOString().slice(0, 7); // Israel time, near enough
const thisMonth = monthOf(Date.now());
const monthsBack = (n) => { const d = new Date(`${thisMonth}-15T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };

const snap = (await read("data/build-snapshot.json", { items: {} })).items ?? {};
const changes = (await read("public/data/build-changes.json", { changes: [] })).changes ?? [];
const items = Object.values(snap);

const STAGE = (s = "") =>
  /בתהליך היתר/.test(s) ? "review" : /קיים היתר/.test(s) ? "granted" : /בבניה/.test(s) ? "building" : /גמר|אכלוס/.test(s) ? "done" : "other";

const row = (it, extra = {}) => ({
  address: firstAddress(it.address), title: it.title, stage: it.stage, units: it.units || undefined, tama38: it.tama38 || undefined,
  lat: it.lat, lon: it.lon, ...extra,
});

const build = (month, live) => {
  const hoods = {};
  const get = (h) => (hoods[h.slug] ??= {
    name: h.en, he: h.he, lat: h.lat, lon: h.lon,
    month: { requests: 0, units: 0, tama38: 0, stageChanges: 0, granted: 0, building: 0, done: 0, sites: 0, roads: 0, night: 0 },
    requests: [], stages: [], streets: {},
  });
  // New permit requests filed this month (from the filing date, so it works for past months too).
  for (const it of items) {
    if (it.kind !== "permit" || !it.opened || monthOf(it.opened) !== month) continue;
    const h = hoodOf(it); if (!h) continue;
    const r = get(h);
    r.month.requests++; r.month.units += it.units || 0; if (it.tama38) r.month.tama38++;
    r.requests.push(row(it, { date: new Date(it.opened).toISOString().slice(0, 10) }));
    const st = streetOf(it.address); if (st) r.streets[st] = (r.streets[st] ?? 0) + 1;
  }
  // Stage changes and new sites, road and night works, from the nightly change log.
  for (const c of changes) {
    if (c.date.slice(0, 7) !== month) continue;
    const h = hoodOf(c); if (!h) continue;
    const r = get(h);
    if (c.kind === "permit" && c.change === "stage") {
      r.month.stageChanges++;
      const s = STAGE(c.stage); if (s in r.month) r.month[s]++;
      r.stages.push(row(c, { date: c.date, from: c.from }));
    } else if (c.change === "new" && c.kind === "site") r.month.sites++;
    else if (c.change === "new" && c.kind === "road") r.month.roads++;
    else if (c.change === "new" && c.kind === "night") r.month.night++;
    if (c.kind !== "road") { const st = streetOf(c.address); if (st) r.streets[st] = (r.streets[st] ?? 0) + 1; }
  }
  // Where things stand now (only meaningful for the current month).
  if (live) {
    for (const it of items) {
      const h = hoodOf(it); if (!h) continue;
      const r = get(h);
      r.now ??= { review: 0, granted: 0, building: 0, sites: 0, roads: 0, unitsInPipeline: 0, tama38: 0 };
      if (it.kind === "permit") {
        const s = STAGE(it.stage);
        if (s === "review" || s === "granted" || s === "building") { r.now[s]++; r.now.unitsInPipeline += it.units || 0; if (it.tama38) r.now.tama38++; }
      } else if (it.kind === "site" && !/גמר בניה/.test(it.stage ?? "")) r.now.sites++;
      else if (it.kind === "road") r.now.roads++;
    }
  }
  for (const r of Object.values(hoods)) {
    r.requests.sort((a, b) => (b.units ?? 0) - (a.units ?? 0) || b.date.localeCompare(a.date));
    r.requests = r.requests.slice(0, 12);
    const order = { done: 0, building: 1, granted: 2, review: 3, other: 4 };
    r.stages.sort((a, b) => order[STAGE(a.stage)] - order[STAGE(b.stage)] || (b.units ?? 0) - (a.units ?? 0));
    const seen = new Set();
    r.stages = r.stages.filter((x) => { const k = `${x.address}|${x.title}|${x.stage}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10);
    r.streets = Object.entries(r.streets).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([he, n]) => ({ he, n }));
  }
  return { month, generated: new Date().toISOString(), live, hoods };
};

await mkdir("public/data/reports", { recursive: true });
const have = new Set((await readdir("public/data/reports").catch(() => [])).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 7)));
const written = [];
for (let n = BACKFILL; n >= 1; n--) {
  const m = monthsBack(n);
  const prev = await read(`public/data/reports/${m}.json`, null);
  // A month that ended since the last run gets one final rewrite, then stays frozen.
  if (prev && !prev.live) continue;
  if (!prev && have.has(m)) continue;
  const rep = build(m, false);
  if (prev?.live) for (const [k, v] of Object.entries(prev.hoods)) if (rep.hoods[k] && v.now) rep.hoods[k].now = v.now;
  await writeFile(`public/data/reports/${m}.json`, JSON.stringify(rep));
  written.push(m);
}
await writeFile(`public/data/reports/${thisMonth}.json`, JSON.stringify(build(thisMonth, true)));
written.push(thisMonth);
const months = [...new Set([...have, ...written])].sort().reverse();
// Which neighbourhoods have enough in each past month for a page of their own (same rule as src/lib/reports.ts).
const pages = {};
for (const m of months) {
  if (m === thisMonth) continue;
  const rep = await read(`public/data/reports/${m}.json`, { hoods: {} });
  pages[m] = Object.entries(rep.hoods).filter(([, r]) => r.month.requests + r.month.stageChanges + r.month.sites >= 5).map(([k]) => k);
}
await writeFile("public/data/reports/index.json", JSON.stringify({ updated: new Date().toISOString(), current: thisMonth, months, pages }));
console.log(`reports: ${written.join(", ")}`);
