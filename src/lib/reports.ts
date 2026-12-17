// Monthly construction reports per neighbourhood (data from scripts/build-reports.mjs).
// Shared by the page (src/pages/ConstructionReport.tsx) and the build-time HTML (src/seo/render.ts).

export type ReportRow = { address?: string; title?: string; stage?: string; from?: string; units?: number; tama38?: boolean; lat: number; lon: number; date: string };
export type HoodReport = {
  name: string; he: string; lat: number; lon: number;
  month: { requests: number; units: number; tama38: number; stageChanges: number; granted: number; building: number; done: number; sites: number; roads: number; night: number };
  now?: { review: number; granted: number; building: number; sites: number; roads: number; unitsInPipeline: number; tama38: number };
  requests: ReportRow[]; stages: ReportRow[]; streets: { he: string; n: number }[];
};
export type MonthReport = { month: string; generated: string; live: boolean; hoods: Record<string, HoodReport> };
export type ReportIndex = { current: string; months: string[]; pages?: Record<string, string[]> };

export const monthLabel = (m: string, lang: "en" | "he" = "en") =>
  new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

/** Enough happened for a page of its own. */
export const hasContent = (r?: HoodReport) => !!r && (r.month.requests + r.month.stageChanges + r.month.sites) >= 5;

const n = (x: number, one: string, many: string) => `${x.toLocaleString("en-GB")} ${x === 1 ? one : many}`;
const nh = (x: number, one: string, many: string) => (x === 1 ? one : `${x.toLocaleString("he-IL")} ${many}`);

/** The report's opening paragraphs, in plain words. */
export const summaryOf = (r: HoodReport, month: string, lang: "en" | "he" = "en", prev?: HoodReport): string[] => {
  const m = r.month, label = monthLabel(month, lang);
  if (lang === "he") {
    const out = [
      `ב${label} הוגשו ב${r.he} ${nh(m.requests, "בקשה אחת חדשה להיתר בנייה", "בקשות חדשות להיתר בנייה")}${m.units ? `, ל-${m.units.toLocaleString("he-IL")} יחידות דיור` : ""}${m.tama38 ? `, מהן ${m.tama38} לפי תמ״א 38` : ""}.`,
    ];
    if (m.stageChanges) out.push(`${nh(m.stageChanges, "היתר אחד עבר", "היתרים עברו")} לשלב חדש: ${[m.granted && `${m.granted} קיבלו היתר`, m.building && `${m.building} התחילו להיבנות`, m.done && `${m.done} הסתיימו`].filter(Boolean).join(", ") || "שינויי שלב אחרים"}.`);
    const other = [m.sites && `${m.sites} אתרי בנייה חדשים`, m.roads && `${m.roads} עבודות כביש`, m.night && `${m.night} היתרים לעבודות לילה`].filter(Boolean);
    if (other.length) out.push(`נפתחו גם ${other.join(", ")}.`);
    if (r.now) out.push(`נכון לעכשיו יש בשכונה ${r.now.review.toLocaleString("he-IL")} בקשות בבדיקה, ${r.now.granted.toLocaleString("he-IL")} היתרים שעוד לא התחילו להיבנות, ו-${r.now.building.toLocaleString("he-IL")} בנייה פעילה, בסך הכול כ-${r.now.unitsInPipeline.toLocaleString("he-IL")} דירות בדרך.`);
    return out;
  }
  const out = [
    `In ${label}, ${n(m.requests, "new building permit request was", "new building permit requests were")} filed in ${r.name}${m.units ? `, for ${n(m.units, "new home", "new homes")}` : ""}${m.tama38 ? `, ${m.tama38} of them under TAMA 38` : ""}.`,
  ];
  if (prev) {
    const d = m.requests - prev.month.requests;
    if (prev.month.requests && Math.abs(d) >= 2) out[0] += ` That's ${d > 0 ? "up" : "down"} from ${prev.month.requests} the month before.`;
  }
  if (m.stageChanges) out.push(`${n(m.stageChanges, "permit moved", "permits moved")} to a new stage: ${[m.granted && `${m.granted} granted`, m.building && `${m.building} started construction`, m.done && `${m.done} completed`].filter(Boolean).join(", ") || "other stage changes"}.`);
  const other = [m.sites && n(m.sites, "new building site", "new building sites"), m.roads && n(m.roads, "road work", "road works"), m.night && n(m.night, "night work permit", "night work permits")].filter(Boolean);
  if (other.length) out.push(`The city also listed ${other.join(", ")}.`);
  if (r.now) out.push(`Right now there are ${r.now.review.toLocaleString("en-GB")} permit requests under review in ${r.name}, ${r.now.granted.toLocaleString("en-GB")} granted permits not yet built and ${r.now.building.toLocaleString("en-GB")} under construction: about ${r.now.unitsInPipeline.toLocaleString("en-GB")} homes in the pipeline${r.now.tama38 ? `, ${r.now.tama38} of the projects under TAMA 38` : ""}.`);
  return out;
};

export const reportPath = (slug: string, month?: string, current?: string) =>
  `/construction-report/${slug}${month && month !== current ? `/${month}` : ""}`;

/** "דיזנגוף 100" → "Dizengoff 100", using the street list's English names. */
export const addressEn = (address: string | undefined, nameOf: (he: string) => string | undefined) => {
  if (!address) return "";
  const m = /^(.*?)\s+(\d+\S*)$/.exec(address.trim());
  const en = nameOf(m ? m[1] : address.trim());
  return en ? (m ? `${en} ${m[2]}` : en) : address;
};
