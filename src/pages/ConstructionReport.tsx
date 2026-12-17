import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useI18n } from "@/lib/i18n";
import { fetchData } from "@/lib/live/sources";
import { stageEn, typeEn } from "@/lib/live/build";
import { useTx } from "@/lib/live/tx";
import { NEIGHBOURHOODS } from "@/lib/live/geo";
import { hoodSlug } from "@/lib/areas";
import { checkUrl } from "@/components/build/AddressSearch";
import { streetName, streetPath, type Street } from "@/lib/streets";
import { addressEn, monthLabel, reportPath, summaryOf, type MonthReport, type ReportIndex, type ReportRow } from "@/lib/reports";

// "/construction-report/florentin" (this month) and "/construction-report/florentin/2026-11" (archive).

const useIndex = () => useQuery({ queryKey: ["reports-index"], staleTime: 30 * 60e3, queryFn: async () => (await (await fetchData("reports/index.json")).json()) as ReportIndex });
const useMonth = (m?: string) => useQuery({ queryKey: ["report", m], enabled: !!m, staleTime: 30 * 60e3, queryFn: async () => (await (await fetchData(`reports/${m}.json`)).json()) as MonthReport });
const useStreets = () => useQuery({ queryKey: ["streets"], staleTime: Infinity, queryFn: async () => ((await (await fetchData("streets.json")).json()).streets ?? []) as Street[] });

const Row = ({ r, he, stage, enName }: { r: ReportRow; he: boolean; stage?: boolean; enName: (h: string) => string | undefined }) => {
  useTx([r.title, r.stage]);
  return (
    <li className="py-3 border-b border-border">
      <Link to={checkUrl(r.lat, r.lon, he ? r.address ?? "" : addressEn(r.address, enName), 100)} className="block hover:bg-secondary/50 -mx-2 px-2 rounded">
        <span className="block font-bold leading-snug" dir="auto">{he ? r.title : typeEn(r.title)}</span>
        <span className="mt-1 flex flex-wrap gap-1.5 text-[13px] text-muted-foreground">
          <span dir="auto">{he ? r.address : addressEn(r.address, enName)}</span>
          {r.units ? <span>· {r.units} {he ? "יח״ד" : "homes"}</span> : null}
          {r.tama38 ? <span className="rounded bg-[#ffcb05] text-[#0b1a33] px-1.5 font-bold">{he ? "תמ״א 38" : "TAMA 38"}</span> : null}
          {r.stage ? <span className="rounded bg-secondary px-1.5 font-semibold text-foreground">{stage ? (he ? "עכשיו: " : "Now: ") : ""}{he ? r.stage : stageEn(r.stage)}</span> : null}
        </span>
      </Link>
    </li>
  );
};

const Index = ({ idx, rep, he }: { idx: ReportIndex; rep?: MonthReport; he: boolean }) => (
  <div className="container-page py-10 max-w-3xl">
    <h1 className="font-display text-[40px] sm:text-[60px] leading-[0.95]">{he ? "דוחות בנייה לפי שכונה" : "Construction reports by neighbourhood"}</h1>
    <p className="mt-4 text-[18px] text-muted-foreground">{he ? "כל חודש אנחנו מסכמים מה נבנה בכל שכונה בתל אביב, מתוך הרשומות של העירייה." : "Every month we sum up what's being built in each Tel Aviv neighbourhood, from the city's own records."}</p>
    <ul className="mt-6 grid sm:grid-cols-2 gap-3">
      {NEIGHBOURHOODS.filter((h) => rep?.hoods[hoodSlug(h)]).map((h) => {
        const r = rep!.hoods[hoodSlug(h)];
        return (
          <li key={h.en}><Link to={reportPath(hoodSlug(h))} className="block rounded-lg border border-border p-4 hover:bg-secondary/50">
            <span className="block font-bold text-[18px]">{he ? h.he : h.en}</span>
            <span className="text-[14px] text-muted-foreground">{monthLabel(idx.current, he ? "he" : "en")} · {r.month.requests} {he ? "בקשות חדשות" : "new requests"} · {r.month.stageChanges} {he ? "שינויי שלב" : "stage changes"}</span>
          </Link></li>
        );
      })}
    </ul>
  </div>
);

