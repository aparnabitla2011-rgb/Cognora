"use client";

import { Suspense, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { hasAccess, subscribeToAuth } from "@/lib/auth";

const PUBLIC_PATHS = ["/", "/login"];

function AuthGateContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC_PATHS.includes(pathname);
  const signedIn = useSyncExternalStore(subscribeToAuth, hasAccess, () => false);

  useEffect(() => {
    if (!isPublic && !signedIn) router.replace("/login");
  }, [isPublic, signedIn, router]);

  if (!isPublic && !signedIn) {
    return <div className="loading-card">Checking your access…</div>;
  }
  return <>{children}</>;
}

export function AuthGate({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="loading-card">Loading Cognora...</div>}>
      <AuthGateContent>{children}</AuthGateContent>
    </Suspense>
  );
}
