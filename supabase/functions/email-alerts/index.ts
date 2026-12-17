// Sends the address alerts. Called by a scheduled job (.github/workflows/send-emails.yml):
//   ?mode=daily    every morning: people on instant alerts get what's new near their addresses since
//                  their last alert (nothing new, no email)
//   ?mode=weekly   Sunday morning: everyone confirmed gets the week near their addresses plus the city
//   ?preview=daily|weekly&lang=en|he   the email for a sample address, as HTML, nothing sent
// Safe to call twice: each subscriber remembers the last day they were sent each kind.
import { adminClient, corsHeaders, ok, err } from "../_shared/utils.ts";
import {
  Alert, Change, Lang, SITE, button, changeRow, changeText, esc, fetchChanges, h1, h2, layout, links, loadTx, near, p, rowsTable, send, small,
} from "../_shared/mail.ts";
import { sendWelcome } from "../_shared/welcome.ts";

const MAX_ROWS = 8;
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

type Section = { alert: Alert; items: (Change & { dist: number })[] };

const section = (s: Section, lang: Lang) => {
  const he = lang === "he";
  const check = `${SITE}/check?lat=${s.alert.lat}&lon=${s.alert.lon}&r=${s.alert.radius}&a=${encodeURIComponent(s.alert.label)}${he ? "&lang=he" : ""}`;
  const more = s.items.length > MAX_ROWS ? (he ? `ועוד ${s.items.length - MAX_ROWS}` : `and ${s.items.length - MAX_ROWS} more`) : "";
  return h2(`${esc(s.alert.label)} <span style="font-weight:400;color:#5b6472">· ${s.alert.radius} ${he ? "מ׳" : "m"}</span>`)
    + (s.items.length
      ? rowsTable(s.items.slice(0, MAX_ROWS).map((c) => changeRow(c, lang)))
      : small(he ? "שבוע שקט: אין רשומות חדשות ליד הכתובת." : "A quiet week: nothing new in the city's records near this address."))
    + small(`<a href="${check}" style="color:#0057ff;font-weight:700">${he ? "לכל מה שקורה ליד הכתובת" : "See everything near this address"}</a>${more ? ` (${more})` : ""}`);
};

