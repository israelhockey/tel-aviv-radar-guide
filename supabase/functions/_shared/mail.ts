// Everything the site's emails share: sending through Resend, signed links (confirm, unsubscribe,
// manage), the branded layout in English and Hebrew, and English labels for the city's Hebrew data.
//
// Secrets (Lovable Cloud → Secrets):
//   RESEND_API_KEY  required to send
//   RESEND_FROM     optional, default "Tel Aviv Near Me <alerts@mail.telavivnearme.com>"
//   REPLY_TO        optional, where replies go
//   EMAIL_SECRET    optional, signs the links; falls back to the service key (never sent anywhere)

export const SITE = "https://telavivnearme.com";
export const FN = `${Deno.env.get("SUPABASE_URL")}/functions/v1`;
export const FROM = Deno.env.get("RESEND_FROM") || "Tel Aviv Near Me <alerts@mail.telavivnearme.com>";
const DATA = "https://raw.githubusercontent.com/israelhockey/tel-aviv-radar-guide/main/public/data/";

export type Lang = "en" | "he";
export type Alert = { label: string; lat: number; lon: number; radius: number; kinds?: string[]; created?: string };

/* ---------------- signed links ---------------- */

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let keyP: Promise<CryptoKey> | null = null;
const key = () => keyP ??= crypto.subtle.importKey("raw", enc.encode("tlvnm-email:" + (Deno.env.get("EMAIL_SECRET") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
const mac = async (id: string) => b64url(await crypto.subtle.sign("HMAC", await key(), enc.encode(id))).slice(0, 32);
/** A token that proves the link came from us, for one subscriber. */
export const sign = async (id: string) => `${id}.${await mac(id)}`;
/** The subscriber id in a token, or null if it was tampered with. */
export const verify = async (t: string | null) => {
  if (!t) return null;
  const [id, m] = t.split(".");
  if (!id || !m || !/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await mac(id)) === m ? id : null;
};
export const links = async (id: string, lang: Lang) => {
  const t = await sign(id);
  return {
    confirm: `${FN}/email-link?a=confirm&t=${t}&lang=${lang}`,
    unsub: `${FN}/email-link?a=unsub&t=${t}&lang=${lang}`,
    manage: `${SITE}/manage?t=${t}&lang=${lang}`,
  };
};

/* ---------------- sending ---------------- */

export const send = async (m: { to: string; subject: string; html: string; text: string; unsub?: string; tag?: string }) => {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY not set" };
  const headers: Record<string, string> = {};
  if (m.unsub) { headers["List-Unsubscribe"] = `<${m.unsub}>`; headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"; }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text, headers,
      ...(Deno.env.get("REPLY_TO") ? { reply_to: Deno.env.get("REPLY_TO") } : {}),
      ...(m.tag ? { tags: [{ name: "kind", value: m.tag }] } : {}),
    }),
  });
  if (!r.ok) { const t = await r.text(); console.error("resend", r.status, t); return { ok: false, error: t }; }
  return { ok: true };
};

/* ---------------- layout ---------------- */

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const NAVY = "#0b1a33", BLUE = "#0057ff", YELLOW = "#ffcb05", MUTED = "#5b6472";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,'Noto Sans Hebrew',sans-serif";

export const button = (href: string, label: string, color = BLUE) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="background:${color};border-radius:10px">
  <a href="${esc(href)}" style="display:inline-block;padding:13px 22px;font:700 16px ${FONT};color:${color === YELLOW ? NAVY : "#ffffff"};text-decoration:none">${esc(label)}</a></td></tr></table>`;
export const h1 = (s: string) => `<h1 style="margin:0 0 12px;font:800 26px/1.2 ${FONT};color:${NAVY}">${s}</h1>`;
export const h2 = (s: string) => `<h2 style="margin:26px 0 8px;font:800 18px/1.3 ${FONT};color:${NAVY}">${s}</h2>`;
export const p = (s: string) => `<p style="margin:0 0 12px;font:400 16px/1.55 ${FONT};color:${NAVY}">${s}</p>`;
export const small = (s: string) => `<p style="margin:0 0 8px;font:400 13px/1.5 ${FONT};color:${MUTED}">${s}</p>`;

