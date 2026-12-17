// Google Analytics 4 (property "Tel Aviv Near Me"). Loaded only on the real site, never in
// Lovable's editor or previews, and never on admin pages. No ads features: ad storage stays off.
// Visitors from the EU, EEA, UK and Switzerland are asked first (consent defaults to denied there);
// everyone can switch it off from the small notice or the privacy page.
export const GA_ID = "G-07QZ22QW5H";
const HOSTS = ["telavivnearme.com", "www.telavivnearme.com"];
const KEY = "dtla.analytics";
const EEA = ["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE","IS","LI","NO","GB","CH"];

type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag } }

// Robots: crawlers and SEO scanners run the page too and were most of the first day's "visitors"
// (0 seconds each). Known bots and automated browsers are never counted, and nothing is sent until
// the visitor does something a person does (moves, scrolls, taps, types) or stays 10 seconds.
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|preview|scan|fetch|python|curl|wget|axios|node|go-http|java\/|phantom|puppeteer|playwright|selenium|chrome-lighthouse|facebookexternalhit|embedly|semrush|ahrefs|mj12|dotbot|petal|yandex|baidu|bing|duckduck|applebot|google/i;
export const isBot = () => {
  if (typeof navigator === "undefined") return true;
  const n = navigator as Navigator & { webdriver?: boolean };
  return !!n.webdriver || BOT.test(n.userAgent) || !n.languages?.length || window.outerWidth === 0;
};
export const analyticsOn = () => typeof window !== "undefined" && HOSTS.includes(window.location.hostname) && !isBot();

let human = false;
const queue: unknown[][] = [];
const send = (...args: unknown[]) => { if (human && window.gtag) window.gtag(...args); else queue.push(args); };
const waitForHuman = () => {
  const go = () => {
    if (human) return;
    human = true;
    ["pointermove", "pointerdown", "scroll", "keydown", "touchstart", "wheel"].forEach((e) => window.removeEventListener(e, go));
    clearTimeout(timer);
    load();
    queue.splice(0).forEach((a) => window.gtag!(...a));
  };
  ["pointermove", "pointerdown", "scroll", "keydown", "touchstart", "wheel"].forEach((e) => window.addEventListener(e, go, { passive: true, once: true }));
  const timer = setTimeout(() => { if (document.visibilityState === "visible") go(); }, 10000);
};
export const getChoice = (): "granted" | "denied" | null => {
  try { const v = localStorage.getItem(KEY); return v === "granted" || v === "denied" ? v : null; } catch { return null; }
};

let started = false;
export const startAnalytics = () => {
  if (started || !analyticsOn()) return;
  started = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer!.push(arguments); } as Gtag;
  const choice = getChoice();
  window.gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", region: EEA });
  window.gtag("consent", "default", { analytics_storage: choice ?? "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  if (choice) window.gtag("consent", "update", { analytics_storage: choice });
  window.gtag("js", new Date());
  // Page views are sent by the router on every page change (see AnalyticsTracker).
  window.gtag("config", GA_ID, { send_page_view: false, anonymize_ip: true });
  waitForHuman();
};
const load = () => {
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
};

export const setChoice = (v: "granted" | "denied") => {
  try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ }
  window.gtag?.("consent", "update", { analytics_storage: v });
  window.dispatchEvent(new Event("dtla:analytics"));
};

export const pageView = (path: string) => {
  if (!analyticsOn() || path.startsWith("/admin") || path.startsWith("/auth")) return;
  send("event", "page_view", { page_location: window.location.href, page_path: path, page_title: document.title, language: document.documentElement.lang || undefined });
};

/** A named event: sign-ups, address checks, shares. Never send names, emails or exact addresses. */
export const track = (name: string, params: Record<string, string | number | boolean | undefined> = {}) => {
  if (!analyticsOn()) return;
  send("event", name, params);
};
