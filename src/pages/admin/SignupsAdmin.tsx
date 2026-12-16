import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card } from "@/components/ui/card";
import { neighbourhoodOf } from "@/lib/live/geo";

// Everyone who signed up: alerts, the newsletter, the free account. Read-only, for staff.

type Alert = { label?: string; lat: number; lon: number; radius?: number; created?: string };
type Prefs = {
  name?: string; phone?: string; lang?: string; frequency?: string; newsletter?: boolean;
  consent?: { at?: string; alerts?: boolean; newsletter?: boolean; whatsapp?: boolean; version?: string };
  alerts?: Alert[];
};
type Row = { id: string; email: string; status: string; source: string | null; created_at: string; confirmed_at: string | null; preferences: Prefs | null };

const SOURCE_LABEL: Record<string, string> = {
  watch: "Watch box (address page)", "watch-top": "Watch button (top of address page)", nudge: "Popup after searches",
  "report-gate": "Address report", "compare-gate": "Comparison", "build-alerts": "Alerts (older form)", newsletter: "Newsletter",
};
const day = (iso: string) => iso.slice(0, 10);
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" }) : "–");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

const toCsv = (rows: Row[]) => {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["signed_up", "name", "email", "phone", "language", "source", "frequency", "newsletter", "whatsapp_ok", "addresses", "status"];
  const lines = rows.map((r) => {
    const p = r.preferences ?? {};
    const addresses = (p.alerts ?? []).map((a) => `${a.label || `${a.lat},${a.lon}`} (${a.radius ?? 250} m)`).join("; ");
    return [r.created_at, p.name, r.email, p.phone, p.lang, r.source, p.frequency, p.newsletter || p.consent?.newsletter ? "yes" : "no", p.consent?.whatsapp ? "yes" : "no", addresses, r.status].map(esc).join(",");
  });
  return [head.join(","), ...lines].join("\n");
};

const Bars = ({ data }: { data: { k: string; n: number }[] }) => {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <div className="flex items-end gap-[3px] h-32">
      {data.map((d) => (
        <div key={d.k} className="flex-1 flex flex-col items-center justify-end h-full" title={`${d.k}: ${d.n}`}>
          <div className="w-full rounded-t bg-[#0057ff]" style={{ height: `${(d.n / max) * 100}%`, minHeight: d.n ? 3 : 0 }} />
        </div>
      ))}
    </div>
  );
};

const List = ({ title, rows }: { title: string; rows: [string, number][] }) => (
  <Card className="p-5 border-2">
    <p className="kicker text-accent">{title}</p>
    {rows.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nothing yet.</p> : (
      <ul className="mt-3 space-y-1.5 text-sm">
        {rows.slice(0, 10).map(([k, n]) => (
          <li key={k} className="flex justify-between gap-3"><span className="truncate" dir="auto">{k}</span><span className="font-bold tabular-nums">{n}</span></li>
        ))}
      </ul>
    )}
  </Card>
);