const build = async (mode: "daily" | "weekly", lang: Lang, id: string | null, sections: Section[], city?: Record<string, number>) => {
  const he = lang === "he";
  const l = id ? await links(id, lang) : { unsub: `${SITE}/manage`, manage: `${SITE}/manage`, confirm: "" };
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const first = sections.find((s) => s.items.length);
  const daily = mode === "daily";
  const subject = daily
    ? (he ? `חדש ליד ${first?.alert.label ?? "הכתובת שלכם"}: ${total} ${total === 1 ? "עדכון" : "עדכונים"}` : `New near ${first?.alert.label ?? "your address"}: ${total} update${total === 1 ? "" : "s"}`)
    : (he ? "השבוע ליד הבית · Tel Aviv Near Me" : "Your week near home · Tel Aviv Near Me");
  const cityBlock = city ? h2(he ? "השבוע בעיר" : "This week in the city")
    + p(he
      ? `${city.permit ?? 0} היתרי בנייה חדשים, ${city.stage ?? 0} היתרים שעברו שלב, ${city.site ?? 0} אתרי בנייה חדשים, ${city.night ?? 0} עבודות לילה ו-${city.road ?? 0} עבודות כביש.`
      : `${city.permit ?? 0} new building permits, ${city.stage ?? 0} permits moved to a new stage, ${city.site ?? 0} new building sites, ${city.night ?? 0} night works and ${city.road ?? 0} road works.`)
    + button(`${SITE}/${he ? "?lang=he" : ""}`, he ? "בדיקת כתובת נוספת" : "Check another address", "#ffcb05")
    + small(`<a href="${SITE}/events${he ? "?lang=he" : ""}" style="color:#0057ff">${he ? "מה קורה בעיר" : "What's on"}</a> · <a href="${SITE}/construction-noise-rules${he ? "?lang=he" : ""}" style="color:#0057ff">${he ? "הזכויות שלכם מול רעש בנייה" : "Your rights on construction noise"}</a>`) : "";
  const body = [
    h1(daily ? (he ? "חדש ליד הכתובת שלכם" : "New near your address") : (he ? "השבוע ליד הבית" : "Your week near home")),
    p(daily
      ? (he ? "אלה הרשומות החדשות של העירייה ליד הכתובות שאתם עוקבים אחריהן, מאז העדכון האחרון." : "Here's what's new in the city's records near the addresses you watch, since your last update.")
      : (he ? "סיכום השבוע ליד הכתובות שלכם, ומה קרה בשאר העיר." : "Your roundup of the week near your addresses, and what happened across the city.")),
    ...sections.filter((s) => !daily || s.items.length).map((s) => section(s, lang)),
    cityBlock,
    small(he ? "המידע מגיע מהרשומות הפתוחות של עיריית תל אביב-יפו ומתעדכן כל לילה. לפרטים המלאים פנו לעירייה." : "From Tel Aviv-Yafo's open city records, refreshed every night. For the full official details, check with the municipality."),
  ].join("");
  const text = [subject, ...sections.map((s) => `${s.alert.label}\n${s.items.slice(0, MAX_ROWS).map((c) => changeText(c, lang)).join("\n") || "-"}`), `${he ? "ניהול" : "Manage"}: ${l.manage}`, `${he ? "הסרה" : "Unsubscribe"}: ${l.unsub}`].join("\n\n");
  const html = layout({
    lang, body, unsub: l.unsub, manage: l.manage,
    preheader: daily ? (he ? `${total} עדכונים חדשים ליד הבית` : `${total} new updates near home`) : (he ? "מה נבנה, מה נחסם ומה חדש ליד הבית" : "What's being built, closed and new near home"),
    why: he ? "קיבלתם את המייל כי אתם עוקבים אחרי כתובת ב-telavivnearme.com." : "You're getting this because you watch an address on telavivnearme.com.",
  });
  return { subject, html, text, total };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const u = new URL(req.url);
    const changes = await fetchChanges();
    await loadTx(changes.flatMap((c) => [c.title, c.stage]));

    const preview = u.searchParams.get("preview");
    if (preview === "daily" || preview === "weekly") {
      const lang: Lang = u.searchParams.get("lang") === "he" ? "he" : "en";
      const sample: Alert = { label: lang === "he" ? "דיזנגוף 100" : "Dizengoff 100", lat: 32.0789, lon: 34.7740, radius: 500 };
      const since = preview === "daily" ? daysAgo(3) : daysAgo(7);
      const items = near(changes.filter((c) => c.date >= since), sample);
      const city = Object.fromEntries(["permit", "site", "night", "road"].map((k) => [k, changes.filter((c) => c.date >= daysAgo(7) && c.kind === k && c.change === "new").length]));
      city.stage = changes.filter((c) => c.date >= daysAgo(7) && c.change === "stage").length;
      const m = await build(preview, lang, null, [{ alert: sample, items }], preview === "weekly" ? city : undefined);
      return new Response(m.html, { headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" } });
    }

    const secret = Deno.env.get("CRON_SECRET");
    if (secret && u.searchParams.get("key") !== secret && req.headers.get("x-cron-key") !== secret) return err("forbidden", 403);
    // ?mode=welcome: the confirm email for everyone who signed up but never got one (sent once each).
    if (u.searchParams.get("mode") === "welcome") {
      const sb = adminClient();
      const { data: rows, error } = await sb.from("subscribers").select("id, email, preferences").eq("status", "active").is("confirmed_at", null).limit(500);
      if (error) return err(error.message, 500);
      let sent = 0, skipped = 0, failed = 0;
      for (const r of rows ?? []) {
        const prefs = (r.preferences ?? {}) as Record<string, unknown>;
        if (prefs.welcome_sent_at) { skipped++; continue; }
        const res = await sendWelcome({ id: r.id, email: r.email, lang: prefs.lang === "he" ? "he" : "en", name: prefs.name as string | undefined, alerts: (prefs.alerts as Alert[]) ?? [], frequency: String(prefs.frequency ?? "instant") });
        if (!res.ok) { failed++; if (String(res.error).includes("RESEND_API_KEY")) return ok({ needs_secret: true }); continue; }
        sent++;
        await sb.from("subscribers").update({ preferences: { ...prefs, welcome_sent_at: new Date().toISOString() } }).eq("id", r.id);
        await new Promise((x) => setTimeout(x, 250));
      }
      return ok({ mode: "welcome", sent, skipped, failed });
    }
    const mode = u.searchParams.get("mode") === "weekly" ? "weekly" : "daily";
    const day = today();
    const mark = mode === "daily" ? "last_alert_day" : "last_weekly_day";

    const sb = adminClient();
    const { data: subs, error } = await sb.from("subscribers").select("id, email, preferences, confirmed_at").eq("status", "active").not("confirmed_at", "is", null).limit(2000);
    if (error) return err(error.message, 500);

    const weekAgo = daysAgo(7);
    const city = Object.fromEntries(["permit", "site", "night", "road"].map((k) => [k, changes.filter((c) => c.date >= weekAgo && c.kind === k && c.change === "new").length]));
    city.stage = changes.filter((c) => c.date >= weekAgo && c.change === "stage").length;

    let sent = 0, skipped = 0, failed = 0;
    for (const s of subs ?? []) {
      const prefs = (s.preferences ?? {}) as Record<string, unknown>;
      const alerts = (Array.isArray(prefs.alerts) ? prefs.alerts : []) as Alert[];
      if (prefs[mark] === day) { skipped++; continue; }
      if (mode === "daily" && (prefs.frequency === "weekly" || !alerts.length)) { skipped++; continue; }
      if (mode === "weekly" && !alerts.length && !prefs.newsletter) { skipped++; continue; }
      const lang: Lang = prefs.lang === "he" ? "he" : "en";
      // Daily: only what arrived after their last alert (and never before they confirmed); at most 3 days back.
      const dayBeforeConfirm = new Date(Date.parse(String(s.confirmed_at)) - 864e5).toISOString().slice(0, 10);
      const after = [String(prefs.last_alert_day ?? ""), daysAgo(3), dayBeforeConfirm].sort().pop()!;
      const pool = mode === "daily" ? changes.filter((c) => c.date > after) : changes.filter((c) => c.date >= weekAgo);
      const sections = alerts.map((alert) => ({ alert, items: near(pool, alert) }));
      const m = await build(mode, lang, s.id, sections, mode === "weekly" ? city : undefined);
      if (mode === "daily" && m.total === 0) { skipped++; continue; }
      const r = await send({ to: s.email, subject: m.subject, html: m.html, text: m.text, unsub: (await links(s.id, lang)).unsub, tag: mode });
      if (!r.ok) { failed++; if (String(r.error).includes("RESEND_API_KEY")) return ok({ needs_secret: true }); continue; }
      sent++;
      await sb.from("subscribers").update({ preferences: { ...prefs, [mark]: day } }).eq("id", s.id);
      await new Promise((r) => setTimeout(r, 250)); // stay well under Resend's rate limit
    }
    return ok({ mode, sent, skipped, failed });
  } catch (e) {
    return err(e instanceof Error ? e.message : String(e), 500);
  }
});
