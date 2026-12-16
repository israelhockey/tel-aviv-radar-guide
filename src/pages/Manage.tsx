import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, MailX, Trash2 } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

// Where the links in our emails land: confirmed, unsubscribed, or "manage my alerts".
// Everything goes through the email-link function with the signed token from the email.
type State = { email: string; status: string; confirmed: boolean; frequency: "instant" | "weekly"; newsletter: boolean; alerts: { label: string; radius: number }[] };
const FN = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/email-link`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const call = async (t: string, body?: Record<string, unknown>): Promise<State> => {
  const r = await fetch(`${FN}?a=manage&t=${encodeURIComponent(t)}`, {
    method: body ? "POST" : "GET",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

const Manage = () => {
  const { lang } = useI18n();
  const he = lang === "he";
  const [params] = useSearchParams();
  const t = params.get("t") ?? "";
  const done = params.get("done");
  const [s, setS] = useState<State | null>(null);
  const [bad, setBad] = useState(!!params.get("error") || !t);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => { if (t) call(t).then(setS).catch(() => setBad(true)); }, [t]);
  const update = async (body: Record<string, unknown>) => {
    setBusy(true); setSaved(false);
    try { setS(await call(t, body)); setSaved(true); } catch { setBad(true); } finally { setBusy(false); }
  };

  const L = he ? {
    title: "ההתראות שלי", confirmed: "המייל אושר. מעכשיו תקבלו עדכונים.", unsub: "הוסרתם מרשימת התפוצה. לא נשלח לכם עוד מיילים.",
    bad: "הקישור לא תקין או שפג תוקפו. נסו את הקישור מהמייל האחרון שקיבלתם.", watching: "כתובות במעקב", none: "אין כתובות במעקב.",
    how: "תדירות", instant: "בבוקר שאחרי כל עדכון, וסיכום ביום ראשון", weekly: "רק סיכום ביום ראשון", news: "גם מה קורה בעיר (סיכום שבועי)",
    remove: "הסרה", stop: "הסרה מכל המיילים", back: "חזרה לקבלת מיילים", add: "הוספת כתובת", saved: "נשמר", paused: "המיילים כבויים כרגע.",
  } : {
    title: "My alerts", confirmed: "Email confirmed. Your updates start tomorrow morning.", unsub: "You're unsubscribed. We won't email you again.",
    bad: "This link isn't valid or has expired. Try the link in the latest email we sent you.", watching: "Addresses you watch", none: "You're not watching any addresses.",
    how: "How often", instant: "The morning after anything new, plus a Sunday roundup", weekly: "Just the Sunday roundup", news: "Also what's on in the city (weekly)",
    remove: "Remove", stop: "Unsubscribe from all emails", back: "Turn emails back on", add: "Watch another address", saved: "Saved", paused: "Emails are turned off.",
  };

  return (
    <SiteLayout>
      <section className="container max-w-xl py-12 sm:py-16">
        <h1 className="font-display text-3xl sm:text-4xl mb-6">{L.title}</h1>
        {done === "confirmed" && <p className="mb-6 flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-4 text-emerald-900 dark:text-emerald-200"><CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />{L.confirmed}</p>}
        {done === "unsubscribed" && <p className="mb-6 flex items-start gap-2 rounded-xl bg-muted p-4"><MailX className="h-5 w-5 shrink-0 mt-0.5" />{L.unsub}</p>}
        {bad && <p className="mb-6 rounded-xl bg-muted p-4">{L.bad}</p>}
        {s && !bad && (
          <div className="space-y-8">
            <p className="text-muted-foreground" dir="ltr">{s.email}</p>
            {s.status === "unsubscribed" && <p className="font-semibold">{L.paused}</p>}
            <div>
              <h2 className="font-semibold text-lg mb-3">{L.watching}</h2>
              {s.alerts.length ? (
                <ul className="divide-y rounded-xl border">
                  {s.alerts.map((a, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 p-3">
                      <span><b>{a.label}</b> <span className="text-muted-foreground">· {a.radius} {he ? "מ׳" : "m"}</span></span>
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => update({ remove: i })}><Trash2 className="h-4 w-4 me-1" />{L.remove}</Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted-foreground">{L.none}</p>}
              <Link to="/check" className="inline-block mt-3 text-primary font-semibold underline-offset-4 hover:underline">{L.add}</Link>
            </div>
            <div>
              <h2 className="font-semibold text-lg mb-3">{L.how}</h2>
              {(["instant", "weekly"] as const).map((f) => (
                <label key={f} className="flex items-center gap-3 py-1.5 cursor-pointer">
                  <input type="radio" name="freq" checked={s.frequency === f} disabled={busy} onChange={() => update({ frequency: f })} className="h-4 w-4 accent-[#0057ff]" />
                  {L[f]}
                </label>
              ))}
              <label className="flex items-center gap-3 py-1.5 cursor-pointer">
                <input type="checkbox" checked={s.newsletter} disabled={busy} onChange={(e) => update({ newsletter: e.target.checked })} className="h-4 w-4 accent-[#0057ff]" />
                {L.news}
              </label>
              {saved && <p className="text-sm text-emerald-700 dark:text-emerald-300 mt-2">{L.saved}</p>}
            </div>
            <div className="pt-4 border-t">
              {s.status === "unsubscribed"
                ? <Button disabled={busy} onClick={() => update({ resubscribe: true })}>{L.back}</Button>
                : <Button variant="outline" disabled={busy} onClick={() => update({ unsubscribe: true })}>{L.stop}</Button>}
            </div>
          </div>
        )}
      </section>
    </SiteLayout>
  );
};

export default Manage;
