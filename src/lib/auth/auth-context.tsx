import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { AppConfig } from "@/lib/config/env";
import {
  loginUser,
  registerUser,
  type AuthCredentials,
} from "@/lib/services/auth-api";
import {
  clearStoredSession,
  getAccessToken,
  getStoredSession,
  saveAuthSession,
  type StoredAuthSession,
} from "@/lib/services/auth-storage";
import { BackendProjectsService } from "@/lib/services/backend-projects-service";
import type { UserSummaryResponse } from "@/lib/services/backend-schemas";

export interface AuthContextValue {
  session: StoredAuthSession | null;
  user: UserSummaryResponse | null;
  isAuthenticated: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  login: (credentials: AuthCredentials) => Promise<void>;
  register: (credentials: AuthCredentials) => Promise<void>;
  logout: () => void;
  projectsService: BackendProjectsService | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  config,
  children,
}: {
  config: AppConfig;
  children: ReactNode;
}) {
  const [session, setSession] = useState<StoredAuthSession | null>(() =>
    config.dataMode === "api" ? getStoredSession() : null,
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (config.dataMode !== "api") return;
    setSession(getStoredSession());
  }, [config.dataMode]);

  const handleUnauthorized = useCallback(() => {
    clearStoredSession();
    setSession(null);
    setAuthNotice("Your session expired. Please sign in again.");
  }, []);

  const login = useCallback(
    async (credentials: AuthCredentials) => {
      if (config.dataMode !== "api") {
        throw new Error("Authentication is only available in API mode.");
      }
      const auth = await loginUser(config.apiBaseUrl, credentials);
      const saved = saveAuthSession(auth);
      setSession(saved);
      setAuthNotice(null);
    },
    [config],
  );

  const register = useCallback(
    async (credentials: AuthCredentials) => {
      if (config.dataMode !== "api") {
        throw new Error("Registration is only available in API mode.");
      }
      const auth = await registerUser(config.apiBaseUrl, credentials);
      const saved = saveAuthSession(auth);
      setSession(saved);
      setAuthNotice(null);
    },
    [config],
  );

  const logout = useCallback(() => {
    clearStoredSession();
    setSession(null);
    setAuthNotice(null);
  }, []);

  const projectsService = useMemo(() => {
    if (config.dataMode !== "api") return null;
    return new BackendProjectsService({
      baseUrl: config.apiBaseUrl,
      getAccessToken,
      onUnauthorized: handleUnauthorized,
    });
  }, [config, handleUnauthorized]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.accessToken),
      authNotice,
      clearAuthNotice: () => setAuthNotice(null),
      login,
      register,
      logout,
      projectsService,
    }),
    [session, authNotice, login, register, logout, projectsService],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
