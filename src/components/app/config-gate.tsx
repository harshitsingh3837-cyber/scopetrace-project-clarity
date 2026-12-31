import { useState, type ReactNode } from "react";

import { AuthProvider } from "@/lib/auth/auth-context";
import { AppConfigContext } from "@/lib/config/app-config-context";
import type { AppConfig, ConfigResult } from "@/lib/config/env";
import { createScopeTraceService } from "@/lib/services/create-scope-trace-service";
import { ScopeTraceServiceContext } from "@/lib/services/scope-trace-service-context";

import { ConfigErrorScreen } from "./config-error-screen";

interface ConfigGateProps {
  result: ConfigResult;
  children: ReactNode;
}

export function ConfigGate({ result, children }: ConfigGateProps) {
  if (!result.ok) {
    return <ConfigErrorScreen issues={result.issues} />;
  }

  return (
    <AppConfigContext.Provider value={result.config}>
      <ConfiguredApp config={result.config}>{children}</ConfiguredApp>
    </AppConfigContext.Provider>
  );
}

function ConfiguredApp({
  config,
  children,
}: {
  config: AppConfig;
  children: ReactNode;
}) {
  const [service] = useState(() => createScopeTraceService(config));

  return (
    <AuthProvider config={config}>
      <ScopeTraceServiceContext.Provider value={service}>
        {children}
      </ScopeTraceServiceContext.Provider>
    </AuthProvider>
  );
}
