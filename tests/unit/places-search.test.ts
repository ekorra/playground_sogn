import { describe, expect, it } from "vitest";
import anestFixture from "../fixtures/kartverket-stedsnavn-anest.json";
import skjerdinganeFixture from "../fixtures/kartverket-stedsnavn-skjerdingane.json";
import toggaFixture from "../fixtures/kartverket-stedsnavn-togga.json";
import {
  PLACES_DEDUP_RADIUS_KM,
  SOGNDAL_SEARCH_MUNICIPALITIES,
  isAllowedPlaceType,
  isPriorityPeakType,
} from "@/config/places";
import { SOGNDAL_CENTER } from "@/config/sogndal";
import {
  buildKartverketSearchUrl,
  computeCompassDirectionNb,
  deduplicateCandidates,
  describeNearestPlaceContext,
  formatPlaceOptionMeta,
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

describe("duplicate place disambiguation and proximity tie-breaking", () => {
  it("keeps PLACES_DEDUP_RADIUS_KM at 0.3 km", () => {
    expect(PLACES_DEDUP_RADIUS_KM).toBe(0.3);
  });

  it("computes all 8 Norwegian compass directions from origin to target", () => {
    const lat = SOGNDAL_CENTER.lat;
    const lon = SOGNDAL_CENTER.lng;
    // Scale longitude delta by 1/cos(lat) so diagonal directions hit 45° accurately.
    const lonStep = 0.05 / Math.cos((lat * Math.PI) / 180);
    const latStep = 0.05;

    expect(computeCompassDirectionNb(lat, lon, lat + latStep, lon)).toBe("N");
    expect(computeCompassDirectionNb(lat, lon, lat + latStep, lon + lonStep)).toBe("NØ");
    expect(computeCompassDirectionNb(lat, lon, lat, lon + lonStep)).toBe("Ø");
    expect(computeCompassDirectionNb(lat, lon, lat - latStep, lon + lonStep)).toBe("SØ");
    expect(computeCompassDirectionNb(lat, lon, lat - latStep, lon)).toBe("S");
    expect(computeCompassDirectionNb(lat, lon, lat - latStep, lon - lonStep)).toBe("SV");
    expect(computeCompassDirectionNb(lat, lon, lat, lon - lonStep)).toBe("V");
    expect(computeCompassDirectionNb(lat, lon, lat + latStep, lon - lonStep)).toBe("NV");
  });

  it("formats nearest landmark context for < 0.5 km, < 10 km (comma decimal), and >= 10 km (integer)", () => {
    // ~0.12 km from Sogndal sentrum
    expect(
      describeNearestPlaceContext(SOGNDAL_CENTER.lat + 0.001, SOGNDAL_CENTER.lng + 0.001),
    ).toBe("ved Sogndal");

    // ~2.2 km north of Sogndal sentrum (closer to Sogndal than Hodlekve or Storehaugfjellet)
    expect(
      describeNearestPlaceContext(SOGNDAL_CENTER.lat + 0.02, SOGNDAL_CENTER.lng),
    ).toBe("2,2 km N for Sogndal");

    // Skjerdingane (61.425, 7.215) is > 10 km from the nearest landmark (Anestølen)
    const farContext = describeNearestPlaceContext(61.425, 7.215);
    expect(farContext).toMatch(/^\d+ km (N|NØ|Ø|SØ|S|SV|V|NV) for /);
    expect(farContext).not.toContain(",");
    expect(farContext).not.toContain(".");
  });

  it("keeps unique hits concise without landmark or coordinates", () => {
    const unique: PlaceResult = {
      id: "ssr:320001",
      name: "Skjerdingane",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.425,
      lon: 7.215,
      elevationM: null,
    };
    const other: PlaceResult = {
      id: "spot:togga",
      name: "Togga",
      type: "Turmål",
      municipality: "Anestølsvatnet / Sogndalsdalen",
      lat: 61.33508,
      lon: 6.89296,
      elevationM: 1203,
    };

    expect(formatPlaceOptionMeta(unique, [unique, other])).toBe("Fjell · Sogndal");
    expect(formatPlaceOptionMeta(other, [unique, other])).toBe(
      "Turmål · Anestølsvatnet / Sogndalsdalen · 1203 moh.",
    );
  });

  it("disambiguates duplicate Skjerdingane entries > 300 m apart with landmark and Norwegian coordinates", () => {
    const first: PlaceResult = {
      id: "ssr:1001",
      name: "Skjerdingane",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.425,
      lon: 7.215,
      elevationM: null,
    };
    const second: PlaceResult = {
      id: "ssr:1002",
      name: "skjerdingane",
      type: "fjell",
      municipality: "sogndal",
      lat: 61.29,
      lon: 6.97,
      elevationM: null,
    };

    const deduped = deduplicateCandidates([
      { place: first, nameRank: 1 },
      { place: second, nameRank: 1 },
    ]);
    expect(deduped).toHaveLength(2);

    const all = [first, second];
    const metaFirst = formatPlaceOptionMeta(first, all);
    const metaSecond = formatPlaceOptionMeta(second, all);

    expect(metaFirst).not.toBe(metaSecond);
    expect(metaFirst).toContain("Fjell · Sogndal · ");
    expect(metaFirst).toContain("61,425°N 7,215°Ø");
    expect(metaFirst).toMatch(/ km (N|NØ|Ø|SØ|S|SV|V|NV) for |ved /);

    expect(metaSecond).toContain("fjell · sogndal · ");
    expect(metaSecond).toContain("61,290°N 6,970°Ø");
    expect(metaSecond).toContain("ved Rindabotn");
  });

  it("keeps duplicate entries concise when all colliding entries have distinct elevations", () => {
    const low: PlaceResult = {
      id: "spot:a",
      name: "Toppen",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.285,
      lon: 6.993,
      elevationM: 900,
    };
    const high: PlaceResult = {
      id: "spot:b",
      name: "Toppen",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.335,
      lon: 6.893,
      elevationM: 1200,
    };

    expect(formatPlaceOptionMeta(low, [low, high])).toBe("Fjell · Sogndal · 900 moh.");
    expect(formatPlaceOptionMeta(high, [low, high])).toBe("Fjell · Sogndal · 1200 moh.");
  });

  it("disambiguates duplicates when elevation is missing on one entry or identical when rounded", () => {
    const known: PlaceResult = {
      id: "spot:a",
      name: "Toppen",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.285,
      lon: 6.993,
      elevationM: 900,
    };
    const missing: PlaceResult = {
      id: "ssr:b",
      name: "Toppen",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.335,
      lon: 6.893,
      elevationM: null,
    };

    expect(formatPlaceOptionMeta(known, [known, missing])).toContain("61,285°N 6,993°Ø");
    expect(formatPlaceOptionMeta(missing, [known, missing])).toContain("61,335°N 6,893°Ø");

    const sameRounded: PlaceResult = {
      id: "spot:c",
      name: "Toppen",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.335,
      lon: 6.893,
      elevationM: 900.4,
    };
    expect(formatPlaceOptionMeta(known, [known, sameRounded])).toContain("61,285°N 6,993°Ø");
  });

  it("breaks rankPlaces ties deterministically by distance to SOGNDAL_CENTER, then id", () => {
    const far: PlaceResult = {
      id: "ssr:100",
      name: "Skjerdingane",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.425,
      lon: 7.215,
      elevationM: null,
    };
    const nearB: PlaceResult = {
      id: "ssr:202",
      name: "Skjerdingane",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.25,
      lon: 7.09,
      elevationM: null,
    };
    const nearA: PlaceResult = {
      id: "ssr:201",
      name: "Skjerdingane",
      type: "Fjell",
      municipality: "Sogndal",
      lat: 61.25,
      lon: 7.09,
      elevationM: null,
    };

    const ranked = rankPlaces([far, nearB, nearA], "skjerdingane", 8);
    expect(ranked.map((p) => p.id)).toEqual(["ssr:201", "ssr:202", "ssr:100"]);
  });
});
