import { describe, expect, it } from "vitest";
import { loadRoadmapItems } from "@/lib/roadmap/loader";
import {
  buildRoadmapItems,
  extractFrontmatter,
  getAvailableCategories,
  mapLabelsToCategories,
  mapTaskStatusToRoadmapStatus,
  parseFrontmatter,
  parseRoadmapTask,
} from "@/lib/roadmap/parser";

describe("roadmap parser", () => {
  it("extracts and parses YAML frontmatter subset including lists, quotes, booleans and numbers", () => {
    const md = `---
id: task-100
title: "Teknisk tittel"
status: To Do
priority: high
labels:
  - map
  - phase-2
  - ux
roadmap: true
roadmap_title: "Brukervennlig tittel"
roadmap_summary: "En kort oppsummering for brukere."
roadmap_order: 2
---

## Description
Hemmelig intern beskrivelse som aldri skal vises.
`;

    const raw = extractFrontmatter(md);
    expect(raw).not.toBeNull();
    const parsed = parseFrontmatter(raw ?? "");
    expect(parsed.id).toBe("task-100");
    expect(parsed.roadmap).toBe(true);
    expect(parsed.roadmap_title).toBe("Brukervennlig tittel");
    expect(parsed.roadmap_order).toBe(2);
    expect(parsed.labels).toEqual(["map", "phase-2", "ux"]);
  });

  it("returns null for tasks without roadmap: true (opt-in)", () => {
    const md = `---
id: task-101
title: Intern oppgave
status: To Do
labels:
  - infra
---

## Description
Intern tekst.
`;
    expect(parseRoadmapTask(md, "task-101.md")).toBeNull();
  });

  it("never exposes markdown body content in parsed RoadmapItem", () => {
    const md = `---
id: task-102
title: Teknisk tittel
status: In Progress
priority: medium
labels:
  - weather
  - cameras
roadmap: true
roadmap_title: "Vær og kamera"
roadmap_summary: "Se vær og bilder sammen."
---

## Description
HEMMELIG_INTERN_DETALJ_123

## Implementation Notes
postgres://user:pass@internal
`;

    const item = parseRoadmapTask(md, "task-102.md");
    expect(item).toEqual({
      id: "task-102",
      title: "Vær og kamera",
      summary: "Se vær og bilder sammen.",
      status: "in_progress",
      categories: [
        { id: "weather", label: "Vær" },
        { id: "cameras", label: "Kamera" },
      ],
      priority: "medium",
      order: null,
    });
    expect(JSON.stringify(item)).not.toContain("HEMMELIG_INTERN_DETALJ_123");
    expect(JSON.stringify(item)).not.toContain("postgres://");
  });

  it("throws a clear error when roadmap: true task lacks roadmap_summary", () => {
    const md = `---
id: task-103
title: Mangler oppsummering
status: To Do
roadmap: true
---
`;
    expect(() => parseRoadmapTask(md, "task-103.md")).toThrow(
      /roadmap_summary/,
    );
  });

  it("maps task statuses and hides internal labels", () => {
    expect(mapTaskStatusToRoadmapStatus("To Do")).toBe("planned");
    expect(mapTaskStatusToRoadmapStatus("In Progress")).toBe("in_progress");
    expect(mapTaskStatusToRoadmapStatus("Done")).toBe("done");
    expect(mapTaskStatusToRoadmapStatus("Unknown")).toBeNull();

    expect(
      mapLabelsToCategories(["phase-2", "ux", "infra", "cameras", "map", "map"]),
    ).toEqual([
      { id: "map", label: "Kart" },
      { id: "cameras", label: "Kamera" },
    ]);
  });

  it("sorts by roadmap_order, then priority, then id, and rejects duplicate IDs", () => {
    const files = [
      {
        name: "a.md",
        content: `---
id: task-202
title: Lav prio
status: To Do
priority: low
roadmap: true
roadmap_summary: "Lav"
---`,
      },
      {
        name: "b.md",
        content: `---
id: task-201
title: Høy prio
status: To Do
priority: high
roadmap: true
roadmap_summary: "Høy"
---`,
      },
      {
        name: "c.md",
        content: `---
id: task-203
title: Først manuelt
status: To Do
priority: low
roadmap: true
roadmap_summary: "Manuell 1"
roadmap_order: 1
---`,
      },
    ];

    const items = buildRoadmapItems(files);
    expect(items.map((item) => item.id)).toEqual([
      "task-203",
      "task-201",
      "task-202",
    ]);

    expect(() =>
      buildRoadmapItems([
        files[0]!,
        {
          name: "dup.md",
          content: files[0]!.content,
        },
      ]),
    ).toThrow(/Duplikat roadmap-ID/);
  });

  it("returns only used categories in stable order", () => {
    const items = buildRoadmapItems([
      {
        name: "1.md",
        content: `---
id: task-301
title: En
status: To Do
labels:
  - mobile
  - weather
roadmap: true
roadmap_summary: "Oppsummering 1"
---`,
      },
      {
        name: "2.md",
        content: `---
id: task-302
title: To
status: Done
labels:
  - map
  - mobile
roadmap: true
roadmap_summary: "Oppsummering 2"
---`,
      },
    ]);

    expect(getAvailableCategories(items)).toEqual([
      { id: "map", label: "Kart" },
      { id: "weather", label: "Vær" },
      { id: "mobile", label: "Mobil" },
    ]);
  });
});

describe("repository backlog/tasks roadmap metadata", () => {
  it("loads valid opt-in roadmap tasks with status derived from backlog", () => {
    const items = loadRoadmapItems();
    expect(items.map((item) => item.id)).toEqual([
      "task-033",
      "task-011",
      "task-008",
      "task-009",
      "task-047",
    ]);

    const done = ["task-033", "task-047"];
    for (const item of items) {
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.summary.length).toBeGreaterThan(10);
      // task-033 og task-047 er levert (status: Done); resten er fortsatt planlagt.
      expect(item.status).toBe(done.includes(item.id) ? "done" : "planned");
    }

    expect(items.filter((item) => item.status === "done").map((i) => i.id)).toEqual(
      done,
    );
  });
});
