import { HttpServiceError, type ServiceErrorKind } from "./http-service";

/** Render free tier can take 1–2 minutes to wake up after inactivity. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 120_000;

interface BackendErrorBody {
  message?: string;
  status?: string;
}

export interface BackendRequestOptions extends RequestInit {
  baseUrl: string;
  path: string;
  accessToken?: string | null;
  timeoutMs?: number;
  fetcher?: typeof fetch;
  onUnauthorized?: () => void;
}

export function mapHttpStatusToErrorKind(status: number): ServiceErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate-limited";
  if (status === 400 || status === 413 || status === 422) return "validation";
  if (status >= 500) return "server";
  return "network";
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 401:
      return "Your session has expired or you are not signed in. Please sign in again.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "The requested resource was not found.";
    case 409:
      return "This request conflicts with the current state of the resource.";
    case 413:
      return "The project description exceeds the maximum allowed length.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    default:
      if (status >= 500) {
        return "The server encountered an error. Please try again shortly.";
      }
      return `Request failed with HTTP ${status}.`;
  }
}

export async function backendFetchJson<T>(
  options: BackendRequestOptions,
): Promise<T> {
  const {
    baseUrl,
    path,
    accessToken,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    fetcher = fetch,
    onUnauthorized,
    headers,
    ...rest
  } = options;

  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const endpoint = `${normalizedBase}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetcher(endpoint, {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
    });

    if (!response.ok) {
      let body: BackendErrorBody = {};
      try {
        body = (await response.json()) as BackendErrorBody;
      } catch {
        // Use status-based fallback message when response body is not JSON.
      }

      if (response.status === 401 && onUnauthorized) {
        onUnauthorized();
      }

      const kind = mapHttpStatusToErrorKind(response.status);
      const message =
        typeof body.message === "string" && body.message.trim().length > 0
          ? body.message
          : defaultMessageForStatus(response.status);

      throw new HttpServiceError(message, kind, endpoint, response.status);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof HttpServiceError) {
      throw error;
    }

    if (
      (error instanceof DOMException && error.name === "AbortError") ||
      (error instanceof Error && error.name === "AbortError")
    ) {
      throw new HttpServiceError(
        "The request timed out. Render free-tier instances can take 1–2 minutes to wake up after inactivity.",
        "timeout",
        endpoint,
      );
    }

    throw new HttpServiceError(
      error instanceof Error
        ? `Unable to reach the ScopeTrace API (${error.message}). If the backend is waking up on Render or CORS is blocking this origin, wait a moment and try again.`
        : "Unable to connect to the ScopeTrace API.",
      "network",
      endpoint,
    );
  } finally {
    clearTimeout(timeout);
  }
}

export function parseBackendResponse<T>(
  schema: {
    safeParse: (value: unknown) => {
      success: boolean;
      data?: T;
      error?: { issues: { message: string }[] };
    };
  },
  value: unknown,
  endpoint: string,
): T {
  const result = schema.safeParse(value);
  if (!result.success || result.data === undefined) {
    throw new HttpServiceError(
      result.error?.issues.map((issue) => issue.message).join(" ") ??
        "The API returned unexpected data.",
      "integrity",
      endpoint,
    );
  }
  return result.data;
}
