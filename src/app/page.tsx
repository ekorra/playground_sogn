import { AuthStatus } from "@/components/AuthStatus";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { SogndalMap } from "@/components/map/SogndalMap";
import { readServerFirebaseClientConfig } from "@/lib/firebase/config";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const firebaseConfig = readServerFirebaseClientConfig();

  return (
    <AuthProvider config={firebaseConfig}>
      <div className="h-[100dvh] w-full overflow-hidden bg-surface text-ink">
        <SogndalMap topLeftExtra={<AuthStatus />} />
      </div>
    </AuthProvider>
  );
}
