import { AuthStatus } from "@/components/AuthStatus";
import { SogndalMap } from "@/components/map/SogndalMap";

export default function HomePage() {
  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100">
      <SogndalMap topLeftExtra={<AuthStatus />} />
    </main>
  );
}
