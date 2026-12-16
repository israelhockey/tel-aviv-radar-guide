import { getChoice, setChoice } from "@/lib/analytics";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useI18n } from "@/lib/i18n";

// About us, how the site makes money, and privacy: in plain words.
const EN = {
  title: "About Tel Aviv Near Me",
  about: [
    "Tel Aviv Near Me is a free, independent guide to Tel Aviv-Yafo: what's on, where to eat and drink, the beach, getting around, and the city as it is right now.",
    "Our live data comes from open sources: the City of Tel Aviv-Yafo's public map service (events, parking, beaches, shuttles), OpenStreetMap contributors (places and opening hours), Open-Meteo (weather and sea), Hebcal (Shabbat and holidays), public ticketing listings and news outlets' public feeds. Photos are from Wikimedia Commons and credited where they appear.",
    "Our guides are written by us. Nobody pays to be included in a guide, and we never accept payment for a recommendation.",
  ],
  affTitle: "How we make money",
  aff: [
    "Some links on this site are affiliate links: for example to hotel booking sites, tours and travel services. If you book through one, the partner may pay us a small commission. It costs you nothing extra, and it's how we keep the site free.",
    "Affiliate links are marked for search engines as sponsored, and pages that carry them say so. They never decide what we recommend: the places in our guides are chosen first, and links are added afterwards where they help.",
    "If we ever show a paid placement (a sponsored listing or a featured job), it will be clearly labelled as such.",
  ],
  privTitle: "Privacy",
  priv: [
    "We use Google Analytics to count visits and see which pages help people, so we can improve the site. It sets cookies on our own site only, with IP addresses shortened, and no advertising or ad-personalisation features. You can say no from the notice at the bottom of the page, and visitors from the EU, EEA, UK and Switzerland are asked before anything is set. We don't sell or share personal data.",
    "Your preferences (language, light or dark theme, cached map data) are kept in your own browser's storage and never sent to us.",
    "If you sign up for alerts or the newsletter, or submit something to us, we keep what you gave us (your name, email, the addresses you watch and, if you chose to add it, your mobile number) only to provide that service. We email you about your addresses because you asked; we send the weekly roundup or WhatsApp messages only if you ticked those boxes. Every email has an unsubscribe link, and you can ask us to delete your details at any time.",
    "The site loads map tiles, photos and some live data directly from third parties (OpenFreeMap, Wikimedia, the City of Tel Aviv-Yafo, Open-Meteo). Those services see your IP address, as with any website. When you follow a link to another site, including a partner, that site's own privacy policy applies.",
    "Location: if you tap \"near me\", your browser asks first, and your location is used only on your device to sort results. It is never sent to us.",
  ],
  contactTitle: "Contact",
  contact: "Spotted a mistake, want your business or event listed, or want to work with us?",
  contactCta: "Send it to us",
};

const AnalyticsChoice = () => {
  const { lang } = useI18n();
  const he = lang === "he";
  const [v, setV] = useState(getChoice());
  const pick = (x: "granted" | "denied") => { setChoice(x); setV(x); };
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md bg-secondary p-3 text-[15px]">
      <span className="font-semibold">{he ? "Google Analytics באתר הזה:" : "Google Analytics on this site:"}</span>
      <button onClick={() => pick("granted")} aria-pressed={v !== "denied"} className={`h-9 rounded-md px-3 font-bold ${v !== "denied" ? "bg-foreground text-background" : "bg-background"}`}>{he ? "מופעל" : "On"}</button>
      <button onClick={() => pick("denied")} aria-pressed={v === "denied"} className={`h-9 rounded-md px-3 font-bold ${v === "denied" ? "bg-foreground text-background" : "bg-background"}`}>{he ? "כבוי" : "Off"}</button>
    </div>
  );
};

