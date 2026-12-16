// The welcome email: confirms the address (double opt-in) and says what's coming.
import { Alert, Lang, button, esc, h1, layout, links, p, send, small } from "./mail.ts";

export const sendWelcome = async (s: { id: string; email: string; lang: Lang; name?: string; alerts: Alert[]; frequency: string }) => {
  const he = s.lang === "he";
  const l = await links(s.id, s.lang);
  const hi = s.name ? (he ? `היי ${esc(s.name)},` : `Hi ${esc(s.name)},`) : (he ? "היי," : "Hi,");
  const watched = s.alerts.map((a) => `<li style="margin:0 0 4px"><b>${esc(a.label)}</b> · ${a.radius} ${he ? "מ׳" : "m"}</li>`).join("");
  const freq = s.frequency === "weekly"
    ? (he ? "פעם בשבוע, ביום ראשון בבוקר" : "once a week, on Sunday morning")
    : (he ? "בבוקר שאחרי שמשהו חדש מופיע ברשומות העירייה, וסיכום ביום ראשון" : "the morning after something new shows up in the city's records, plus a Sunday roundup");
  const body = [
    h1(he ? "עוד צעד אחד: אשרו את המייל" : "One more step: confirm your email"),
    p(hi),
    p(he ? "תודה שנרשמתם ל-Tel Aviv Near Me. לחצו על הכפתור כדי שנתחיל לשלוח לכם עדכונים." : "Thanks for signing up to Tel Aviv Near Me. Tap the button so we can start sending you updates."),
    button(l.confirm, he ? "אישור המייל" : "Confirm my email"),
    s.alerts.length ? p(he ? "הכתובות שאתם עוקבים אחריהן:" : "You're watching:") + `<ul style="margin:0 0 14px;padding-${he ? "right" : "left"}:20px;font:16px/1.5 sans-serif;color:#0b1a33">${watched}</ul>` : "",
    p(he ? `מה תקבלו: היתרי בנייה חדשים, אתרי בנייה, עבודות לילה וחסימות כביש ליד הכתובת, ${freq}.` : `What you'll get: new building permits, building sites, night works and road closures near the address, ${freq}.`),
    small(he ? "לא נרשמתם? פשוט התעלמו מהמייל הזה ולא נשלח לכם כלום." : "Didn't sign up? Just ignore this email and we won't send you anything."),
  ].join("");
  const text = [
    he ? "עוד צעד אחד: אשרו את המייל" : "One more step: confirm your email",
    he ? `לאישור: ${l.confirm}` : `Confirm here: ${l.confirm}`,
    ...s.alerts.map((a) => `- ${a.label} (${a.radius} m)`),
    he ? "לא נרשמתם? התעלמו מהמייל." : "Didn't sign up? Ignore this email.",
  ].join("\n\n");
  return send({
    to: s.email, tag: "welcome", unsub: l.unsub,
    subject: he ? "אשרו את המייל שלכם · Tel Aviv Near Me" : "Confirm your email · Tel Aviv Near Me",
    html: layout({ lang: s.lang, preheader: he ? "לחיצה אחת ואתם בפנים" : "One tap and you're in", body, unsub: l.unsub, why: he ? "קיבלתם את המייל כי נרשמתם ב-telavivnearme.com." : "You're getting this because you signed up at telavivnearme.com." }),
    text,
  });
};
