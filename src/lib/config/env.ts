/**
 * Environment configuration for ScopeTrace.
 *
 * Pure parsing and validation only: no React, no access to import.meta.env.
 * There is deliberately no default data mode and no fallback between modes.
 */

export const DATA_MODES = ["mock", "api"] as const;
export type DataMode = (typeof DATA_MODES)[number];

export const ENV_DATA_MODE = "VITE_DATA_MODE";
export const ENV_API_BASE_URL = "VITE_API_BASE_URL";
export type ConfigVariable = typeof ENV_DATA_MODE | typeof ENV_API_BASE_URL;

export type AppConfig =
  { readonly dataMode: "mock" } | { readonly dataMode: "api"; readonly apiBaseUrl: string };

export interface ConfigIssue {
  readonly variable: ConfigVariable;
  readonly kind: "missing" | "invalid";
  /** The raw value that was provided, or null when the variable is not set. */
  readonly received: string | null;
  readonly message: string;
  readonly expected: string;
}

export type ConfigResult =
  | { readonly ok: true; readonly config: AppConfig }
  | { readonly ok: false; readonly issues: readonly ConfigIssue[] };

export interface RawEnv {
  readonly VITE_DATA_MODE?: string | undefined;
  readonly VITE_API_BASE_URL?: string | undefined;
}

const EXPECTED_MODE = 'Exactly "mock" or "api" (lowercase).';
const EXPECTED_URL =
  "An absolute http:// or https:// URL without query string or fragment, for example http://localhost:8080/api.";

function isBlank(value: string | undefined): value is undefined | "" {
  return value === undefined || value.trim() === "";
}

function isDataMode(value: string): value is DataMode {
  return (DATA_MODES as readonly string[]).includes(value);
}

function validateApiBaseUrl(raw: string | undefined): ConfigIssue | string {
  if (isBlank(raw)) {
    return {
      variable: ENV_API_BASE_URL,
      kind: "missing",
      received: null,
      message: `${ENV_API_BASE_URL} is required when ${ENV_DATA_MODE} is "api".`,
      expected: EXPECTED_URL,
    };
  }

  const invalid = (reason: string): ConfigIssue => ({
    variable: ENV_API_BASE_URL,
    kind: "invalid",
    received: raw,
    message: `${ENV_API_BASE_URL} ${reason}`,
    expected: EXPECTED_URL,
  });

  if (raw !== raw.trim()) {
    return invalid("has leading or trailing whitespace.");
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return invalid("is not an absolute URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return invalid("must use http or https.");
  }
  if (url.search !== "" || url.hash !== "") {
    return invalid("must not contain a query string or fragment.");
  }

  // The only normalisation: endpoint paths are appended as "/requests", so a
  // trailing slash on the base is dropped.
  return raw.replace(/\/+$/, "");
}

export function parseAppConfig(env: RawEnv): ConfigResult {
  const rawMode = env.VITE_DATA_MODE;

  if (isBlank(rawMode)) {
    return {
      ok: false,
      issues: [
        {
          variable: ENV_DATA_MODE,
          kind: "missing",
          received: null,
          message: `${ENV_DATA_MODE} is not set. No data mode is assumed.`,
          expected: EXPECTED_MODE,
        },
      ],
    };
  }

  if (!isDataMode(rawMode)) {
    return {
      ok: false,
      issues: [
        {
          variable: ENV_DATA_MODE,
          kind: "invalid",
          received: rawMode,
          message: `${ENV_DATA_MODE} has an unknown value.`,
          expected: EXPECTED_MODE,
        },
      ],
    };
  }

  if (rawMode === "mock") {
    // VITE_API_BASE_URL is not used in mock mode, so it is not validated here.
    return { ok: true, config: { dataMode: "mock" } };
  }

  const apiBaseUrl = validateApiBaseUrl(env.VITE_API_BASE_URL);
  if (typeof apiBaseUrl !== "string") {
    return { ok: false, issues: [apiBaseUrl] };
  }
  return { ok: true, config: { dataMode: "api", apiBaseUrl } };
}

/** Short label for the active data source, shown permanently in the top bar. */
export function describeDataMode(config: AppConfig): string {
  if (config.dataMode === "mock") {
    return "Mock data";
  }
  return `API: ${new URL(config.apiBaseUrl).host}`;
}
