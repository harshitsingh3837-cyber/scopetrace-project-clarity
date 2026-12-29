import { describe, expect, it } from "vitest";

import { describeDataMode, parseAppConfig } from "@/lib/config/env";

const API_URL = "http://localhost:8080/api";

function issuesOf(env: Parameters<typeof parseAppConfig>[0]) {
  const result = parseAppConfig(env);
  if (result.ok) {
    throw new Error("expected configuration to be rejected");
  }
  return result.issues;
}

describe("parseAppConfig: VITE_DATA_MODE", () => {
  it("accepts mock mode", () => {
    expect(parseAppConfig({ VITE_DATA_MODE: "mock" })).toEqual({
      ok: true,
      config: { dataMode: "mock" },
    });
  });

  it("accepts api mode with a base URL", () => {
    expect(parseAppConfig({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: API_URL })).toEqual({
      ok: true,
      config: { dataMode: "api", apiBaseUrl: API_URL },
    });
  });

  it("rejects a missing mode and assumes no default", () => {
    const issues = issuesOf({});
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      variable: "VITE_DATA_MODE",
      kind: "missing",
      received: null,
    });
  });

  it("rejects a missing mode even when an API URL is present", () => {
    const issues = issuesOf({ VITE_API_BASE_URL: API_URL });
    expect(issues[0]).toMatchObject({ variable: "VITE_DATA_MODE", kind: "missing" });
  });

  it.each(["", "   "])("treats blank mode %j as missing", (value) => {
    expect(issuesOf({ VITE_DATA_MODE: value })[0]).toMatchObject({
      variable: "VITE_DATA_MODE",
      kind: "missing",
    });
  });

  it.each(["demo", "Mock", "API", "mock ", "mock,api", "true"])(
    "rejects unknown mode %j without correcting it",
    (value) => {
      expect(issuesOf({ VITE_DATA_MODE: value, VITE_API_BASE_URL: API_URL })[0]).toMatchObject({
        variable: "VITE_DATA_MODE",
        kind: "invalid",
        received: value,
      });
    },
  );
});

describe("parseAppConfig: VITE_API_BASE_URL", () => {
  it("rejects api mode without a base URL instead of falling back to mock", () => {
    const result = parseAppConfig({ VITE_DATA_MODE: "api" });
    expect(result.ok).toBe(false);
    expect(issuesOf({ VITE_DATA_MODE: "api" })[0]).toMatchObject({
      variable: "VITE_API_BASE_URL",
      kind: "missing",
      received: null,
    });
  });

  it("treats a blank base URL as missing in api mode", () => {
    expect(issuesOf({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: "  " })[0]).toMatchObject({
      variable: "VITE_API_BASE_URL",
      kind: "missing",
    });
  });

  it.each([
    "localhost:8080/api",
    "/api",
    "ftp://localhost/api",
    "http://localhost:8080/api?x=1",
    "http://localhost:8080/api#top",
    " http://localhost:8080/api",
  ])("rejects invalid base URL %j", (value) => {
    expect(issuesOf({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: value })[0]).toMatchObject({
      variable: "VITE_API_BASE_URL",
      kind: "invalid",
      received: value,
    });
  });

  it("accepts https and drops only a trailing slash", () => {
    expect(
      parseAppConfig({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: "https://api.example.com/v1/" }),
    ).toEqual({ ok: true, config: { dataMode: "api", apiBaseUrl: "https://api.example.com/v1" } });
  });

  it("does not use or validate the base URL in mock mode", () => {
    expect(parseAppConfig({ VITE_DATA_MODE: "mock", VITE_API_BASE_URL: "not a url" })).toEqual({
      ok: true,
      config: { dataMode: "mock" },
    });
  });
});

describe("describeDataMode", () => {
  it("labels mock mode", () => {
    expect(describeDataMode({ dataMode: "mock" })).toBe("Mock data");
  });

  it("labels api mode with the API host", () => {
    expect(describeDataMode({ dataMode: "api", apiBaseUrl: API_URL })).toBe("API: localhost:8080");
  });
});
