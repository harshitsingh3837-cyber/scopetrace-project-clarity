import type { ReactNode } from "react";

import { AppConfigContext } from "@/lib/config/app-config-context";
import type { ConfigResult } from "@/lib/config/env";

import { ConfigErrorScreen } from "./config-error-screen";

interface ConfigGateProps {
  result: ConfigResult;
  children: ReactNode;
}

/**
 * Blocks the whole application when the environment configuration is invalid.
 * Nothing below it renders, so no page can run with an assumed data mode.
 */
export function ConfigGate({ result, children }: ConfigGateProps) {
  if (!result.ok) {
    return <ConfigErrorScreen issues={result.issues} />;
  }
  return <AppConfigContext.Provider value={result.config}>{children}</AppConfigContext.Provider>;
}
