import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card } from "@/components/ui/card";
import { fetchData } from "@/lib/live/sources";

// /admin/health: the monthly content check (scripts/content-health.mjs), so you know what to refresh.
type Item = { slug: string; title: string; last?: string; age?: number; name?: string; date?: string; words?: number };
type Report = { generated: string; stale: Item[]; missing: Item[]; upcoming: Item[]; short: Item[] };

const Section = ({ title, hint, items, line }: { title: string; hint: string; items: Item[]; line: (i: Item) => string }) => (
  <Card className="p-5">
    <h2 className="text-lg font-bold">{title} <span className="text-muted-foreground font-normal">({items.length})</span></h2>
    <p className="text-sm text-muted-foreground mt-1">{hint}</p>
    {items.length ? (
      <ul className="mt-3 divide-y">{items.map((i, n) => (
        <li key={n} className="py-2 flex items-baseline justify-between gap-3">
          <a href={`/magazine/${i.slug}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline" dir="auto">{i.name ? `${i.name} · ` : ""}{i.title}</a>
          <span className="text-sm text-muted-foreground shrink-0">{line(i)}</span>
        </li>
      ))}</ul>
    ) : <p className="mt-3 text-sm">Nothing to do here.</p>}
  </Card>
);

const HealthAdmin = () => {
  useEffect(() => { document.title = "Content check — Tel Aviv Near Me"; }, []);
  const { data } = useQuery({ queryKey: ["content-health"], queryFn: async () => (await (await fetchData("content-health.json")).json()) as Report });
  return (
    <AdminShell>
      <h1 className="text-2xl font-black">Content check</h1>
      <p className="text-muted-foreground mt-1">Runs on the 1st of every month{data ? `; last run ${new Date(data.generated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : ""}. Guides are edited in <code>src/content/articles</code>.</p>
      {!data ? <p className="mt-6">Loading…</p> : (
        <div className="mt-6 grid gap-4">
          <Section title="Holidays coming up" hint="Holiday guides for the next 45 days. Check events, opening hours and transport, then update." items={data.upcoming} line={(i) => `holiday ${i.date} · updated ${i.last}`} />
          <Section title="Places to check" hint="Picks that no longer appear in the city's map data. Often this means the place has closed or moved." items={data.missing} line={() => "check if open"} />
          <Section title="Not updated in 90+ days" hint="Read through, fix anything out of date, and set a new 'updated' date." items={data.stale} line={(i) => `${i.age} days`} />
          <Section title="Short guides" hint="Under 500 words. Longer, more useful guides rank better." items={data.short} line={(i) => `${i.words} words`} />
        </div>
      )}
    </AdminShell>
  );
};

export default HealthAdmin;
