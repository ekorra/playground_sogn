import fs from "node:fs";
import path from "node:path";
import { buildRoadmapItems, type RoadmapItem } from "./parser";

const DEFAULT_TASKS_DIR = path.join(process.cwd(), "backlog", "tasks");

/**
 * Leser opt-in roadmap-oppgaver fra `backlog/tasks/*.md` ved byggetid.
 * Brukes kun i statiske Server Components — `backlog/` følger aldri med i
 * produksjonscontaineren (`output: "standalone"`).
 */
export function loadRoadmapItems(
  tasksDir: string = DEFAULT_TASKS_DIR,
): RoadmapItem[] {
  if (!fs.existsSync(tasksDir)) {
    return [];
  }

  const entries = fs
    .readdirSync(tasksDir)
    .filter((name) => name.endsWith(".md"))
    .sort((a, b) => a.localeCompare(b, "nb"));

  const files = entries.map((name) => ({
    name,
    content: fs.readFileSync(path.join(tasksDir, name), "utf8"),
  }));

  return buildRoadmapItems(files);
}
