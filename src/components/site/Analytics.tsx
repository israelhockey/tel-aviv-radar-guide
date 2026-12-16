import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { analyticsOn, getChoice, pageView, setChoice, startAnalytics } from "@/lib/analytics";
import { useI18n } from "@/lib/i18n";

/** Sends a page view on every route change, after the page has set its title. */
export const AnalyticsTracker = () => {
  const { pathname, search } = useLocation();
  useEffect(() => { startAnalytics(); }, []);
  useEffect(() => {
    const t = window.setTimeout(() => pageView(pathname + search), 400);
    return () => window.clearTimeout(t);
  }, [pathname, search]);
  return null;
};

/** A small, dismissible notice about analytics, shown once. */
export const AnalyticsNotice = () => {
  const { lang } = useI18n();
  const he = lang === "he";
  const [show, setShow] = useState(false);
  useEffect(() => { if (analyticsOn() && !getChoice()) setShow(true); }, []);
  if (!show) return null;
  const pick = (v: "granted" | "denied") => { setChoice(v); setShow(false); };
  return (
    <div role="region" aria-label={he ? "הודעת פרטיות" : "Privacy notice"} className="fixed inset-x-3 bottom-[76px] lg:bottom-4 z-[70] mx-auto max-w-[560px] rounded-[12px] bg-[#0b1a33] text-white p-4 shadow-2xl print:hidden">
      <p className="text-[14px] leading-snug">
        {he ? "אנחנו משתמשים ב-Google Analytics כדי לספור ביקורים ולשפר את האתר. בלי פרסומות ובלי מכירת מידע." : "We use Google Analytics to count visits and improve the site. No ads, and we never sell data."}{" "}
        <Link to="/privacy" className="underline">{he ? "פרטיות" : "Privacy"}</Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button onClick={() => pick("granted")} className="h-10 rounded-md bg-[#ffcb05] text-[#0b1a33] px-4 font-extrabold">{he ? "בסדר" : "OK"}</button>
        <button onClick={() => pick("denied")} className="h-10 rounded-md bg-white/15 px-4 font-bold">{he ? "לא, תודה" : "No thanks"}</button>
      </div>
    </div>
  );
};