const count = (xs: string[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

const SignupsAdmin = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [source, setSource] = useState("all");
  const [only, setOnly] = useState<"all" | "address" | "newsletter" | "phone">("all");
  const [open, setOpen] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    const all: Row[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await supabase.from("subscribers").select("*").order("created_at", { ascending: false }).range(from, from + 999);
      if (error) { setError(error.message); break; }
      all.push(...((data ?? []) as unknown as Row[]));
      if (!data || data.length < 1000) break;
    }
    setRows(all); setLoading(false);
  };
  useEffect(() => { document.title = "Sign-ups — Tel Aviv Near Me admin"; load(); }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    const alerts = rows.flatMap((r) => r.preferences?.alerts ?? []);
    const since = (ms: number) => rows.filter((r) => now - Date.parse(r.created_at) < ms).length;
    const days = [...Array(30)].map((_, i) => day(new Date(now - (29 - i) * 864e5).toISOString()));
    const perDay = days.map((k) => ({ k, n: rows.filter((r) => day(r.created_at) === k).length }));
    return {
      total: rows.length, today: since(864e5), week: since(7 * 864e5),
      withAddress: rows.filter((r) => (r.preferences?.alerts ?? []).length).length, addresses: alerts.length,
      phone: rows.filter((r) => r.preferences?.phone).length,
      newsletter: rows.filter((r) => r.preferences?.newsletter || r.preferences?.consent?.newsletter).length,
      whatsapp: rows.filter((r) => r.preferences?.consent?.whatsapp).length,
      weekly: rows.filter((r) => r.preferences?.frequency === "weekly").length,
      perDay,
      bySource: count(rows.map((r) => SOURCE_LABEL[r.source ?? ""] ?? r.source ?? "unknown")),
      byLang: count(rows.map((r) => (r.preferences?.lang === "he" ? "Hebrew" : "English"))),
      byHood: count(alerts.map((a) => neighbourhoodOf({ lat: a.lat, lon: a.lon })?.en ?? "Other")),
      byStreet: count(alerts.map((a) => (a.label ?? "").replace(/\s*\d+\s*[א-ת]?$/, "").trim()).filter(Boolean)),
    };
  }, [rows]);

  const sources = useMemo(() => [...new Set(rows.map((r) => r.source ?? "unknown"))], [rows]);
  const shown = useMemo(() => rows.filter((r) => {
    const p = r.preferences ?? {};
    if (source !== "all" && (r.source ?? "unknown") !== source) return false;
    if (only === "address" && !(p.alerts ?? []).length) return false;
    if (only === "newsletter" && !(p.newsletter || p.consent?.newsletter)) return false;
    if (only === "phone" && !p.phone) return false;
    if (q) {
      const t = q.toLowerCase();
      const hay = [r.email, p.name, p.phone, ...(p.alerts ?? []).map((a) => a.label)].join(" ").toLowerCase();
      if (!hay.includes(t)) return false;
    }
    return true;
  }), [rows, q, source, only]);

  const download = () => {
    const blob = new Blob(["﻿" + toCsv(shown)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tel-aviv-near-me-signups-${day(new Date().toISOString())}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const tiles = [
    { label: "Total sign-ups", value: stats.total },
    { label: "Last 24 hours", value: stats.today },
    { label: "Last 7 days", value: stats.week },
    { label: "Watching an address", value: `${stats.withAddress}`, sub: `${stats.addresses} addresses in all` },
    { label: "Gave a phone number", value: stats.phone, sub: pct(stats.phone, stats.total) },
    { label: "Want the newsletter", value: stats.newsletter, sub: pct(stats.newsletter, stats.total) },
    { label: "OK with WhatsApp", value: stats.whatsapp },
    { label: "Weekly digest", value: stats.weekly, sub: `${stats.total - stats.weekly} instant` },
  ];

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="font-display text-4xl font-black tracking-tight">Sign-ups</h1>
          <p className="text-muted-foreground mt-1">Everyone who signed up for alerts, the newsletter or a free account.</p>
        </div>
        <div className="ms-auto flex gap-2">
          <button onClick={load} className="h-10 rounded-md border-2 border-foreground px-4 font-bold inline-flex items-center gap-2"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button>
          <button onClick={download} disabled={!shown.length} className="h-10 rounded-md bg-foreground text-background px-4 font-bold inline-flex items-center gap-2 disabled:opacity-50"><Download className="h-4 w-4" />Export CSV ({shown.length})</button>
        </div>
      </div>

      {error && <p className="mt-6 rounded-md border-2 border-destructive p-4 text-sm">Couldn't load sign-ups: {error}. If you're not an admin or editor yet, see the note at the top of the page.</p>}

      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <Card key={t.label} className="p-4 border-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t.label}</p>
            <p className="font-display text-4xl font-black mt-1 tabular-nums">{loading ? "…" : t.value}</p>
            {t.sub && !loading && <p className="text-xs text-muted-foreground mt-0.5">{t.sub}</p>}
          </Card>
        ))}
      </div>

      <Card className="mt-6 p-5 border-2">
        <div className="flex items-baseline justify-between">
          <p className="kicker text-accent">Sign-ups per day, last 30 days</p>
          <p className="text-xs text-muted-foreground">{stats.perDay[0]?.k} → {stats.perDay[29]?.k}</p>
        </div>
        <div className="mt-4"><Bars data={stats.perDay} /></div>
      </Card>

      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <List title="Where they signed up" rows={stats.bySource} />
        <List title="Language" rows={stats.byLang} />
        <List title="Neighbourhoods watched" rows={stats.byHood} />
        <List title="Streets watched" rows={stats.byStreet} />
      </div>

      <Card className="mt-6 p-5 border-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone or address" className="h-10 w-full rounded-md border-2 border-border bg-background pl-9 pr-3 text-sm" />
          </div>
          <select value={source} onChange={(e) => setSource(e.target.value)} className="h-10 rounded-md border-2 border-border bg-background px-3 text-sm">
            <option value="all">All sources</option>
            {sources.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s] ?? s}</option>)}
          </select>
          {(["all", "address", "newsletter", "phone"] as const).map((k) => (
            <button key={k} onClick={() => setOnly(k)} className={`h-10 rounded-md px-3 text-sm font-bold ${only === k ? "bg-foreground text-background" : "bg-secondary"}`}>
              {{ all: "Everyone", address: "Watching an address", newsletter: "Newsletter", phone: "Has phone" }[k]}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground border-b-2 border-foreground">
                <th className="py-2 pr-3">Signed up</th><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Phone</th>
                <th className="py-2 pr-3">Addresses</th><th className="py-2 pr-3">Alerts</th><th className="py-2 pr-3">Newsletter</th><th className="py-2 pr-3">Source</th><th className="py-2">Lang</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const p = r.preferences ?? {};
                const alerts = p.alerts ?? [];
                return [
                  <tr key={r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className="border-b border-border hover:bg-secondary/60 cursor-pointer align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.created_at)}</td>
                    <td className="py-2 pr-3" dir="auto">{p.name || "–"}</td>
                    <td className="py-2 pr-3">{r.email}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{p.phone || "–"}{p.consent?.whatsapp ? " · WhatsApp OK" : ""}</td>
                    <td className="py-2 pr-3" dir="auto">{alerts.length ? alerts.map((a) => a.label || `${a.lat.toFixed(4)}, ${a.lon.toFixed(4)}`).join(" · ") : "–"}</td>
                    <td className="py-2 pr-3">{alerts.length ? (p.frequency === "weekly" ? "Weekly" : "Instant") : "–"}</td>
                    <td className="py-2 pr-3">{p.newsletter || p.consent?.newsletter ? "Yes" : "No"}</td>
                    <td className="py-2 pr-3">{SOURCE_LABEL[r.source ?? ""] ?? r.source ?? "–"}</td>
                    <td className="py-2">{p.lang === "he" ? "HE" : "EN"}</td>
                  </tr>,
                  open === r.id && (
                    <tr key={`${r.id}-x`} className="bg-secondary/40">
                      <td colSpan={9} className="p-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div>
                            <p className="font-bold">Watched addresses</p>
                            {alerts.length ? (
                              <ul className="mt-1 space-y-1">
                                {alerts.map((a, i) => (
                                  <li key={i}>
                                    <Link to={`/check?lat=${a.lat}&lon=${a.lon}&r=${a.radius ?? 250}&a=${encodeURIComponent(a.label ?? "")}`} target="_blank" className="underline" dir="auto">{a.label || `${a.lat}, ${a.lon}`}</Link>
                                    <span className="text-muted-foreground"> · {a.radius ?? 250} m · {neighbourhoodOf({ lat: a.lat, lon: a.lon })?.en ?? "–"} · added {fmt(a.created)}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : <p className="text-muted-foreground">None.</p>}
                          </div>
                          <div>
                            <p className="font-bold">Consent</p>
                            <p className="text-muted-foreground">
                              Given {fmt(p.consent?.at ?? r.created_at)} · alerts {p.consent?.alerts ? "yes" : "no"} · newsletter {p.consent?.newsletter ? "yes" : "no"} · WhatsApp {p.consent?.whatsapp ? "yes" : "no"}{p.consent?.version ? ` · wording of ${p.consent.version}` : ""}
                            </p>
                            <p className="mt-2 font-bold">Status</p>
                            <p className="text-muted-foreground">{r.status}{r.confirmed_at ? `, confirmed ${fmt(r.confirmed_at)}` : ", email not confirmed yet"}</p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
          {!loading && shown.length === 0 && <p className="py-8 text-center text-muted-foreground">No sign-ups match.</p>}
        </div>
      </Card>
      <p className="mt-4 text-xs text-muted-foreground">Personal data: keep exports private and delete them when you're done. People can ask to be removed at any time.</p>
    </AdminShell>
  );
};

export default SignupsAdmin;
