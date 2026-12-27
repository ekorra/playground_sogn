/**
 * Ren parser og validator for opt-in roadmap-metadata i `backlog/tasks/*.md`.
 *
 * Sikkerhetsprinsipp (Spec 17): Kun YAML-frontmatter leses og valideres.
 * Selve brødteksten (`## Description`, `## Implementation Notes`, osv.)
 * returneres aldri, slik at interne detaljer ikke eksponeres selv når
 * repoet blir privat.
 */

export type RoadmapStatus = "planned" | "in_progress" | "done";

export type RoadmapPriority = "high" | "medium" | "low";

export type RoadmapCategoryId =
  | "map"
  | "weather"
  | "avalanche"
  | "snow"
  | "cameras"
  | "mobile"
  | "3d";

export interface RoadmapCategory {
  readonly id: RoadmapCategoryId;
  readonly label: string;
}

export interface RoadmapItem {
  /** Stabil ID fra backlog (`task-XXX`), klargjort for fremtidig stemmegivning. */
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly status: RoadmapStatus;
  readonly categories: readonly RoadmapCategory[];
  readonly priority: RoadmapPriority;
  readonly order: number | null;
}

export interface RoadmapColumnMeta {
  readonly id: RoadmapStatus;
  readonly label: string;
  readonly emptyText: string;
}

export const ROADMAP_COLUMNS: readonly RoadmapColumnMeta[] = [
  {
    id: "planned",
    label: "Planlagt",
    emptyText: "Ingen planlagte funksjoner i dette utvalget ennå.",
  },
  {
    id: "in_progress",
    label: "Pågår",
    emptyText: "Ingenting pågår aktivt akkurat nå.",
  },
  {
    id: "done",
    label: "Levert",
    emptyText: "Leverte funksjoner legges til her etter hvert.",
  },
] as const;

export const ROADMAP_CATEGORY_LABELS: Record<RoadmapCategoryId, string> = {
  map: "Kart",
  weather: "Vær",
  avalanche: "Skred",
  snow: "Snø",
  cameras: "Kamera",
  mobile: "Mobil",
  "3d": "3D",
};

const CATEGORY_ORDER: readonly RoadmapCategoryId[] = [
  "map",
  "weather",
  "avalanche",
  "snow",
  "cameras",
  "mobile",
  "3d",
];

const PRIORITY_RANK: Record<RoadmapPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

type FrontmatterValue = string | boolean | number | string[];

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, "\\");
  }
  return trimmed;
}

function parseScalar(raw: string): string | boolean | number {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return unquote(trimmed);
}

/**
 * Henter rå YAML-frontmatter mellom startende `---`-linjer.
 * Returnerer `null` dersom filen ikke har gyldig frontmatter-blokk.
 */
export function extractFrontmatter(markdown: string): string | null {
  const normalized = markdown.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return null;
  }
  const endIndex = normalized.indexOf("\n---", 4);
  if (endIndex === -1) {
    return null;
  }
  const afterEnd = normalized[endIndex + 4];
  if (afterEnd !== undefined && afterEnd !== "\n") {
    return null;
  }
  return normalized.slice(4, endIndex);
}

/**
 * Enkel, avhengighetsfri parser for subset av YAML brukt i `backlog/tasks/*.md`.
 */
export function parseFrontmatter(
  raw: string,
): Record<string, FrontmatterValue> {
  const result: Record<string, FrontmatterValue> = {};
  const lines = raw.split("\n");
  let currentListKey: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const listMatch = line.match(/^\s+-\s+(.*)$/);
    if (listMatch && currentListKey) {
      const existing = result[currentListKey];
      const list = Array.isArray(existing) ? existing : [];
      list.push(unquote(listMatch[1] ?? ""));
      result[currentListKey] = list;
      continue;
    }

    const kvMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kvMatch) {
      currentListKey = null;
      continue;
    }

    const key = kvMatch[1] ?? "";
    const rawValue = (kvMatch[2] ?? "").trim();

    if (rawValue === "") {
      result[key] = [];
      currentListKey = key;
      continue;
    }

    currentListKey = null;

    if (rawValue.startsWith("[") && rawValue.endsWith("]")) {
      const inner = rawValue.slice(1, -1).trim();
      result[key] = inner
        ? inner
            .split(",")
            .map((entry) => unquote(entry))
            .filter(Boolean)
        : [];
      continue;
    }

    result[key] = parseScalar(rawValue);
  }

  return result;
}

export function mapTaskStatusToRoadmapStatus(
  rawStatus: string,
): RoadmapStatus | null {
  switch (rawStatus.trim()) {
    case "To Do":
      return "planned";
    case "In Progress":
      return "in_progress";
    case "Done":
      return "done";
    default:
      return null;
  }
}

