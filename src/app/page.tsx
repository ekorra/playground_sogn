import { AuthStatus } from "@/components/AuthStatus";
import { SogndalMap } from "@/components/map/SogndalMap";

export default function HomePage() {
  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-surface text-ink">
      <SogndalMap topLeftExtra={<AuthStatus />} />
    </div>
  );
}
