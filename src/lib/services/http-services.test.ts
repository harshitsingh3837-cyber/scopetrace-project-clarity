import { describe, expect, it, vi } from "vitest";
import { HttpService, HttpServiceError } from "./http-service";

function createService(fetcher: typeof fetch) {
  return new HttpService("http://localhost:8080/api", fetcher);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("HttpService error handling", () => {
  it("maps a 404 response to not-found", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ message: "Request not found" }, 404),
    );

    const service = createService(fetcher);

    await expect(service.listRequests()).rejects.toMatchObject({
      kind: "not-found",
    });
  });

  it("maps a 500 response to server", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ message: "Internal server error" }, 500),
    );

    const service = createService(fetcher);

    await expect(service.listRequests()).rejects.toMatchObject({
      kind: "server",
    });
  });

  it("maps a network failure to network", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(
      new TypeError("Failed to fetch"),
    );

    const service = createService(fetcher);

    await expect(service.listRequests()).rejects.toMatchObject({
      kind: "network",
    });
  });

  it("maps an aborted request to timeout", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(
      new DOMException("The request was aborted", "AbortError"),
    );

    const service = createService(fetcher);

    await expect(service.listRequests()).rejects.toMatchObject({
      kind: "timeout",
    });
  });

  it("rejects an invalid API response as an integrity error", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ unexpected: "invalid response" }),
    );

    const service = createService(fetcher);

    await expect(service.listRequests()).rejects.toMatchObject({
      kind: "integrity",
    });
  });
});