export function mapLabelsToCategories(
  labels: readonly string[],
): RoadmapCategory[] {
  const labelSet = new Set(labels.map((label) => label.trim().toLowerCase()));
  return CATEGORY_ORDER.filter((id) => labelSet.has(id)).map((id) => ({
    id,
    label: ROADMAP_CATEGORY_LABELS[id],
  }));
}

function normalizePriority(value: FrontmatterValue | undefined): RoadmapPriority {
  if (typeof value !== "string") return "medium";
  const normalized = value.trim().toLowerCase();
  if (normalized === "high" || normalized === "medium" || normalized === "low") {
    return normalized;
  }
  return "medium";
}

function asNonEmptyString(value: FrontmatterValue | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Parser én oppgavefil til `RoadmapItem`, eller `null` hvis oppgaven ikke er
 * merket med `roadmap: true`. Kaster valideringsfeil hvis en publisert oppgave
 * mangler påkrevde felt.
 */
export function parseRoadmapTask(
  markdown: string,
  sourceName = "ukjent fil",
): RoadmapItem | null {
  const rawFrontmatter = extractFrontmatter(markdown);
  if (!rawFrontmatter) {
    return null;
  }

  const data = parseFrontmatter(rawFrontmatter);
  if (data.roadmap !== true) {
    return null;
  }

  const id = asNonEmptyString(data.id);
  if (!id) {
    throw new Error(`Roadmap-oppgave (${sourceName}) mangler gyldig "id".`);
  }

  const rawStatus = asNonEmptyString(data.status);
  const status = rawStatus ? mapTaskStatusToRoadmapStatus(rawStatus) : null;
  if (!status) {
    throw new Error(
      `Roadmap-oppgave "${id}" (${sourceName}) har ugyldig status: "${rawStatus ?? ""}".`,
    );
  }

  const title =
    asNonEmptyString(data.roadmap_title) ?? asNonEmptyString(data.title);
  if (!title) {
    throw new Error(
      `Roadmap-oppgave "${id}" (${sourceName}) mangler "roadmap_title" eller "title".`,
    );
  }

  const summary = asNonEmptyString(data.roadmap_summary);
  if (!summary) {
    throw new Error(
      `Roadmap-oppgave "${id}" (${sourceName}) har roadmap: true, men mangler "roadmap_summary".`,
    );
  }

  let order: number | null = null;
  if (data.roadmap_order !== undefined) {
    if (
      typeof data.roadmap_order !== "number" ||
      !Number.isFinite(data.roadmap_order)
    ) {
      throw new Error(
        `Roadmap-oppgave "${id}" (${sourceName}) har ugyldig "roadmap_order".`,
      );
    }
    order = data.roadmap_order;
  }

  const labels = Array.isArray(data.labels) ? data.labels : [];

  return {
    id,
    title,
    summary,
    status,
    categories: mapLabelsToCategories(labels),
    priority: normalizePriority(data.priority),
    order,
  };
}

export function sortRoadmapItems(items: readonly RoadmapItem[]): RoadmapItem[] {
  return [...items].sort((a, b) => {
    const orderA = a.order ?? Number.POSITIVE_INFINITY;
    const orderB = b.order ?? Number.POSITIVE_INFINITY;
    if (orderA !== orderB) {
      return orderA - orderB;
    }

    const priorityDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    return a.id.localeCompare(b.id, "nb");
  });
}

export interface RoadmapTaskFile {
  readonly name: string;
  readonly content: string;
}

/**
 * Parser, validerer unike ID-er og sorterer alle publiserte roadmap-oppgaver.
 */
export function buildRoadmapItems(
  files: readonly RoadmapTaskFile[],
): RoadmapItem[] {
  const seenIds = new Set<string>();
  const items: RoadmapItem[] = [];

  for (const file of files) {
    const item = parseRoadmapTask(file.content, file.name);
    if (!item) continue;

    if (seenIds.has(item.id)) {
      throw new Error(`Duplikat roadmap-ID funnet: "${item.id}" (${file.name}).`);
    }
    seenIds.add(item.id);
    items.push(item);
  }

  return sortRoadmapItems(items);
}

/**
 * Returnerer unike kategorier som faktisk er i bruk av minst ett kort,
 * i fast visningsrekkefølge.
 */
export function getAvailableCategories(
  items: readonly RoadmapItem[],
): RoadmapCategory[] {
  const used = new Set<RoadmapCategoryId>();
  for (const item of items) {
    for (const category of item.categories) {
      used.add(category.id);
    }
  }
  return CATEGORY_ORDER.filter((id) => used.has(id)).map((id) => ({
    id,
    label: ROADMAP_CATEGORY_LABELS[id],
  }));
}