export const layout = (o: { lang: Lang; preheader: string; body: string; unsub?: string; manage?: string; why: string }) => {
  const he = o.lang === "he", dir = he ? "rtl" : "ltr", align = he ? "right" : "left";
  const foot = [
    o.manage ? `<a href="${esc(o.manage)}" style="color:${MUTED}">${he ? "ניהול ההתראות" : "Manage your alerts"}</a>` : "",
    o.unsub ? `<a href="${esc(o.unsub)}" style="color:${MUTED}">${he ? "הסרה מרשימת התפוצה" : "Unsubscribe"}</a>` : "",
    `<a href="${SITE}/about" style="color:${MUTED}">${he ? "פרטיות" : "Privacy"}</a>`,
  ].filter(Boolean).join(" &nbsp;·&nbsp; ");
  return `<!DOCTYPE html><html lang="${o.lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Tel Aviv Near Me</title></head>
<body style="margin:0;padding:0;background:#f2f4f8">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f8"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden" dir="${dir}">
<tr><td style="padding:22px 28px 14px;border-bottom:4px solid ${YELLOW}" align="${align}"><a href="${SITE}${he ? "/?lang=he" : ""}"><img src="${SITE}/email/logo.png" width="218" height="48" alt="Tel Aviv Near Me" style="display:block;border:0"></a></td></tr>
<tr><td style="padding:26px 28px 8px;text-align:${align}" dir="${dir}">${o.body}</td></tr>
<tr><td style="padding:18px 28px 26px;text-align:${align};border-top:1px solid #e6e9ef" dir="${dir}">${small(esc(o.why))}${small(foot)}</td></tr>
</table>
<p style="margin:14px 0 0;font:400 12px ${FONT};color:${MUTED}">telavivnearme.com · ${he ? "לא אתר רשמי של עיריית תל אביב-יפו" : "Not an official Tel Aviv-Yafo municipality site"}</p>
</td></tr></table></body></html>`;
};

/* ---------------- city data ---------------- */

export type Change = { date: string; change: "new" | "stage"; kind: string; lat: number; lon: number; key: string; title?: string; stage?: string; from?: string; to?: string; address?: string; hours?: string; units?: number };

export const fetchChanges = async (): Promise<Change[]> => {
  const r = await fetch(`${DATA}build-changes.json?ts=${Date.now()}`);
  if (!r.ok) throw new Error("changes " + r.status);
  return ((await r.json()).changes ?? []) as Change[];
};

export const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
};

