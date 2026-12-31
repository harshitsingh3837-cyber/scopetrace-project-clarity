import type { AppConfig } from "@/lib/config/env";
import { getAccessToken } from "./auth-storage";
import type { ScopeTraceService } from "./scope-trace-service";
import { HttpService } from "./http-service";
import { MockService } from "./mock-service";

/**
 * Creates exactly one service implementation based on validated app config.
 * API mode never instantiates MockService.
 */
export function createScopeTraceService(
  config: AppConfig,
): ScopeTraceService {
  if (config.dataMode === "mock") {
    return new MockService();
  }

  return new HttpService(config.apiBaseUrl, fetch, getAccessToken);
}
