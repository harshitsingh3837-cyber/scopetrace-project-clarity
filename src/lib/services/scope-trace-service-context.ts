import { createContext, useContext } from "react";

import type { ScopeTraceService } from "./scope-trace-service";

export const ScopeTraceServiceContext =
  createContext<ScopeTraceService | null>(null);

/**
 * Provides access to the single service instance selected at app startup.
 */
export function useScopeTraceService(): ScopeTraceService {
  const service = useContext(ScopeTraceServiceContext);

  if (service === null) {
    throw new Error(
      "useScopeTraceService must be used inside ConfigGate.",
    );
  }

  return service;
}