import {
  AVALANCHE_DISCLAIMER,
  COMPASS_DIRECTIONS,
  DANGER_LEVEL_META,
  INDRE_SOGN_REGION_ID,
  INDRE_SOGN_REGION_NAME,
  VARSOM_API_BASE_URL,
  VARSOM_ATTRIBUTION,
  VARSOM_FORECAST_DAYS,
  VARSOM_FORECAST_TTL_MS,
  VARSOM_REGION_ID_MAX,
  VARSOM_REGION_ID_MIN,
  buildVarsomRegionUrl,
} from "@/config/avalanche";
import { MemoryCache } from "@/lib/cache";
import type {
  AvalancheAdvice,
  AvalancheDangerLevel,
  AvalancheDayForecast,
  AvalancheForecastResponse,
  AvalancheProblem,
  CompassDirection,
  ExposedHeightBand,
  ExposedHeightFill,
} from "@/types/avalanche";

const UPSTREAM_TIMEOUT_MS = 10_000;
const OSLO_TIME_ZONE = "Europe/Oslo";
const EXPLICIT_TZ_REGEX = /(?:Z|[+-]\d{2}:\d{2})$/i;

export type CacheStatus = "HIT" | "MISS" | "STALE";

export const varsomForecastCache = new MemoryCache<AvalancheForecastResponse>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function getOsloParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: OSLO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";

  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    hour: lookup("hour"),
    minute: lookup("minute"),
    second: lookup("second"),
  };
}

/**
 * Formaterer dato som YYYY-MM-DD i norsk lokal tid (Europe/Oslo).
 */
export function formatOsloDate(date: Date): string {
  const { year, month, day } = getOsloParts(date);
  return `${year}-${month}-${day}`;
}

/**
 * Formaterer tidspunkt som YYYY-MM-DDTHH:mm:ss i norsk lokal tid (Europe/Oslo)
 * for pålitelig sammenligning mot NVE sine lokale tidsstrenger uten tidssone.
 */
export function formatOsloDateTimeLocal(date: Date): string {
  const { year, month, day, hour, minute, second } = getOsloParts(date);
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

/**
 * Adderer antall kalenderdager til en YYYY-MM-DD-dato uten lokal tidssoneavvik.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map((part) => Number.parseInt(part, 10));
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Validerer `regionId`-parameteren. Tom verdi faller tilbake til Indre Sogn (3029).
 */
export function parseRegionId(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") {
    return INDRE_SOGN_REGION_ID;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < VARSOM_REGION_ID_MIN || parsed > VARSOM_REGION_ID_MAX) {
    return null;
  }
  return parsed;
}

/**
 * Parser faregrad (0–5). Håndterer både streng ("2" på rotnivå) og tall (2 i skredproblem).
 */
export function parseDangerLevel(raw: unknown): AvalancheDangerLevel {
  const num = toFiniteNumber(raw);
  if (num === null || !Number.isInteger(num) || num < 0 || num > 5) {
    return 0;
  }
  return num as AvalancheDangerLevel;
}

/**
 * Parser NVE sin 8-tegns binærstreng for utsatte himmelretninger (N, NØ, Ø, SØ, S, SV, V, NV).
 */
export function parseValidExpositions(raw: unknown): CompassDirection[] {
  if (typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!/^[01]{8}$/.test(trimmed)) return [];
  const result: CompassDirection[] = [];
  for (let i = 0; i < COMPASS_DIRECTIONS.length; i += 1) {
    if (trimmed[i] === "1") {
      result.push(COMPASS_DIRECTIONS[i]);
    }
  }
  return result;
}

/**
 * Formaterer utsatt høydebånd basert på NVE sin ExposedHeightFill-kode (0–4).
 */
export function formatExposedHeight(
  fillRaw: unknown,
  h1Raw: unknown,
  h2Raw: unknown,
): ExposedHeightBand {
  const fillNum = toFiniteNumber(fillRaw);
  const fill: ExposedHeightFill =
    fillNum === 1 || fillNum === 2 || fillNum === 3 || fillNum === 4 ? fillNum : 0;
  const h1 = toFiniteNumber(h1Raw);
  const h2 = toFiniteNumber(h2Raw);

  const height1M = h1 !== null && h1 > 0 ? Math.round(h1) : null;
  const height2M = h2 !== null && h2 > 0 ? Math.round(h2) : null;

  if (fill === 1) {
    return {
      fill,
      height1M,
      height2M,
      label: height1M !== null ? `Over ${height1M} moh` : "Alle høyder",
    };
  }
  if (fill === 2) {
    return {
      fill,
      height1M,
      height2M,
      label: height1M !== null ? `Under ${height1M} moh` : "Ikke oppgitt",
    };
  }
  if (fill === 3) {
    if (height1M !== null && height2M !== null) {
      const upper = Math.max(height1M, height2M);
      const lower = Math.min(height1M, height2M);
      return {
        fill,
        height1M,
        height2M,
        label: `Over ${upper} moh og under ${lower} moh`,
      };
    }
    return { fill, height1M, height2M, label: "Ikke oppgitt" };
  }
  if (fill === 4) {
    if (height1M !== null && height2M !== null) {
      const lower = Math.min(height1M, height2M);
      const upper = Math.max(height1M, height2M);
      return {
        fill,
        height1M,
        height2M,
        label: `${lower}–${upper} moh`,
      };
    }
    return { fill, height1M, height2M, label: "Ikke oppgitt" };
  }

  return { fill: 0, height1M, height2M, label: "Ikke oppgitt" };
}

