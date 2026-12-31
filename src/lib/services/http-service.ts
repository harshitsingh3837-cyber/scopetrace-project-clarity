
import type {
  Brief,
  ClientRequest,
  MissingDecision,
  MissingDecisionPatch,
  NewMessage,
  Requirement,
  RequirementPatch,
  RequestDetail,
  SourceMessage,
} from "../domain/types";

import {
  briefSchema,
  clientRequestSchema,
  missingDecisionSchema,
  requirementSchema,
  requestDetailSchema,
  sourceMessageSchema,
} from "../domain/schemas";

import {
  validateAllRequirementIntegrity,
  validateBriefIntegrity,
  validateMissingDecisions,
} from "../domain/integrity";

import type {
  CreateRequestInput,
  ScopeTraceService,
} from "./scope-trace-service";

const REQUEST_TIMEOUT_MS = 120_000;

export type ServiceErrorKind =
  | "network"
  | "timeout"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "conflict"
  | "rate-limited"
  | "validation"
  | "server"
  | "integrity";

export class HttpServiceError extends Error {
  constructor(
    message: string,
    public readonly kind: ServiceErrorKind,
    public readonly endpoint: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "HttpServiceError";
  }
}

interface ApiErrorBody {
  status?: number;
  code?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
}

export class HttpService implements ScopeTraceService {
  constructor(
    private readonly baseUrl: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly getAccessToken: () => string | null = () => null,
    private readonly onUnauthorized?: () => void,
  ) {}

  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const endpoint = `${this.baseUrl}${path}`;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS,
    );

    try {
      const accessToken = this.getAccessToken();
      const response = await this.fetcher(endpoint, {
        ...options,
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...options.headers,
        },
      });

      if (!response.ok) {
        let body: ApiErrorBody = {};

        try {
          body = (await response.json()) as ApiErrorBody;
        } catch {
          // Keep the HTTP status as the reliable fallback.
        }

        if (response.status === 401 && this.onUnauthorized) {
          this.onUnauthorized();
        }

        const message =
          body.message ?? `Request failed with HTTP ${response.status}.`;

        const kind: ServiceErrorKind =
          response.status === 401
            ? "unauthorized"
            : response.status === 403
              ? "forbidden"
              : response.status === 404
                ? "not-found"
                : response.status === 409
                  ? "conflict"
                  : response.status === 429
                    ? "rate-limited"
                    : response.status === 400 ||
                        response.status === 413 ||
                        response.status === 422
                      ? "validation"
                      : response.status >= 500
                        ? "server"
                        : "network";

        throw new HttpServiceError(
          message,
          kind,
          endpoint,
          response.status,
        );
      }

      if (response.status === 204) {
        return undefined as T;
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof HttpServiceError) {
        throw error;
      }

      if (
        error instanceof DOMException &&
        error.name === "AbortError"
      ) {
        throw new HttpServiceError(
          "The request timed out after 30 seconds.",
          "timeout",
          endpoint,
        );
      }

      throw new HttpServiceError(
        error instanceof Error
          ? error.message
          : "Unable to connect to the API.",
        "network",
        endpoint,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private parse<T>(
    schema: { safeParse: (value: unknown) => {
      success: boolean;
      data?: T;
      error?: { issues: { message: string }[] };
    } },
    value: unknown,
    endpoint: string,
  ): T {
    const result = schema.safeParse(value);

    if (!result.success || result.data === undefined) {
      throw new HttpServiceError(
        result.error?.issues.map((item) => item.message).join(" ") ??
          "The API returned invalid data.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return result.data;
  }

  private validateRequestDetail(
    detail: RequestDetail,
    requestId: string,
  ): void {
    const requirementResult = validateAllRequirementIntegrity(
      detail.requirements,
      detail.messages,
      requestId,
    );

    const decisionResult = validateMissingDecisions(
      detail.missingDecisions,
      requestId,
    );

    if (!requirementResult.valid || !decisionResult.valid) {
      const messages = [
        ...requirementResult.issues,
        ...decisionResult.issues,
      ].map((item) => item.message);

      throw new HttpServiceError(
        `Request integrity failed: ${messages.join(" ")}`,
        "integrity",
        `${this.baseUrl}/requests/${requestId}`,
      );
    }
  }

  async listRequests(): Promise<ClientRequest[]> {
    const endpoint = "/requests";
    const data = await this.request<unknown>(endpoint);

    if (!Array.isArray(data)) {
      throw new HttpServiceError(
        "The API returned an invalid requests list.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return data.map((item) =>
      this.parse(clientRequestSchema, item, endpoint),
    );
  }

  async createRequest(
    input: CreateRequestInput,
  ): Promise<ClientRequest> {
    const endpoint = "/requests";

    const data = await this.request<unknown>(endpoint, {
      method: "POST",
      body: JSON.stringify(input),
    });

    return this.parse(clientRequestSchema, data, endpoint);
  }

  async getRequest(id: string): Promise<RequestDetail> {
    const endpoint = `/requests/${encodeURIComponent(id)}`;
    const data = await this.request<unknown>(endpoint);

    const detail = this.parse(
      requestDetailSchema,
      data,
      endpoint,
    );

    this.validateRequestDetail(detail, id);

    return detail;
  }

  async addMessage(
    requestId: string,
    input: NewMessage,
  ): Promise<SourceMessage> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/messages`;

    const data = await this.request<unknown>(endpoint, {
      method: "POST",
      body: JSON.stringify(input),
    });

    const message = this.parse(
      sourceMessageSchema,
      data,
      endpoint,
    );

    if (message.requestId !== requestId) {
      throw new HttpServiceError(
        "The returned message belongs to another request.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return message;
  }

  async runExtraction(
    requestId: string,
  ): Promise<{
    requirements: Requirement[];
    missingDecisions: MissingDecision[];
  }> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/extraction`;

    const data = await this.request<unknown>(endpoint, {
      method: "POST",
    });

    if (
      typeof data !== "object" ||
      data === null ||
      !("requirements" in data) ||
      !("missingDecisions" in data) ||
      !Array.isArray(data.requirements) ||
      !Array.isArray(data.missingDecisions)
    ) {
      throw new HttpServiceError(
        "The API returned an invalid extraction response.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    const requirements = data.requirements.map((item) =>
      this.parse(requirementSchema, item, endpoint),
    );

    const missingDecisions = data.missingDecisions.map((item) =>
      this.parse(missingDecisionSchema, item, endpoint),
    );

    const detail = await this.getRequest(requestId);

    const requirementIntegrity = validateAllRequirementIntegrity(
      requirements,
      detail.messages,
      requestId,
    );

    const decisionIntegrity = validateMissingDecisions(
      missingDecisions,
      requestId,
    );

    if (!requirementIntegrity.valid || !decisionIntegrity.valid) {
      throw new HttpServiceError(
        "Extraction returned invalid source evidence or references.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return { requirements, missingDecisions };
  }

  async createRequirement(
    requestId: string,
    input: {
      description: string;
      classification: Requirement["classification"];
      sourceMessageId: string;
      quoteStart: number;
      quoteEnd: number;
    },
  ): Promise<Requirement> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/requirements`;

    const data = await this.request<unknown>(endpoint, {
      method: "POST",
      body: JSON.stringify(input),
    });

    const requirement = this.parse(
      requirementSchema,
      data,
      endpoint,
    );

    const detail = await this.getRequest(requestId);

    const integrity = validateAllRequirementIntegrity(
      [requirement],
      detail.messages,
      requestId,
    );

    if (!integrity.valid) {
      throw new HttpServiceError(
        "The created requirement has invalid source evidence.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return requirement;
  }

  async updateRequirement(
    requestId: string,
    id: string,
    patch: RequirementPatch,
  ): Promise<Requirement> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/requirements/${encodeURIComponent(id)}`;

    const data = await this.request<unknown>(endpoint, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });

    const requirement = this.parse(
      requirementSchema,
      data,
      endpoint,
    );

    if (requirement.requestId !== requestId || requirement.id !== id) {
      throw new HttpServiceError(
        "The updated requirement has mismatched identifiers.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return requirement;
  }

  async deleteRequirement(
    requestId: string,
    id: string,
  ): Promise<void> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/requirements/${encodeURIComponent(id)}`;

    await this.request<void>(endpoint, {
      method: "DELETE",
    });
  }

  async createMissingDecision(
    requestId: string,
    input: { description: string; reason: string },
  ): Promise<MissingDecision> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/missing-decisions`;

    const data = await this.request<unknown>(endpoint, {
      method: "POST",
      body: JSON.stringify(input),
    });

    const decision = this.parse(
      missingDecisionSchema,
      data,
      endpoint,
    );

    if (decision.requestId !== requestId) {
      throw new HttpServiceError(
        "The missing decision belongs to another request.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return decision;
  }

  async updateMissingDecision(
    requestId: string,
    id: string,
    patch: MissingDecisionPatch,
  ): Promise<MissingDecision> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/missing-decisions/${encodeURIComponent(id)}`;

    const data = await this.request<unknown>(endpoint, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });

    const decision = this.parse(
      missingDecisionSchema,
      data,
      endpoint,
    );

    if (decision.requestId !== requestId || decision.id !== id) {
      throw new HttpServiceError(
        "The updated missing decision has mismatched identifiers.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return decision;
  }

  async deleteMissingDecision(
    requestId: string,
    id: string,
  ): Promise<void> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/missing-decisions/${encodeURIComponent(id)}`;

    await this.request<void>(endpoint, {
      method: "DELETE",
    });
  }

  async generateBrief(requestId: string): Promise<Brief> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/brief`;

    const data = await this.request<unknown>(endpoint, {
      method: "POST",
    });

    const brief = this.parse(briefSchema, data, endpoint);
    const detail = await this.getRequest(requestId);

    const integrity = validateBriefIntegrity(
      brief,
      detail.requirements,
      detail.missingDecisions,
      requestId,
    );

    if (!integrity.valid) {
      throw new HttpServiceError(
        "The generated brief contains invalid references.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return brief;
  }

  async getBrief(requestId: string): Promise<Brief | null> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/brief`;
    const data = await this.request<unknown>(endpoint);

    if (data === null) return null;

    const brief = this.parse(briefSchema, data, endpoint);
    const detail = await this.getRequest(requestId);

    const integrity = validateBriefIntegrity(
      brief,
      detail.requirements,
      detail.missingDecisions,
      requestId,
    );

    if (!integrity.valid) {
      throw new HttpServiceError(
        "The stored brief contains invalid references.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    return brief;
  }

  async saveBrief(
    requestId: string,
    brief: Brief,
  ): Promise<Brief> {
    const endpoint = `/requests/${encodeURIComponent(requestId)}/brief`;

    const detail = await this.getRequest(requestId);

    const integrity = validateBriefIntegrity(
      brief,
      detail.requirements,
      detail.missingDecisions,
      requestId,
    );

    if (!integrity.valid) {
      throw new HttpServiceError(
        "The brief contains invalid references and cannot be saved.",
        "integrity",
        `${this.baseUrl}${endpoint}`,
      );
    }

    const data = await this.request<unknown>(endpoint, {
      method: "PUT",
      body: JSON.stringify(brief),
    });

    return this.parse(briefSchema, data, endpoint);
  }
}
