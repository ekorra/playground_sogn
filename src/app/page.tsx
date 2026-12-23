import Link from "next/link";
import { AuthStatus } from "@/components/AuthStatus";
import { SOGNDAL_CENTER } from "@/config/sogndal";

const MVP_FEATURES = [
  { id: "task-002", title: "Kart & kartlag", desc: "MapLibre + Kartverket topokart, NVE bratthetskart og utløpssoner" },
  { id: "task-003", title: "Vær & målestasjoner", desc: "MET / Yr timesvarsel og live målinger fra Frost API" },
  { id: "task-004", title: "Skred & observasjoner", desc: "Varsom skredvarsel og Regobs-observasjoner på kart" },
  { id: "task-005", title: "Vegkameraer & føre", desc: "Statens vegvesen kameraer og vegværstasjoner" },
  { id: "task-006", title: "Lokale webkameraer", desc: "Sogndal Skisenter / Hodlekve og lokale kamera" },
] as const;

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16 bg-slate-950 text-slate-100">
      <div className="max-w-2xl w-full space-y-8">
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
            Stack klar · Sogndal ({SOGNDAL_CENTER.lat.toFixed(3)}°N, {SOGNDAL_CENTER.lng.toFixed(3)}°E)
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Playground Sogn
          </h1>
          <p className="text-slate-400 text-sm sm:text-base">
            Grunnmuren for ski-appen i Sogndal er satt opp med Next.js, MapLibre GL JS, Vitest, beskyttet Playwright E2E og GitHub Actions CI/CD mot Cloud Run.
          </p>
        </header>

        <AuthStatus />

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-200">
            Planlagte MVP-features i <code className="text-sky-300">backlog/tasks/</code>
          </h2>
          <ul className="divide-y divide-slate-800/80">
            {MVP_FEATURES.map((feature) => (
              <li key={feature.id} className="py-2.5 flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-100">{feature.title}</p>
                  <p className="text-xs text-slate-400">{feature.desc}</p>
                </div>
                <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  {feature.id}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
          <Link
            href="/api/health"
            className="underline decoration-slate-600 hover:text-sky-300"
          >
            /api/health
          </Link>
          <span>•</span>
          <span>Sjekk alltid offisielt skredvarsel på varsom.no</span>
        </footer>
      </div>
    </main>
  );
}
