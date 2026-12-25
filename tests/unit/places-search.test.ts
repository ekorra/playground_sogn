import { describe, expect, it } from "vitest";
import anestFixture from "../fixtures/kartverket-stedsnavn-anest.json";
import skjerdinganeFixture from "../fixtures/kartverket-stedsnavn-skjerdingane.json";
import toggaFixture from "../fixtures/kartverket-stedsnavn-togga.json";
import {
  SOGNDAL_SEARCH_MUNICIPALITIES,
  isAllowedPlaceType,
  isPriorityPeakType,
} from "@/config/places";
import {
  buildKartverketSearchUrl,
  deduplicateCandidates,
  getDefaultSkiSpotPlaces,
  getPlaceSpotId,
  mergeAndRankPlaces,
  normalizePlaceQuery,
  parseKartverketCandidates,
  rankPlaces,
  searchLocalSkiSpots,
  splitMatchHighlight,
  type PlaceResult,
} from "@/lib/places/search";

describe("normalizePlaceQuery", () => {
  it("trims, strips wildcard/separator characters, and preserves Norwegian æøå", () => {
    expect(normalizePlaceQuery("  Anestølen*? & ")).toEqual({
      ok: true,
      query: "Anestølen",
      normalizedKey: "anestølen",
    });

    expect(normalizePlaceQuery("  ÆØÅ   topp ")).toEqual({
      ok: true,
      query: "ÆØÅ topp",
      normalizedKey: "æøå topp",
    });
  });

  it("rejects missing, 1-char, >60-char, and special-char-only queries", () => {
    expect(normalizePlaceQuery(null).ok).toBe(false);
    expect(normalizePlaceQuery("").ok).toBe(false);
    expect(normalizePlaceQuery("a").ok).toBe(false);
    expect(normalizePlaceQuery("a*?").ok).toBe(false);
    expect(normalizePlaceQuery("***").ok).toBe(false);
    expect(normalizePlaceQuery("??&&").ok).toBe(false);
    expect(normalizePlaceQuery("---").ok).toBe(false);
    expect(normalizePlaceQuery("x".repeat(61)).ok).toBe(false);
    expect(normalizePlaceQuery("x".repeat(60)).ok).toBe(true);
  });
});

describe("places config & Kartverket URL", () => {
  it("includes overlapping Vestland municipalities around SOGNDAL_BBOX", () => {
    const codes = SOGNDAL_SEARCH_MUNICIPALITIES.map((m) => m.code);
    expect(codes).toContain("4640"); // Sogndal
    expect(codes).toContain("4644"); // Luster
    expect(codes).toContain("4639"); // Vik
    expect(codes).toContain("4642"); // Lærdal
    expect(codes).toContain("4643"); // Årdal
    expect(codes).toContain("4647"); // Sunnfjord (Kjøsnesfjorden)
  });

  it("allows mountain/terrain/water/ski/settlement types and excludes farms, properties, and addresses", () => {
    expect(isAllowedPlaceType("Fjell")).toBe(true);
    expect(isAllowedPlaceType("topp")).toBe(true);
    expect(isAllowedPlaceType("Botn")).toBe(true);
    expect(isAllowedPlaceType("Seter")).toBe(true);
    expect(isAllowedPlaceType("Innsjø")).toBe(true);
    expect(isAllowedPlaceType("Turisthytte")).toBe(true);
    expect(isAllowedPlaceType("Skiheis")).toBe(true);
    expect(isAllowedPlaceType("Tettsted")).toBe(true);

    expect(isAllowedPlaceType("Bruk")).toBe(false);
    expect(isAllowedPlaceType("Gård")).toBe(false);
    expect(isAllowedPlaceType("Gardsbruk")).toBe(false);
    expect(isAllowedPlaceType("Adresse")).toBe(false);
    expect(isAllowedPlaceType("Gate")).toBe(false);
    expect(isAllowedPlaceType("Veg")).toBe(false);
    expect(isAllowedPlaceType("Eiendom")).toBe(false);
    expect(isAllowedPlaceType("Teig")).toBe(false);

    expect(isPriorityPeakType("Fjell")).toBe(true);
    expect(isPriorityPeakType("Topp")).toBe(true);
    expect(isPriorityPeakType("Innsjø")).toBe(false);
  });

  it("builds api.kartverket.no URL with fuzzy=false, trailing wildcard, and utkoordsys=4258", () => {
    const url = new URL(buildKartverketSearchUrl("togga", "4640"));
    expect(url.origin).toBe("https://api.kartverket.no");
    expect(url.pathname).toBe("/stedsnavn/v1/navn");
    expect(url.searchParams.get("sok")).toBe("togga*");
    expect(url.searchParams.get("fuzzy")).toBe("false");
    expect(url.searchParams.get("utkoordsys")).toBe("4258");
    expect(url.searchParams.get("kommunenummer")).toBe("4640");
  });
});