const ConstructionReport = () => {
  const { hood: slug, month: mParam } = useParams();
  const { lang } = useI18n();
  const he = lang === "he";
  const idx = useIndex();
  const month = mParam ?? idx.data?.current;
  const rep = useMonth(month);
  const streets = useStreets();
  const hood = NEIGHBOURHOODS.find((h) => hoodSlug(h) === slug);
  const months = idx.data?.months ?? [];
  const prevM = month ? months[months.indexOf(month) + 1] : undefined;
  const prev = useMonth(prevM);

  if (!idx.data || (slug && !rep.data && !rep.isError)) return <SiteLayout><div className="container-page py-16"><div className="h-80 rounded-xl bg-secondary animate-pulse" /></div></SiteLayout>;
  if (!slug) return <SiteLayout><Index idx={idx.data} rep={rep.data} he={he} /></SiteLayout>;
  const r = rep.data?.hoods[slug ?? ""];
  if (!hood || !r || !month) return <SiteLayout><div className="container-page py-20"><h1 className="font-display text-[36px]">{he ? "אין דוח לחודש הזה" : "No report for this month"}</h1><Link to="/construction-report" className="mt-4 inline-block underline">{he ? "כל הדוחות" : "All reports"}</Link></div></SiteLayout>;

  const name = he ? hood.he : hood.en;
  const byHe = new Map((streets.data ?? []).filter((s) => s.en).map((s) => [s.he, s]));
  const enName = (h: string) => { const s = byHe.get(h); return s ? streetName(s) ?? undefined : undefined; };
  const archive = months.filter((m) => m !== month && (m === idx.data!.current || idx.data!.pages?.[m]?.includes(slug))).slice(0, 8);
  const N = (x: number) => x.toLocaleString(he ? "he-IL" : "en-GB");
  const tiles = [
    { n: r.month.requests, en: "New permit requests", he: "בקשות חדשות להיתר" },
    { n: r.month.units, en: "Homes requested", he: "יחידות דיור מבוקשות" },
    { n: r.month.granted, en: "Permits granted", he: "היתרים שניתנו" },
    { n: r.month.building, en: "Construction started", he: "התחילו להיבנות" },
    { n: r.month.done, en: "Completed", he: "הסתיימו" },
    { n: r.month.sites + r.month.roads, en: "New sites and road works", he: "אתרים ועבודות כביש חדשים" },
  ];

  return (
    <SiteLayout>
      <section className="container-page py-10 max-w-3xl">
        <Link to={`/area/${slug}`} className="text-[14px] font-semibold text-muted-foreground hover:underline">{name}</Link>
        <h1 className="mt-1 font-display text-[38px] sm:text-[60px] leading-[0.95]">{he ? `מה בונים ב${name}: ${monthLabel(month, "he")}` : `What's being built in ${name}: ${monthLabel(month)}`}</h1>
        <div className="mt-5 space-y-3 text-[18px] leading-relaxed">{summaryOf(r, month, he ? "he" : "en", prev.data?.hoods[slug]).map((p, i) => <p key={i}>{p}</p>)}</div>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {tiles.map((t) => (
            <div key={t.en} className="rounded-[8px] bg-secondary p-3">
              <p className="font-poster text-[30px] leading-none tabular">{N(t.n)}</p>
              <p className="mt-1 text-[13px] leading-snug">{he ? t.he : t.en}</p>
            </div>
          ))}
        </div>
        {r.requests.length > 0 && (<>
          <h2 className="mt-10 font-display text-[28px]">{he ? "בקשות חדשות להיתר" : "New permit requests"}</h2>
          <ul>{r.requests.map((x, i) => <Row key={i} r={x} he={he} enName={enName} />)}</ul>
        </>)}
        {r.stages.length > 0 && (<>
          <h2 className="mt-10 font-display text-[28px]">{he ? "היתרים שהתקדמו" : "Permits that moved forward"}</h2>
          <ul>{r.stages.map((x, i) => <Row key={i} r={x} he={he} stage enName={enName} />)}</ul>
        </>)}
        {r.streets.length > 0 && (<>
          <h2 className="mt-10 font-display text-[28px]">{he ? "הרחובות העמוסים" : "Busiest streets"}</h2>
          <p className="mt-2 flex flex-wrap gap-2">{r.streets.map((s) => {
            const st = byHe.get(s.he);
            return st ? <Link key={s.he} to={streetPath(st, he)} className="rounded-full bg-secondary px-3 py-1 font-semibold hover:underline">{he ? s.he : streetName(st)}</Link> : <span key={s.he} className="rounded-full bg-secondary px-3 py-1" dir="rtl">{s.he}</span>;
          })}</p>
        </>)}
        <div className="mt-8 flex flex-wrap gap-2">
          <Link to={checkUrl(hood.lat, hood.lon, name, 600)} className="h-11 inline-flex items-center rounded-md bg-[#ffcb05] px-5 font-extrabold text-[#0b1a33]">{he ? "לכל ההיתרים במפה" : "See every permit on the map"}</Link>
          <Link to="/check" className="h-11 inline-flex items-center rounded-md bg-secondary px-5 font-bold">{he ? "בדיקת הכתובת שלך" : "Check your address"}</Link>
        </div>
        {archive.length > 0 && (<>
          <h2 className="mt-10 font-display text-[24px]">{he ? "דוחות קודמים" : "Earlier reports"}</h2>
          <ul className="mt-2 flex flex-wrap gap-3">{archive.map((m) => <li key={m}><Link to={reportPath(slug, m, idx.data!.current)} className="underline">{monthLabel(m, he ? "he" : "en")}</Link></li>)}</ul>
        </>)}
        <p className="mt-10 text-[13px] text-muted-foreground">{he ? "מתוך הרשומות הפתוחות של עיריית תל אביב-יפו להיתרי בנייה ובנייה, מתעדכן כל לילה. גבולות השכונות משוערים." : "From Tel Aviv-Yafo's open building permit and construction records, refreshed nightly. Neighbourhood boundaries are approximate."}</p>
      </section>
    </SiteLayout>
  );
};

export default ConstructionReport;