// Same hashing as src/lib/live/tx.ts, so the nightly translations can be looked up here too.
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const txHash = (s: string) => { let h = 0x811c9dc5; for (const b of enc.encode(norm(s))) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
const shards = new Map<string, Record<string, string>>();
const HEB = /[֐-׿]/;
export const loadTx = async (texts: (string | undefined)[]) => {
  const need = [...new Set(texts.filter((t): t is string => !!t && HEB.test(t)).map((t) => txHash(t)[0]))].filter((c) => !shards.has(c));
  await Promise.all(need.map(async (c) => {
    try { const r = await fetch(`${DATA}tx/${c}.json`); shards.set(c, r.ok ? await r.json() : {}); } catch { shards.set(c, {}); }
  }));
};
const tx = (s?: string) => (s && HEB.test(s) ? shards.get(txHash(s)[0])?.[txHash(s)] : s);

// Kept in step with STAGE_EN / TYPE_EN in src/lib/live/build.ts.
const STAGE_EN: [RegExp, string][] = [
  [/בתהליך היתר/, "Permit requested, under review"], [/קיים היתר/, "Permit granted"], [/בבניה/, "Under construction"],
  [/תעודת גמר/, "Completed"], [/אכלוס/, "Completed and occupied"], [/תחילת עבודות/, "Works started"],
  [/גמר יסודות/, "Foundations finished"], [/שלד/, "Frame going up"], [/גמר/, "Finishing"],
  [/חסימה הרמטית/, "Road fully closed"], [/צמצום/, "Lanes reduced"],
];
const TYPE_EN: [RegExp, string][] = [
  [/תמ"א ?38|תמא 38/, "TAMA 38 (strengthening and adding floors)"], [/בניה חדשה.*מגדל|מעל 20 קומות/, "New tower"],
  [/בניה חדשה.*מגורים גבוה|בניין מגורים גבוה/, "New high-rise residential building"], [/בניה חדשה.*מגורים/, "New residential building"],
  [/בניה חדשה/, "New building"], [/הריסה/, "Demolition"], [/תוספות בניה|תוספת/, "Additions to an existing building"],
  [/שימוש חורג/, "Change of use"], [/שינויים/, "Alterations"], [/הארכת תוקף/, "Permit extension"], [/מנוף/, "Crane work"],
  [/יציקה/, "Concrete pouring"], [/עבודות לילה/, "Night works"], [/תשתית|ביוב|מים|חשמל|תקשורת/, "Utility works"],
  [/כביש|סלילה|ריבוד/, "Road works"],
];
const pick = (list: [RegExp, string][], s?: string) => (s ? list.find(([re]) => re.test(s))?.[1] ?? tx(s) ?? s : "");
export const stageText = (s: string | undefined, lang: Lang) => (lang === "he" ? s ?? "" : pick(STAGE_EN, s));
export const titleText = (s: string | undefined, lang: Lang) => (lang === "he" ? s ?? "" : pick(TYPE_EN, s));

export const KIND: Record<string, { en: string; he: string; dot: string }> = {
  permit: { en: "Building permit", he: "היתר בנייה", dot: BLUE },
  site: { en: "Building site", he: "אתר בנייה", dot: "#ff5a4e" },
  night: { en: "Night works", he: "עבודות לילה", dot: "#7c4dff" },
  road: { en: "Road works", he: "עבודות כביש", dot: "#f59e0b" },
};

/** One change as an email row. */
export const changeRow = (c: Change & { dist: number }, lang: Lang) => {
  const he = lang === "he", k = KIND[c.kind] ?? { en: c.kind, he: c.kind, dot: MUTED };
  const what = c.change === "stage"
    ? (he ? `שלב חדש: ${esc(c.stage)}` : `New stage: ${esc(stageText(c.stage, lang))}`)
    : esc(stageText(c.stage, lang));
  const when = c.kind === "road" && c.from ? ` · ${esc(c.from)}${c.to ? `–${esc(c.to)}` : ""}` : c.kind === "night" && c.hours ? ` · ${esc(c.hours)}` : "";
  const url = `${SITE}/check?lat=${c.lat}&lon=${c.lon}&r=100${he ? "&lang=he" : ""}`;
  return `<tr><td style="padding:12px 0;border-bottom:1px solid #eef0f4">
  <div style="font:700 12px ${FONT};color:${k.dot};text-transform:uppercase;letter-spacing:.04em">● ${he ? k.he : k.en} · ${c.dist} ${he ? "מ׳" : "m"}</div>
  <div style="font:700 16px/1.35 ${FONT};color:${NAVY};margin:3px 0"><a href="${url}" style="color:${NAVY};text-decoration:none">${esc(titleText(c.title, lang))}</a></div>
  <div style="font:400 14px/1.45 ${FONT};color:${MUTED}">${c.address ? `<span dir="rtl">${esc(c.address)}</span> · ` : ""}${what}${when}</div></td></tr>`;
};
export const rowsTable = (rows: string[]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("")}</table>`;
export const changeText = (c: Change & { dist: number }, lang: Lang) =>
  `- ${titleText(c.title, lang)} (${c.dist} m)${c.address ? `, ${c.address}` : ""}: ${c.change === "stage" ? (lang === "he" ? "שלב חדש: " : "New stage: ") : ""}${stageText(c.stage, lang)}`;

/** Changes near one watched address, nearest first. */
export const near = (changes: Change[], a: Alert) =>
  changes.map((c) => ({ ...c, dist: metres(a, c) })).filter((c) => c.dist <= (a.radius || 250) && (!a.kinds?.length || a.kinds.includes(c.kind))).sort((x, y) => x.dist - y.dist);
