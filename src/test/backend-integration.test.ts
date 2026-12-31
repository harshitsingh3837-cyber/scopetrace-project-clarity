import { beforeEach, describe, expect, it, vi } from "vitest";

import { loginUser, registerUser } from "@/lib/services/auth-api";
import {
  clearStoredSession,
  getAccessToken,
  getStoredSession,
  saveAuthSession,
} from "@/lib/services/auth-storage";
import { BackendProjectsService } from "@/lib/services/backend-projects-service";
import { HttpServiceError } from "@/lib/services/http-service";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SAMPLE_AUTH = {
  accessToken: "jwt-test-token-123",
  tokenType: "Bearer",
  expiresIn: 3600,
  user: {
    id: "11111111-1111-1111-1111-111111111111",
    email: "demo@scopetrace.dev",
    role: "ROLE_USER" as const,
  },
};

const SAMPLE_PROJECT = {
  id: "22222222-2222-2222-2222-222222222222",
  clientRequest: "Build a bakery website with menu and contact form.",
  projectType: "WEBSITE",
  pageCount: 5,
  deadline: null,
  complexity: "LOW",
  status: "NEW" as const,
  features: ["CONTACT_FORM"],
  version: 0,
  createdAt: "2026-12-31T10:00:00Z",
  updatedAt: "2026-12-31T10:00:00Z",
};

describe("Auth session storage", () => {
  beforeEach(() => {
    clearStoredSession();
  });

  it("saves, reads, and clears JWT sessions", () => {
    saveAuthSession(SAMPLE_AUTH);
    expect(getAccessToken()).toBe("jwt-test-token-123");
    expect(getStoredSession()?.user.email).toBe("demo@scopetrace.dev");
    clearStoredSession();
    expect(getAccessToken()).toBeNull();
  });
});

describe("Auth API client", () => {
  it("registers and logs in using exact backend endpoints", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(SAMPLE_AUTH, 201))
      .mockResolvedValueOnce(jsonResponse(SAMPLE_AUTH, 200));

    const reg = await registerUser(
      "https://scopetrace-backend-staging.onrender.com/api",
      { email: "demo@scopetrace.dev", password: "password123" },
      fetcher,
    );
    expect(reg.accessToken).toBe("jwt-test-token-123");
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      "https://scopetrace-backend-staging.onrender.com/api/auth/register",
    );

    const login = await loginUser(
      "https://scopetrace-backend-staging.onrender.com/api",
      { email: "demo@scopetrace.dev", password: "password123" },
      fetcher,
    );
    expect(login.user.role).toBe("ROLE_USER");
    expect(fetcher.mock.calls[1]?.[0]).toBe(
      "https://scopetrace-backend-staging.onrender.com/api/auth/login",
    );
  });
});

describe("BackendProjectsService", () => {
  it("attaches Authorization Bearer header and validates responses", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        content: [SAMPLE_PROJECT],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      }),
    );

    const service = new BackendProjectsService({
      baseUrl: "https://scopetrace-backend-staging.onrender.com/api",
      getAccessToken: () => "jwt-test-token-123",
      fetcher,
    });

    const page = await service.listProjects({ status: "NEW", page: 0, size: 20 });
    expect(page.content).toHaveLength(1);
    expect(page.content[0]?.id).toBe(SAMPLE_PROJECT.id);

    const init = fetcher.mock.calls[0]?.[1];
    expect((init?.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer jwt-test-token-123",
    );
  });

  it("handles 401 by triggering onUnauthorized and throwing unauthorized error", async () => {
    const onUnauthorized = vi.fn();
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ message: "Invalid token" }, 401),
    );

    const service = new BackendProjectsService({
      baseUrl: "https://scopetrace-backend-staging.onrender.com/api",
      getAccessToken: () => "expired",
      onUnauthorized,
      fetcher,
    });

    await expect(service.listProjects()).rejects.toMatchObject({
      kind: "unauthorized",
      status: 401,
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("maps 403, 404, 409, and 500 errors accurately", async () => {
    const cases: Array<[number, HttpServiceError["kind"]]> = [
      [403, "forbidden"],
      [404, "not-found"],
      [409, "conflict"],
      [500, "server"],
    ];

    for (const [status, expectedKind] of cases) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse({ message: `Error ${status}` }, status),
      );
      const service = new BackendProjectsService({
        baseUrl: "https://scopetrace-backend-staging.onrender.com/api",
        getAccessToken: () => "token",
        fetcher,
      });

      await expect(service.getProject("missing")).rejects.toMatchObject({
        kind: expectedKind,
        status,
      });
    }
  });
});
