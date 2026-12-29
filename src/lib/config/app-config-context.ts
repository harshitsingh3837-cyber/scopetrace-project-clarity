import { createContext, useContext } from "react";

import type { AppConfig } from "./env";

export const AppConfigContext = createContext<AppConfig | null>(null);

/** The validated configuration. Only available below ConfigGate. */
export function useAppConfig(): AppConfig {
  const config = useContext(AppConfigContext);
  if (config === null) {
    throw new Error("useAppConfig must be used inside ConfigGate.");
  }
  return config;
}
