/** Compare user spelling with the city's bilingual street catalogue, not interface language. */
export const normalizeAddressText = (value: string) => value.normalize("NFKC")
  .replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u200e\u200f\u202a-\u202e]/g, "")
  .replace(/["'״׳‘’“”]/g, "")
  .replace(/[-־.,/]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

export const parseAddress = (input: string) => {
  let text = normalizeAddressText(input);
  for (let i = 0; i < 2; i++) text = text
    .replace(/(?:\s+|^)(?:תל אביב(?: יפו)?|tel aviv(?: yafo| jaffa)?|israel|ישראל)$/i, "").trim();
  text = text.replace(/([א-תa-z])(\d)/gi, "$1 $2")
    .replace(/^(?:רחוב|רח|שדרות|שדרה|שד|דרך|סמטת|street|st|boulevard|blvd|road)\s+/i, "");
  const number = /(?:^|\s)(\d+)(?:\s*([א-תa-z]))?(?=\s|$)/i.exec(text);
  if (number) text = `${text.slice(0, number.index)} ${text.slice(number.index + number[0].length)}`.trim();
  text = text.replace(/\s+(?:street|st|boulevard|blvd|road)$/i, "");
  return { street: text, number: number ? Number(number[1]) : undefined, suffix: number?.[2] };
};

type StreetName = { he: string; en?: string };
const distance = (a: string, b: string) => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++) next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (a[i] === b[j] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
};

export const matchStreetNames = (query: string, names: StreetName[]) => {
  const needle = normalizeAddressText(query);
  if (needle.length < 2) return [];
  const tokens = needle.split(" ");
  const scored = names.map((name) => {
    const score = Math.min(...[name.he, name.en].filter(Boolean).map((label) => {
      const hay = normalizeAddressText(label!);
      if (hay === needle) return 0;
      if (hay.split(" ").sort().join(" ") === [...tokens].sort().join(" ")) return 1;
      if (tokens.every((t) => hay.split(" ").includes(t))) return 2;
      if (hay.startsWith(needle)) return 3;
      if (hay.includes(needle)) return 4;
      const compact = needle.replace(/ /g, "");
      const delta = distance(compact, hay.replace(/ /g, ""));
      return compact.length >= 5 && delta <= (compact.length >= 9 ? 2 : 1) ? 5 + delta : Infinity;
    }));
    return { name, score };
  }).filter((s) => Number.isFinite(s.score)).sort((a, b) => a.score - b.score || a.name.he.localeCompare(b.name.he));
  // Exact names take precedence over longer street names containing the same words.
  const best = scored[0]?.score;
  return scored.filter((s) => best <= 1 ? s.score === best : true).map((s) => s.name)
    .filter((s, i, all) => all.findIndex((n) => n.he === s.he) === i).slice(0, 8);
};