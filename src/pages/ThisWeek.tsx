import { useMemo } from "react";
import { Link } from "react-router-dom";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useI18n } from "@/lib/i18n";
import { useEventsFeed } from "@/lib/live/hooks";
import { eventSlug } from "@/lib/areas";
import { dayLabel, timeOf, weekLabel, weekOf } from "@/lib/thisWeek";
import type { FeedEvent } from "@/lib/live/sources";

// "/this-week": the next seven days in Tel Aviv, from the events feed.

const Item = ({ e, he }: { e: FeedEvent; he: boolean }) => (
  <li className="py-2.5 border-b border-border">
    <Link to={`/event/${eventSlug(e)}`} className="flex gap-3 hover:bg-secondary/50 -mx-2 px-2 rounded">
      {e.image ? <img src={e.image} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded object-cover bg-secondary" /> : <span className="h-14 w-14 shrink-0 rounded bg-secondary" />}
      <span className="min-w-0">
        <span className="block font-bold leading-snug" dir="auto">{e.title}</span>
        <span className="block text-[13px] text-muted-foreground" dir="auto">
          {[e.venue, timeOf(e), e.free ? (he ? "בחינם" : "Free") : e.priceFrom != null ? `₪${Math.round(e.priceFrom)}+` : null].filter(Boolean).join(" · ")}
        </span>
      </span>
    </Link>
  </li>
);

const ThisWeek = () => {
  const { lang } = useI18n();
  const he = lang === "he";
  const { data, isLoading } = useEventsFeed();
  const w = useMemo(() => weekOf(data?.events ?? []), [data]);
  return (
    <SiteLayout>
      <section className="container-page py-10 max-w-4xl">
        <Link to="/events" className="text-[14px] font-semibold text-muted-foreground hover:underline">{he ? "מה קורה" : "What's on"}</Link>
        <h1 className="mt-1 font-display text-[40px] sm:text-[64px] leading-[0.95]">{he ? "השבוע בתל אביב" : "This week in Tel Aviv"}</h1>
        <p className="mt-2 text-[20px] font-semibold">{weekLabel(w, he ? "he" : "en")}</p>
        <p className="mt-3 text-muted-foreground">{isLoading ? "…" : he ? `${w.total} אירועים בשבעת הימים הקרובים, מכל לוחות האירועים בעיר, מתעדכן כל שעתיים.` : `${w.total} events in the next seven days, picked from every listing in the city and updated every two hours.`}</p>

        {w.holidays.length > 0 && (
          <aside className="mt-6 rounded-xl bg-[#0b1a33] text-white px-5 py-4">
            <p className="font-display text-[22px]">{he ? "חגים השבוע" : "Holidays this week"}</p>
            <ul className="mt-2 space-y-1">{w.holidays.map((h) => (
              <li key={h.en} className="text-[15px]"><Link to={`/magazine/${h.slug}`} className="font-semibold underline">{he ? h.he : h.en}</Link>: <span className="text-white/85">{he ? h.whenHe : h.when}</span></li>
            ))}</ul>
          </aside>
        )}

        <div className="mt-8 grid md:grid-cols-2 gap-x-10">
          {w.sections.map((s) => (
            <div key={s.id} className="mt-6">
              <h2 className="font-display text-[26px]">{he ? s.he : s.en}</h2>
              <ul className="mt-1">{s.events.map((e) => <Item key={e.id} e={e} he={he} />)}</ul>
            </div>
          ))}
        </div>

        <h2 className="mt-12 font-display text-[30px]">{he ? "יום אחר יום" : "Day by day"}</h2>
        {w.days.filter((d) => d.events.length).map((d) => (
          <div key={d.key} className="mt-5">
            <h3 className="font-bold text-[18px]">{dayLabel(d.key, he ? "he" : "en")}</h3>
            <ul>{d.events.slice(0, 8).map((e) => <Item key={e.id} e={e} he={he} />)}</ul>
          </div>
        ))}

        <div className="mt-10 flex flex-wrap gap-2">
          <Link to="/events" className="h-11 inline-flex items-center rounded-md bg-[#ffcb05] px-5 font-extrabold text-[#0b1a33]">{he ? "ללוח המלא" : "Full calendar"}</Link>
          <Link to="/free" className="h-11 inline-flex items-center rounded-md bg-secondary px-5 font-bold">{he ? "אירועים בחינם" : "Free events"}</Link>
          <Link to="/magazine/nightlife-guide-tel-aviv" className="h-11 inline-flex items-center rounded-md bg-secondary px-5 font-bold">{he ? "חיי לילה" : "Nightlife guide"}</Link>
        </div>
      </section>
    </SiteLayout>
  );
};

export default ThisWeek;
