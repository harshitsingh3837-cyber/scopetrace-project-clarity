import { backendFetchJson, parseBackendResponse } from "./backend-http";
import {
  authResponseSchema,
  backendHealthSchema,
  type AuthResponse,
  type BackendHealth,
} from "./backend-schemas";

export interface AuthCredentials {
  email: string;
  password: string;
}

export async function registerUser(
  baseUrl: string,
  credentials: AuthCredentials,
  fetcher: typeof fetch = fetch,
): Promise<AuthResponse> {
  const path = "/auth/register";
  const raw = await backendFetchJson<unknown>({
    baseUrl,
    path,
    method: "POST",
    body: JSON.stringify({
      email: credentials.email.trim(),
      password: credentials.password,
    }),
    fetcher,
  });
  return parseBackendResponse(authResponseSchema, raw, `${baseUrl}${path}`);
}

export async function loginUser(
  baseUrl: string,
  credentials: AuthCredentials,
  fetcher: typeof fetch = fetch,
): Promise<AuthResponse> {
  const path = "/auth/login";
  const raw = await backendFetchJson<unknown>({
    baseUrl,
    path,
    method: "POST",
    body: JSON.stringify({
      email: credentials.email.trim(),
      password: credentials.password,
    }),
    fetcher,
  });
  return parseBackendResponse(authResponseSchema, raw, `${baseUrl}${path}`);
}

export async function checkBackendHealth(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<BackendHealth> {
  const path = "/health";
  const raw = await backendFetchJson<unknown>({
    baseUrl,
    path,
    method: "GET",
    fetcher,
  });
  return parseBackendResponse(backendHealthSchema, raw, `${baseUrl}${path}`);
}
