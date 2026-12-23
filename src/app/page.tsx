import { AuthStatus } from "@/components/AuthStatus";
import { SogndalMap } from "@/components/map/SogndalMap";

export default function HomePage() {
  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100">
      <SogndalMap />
      <div className="pointer-events-none fixed left-3 top-[5.25rem] z-10 w-[min(18rem,calc(100vw-1.5rem))] sm:left-4">
        <div className="pointer-events-auto shadow-lg backdrop-blur">
          <AuthStatus />
        </div>
      </div>
    </main>
  );
}
