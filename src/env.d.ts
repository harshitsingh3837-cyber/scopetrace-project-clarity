interface ImportMetaEnv {
  /** "mock" or "api". Required; validated in src/lib/config/env.ts. */
  readonly VITE_DATA_MODE?: string;
  /** Root URL of the Spring Boot REST API. Required when VITE_DATA_MODE is "api". */
  readonly VITE_API_BASE_URL?: string;
}