describe("parseKartverketCandidates & filtering", () => {
  it("filters out Bruk and out-of-bbox entries for togga fixture", () => {
    const candidates = parseKartverketCandidates(toggaFixture);
    // Out-of-bbox Toggafjellet (Bergen) and Bruk (Toggagard) must be removed.
    expect(candidates.map((c) => c.place.name)).toEqual(["Togga", "Togga"]);
    expect(candidates.every((c) => c.place.elevationM === null)).toBe(true);
  });

  it("keeps Luster mountain hits inside SOGNDAL_BBOX and removes Adresse for skjerdingane fixture", () => {
    const candidates = parseKartverketCandidates(skjerdinganeFixture);
    expect(candidates.length).toBe(2);
    expect(candidates[0].place.municipality).toBe("Luster");
    expect(candidates.some((c) => c.place.type === "Adresse")).toBe(false);
  });

  it("keeps Seter and Innsjø and removes Veg, Gård, and historical/rejected entries for anest fixture", () => {
    const candidates = parseKartverketCandidates(anestFixture);
    expect(candidates.map((c) => `${c.place.name}:${c.place.type}`)).toEqual([
      "Anestølen:Seter",
      "Anestølsvatnet:Innsjø",
    ]);
  });

  it("tolerates ASCII fallback keys (skrivemate, ost)", () => {
    const parsed = parseKartverketCandidates({
      navn: [
        {
          skrivemate: "Åsen",
          navneobjekttype: "Topp",
          navnestatus: "hovednavn",
          stedsnummer: 999,
          kommuner: [{ kommunenavn: "Vik" }],
          representasjonspunkt: { ost: 6.58, nord: 61.09 },
        },
      ],
    });
    expect(parsed).toHaveLength(1);
    expect(parsed[0].place).toEqual({
      id: "ssr:999",
      name: "Åsen",
      type: "Topp",
      municipality: "Vik",
      lat: 61.09,
      lon: 6.58,
      elevationM: null,
    });
  });
});

