// Signs someone up (name, email, optional phone, consents) and/or adds an address to their alerts. One row per email; each email can watch
// several addresses (up to 5) and choose instant alerts or a weekly digest.
// It only ever adds or updates: nothing about a subscriber is returned to the caller.
import { adminClient, corsHeaders, ok, err } from "../_shared/utils.ts";
import { sendWelcome } from "../_shared/welcome.ts";

// New sign-ups, and people who never confirmed (at most once an hour), get the confirm email.
const welcome = async (sb: ReturnType<typeof adminClient>, id: string, email: string, prefs: Record<string, unknown>) => {
  const last = Date.parse(String(prefs.welcome_sent_at ?? "")) || 0;
  if (Date.now() - last < 3600e3) return;
  const r = await sendWelcome({ id, email, lang: prefs.lang === "he" ? "he" : "en", name: prefs.name as string | undefined, alerts: (prefs.alerts as Alert[]) ?? [], frequency: String(prefs.frequency ?? "instant") });
  if (r.ok) await sb.from("subscribers").update({ preferences: { ...prefs, welcome_sent_at: new Date().toISOString() } }).eq("id", id);
};

import type { Alert } from "../_shared/mail.ts";
const MAX = 5;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const a = body.alert as Alert | undefined;
    const name = String(body.name ?? "").trim().slice(0, 80);
    const phone = String(body.phone ?? "").replace(/[^\d+]/g, "").slice(0, 20) || undefined;
    const consent = body.consent && typeof body.consent === "object" ? {
      version: String(body.consent.version ?? "").slice(0, 20), at: new Date().toISOString(),
      alerts: !!a, newsletter: !!body.newsletter, whatsapp: !!body.whatsapp && !!phone,
    } : undefined;
    const source = String(body.source ?? "build-alerts").slice(0, 40);
    const frequency = body.frequency === "weekly" ? "weekly" : "instant";
    const lang = body.lang === "he" ? "he" : "en";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return err("bad email");
    if (a && (!Number.isFinite(a.lat) || !Number.isFinite(a.lon) || Math.abs(a.lat - 32.08) > 0.12 || Math.abs(a.lon - 34.79) > 0.12)) return err("bad address");
    const alert: Alert | undefined = a && {
      label: String(a.label ?? "").slice(0, 120), lat: +a.lat.toFixed(6), lon: +a.lon.toFixed(6),
      radius: [100, 250, 500].includes(a.radius) ? a.radius : 250,
      kinds: Array.isArray(a.kinds) ? a.kinds.map(String).slice(0, 10) : undefined, created: new Date().toISOString(),
    };

    const sb = adminClient();
    const { data: row } = await sb.from("subscribers").select("id, preferences, status, confirmed_at").eq("email", email).maybeSingle();
    if (!row) {
      const preferences = { name, phone, lang, frequency, consent, newsletter: !!body.newsletter, alerts: alert ? [alert] : [] };
      const { data: created, error } = await sb.from("subscribers").insert({ email, source, preferences }).select("id").single();
      if (error || !created) return err("could not save", 500);
      await welcome(sb, created.id, email, preferences).catch((e) => console.error("welcome", e));
      return ok({ ok: true, count: 1 });
    }
    const prefs = (row.preferences ?? {}) as Record<string, unknown>;
    const alerts = (Array.isArray(prefs.alerts) ? prefs.alerts : []) as Alert[];
    // Same spot (within ~30 m) replaces the old entry, so changing the radius doesn't duplicate it.
    const same = (x: Alert) => !!alert && Math.abs(x.lat - alert.lat) < 0.0003 && Math.abs(x.lon - alert.lon) < 0.0003;
    const next = alert ? [...alerts.filter((x) => !same(x)), alert] : alerts;
    if (next.length > MAX) return ok({ ok: false, full: true, count: alerts.length });
    const merged = { ...prefs, ...(name ? { name } : {}), ...(phone ? { phone } : {}), lang, frequency, ...(consent ? { consent } : {}), newsletter: !!body.newsletter || !!prefs.newsletter, alerts: next };
    // Signing up again after unsubscribing turns emails back on, but only after they confirm again.
    const again = row.status === "unsubscribed";
    const { error } = await sb.from("subscribers").update({ preferences: merged, ...(again ? { status: "active", confirmed_at: null } : {}) }).eq("id", row.id);
    if (error) return err("could not save", 500);
    if (again || !row.confirmed_at) await welcome(sb, row.id, email, merged).catch((e) => console.error("welcome", e));
    return ok({ ok: true, count: next.length });
  } catch {
    return err("bad request");
  }
});
