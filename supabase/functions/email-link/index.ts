// The links in our emails. Every request carries a signed token (see _shared/mail.ts), so it can only
// touch the one subscriber the email was sent to.
//   GET  ?a=confirm&t=…   confirm the email, then go to the site's "confirmed" page
//   GET  ?a=unsub&t=…     unsubscribe, then go to the site's "unsubscribed" page
//   POST ?a=unsub&t=…     one-click unsubscribe from the mail app (RFC 8058)
//   GET  ?a=manage&t=…    what this subscriber watches (for /manage)
//   POST ?a=manage&t=…    { frequency?, newsletter?, remove?: index, resubscribe?: true }
import { adminClient, corsHeaders, ok, err } from "../_shared/utils.ts";
import { SITE, verify } from "../_shared/mail.ts";

const go = (path: string) => new Response(null, { status: 302, headers: { Location: `${SITE}${path}` } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const u = new URL(req.url);
  const a = u.searchParams.get("a");
  const lang = u.searchParams.get("lang") === "he" ? "he" : "en";
  const id = await verify(u.searchParams.get("t"));
  const sb = adminClient();
  if (!id) return a === "manage" ? err("bad link", 403) : go(`/manage?error=link&lang=${lang}`);
  const { data: row } = await sb.from("subscribers").select("id, email, status, confirmed_at, preferences").eq("id", id).maybeSingle();
  if (!row) return a === "manage" ? err("not found", 404) : go(`/manage?error=gone&lang=${lang}`);
  const prefs = (row.preferences ?? {}) as Record<string, unknown>;
  const t = u.searchParams.get("t");

  if (a === "confirm") {
    await sb.from("subscribers").update({ status: "active", confirmed_at: row.confirmed_at ?? new Date().toISOString() }).eq("id", id);
    return go(`/manage?t=${t}&done=confirmed&lang=${lang}`);
  }
  if (a === "unsub") {
    await sb.from("subscribers").update({ status: "unsubscribed", preferences: { ...prefs, unsubscribed_at: new Date().toISOString() } }).eq("id", id);
    return req.method === "POST" ? ok({ ok: true }) : go(`/manage?t=${t}&done=unsubscribed&lang=${lang}`);
  }
  if (a === "manage") {
    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const alerts = Array.isArray(prefs.alerts) ? [...prefs.alerts] : [];
      if (Number.isInteger(body.remove) && body.remove >= 0 && body.remove < alerts.length) alerts.splice(body.remove, 1);
      const next = {
        ...prefs, alerts,
        ...(body.frequency === "weekly" || body.frequency === "instant" ? { frequency: body.frequency } : {}),
        ...(typeof body.newsletter === "boolean" ? { newsletter: body.newsletter } : {}),
        ...(body.lang === "he" || body.lang === "en" ? { lang: body.lang } : {}),
      };
      const patch: Record<string, unknown> = { preferences: next };
      if (body.resubscribe === true) { patch.status = "active"; patch.confirmed_at = row.confirmed_at ?? new Date().toISOString(); }
      if (body.unsubscribe === true) patch.status = "unsubscribed";
      const { error } = await sb.from("subscribers").update(patch).eq("id", id);
      if (error) return err("could not save", 500);
      Object.assign(row, patch);
    }
    const p = (row.preferences ?? {}) as Record<string, unknown>;
    const [user, domain] = String(row.email).split("@");
    return ok({
      email: `${user.slice(0, 2)}${"•".repeat(Math.max(1, user.length - 2))}@${domain}`,
      status: row.status, confirmed: !!row.confirmed_at,
      frequency: p.frequency ?? "instant", newsletter: !!p.newsletter, lang: p.lang ?? "en",
      alerts: (Array.isArray(p.alerts) ? p.alerts : []).map((x: { label?: string; radius?: number }) => ({ label: x.label, radius: x.radius })),
    });
  }
  return err("unknown action");
});
