const TOKEN_KEY = "cc-token";
const USER_KEY = "cc-user";
const GUEST_KEY = "cc-guest-id";

export type AuthUser = { id: string; name: string; email: string };

export function getToken(): string | null {
  return typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);
}

export function getUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  return raw ? (JSON.parse(raw) as AuthUser) : null;
}

export function getGuestId(): string | null {
  return typeof window === "undefined" ? null : window.localStorage.getItem(GUEST_KEY);
}

export function hasAccess(): boolean {
  return getToken() !== null || getGuestId() !== null;
}

export function saveSignIn(token: string, user: AuthUser): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  notifyAuthChange();
}

function newGuestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function startGuestMode(): void {
  if (getGuestId() === null) {
    window.localStorage.setItem(GUEST_KEY, newGuestId());
    notifyAuthChange();
  }
}

export function clearAuth(): void {
  [TOKEN_KEY, USER_KEY, GUEST_KEY].forEach((key) =>
    window.localStorage.removeItem(key)
  );

  notifyAuthChange();
}

export function authHeaders(): Record<string, string> {
  const token = getToken();
  if (token) return { Authorization: `Bearer ${token}` };
  const guest = getGuestId();
  return guest ? { "X-Guest-Id": guest } : {};
}

export function getUserName(): string | null {
  const user = getUser();
  return user ? user.name : null;
}

const AUTH_EVENT = "cc-auth-change";

function notifyAuthChange(): void {
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function subscribeToAuth(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(AUTH_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(AUTH_EVENT, callback);
  };
}
