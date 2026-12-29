import { parseAppConfig, type ConfigResult } from "./env";

/**
 * The validated configuration of this build, computed once.
 * The only module that reads import.meta.env for ScopeTrace settings.
 */
export const appConfigResult: ConfigResult = parseAppConfig({
  VITE_DATA_MODE: import.meta.env.VITE_DATA_MODE,
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
});