describe("deduplication, local ski spots, ranking, and highlighting", () => {
  it("deduplicates matching names within 300 m, preferring spot: and hovednavn", () => {
    const remote = parseKartverketCandidates(toggaFixture);
    const dedupedRemote = deduplicateCandidates(remote);
    expect(dedupedRemote).toHaveLength(1);
    expect(dedupedRemote[0].place.id).toBe("ssr:310001");

    const local = searchLocalSkiSpots("togga");
    const merged = mergeAndRankPlaces(local, remote, "togga");
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe("spot:togga");
    expect(merged[0].elevationM).toBe(1203);
    expect(getPlaceSpotId(merged[0])).toBe("togga");
  });

  it("returns all 7 local ski spots by default", () => {
    const spots = getDefaultSkiSpotPlaces();
    expect(spots).toHaveLength(7);
    expect(spots.every((s) => s.id.startsWith("spot:") && s.elevationM !== null)).toBe(true);
  });

  it("ranks spots first, then prefix matches, then peaks, then Norwegian alphabetical order, capped at 8", () => {
    const items: PlaceResult[] = [
      { id: "ssr:1", name: "Østdalen", type: "Dal", municipality: "Vik", lat: 61.1, lon: 6.6, elevationM: null },
      { id: "ssr:2", name: "Ærdalen", type: "Dal", municipality: "Vik", lat: 61.1, lon: 6.6, elevationM: null },
      { id: "ssr:3", name: "Åsdalen", type: "Dal", municipality: "Vik", lat: 61.1, lon: 6.6, elevationM: null },
      { id: "ssr:4", name: "Storvatnet", type: "Innsjø", municipality: "Sogndal", lat: 61.2, lon: 7.0, elevationM: null },
      { id: "ssr:5", name: "Stortind", type: "Tind", municipality: "Sogndal", lat: 61.2, lon: 7.0, elevationM: null },
      { id: "ssr:6", name: "Lille Storberg", type: "Fjell", municipality: "Luster", lat: 61.3, lon: 7.1, elevationM: null },
      { id: "ssr:7", name: "Storeggen", type: "Egg", municipality: "Luster", lat: 61.3, lon: 7.1, elevationM: null },
      { id: "ssr:8", name: "Storbotn", type: "Botn", municipality: "Luster", lat: 61.3, lon: 7.1, elevationM: null },
      { id: "ssr:9", name: "Stornut", type: "Nut", municipality: "Luster", lat: 61.3, lon: 7.1, elevationM: null },
      { id: "spot:stor", name: "Stor Skisted", type: "Turmål", municipality: "Sogndal", lat: 61.2, lon: 7.0, elevationM: 800 },
    ];

    const ranked = rankPlaces(items, "stor", 8);
    expect(ranked).toHaveLength(8);
    expect(ranked[0].id).toBe("spot:stor");
    // Prefix peaks sorted nb: Storeggen, Stornut, Stortind
    expect(ranked.slice(1, 4).map((p) => p.name)).toEqual([
      "Storeggen",
      "Stornut",
      "Stortind",
    ]);
    // Prefix non-peaks sorted nb: Storbotn, Storvatnet
    expect(ranked.slice(4, 6).map((p) => p.name)).toEqual([
      "Storbotn",
      "Storvatnet",
    ]);
    // Non-prefix peak before non-prefix non-peaks
    expect(ranked[6].name).toBe("Lille Storberg");
    // Non-prefix non-peak Norwegian order: Æ < Ø < Å
    expect(ranked[7].name).toBe("Ærdalen");

    const norwegianOnly = rankPlaces(
      [
        { id: "ssr:a", name: "Åsdalen", type: "Dal", municipality: "Vik", lat: 61.1, lon: 6.6, elevationM: null },
        { id: "ssr:o", name: "Østdalen", type: "Dal", municipality: "Vik", lat: 61.1, lon: 6.6, elevationM: null },
        { id: "ssr:ae", name: "Ærdalen", type: "Dal", municipality: "Vik", lat: 61.1, lon: 6.6, elevationM: null },
      ],
      "dal",
      8,
    );
    expect(norwegianOnly.map((p) => p.name)).toEqual(["Ærdalen", "Østdalen", "Åsdalen"]);
  });

  it("splits highlight text cleanly including Norwegian æøå", () => {
    expect(splitMatchHighlight("Anestølen", "anestø")).toEqual([
      { text: "Anestø", match: true },
      { text: "len", match: false },
    ]);
    expect(splitMatchHighlight("Togga", "gg")).toEqual([
      { text: "To", match: false },
      { text: "gg", match: true },
      { text: "a", match: false },
    ]);
    expect(splitMatchHighlight("Togga", "xyz")).toEqual([
      { text: "Togga", match: false },
    ]);
  });
});
