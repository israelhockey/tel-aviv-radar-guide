import { describe, expect, it, vi, afterEach } from "vitest";
import { matchStreetNames, parseAddress } from "./addressMatching";
import { resolveInput, searchAddresses } from "./build";

const names = [
  { he: "דיזנגוף", en: "MEIR DIZENGOFF" },
  { he: "בן יהודה", en: "BEN-YEHUDA" },
  { he: "זבוטינסקי", en: "JABOTINSKY" },
  { he: "רוטשילד", en: "ROTHSCHILD" },
];
afterEach(() => vi.unstubAllGlobals());
describe("bilingual address matching", () => {
  it.each([
    ["רח׳ דיזנגוף 100, תל אביב-יפו", "דיזנגוף", 100],
    ["100 Dizengoff Street, Tel Aviv", "dizengoff", 100],
    ["שד׳ רוטשילד 10 תל אביב", "רוטשילד", 10],
    ["רְחוֹב דִיזֶנְגוֹף 100", "דיזנגוף", 100],
    ["בן-יהודה 20", "בן יהודה", 20],
    ["בן־יהודה 20", "בן יהודה", 20],
    ["דיזנגוף100 תל אביב ישראל", "דיזנגוף", 100],
  ])("parses %s", (input, street, number) => {
    expect(parseAddress(input)).toMatchObject({ street, number });
  });
  it("matches Hebrew punctuation to the official spelling", () => {
    expect(matchStreetNames(parseAddress("ז׳בוטינסקי 10").street, names)[0].he).toBe("זבוטינסקי");
  });
  it("matches English hyphens and shortened official street names", () => {
    expect(matchStreetNames("Ben Yehuda", names)[0].he).toBe("בן יהודה");
    expect(matchStreetNames("Dizengoff", names)[0].he).toBe("דיזנגוף");
  });
  it("handles a small spelling variation without matching unrelated streets", () => {
    expect(matchStreetNames("Dizengof", names)[0].he).toBe("דיזנגוף");
    expect(matchStreetNames("Unknown Road", names)).toEqual([]);
  });
  it("prefers exact streets rather than longer containing names", () => {
    expect(matchStreetNames("בן יהודה", [...names, { he: "גבעת בן יהודה" }])).toEqual([names[1]]);
  });
  it("looks up Hebrew and English against the same official street and preserves house numbers", async () => {
    const where: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const params = new URL(url).searchParams;
      if (params.has("returnDistinctValues")) {
        return { ok: true, json: async () => ({ features: params.get("resultOffset") === "0" ? names.map((n) => ({ attributes: { t_rechov: n.he, t_rechov_eng: n.en } })) : [] }) };
      }
      where.push(params.get("where")!);
      return { ok: true, json: async () => ({ features: [{ attributes: { t_ktovet_melea: "דיזנגוף 100", t_rechov: "דיזנגוף", t_rechov_eng: "MEIR DIZENGOFF", ms_bayit: 100, lat: 32.08, lon: 34.77 } }] }) };
    }));
    expect((await searchAddresses("רח׳ דיזנגוף 100 תל אביב"))[0].number).toBe(100);
    expect((await searchAddresses("100 Dizengoff Street, Tel Aviv"))[0].label).toBe("דיזנגוף 100");
    expect(where).toEqual(["(t_rechov = 'דיזנגוף') AND ms_bayit = 100", "(t_rechov = 'דיזנגוף') AND ms_bayit = 100"]);
    expect(await resolveInput("דיזנגוף 99999")).toEqual({ kind: "street", street: "דיזנגוף", number: 99999 });
  });
});