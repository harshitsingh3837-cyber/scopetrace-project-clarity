import { backendFetchJson, parseBackendResponse } from "./backend-http";
import {
  persistedProjectAnalysisResponseSchema,
  projectDetailResponseSchema,
  projectPageResponseSchema,
  projectResponseSchema,
  type PersistedProjectAnalysisResponse,
  type ProjectDetailResponse,
  type ProjectPageResponse,
  type ProjectResponse,
  type ProjectStatus,
  type UpdateProjectInput,
} from "./backend-schemas";

export interface BackendProjectsClientOptions {
  baseUrl: string;
  getAccessToken: () => string | null;
  onUnauthorized?: () => void;
  fetcher?: typeof fetch;
}

export class BackendProjectsService {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => string | null;
  private readonly onUnauthorized: (() => void) | undefined;
  private readonly fetcher: typeof fetch;

  constructor(options: BackendProjectsClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.getAccessToken = options.getAccessToken;
    this.onUnauthorized = options.onUnauthorized;
    this.fetcher = options.fetcher ?? fetch;
  }

  private call<T>(path: string, init: RequestInit = {}): Promise<T> {
    return backendFetchJson<T>({
      ...init,
      baseUrl: this.baseUrl,
      path,
      accessToken: this.getAccessToken(),
      fetcher: this.fetcher,
      ...(this.onUnauthorized ? { onUnauthorized: this.onUnauthorized } : {}),
    });
  }

  async listProjects(params?: {
    status?: ProjectStatus | "";
    page?: number;
    size?: number;
  }): Promise<ProjectPageResponse> {
    const query = new URLSearchParams();
    if (params?.status) query.set("status", params.status);
    query.set("page", String(params?.page ?? 0));
    query.set("size", String(params?.size ?? 20));
    const path = `/projects?${query.toString()}`;
    const raw = await this.call<unknown>(path, { method: "GET" });
    return parseBackendResponse(
      projectPageResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async createProject(clientRequest: string): Promise<ProjectDetailResponse> {
    const path = "/projects";
    const raw = await this.call<unknown>(path, {
      method: "POST",
      body: JSON.stringify({ clientRequest }),
    });
    return parseBackendResponse(
      projectDetailResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async getProject(id: string): Promise<ProjectDetailResponse> {
    const path = `/projects/${encodeURIComponent(id)}`;
    const raw = await this.call<unknown>(path, { method: "GET" });
    return parseBackendResponse(
      projectDetailResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async updateProject(
    id: string,
    input: UpdateProjectInput,
  ): Promise<ProjectDetailResponse> {
    const path = `/projects/${encodeURIComponent(id)}`;
    const raw = await this.call<unknown>(path, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return parseBackendResponse(
      projectDetailResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async updateProjectStatus(
    id: string,
    status: ProjectStatus,
  ): Promise<ProjectDetailResponse> {
    const path = `/projects/${encodeURIComponent(id)}/status`;
    const raw = await this.call<unknown>(path, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return parseBackendResponse(
      projectDetailResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async deleteProject(id: string): Promise<void> {
    const path = `/projects/${encodeURIComponent(id)}`;
    await this.call<void>(path, { method: "DELETE" });
  }

  async analyzeProject(id: string): Promise<PersistedProjectAnalysisResponse> {
    const path = `/projects/${encodeURIComponent(id)}/analyze`;
    const raw = await this.call<unknown>(path, { method: "POST" });
    return parseBackendResponse(
      persistedProjectAnalysisResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async getProjectAnalysis(
    id: string,
  ): Promise<PersistedProjectAnalysisResponse> {
    const path = `/projects/${encodeURIComponent(id)}/analysis`;
    const raw = await this.call<unknown>(path, { method: "GET" });
    return parseBackendResponse(
      persistedProjectAnalysisResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }

  async analyzeStateless(clientRequest: string): Promise<ProjectResponse> {
    const path = "/projects/analyze";
    const raw = await this.call<unknown>(path, {
      method: "POST",
      body: JSON.stringify({ clientRequest }),
    });
    return parseBackendResponse(
      projectResponseSchema,
      raw,
      `${this.baseUrl}${path}`,
    );
  }
}