const HE: typeof EN = {
  title: "על Tel Aviv Near Me",
  about: [
    "Tel Aviv Near Me הוא מדריך חינמי ועצמאי לתל אביב-יפו: מה קורה, איפה לאכול ולשתות, הים, התחבורה, והעיר כמו שהיא עכשיו.",
    "הנתונים החיים מגיעים ממקורות פתוחים: שירות המפות הציבורי של עיריית תל אביב-יפו (אירועים, חניה, חופים, שאטלים), תורמי OpenStreetMap (מקומות ושעות), Open-Meteo (מזג אוויר וים), Hebcal (שבת וחגים), רשימות כרטוס ציבוריות ופידים ציבוריים של אתרי חדשות. התמונות מוויקישיתוף, עם קרדיט במקום.",
    "את המדריכים אנחנו כותבים. אף אחד לא משלם כדי להיכלל במדריך, ואנחנו לא מקבלים תשלום על המלצה.",
  ],
  affTitle: "איך אנחנו מרוויחים",
  aff: [
    "חלק מהקישורים באתר הם קישורי שותפים: למשל לאתרי הזמנת מלונות, סיורים ושירותי נסיעות. אם מזמינים דרכם, השותף עשוי לשלם לנו עמלה קטנה. זה לא עולה לכם דבר, וכך האתר נשאר חינמי.",
    "קישורי שותפים מסומנים למנועי חיפוש כממומנים, ודפים שבהם הם מופיעים אומרים זאת. הם לא קובעים מה אנחנו ממליצים: המקומות נבחרים קודם, והקישורים נוספים אחר כך כשהם עוזרים.",
    "אם נציג אי פעם מיקום בתשלום (רישום ממומן או משרה מקודמת), הוא יסומן בבירור.",
  ],
  privTitle: "פרטיות",
  priv: [
    "אנחנו משתמשים ב-Google Analytics כדי לספור ביקורים ולראות אילו עמודים עוזרים, כדי לשפר את האתר. הוא שומר עוגיות באתר שלנו בלבד, עם כתובת IP מקוצרת, ובלי פיצ׳רים של פרסום. אפשר לסרב בהודעה בתחתית העמוד, ומבקרים מהאיחוד האירופי, בריטניה ושווייץ נשאלים לפני שמשהו נשמר. אנחנו לא מוכרים ולא משתפים מידע אישי.",
    "ההעדפות שלכם (שפה, מצב כהה או בהיר, נתוני מפה שמורים) נשמרות בדפדפן שלכם בלבד ולא נשלחות אלינו.",
    "אם נרשמתם להתראות או לניוזלטר, או שלחתם לנו משהו, נשמור את מה שמסרתם (שם, מייל, הכתובות שאתם עוקבים אחריהן ואם בחרתם, מספר נייד) רק כדי לתת את השירות. נשלח לכם מיילים על הכתובות שלכם כי ביקשתם; את הסיכום השבועי או הודעות וואטסאפ נשלח רק אם סימנתם זאת. בכל מייל יש קישור להסרה, ואפשר לבקש מאיתנו למחוק את הפרטים בכל עת.",
    "האתר טוען אריחי מפה, תמונות וחלק מהנתונים החיים ישירות מצדדים שלישיים (OpenFreeMap, ויקימדיה, עיריית תל אביב-יפו, Open-Meteo). שירותים אלה רואים את כתובת ה-IP שלכם, כמו בכל אתר. כשעוברים לאתר אחר, כולל שותף, חלה מדיניות הפרטיות שלו.",
    "מיקום: אם לוחצים \"לידי\", הדפדפן שואל קודם, והמיקום משמש רק במכשיר שלכם למיון התוצאות. הוא לא נשלח אלינו.",
  ],
  contactTitle: "צרו קשר",
  contact: "מצאתם טעות, רוצים שהעסק או האירוע שלכם יופיעו, או רוצים לעבוד איתנו?",
  contactCta: "שלחו לנו",
};

const About = () => {
  const { lang } = useI18n();
  const c = lang === "he" ? HE : EN;
  useEffect(() => {
    document.title = `${c.title} · Tel Aviv Near Me`;
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [c.title]);
  return (
    <SiteLayout>
      <section className="bg-[#ffcb05] text-[#0b1a33]">
        <div className="container-page py-10 sm:py-14"><h1 className="font-display text-[40px] sm:text-[64px] leading-[0.95]">{c.title}</h1></div>
      </section>
      <div className="container-page max-w-3xl text-[17px] leading-relaxed">
        <div className="mt-8 space-y-4">{c.about.map((p, i) => <p key={i}>{p}</p>)}</div>
        <h2 id="affiliates" className="mt-12 font-display text-[30px] scroll-mt-24">{c.affTitle}</h2>
        <div className="mt-3 space-y-4">{c.aff.map((p, i) => <p key={i}>{p}</p>)}</div>
        <h2 id="privacy" className="mt-12 font-display text-[30px] scroll-mt-24">{c.privTitle}</h2>
        <div className="mt-3 space-y-4">{c.priv.map((p, i) => <p key={i}>{p}</p>)}</div>
        <AnalyticsChoice />
        <h2 id="contact" className="mt-12 font-display text-[30px] scroll-mt-24">{c.contactTitle}</h2>
        <p className="mt-3">{c.contact} <Link to="/submit" className="text-sea underline underline-offset-4">{c.contactCta}</Link></p>
      </div>
    </SiteLayout>
  );
};

export default About;
