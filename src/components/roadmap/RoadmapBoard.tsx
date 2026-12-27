"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import {
  ROADMAP_COLUMNS,
  getAvailableCategories,
  type RoadmapCategoryId,
  type RoadmapItem,
  type RoadmapStatus,
} from "@/lib/roadmap/parser";
import { joinClasses } from "@/lib/ui/primitives";

interface RoadmapBoardProps {
  readonly items: readonly RoadmapItem[];
}

type StatusFilter = "all" | RoadmapStatus;

/**
 * Interaktivt filter lagd som ren klientkomponent oppå statisk genererte data.
 * Hvert kort har stabil `data-task-id` klargjort for fremtidig stemmegivning.
 */
export function RoadmapBoard({ items }: RoadmapBoardProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | RoadmapCategoryId
  >("all");
  const [mobileStatusFilter, setMobileStatusFilter] =
    useState<StatusFilter>("all");

  const categories = useMemo(() => getAvailableCategories(items), [items]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === "all") return items;
    return items.filter((item) =>
      item.categories.some((category) => category.id === selectedCategory),
    );
  }, [items, selectedCategory]);

  const itemsByStatus = useMemo(() => {
    const grouped: Record<RoadmapStatus, RoadmapItem[]> = {
      planned: [],
      in_progress: [],
      done: [],
    };
    for (const item of filteredItems) {
      grouped[item.status].push(item);
    }
    return grouped;
  }, [filteredItems]);

  const visibleColumnsOnMobile =
    mobileStatusFilter === "all"
      ? ROADMAP_COLUMNS
      : ROADMAP_COLUMNS.filter((col) => col.id === mobileStatusFilter);

  return (
    <div className="space-y-6">
      {/* Kategorifilter */}
      {categories.length > 0 ? (
        <div
          role="group"
          aria-label="Filtrer etter kategori"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={joinClasses(
              "ui-focus-ring inline-flex min-h-10 cursor-pointer items-center rounded-button border px-3.5 text-sm font-semibold transition-colors motion-reduce:transition-none",
              selectedCategory === "all"
                ? "border-ink bg-ink text-surface"
                : "border-outline bg-surface text-ink hover:bg-fill",
            )}
          >
            Alle
            <span
              className={joinClasses(
                "ml-2 text-xs tabular-nums",
                selectedCategory === "all"
                  ? "text-on-ink-muted"
                  : "text-muted",
              )}
            >
              {items.length}
            </span>
          </button>

          {categories.map((category) => {
            const count = items.filter((item) =>
              item.categories.some((entry) => entry.id === category.id),
            ).length;
            const active = selectedCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category.id)}
                className={joinClasses(
                  "ui-focus-ring inline-flex min-h-10 cursor-pointer items-center rounded-button border px-3.5 text-sm font-semibold transition-colors motion-reduce:transition-none",
                  active
                    ? "border-ink bg-ink text-surface"
                    : "border-outline bg-surface text-ink hover:bg-fill",
                )}
              >
                {category.label}
                <span
                  className={joinClasses(
                    "ml-2 text-xs tabular-nums",
                    active ? "text-on-ink-muted" : "text-muted",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Mobil statusfilter */}
      <div
        role="group"
        aria-label="Filtrer etter status"
        className="flex flex-wrap gap-2 lg:hidden"
      >
        <button
          type="button"
          aria-pressed={mobileStatusFilter === "all"}
          onClick={() => setMobileStatusFilter("all")}
          className={joinClasses(
            "ui-focus-ring inline-flex min-h-9 cursor-pointer items-center rounded-control-sm border px-3 text-xs font-semibold transition-colors motion-reduce:transition-none",
            mobileStatusFilter === "all"
              ? "border-ink bg-fill-strong text-ink"
              : "border-line bg-surface text-muted hover:bg-fill hover:text-ink",
          )}
        >
          Alle kolonner
        </button>
        {ROADMAP_COLUMNS.map((column) => {
          const active = mobileStatusFilter === column.id;
          return (
            <button
              key={column.id}
              type="button"
              aria-pressed={active}
              onClick={() => setMobileStatusFilter(column.id)}
              className={joinClasses(
                "ui-focus-ring inline-flex min-h-9 cursor-pointer items-center rounded-control-sm border px-3 text-xs font-semibold transition-colors motion-reduce:transition-none",
                active
                  ? "border-ink bg-fill-strong text-ink"
                  : "border-line bg-surface text-muted hover:bg-fill hover:text-ink",
              )}
            >
              {column.label}
              <span className="ml-1.5 tabular-nums">
                ({itemsByStatus[column.id].length})
              </span>
            </button>
          );
        })}
      </div>

      {/* Status-tavle: 3 kolonner på desktop, filtrert/stablet på mobil */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {ROADMAP_COLUMNS.map((column) => {
          const columnItems = itemsByStatus[column.id];
          const isHiddenOnMobile = !visibleColumnsOnMobile.some(
            (visible) => visible.id === column.id,
          );

          return (
            <section
              key={column.id}
              aria-labelledby={`roadmap-col-${column.id}`}
              data-roadmap-column={column.id}
              className={joinClasses(
                "flex flex-col gap-3",
                isHiddenOnMobile ? "hidden lg:flex" : null,
              )}
            >
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <h2
                  id={`roadmap-col-${column.id}`}
                  className="text-base font-bold text-ink"
                >
                  {column.label}
                </h2>
                <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-fill-strong px-2 py-0.5 text-xs font-semibold text-ink tabular-nums">
                  {columnItems.length}
                </span>
              </div>

              {columnItems.length === 0 ? (
                <div className="rounded-card border border-dashed border-outline/60 bg-surface/60 px-4 py-6 text-sm leading-relaxed text-muted">
                  {column.emptyText}
                </div>
              ) : (
                <ul className="space-y-3">
                  {columnItems.map((item) => (
                    <li key={item.id} data-task-id={item.id}>
                      <Card
                        as="article"
                        variant="panel"
                        padding="md"
                        className="space-y-2.5"
                      >
                        <div className="space-y-1.5">
                          <h3 className="text-base font-bold leading-snug text-ink">
                            {item.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-muted">
                            {item.summary}
                          </p>
                        </div>

                        {item.categories.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {item.categories.map((category) => (
                              <span
                                key={category.id}
                                className="inline-flex items-center rounded-control-sm bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink"
                              >
                                {category.label}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
