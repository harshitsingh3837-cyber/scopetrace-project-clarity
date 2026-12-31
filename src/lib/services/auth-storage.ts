import type { AuthResponse, UserSummaryResponse } from "./backend-schemas";

const STORAGE_KEY = "scopetrace.auth.session";

export interface StoredAuthSession {
  accessToken: string;
  tokenType: string;
  expiresAt: number;
  user: UserSummaryResponse;
}

let memorySession: StoredAuthSession | null = null;

function isExpired(session: StoredAuthSession): boolean {
  return Date.now() >= session.expiresAt;
}

function readFromStorage(): StoredAuthSession | null {
  if (typeof window === "undefined") return memorySession;

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (
      typeof parsed.accessToken !== "string" ||
      typeof parsed.tokenType !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      !parsed.user ||
      typeof parsed.user.id !== "string" ||
      typeof parsed.user.email !== "string"
    ) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    const session = parsed as StoredAuthSession;
    if (isExpired(session)) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function getStoredSession(): StoredAuthSession | null {
  if (memorySession && !isExpired(memorySession)) {
    return memorySession;
  }
  if (memorySession && isExpired(memorySession)) {
    clearStoredSession();
    return null;
  }
  const fromStorage = readFromStorage();
  memorySession = fromStorage;
  return fromStorage;
}

export function getAccessToken(): string | null {
  return getStoredSession()?.accessToken ?? null;
}

export function saveAuthSession(auth: AuthResponse): StoredAuthSession {
  const session: StoredAuthSession = {
    accessToken: auth.accessToken,
    tokenType: auth.tokenType,
    expiresAt: Date.now() + auth.expiresIn * 1000,
    user: auth.user,
  };
  memorySession = session;

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Storage unavailable (e.g., strict privacy mode); keep in-memory session.
    }
  }

  return session;
}

export function clearStoredSession(): void {
  memorySession = null;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}