/**
 * Avgjører om et skredvarsel er utløpt. Naive NVE-tidspunkter tolkes i Europe/Oslo.
 */
export function isWarningExpired(validTo: string, now: Date = new Date()): boolean {
  const trimmed = validTo.trim();
  if (!trimmed) return true;

  if (EXPLICIT_TZ_REGEX.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? true : parsed < now.getTime();
  }

  const normalized = trimmed.length === 10 ? `${trimmed}T23:59:59` : trimmed.slice(0, 19);
  return normalized < formatOsloDateTimeLocal(now);
}

/**
 * Bygger URL til Varsom Avalanche Forecast API v6.3.2 (bokmål = LangKey 1).
 */
export function buildVarsomDetailUrl(
  regionId: number,
  fromDate: string,
  toDate: string,
): string {
  return `${VARSOM_API_BASE_URL}/AvalancheWarningByRegion/Detail/${regionId}/1/${fromDate}/${toDate}`;
}

function normalizeProblem(raw: unknown, fallbackIndex: number): AvalancheProblem | null {
  if (!isRecord(raw)) return null;

  const problemTypeName = cleanString(raw.AvalancheProblemTypeName);
  if (!problemTypeName) return null;

  const id = Math.trunc(toFiniteNumber(raw.AvalancheProblemId) ?? fallbackIndex + 1);
  const problemTypeId = Math.trunc(toFiniteNumber(raw.AvalancheProblemTypeId) ?? 0);
  const destructiveSizeRaw = toFiniteNumber(raw.DestructiveSizeExtId);
  const destructiveSizeId =
    destructiveSizeRaw !== null ? Math.trunc(destructiveSizeRaw) : null;
  const problemDanger =
    raw.DangerLevel !== undefined && raw.DangerLevel !== null
      ? parseDangerLevel(raw.DangerLevel)
      : null;

  // NVE-API-et har skrivefeilen "TriggerSenitivityPropagationDestuctiveSizeText"
  const summaryText =
    cleanString(raw.TriggerSenitivityPropagationDestuctiveSizeText) ??
    cleanString(raw.TriggerSensitivityPropagationDestructiveSizeText);

  return {
    id,
    problemTypeId,
    problemTypeName,
    avalancheExtName: cleanString(raw.AvalancheExtName),
    causeName: cleanString(raw.AvalCauseName),
    probabilityName: cleanString(raw.AvalProbabilityName),
    triggerSensitivityName:
      cleanString(raw.AvalTriggerSensitivityName) ??
      cleanString(raw.AvalTriggerSimpleName),
    destructiveSizeId,
    destructiveSizeName: cleanString(raw.DestructiveSizeExtName),
    propagationName: cleanString(raw.AvalPropagationName),
    validExpositions: parseValidExpositions(raw.ValidExpositions),
    exposedHeight: formatExposedHeight(
      raw.ExposedHeightFill,
      raw.ExposedHeight1,
      raw.ExposedHeight2,
    ),
    summaryText,
    dangerLevel: problemDanger,
  };
}

function normalizeAdvice(raw: unknown, fallbackIndex: number): AvalancheAdvice | null {
  if (!isRecord(raw)) return null;
  const text = cleanString(raw.Text);
  if (!text) return null;
  const id = Math.trunc(toFiniteNumber(raw.AdviceID) ?? fallbackIndex);
  return { id, text };
}

/**
 * Normaliserer ett dagsvarsel fra Varsom Detail API.
 */
