import type { Metadata } from "next";
import Link from "next/link";
import { RoadmapBoard } from "@/components/roadmap/RoadmapBoard";
import { Icon } from "@/components/ui/Icon";
import { loadRoadmapItems } from "@/lib/roadmap/loader";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Veikart — Playground Sogn",
  description:
    "Se hvilke funksjoner som er planlagt, pågår og levert i Playground Sogn.",
};

export default function RoadmapPage() {
  const items = loadRoadmapItems();

  return (
    <div className="min-h-dvh bg-ground text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
          <div>
            <Link
              href="/"
              className="ui-focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-button border border-outline bg-fill px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong"
            >
              <Icon name="chevron-left" size={16} />
              Tilbake til kartet
            </Link>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Veikart for Playground Sogn
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Her ser du hva som er planlagt og pågår. Mulighet for å stemme på
              funksjoner kommer senere.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <RoadmapBoard items={items} />
      </main>
    </div>
  );
}
