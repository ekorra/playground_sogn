import { DOMParser } from "@xmldom/xmldom";
import { describe, expect, it } from "vitest";
import { ROUTE_MAX_POINTS, type RoutePoint } from "@/lib/preferences/routes";
import { buildGpx, gpxFileName, parseGpx, type ParseXml } from "@/lib/routes/gpx";
import {
  SHARE_LINK_MAX_LENGTH,
  buildShareLink,
  decodeRoute,
  encodeRoute,
  parseShareHash,
} from "@/lib/routes/share-link";
import { simplifyToCount } from "@/lib/routes/simplify";

const parseXml: ParseXml = (text) =>
  new DOMParser({
    onError: (level, message) => {
      if (level !== "warning") throw new Error(message);
    },
  }).parseFromString(text, "text/xml") as unknown as Document;

const points: RoutePoint[] = [
  { lat: 61.28512, lng: 6.99301 },
  { lat: 61.3, lng: 7.01 },
  { lat: 61.29999, lng: -7.01 },
];
const wave = (count: number): RoutePoint[] =>
  Array.from({ length: count }, (_, i) => ({
    lat: 61 + Math.round(Math.sin(i / 40) * 2000) / 1e5,
    lng: 7 + i / 1e5,
  }));
const gpx = (body: string) =>
  `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;
const trkpt = (lat: string, lon: string) => `<trkpt lat="${lat}" lon="${lon}"/>`;

describe("GPX (Spec 23, del 4)", () => {
  it("gir samme navn og punkter fram og tilbake, også med spesialtegn", () => {
    const name = `Blåfjell <"Øst" & 'vest'> 🎿`;
    expect(parseGpx(buildGpx({ name, points }), "x.gpx", parseXml)).toEqual([
      { name, points, simplified: false },
    ]);
  });

  it("fjerner tegn som ikke er lov i XML", () => {
    const text = buildGpx({ name: "A\u0000B\ud800C", points });
    expect(text).toContain("<name>ABC</name>");
  });

  it("leser flere spor og ruter, slår sammen segmenter og hopper over tomme", () => {
    const text = gpx(
      `<metadata><name>Fil</name></metadata>
       <trk><name>Spor</name>
         <trkseg>${trkpt("61", "7")}${trkpt("61.1", "7")}</trkseg>
         <trkseg>${trkpt("61.1", "7")}${trkpt("61.2", "7")}</trkseg></trk>
       <trk><trkseg>${trkpt("61", "7")}</trkseg></trk>
       <rte><rtept lat="61" lon="7"><name>Punkt</name></rtept><rtept lat="62" lon="7"/></rte>`,
    );
    expect(parseGpx(text, "min-tur.gpx", parseXml)).toEqual([
      {
        name: "Spor",
        points: [
          { lat: 61, lng: 7 },
          { lat: 61.1, lng: 7 },
          { lat: 61.2, lng: 7 },
        ],
        simplified: false,
      },
      {
        name: "min-tur",
        points: [
          { lat: 61, lng: 7 },
          { lat: 62, lng: 7 },
        ],
        simplified: false,
      },
    ]);
  });

  it("forenkler lange spor og melder fra", () => {
    const [route] = parseGpx(buildGpx({ name: "Lang", points: wave(3000) }), "", parseXml)!;
    expect(route.points).toHaveLength(ROUTE_MAX_POINTS);
    expect(route.simplified).toBe(true);
  });

  it("kutter lange navn", () => {
    const text = buildGpx({ name: "å".repeat(80), points });
    expect(parseGpx(text, "", parseXml)?.[0].name).toBe("å".repeat(60));
  });

  it("avviser ugyldige filer", () => {
    const seg = (a: string) => gpx(`<trk><trkseg>${trkpt("61", "7")}${a}</trkseg></trk>`);
    for (const text of [
      "",
      "ikke xml",
      "<html><body/></html>",
      gpx(""),
      seg("").replace("</trk>", ""),
      seg(trkpt("95", "7")),
      seg(trkpt("", "7")),
      seg(trkpt("0x10", "7")),
      seg('<trkpt lat="61"/>'),
      `<!DOCTYPE gpx [<!ENTITY a "b">]>${seg(trkpt("62", "7"))}`,
    ]) {
      expect(parseGpx(text, "x.gpx", parseXml), text).toBeNull();
    }
  });

  it("lager filnavn av rutenavnet", () => {
    expect(gpxFileName("Blåfjell – Ærfuglen & Øst")).toBe("blafjell-aerfuglen-ost.gpx");
    expect(gpxFileName("../../🎿")).toBe("rute.gpx");
  });
});

describe("forenkling", () => {
  it("beholder endene og de største utslagene", () => {
    const line: RoutePoint[] = [
      { lat: 61, lng: 7 },
      { lat: 61.00001, lng: 7.01 },
      { lat: 61.05, lng: 7.02 },
      { lat: 61.00001, lng: 7.03 },
      { lat: 61, lng: 7.04 },
    ];
    expect(simplifyToCount(line, 3)).toEqual([line[0], line[2], line[4]]);
    expect(simplifyToCount(line, 5)).toBe(line);
  });
});

describe("delbar lenke (Spec 23, del 4)", () => {
  const route = { name: "Togga 🎿 æøå", points };

  it("gir samme rute fram og tilbake", () => {
    const link = buildShareLink("https://app.example", route)!;
    expect(link).toMatch(/^https:\/\/app\.example\/#rute=1\.[A-Za-z0-9_-]+$/);
    expect(parseShareHash(new URL(link).hash)).toEqual({ status: "ok", route });
  });

  it("avviser alle kuttede lenker", () => {
    const data = encodeRoute(route);
    for (let i = 0; i < data.length; i += 1) {
      expect(decodeRoute(data.slice(0, i))).toBeNull();
    }
    expect(decodeRoute(`${data}AAAA`)).toBeNull();
  });

  it("avviser ugyldig innhold", () => {
    expect(decodeRoute(encodeRoute({ name: "a", points: [points[0]] }))).toBeNull();
    expect(decodeRoute(encodeRoute({ name: "a".repeat(61), points }))).toBeNull();
    expect(decodeRoute(encodeRoute({ name: " ", points }))).toBeNull();
    expect(
      decodeRoute(encodeRoute({ name: "a", points: [{ lat: 89, lng: 7 }, points[0]] })),
    ).toBeNull();
    expect(decodeRoute(encodeRoute({ name: "a", points: wave(501) }))).toBeNull();
  });

  it("skiller mellom ingen rute, ødelagt lenke og nyere format", () => {
    expect(parseShareHash("")).toBeNull();
    expect(parseShareHash("#annet")).toBeNull();
    expect(parseShareHash("#rute=1.%%%")).toEqual({ status: "invalid" });
    expect(parseShareHash("#rute=")).toEqual({ status: "invalid" });
    expect(parseShareHash("#rute=2.abc")).toEqual({ status: "newer-version" });
  });

  it("lager ikke lenker over grensen", () => {
    const far = Array.from({ length: 500 }, (_, i) => ({ lat: 61 + (i % 2), lng: 7 + (i % 3) }));
    expect(buildShareLink("https://app.example", { name: "a", points: far })).toBeNull();
    const link = buildShareLink("https://app.example", { name: "a", points: wave(300) });
    expect(link!.length).toBeLessThanOrEqual(SHARE_LINK_MAX_LENGTH);
  });
});