export function normalizeVarsomWarning(
  raw: unknown,
  now: Date = new Date(),
): AvalancheDayForecast | null {
  if (!isRecord(raw)) return null;

  const validFrom = cleanString(raw.ValidFrom);
  const validTo = cleanString(raw.ValidTo);
  if (!validFrom || !validTo) return null;

  const regionId = Math.trunc(toFiniteNumber(raw.RegionId) ?? INDRE_SOGN_REGION_ID);
  const regionName =
    cleanString(raw.RegionName) ??
    (regionId === INDRE_SOGN_REGION_ID ? INDRE_SOGN_REGION_NAME : `Region ${regionId}`);
  const dangerLevel = parseDangerLevel(raw.DangerLevel);
  const dangerLevelName =
    cleanString(raw.DangerLevelName) ??
    `${dangerLevel} ${DANGER_LEVEL_META[dangerLevel].label}`;
  const rawEmergency = cleanString(raw.EmergencyWarning);
  const emergencyWarning =
    rawEmergency && rawEmergency.toLowerCase() !== "ikke gitt" ? rawEmergency : null;

  const rawProblems = Array.isArray(raw.AvalancheProblems) ? raw.AvalancheProblems : [];
  const problems: AvalancheProblem[] = [];
  rawProblems.forEach((problem, index) => {
    const normalized = normalizeProblem(problem, index);
    if (normalized) problems.push(normalized);
  });

  const rawAdvices = Array.isArray(raw.AvalancheAdvices) ? raw.AvalancheAdvices : [];
  const advices: AvalancheAdvice[] = [];
  rawAdvices.forEach((advice, index) => {
    const normalized = normalizeAdvice(advice, index);
    if (normalized) advices.push(normalized);
  });

  return {
    regId: Math.trunc(toFiniteNumber(raw.RegId) ?? 0),
    regionId,
    regionName,
    dangerLevel,
    dangerLevelName,
    mainText: cleanString(raw.MainText) ?? DANGER_LEVEL_META[dangerLevel].label,
    avalancheDanger: cleanString(raw.AvalancheDanger),
    emergencyWarning,
    snowSurface: cleanString(raw.SnowSurface),
    currentWeakLayers: cleanString(raw.CurrentWeaklayers),
    latestAvalancheActivity: cleanString(raw.LatestAvalancheActivity),
    latestObservations: cleanString(raw.LatestObservations),
    validFrom,
    validTo,
    publishTime: cleanString(raw.PublishTime),
    nextWarningTime: cleanString(raw.NextWarningTime),
    isTendency: raw.IsTendency === true,
    isExpired: isWarningExpired(validTo, now),
    isNotAssessed: dangerLevel === 0,
    problems,
    advices,
    varsomUrl: buildVarsomRegionUrl(regionName),
  };
}

/**
 * Normaliserer en liste av dagsvarsler fra Varsom og velger aktivt varsel for i dag.
 */
export function normalizeVarsomForecastList(
  rawList: unknown,
  regionId: number,
  now: Date = new Date(),
): AvalancheForecastResponse {
  const items = Array.isArray(rawList) ? rawList : [];
  const days = items
    .map((item) => normalizeVarsomWarning(item, now))
    .filter((entry): entry is AvalancheDayForecast => entry !== null)
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom));

  const todayOslo = formatOsloDate(now);
  const current =
    days.find((day) => day.validFrom.slice(0, 10) === todayOslo) ??
    days.find((day) => !day.isExpired) ??
    days[days.length - 1] ??
    null;

  const regionName =
    current?.regionName ??
    days[0]?.regionName ??
    (regionId === INDRE_SOGN_REGION_ID ? INDRE_SOGN_REGION_NAME : `Region ${regionId}`);

  return {
    regionId,
    regionName,
    fetchedAt: now.toISOString(),
    stale: false,
    current,
    days,
    varsomUrl: buildVarsomRegionUrl(regionName),
    attribution: VARSOM_ATTRIBUTION,
    disclaimer: AVALANCHE_DISCLAIMER,
  };
}

export function clearVarsomForecastCache(): void {
  varsomForecastCache.clear();
}

/**
 * Henter skredvarsel fra Varsom med in-memory cache og stale-fallback ved feil.
 */
export async function fetchVarsomForecast(
  regionId: number,
  options?: { fetchImpl?: typeof fetch; now?: Date },
): Promise<{ data: AvalancheForecastResponse; cacheStatus: CacheStatus }> {
  const now = options?.now ?? new Date();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const fromDate = formatOsloDate(now);
  const toDate = addDaysToIsoDate(fromDate, VARSOM_FORECAST_DAYS - 1);
  const cacheKey = `region:${regionId}:${fromDate}`;

  const cached = varsomForecastCache.get(cacheKey, now.getTime());
  if (cached && !cached.stale) {
    return { data: cached.value, cacheStatus: "HIT" };
  }

  const upstreamUrl = buildVarsomDetailUrl(regionId, fromDate, toDate);

  try {
    const response = await fetchImpl(upstreamUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent":
          process.env.MET_USER_AGENT ?? "playground-sogn/0.1 (avalanche-forecast-proxy)",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Varsom API svarte HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) {
      throw new Error("Uventet JSON-format fra Varsom API");
    }

    const normalized = normalizeVarsomForecastList(payload, regionId, now);
    varsomForecastCache.set(cacheKey, normalized, VARSOM_FORECAST_TTL_MS, now.getTime());
    return { data: normalized, cacheStatus: "MISS" };
  } catch (error) {
    if (cached) {
      return {
        data: { ...cached.value, stale: true },
        cacheStatus: "STALE",
      };
    }
    throw error;
  }
}
