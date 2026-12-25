"use client";

import { useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { clearAuth, getGuestId, getToken, getUserName, subscribeToAuth } from "@/lib/auth";

export function AccountMenu() {
  const pathname = usePathname();
  const router = useRouter();
  const token = useSyncExternalStore(subscribeToAuth, getToken, () => null);
  const guestId = useSyncExternalStore(subscribeToAuth, getGuestId, () => null);
  const name = useSyncExternalStore(subscribeToAuth, getUserName, () => null);

  if (pathname === "/login" || (!token && !guestId)) return null;

  async function signOut() {
    if (token) await api.logout().catch(() => undefined);
    clearAuth();
    router.replace("/login");
  }

  return (
    <div className="flex items-center gap-3">
      <span className="helper-text">{name ?? "Guest"}</span>
      <button type="button" onClick={signOut} className="button-secondary">
        {token ? "Sign out" : "Leave guest mode"}
      </button>
    </div>
  );
}
