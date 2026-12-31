import { describe, expect, it } from "vitest";
import { createScopeTraceService } from "./create-scope-trace-service";
import { MockService } from "./mock-service";
import { HttpService } from "./http-service";

describe("createScopeTraceService", () => {
  it("creates MockService in mock mode", () => {
    const service = createScopeTraceService({
      dataMode: "mock",
    });

    expect(service).toBeInstanceOf(MockService);
  });

  it("creates HttpService in API mode", () => {
    const service = createScopeTraceService({
      dataMode: "api",
      apiBaseUrl: "http://localhost:8080/api",
    });

    expect(service).toBeInstanceOf(HttpService);
    expect(service).not.toBeInstanceOf(MockService);
  });
});