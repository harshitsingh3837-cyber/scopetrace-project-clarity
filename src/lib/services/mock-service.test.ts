
import { describe, expect, it } from "vitest";
import { MockService } from "./mock-service";

describe("MockService", () => {
  it("loads the three sample requests", async () => {
    const service = new MockService();

    const requests = await service.listRequests();

    expect(requests).toHaveLength(3);
    expect(requests.map((request) => request.id)).toContain(
      "request-bakery",
    );
  });

  it("returns traceable sample requirements", async () => {
    const service = new MockService();

    const detail = await service.getRequest("request-bakery");

    expect(detail.requirements.length).toBeGreaterThan(0);

    for (const requirement of detail.requirements) {
      const source = detail.messages.find(
        (message) => message.id === requirement.sourceMessageId,
      );

      expect(source).toBeDefined();

      expect(
        source!.text.slice(
          requirement.quoteStart,
          requirement.quoteEnd,
        ),
      ).toBe(requirement.quotation);
    }
  });

  it("rejects an unknown request", async () => {
    const service = new MockService();

    await expect(
      service.getRequest("unknown-request"),
    ).rejects.toThrow("was not found");
  });

  it("creates reviewer requirements from exact source selections", async () => {
    const service = new MockService();

    const detail = await service.getRequest("request-bakery");
    const source = detail.messages[0];

    expect(source).toBeDefined();

    const quotation = "bakery";

    const start = source!.text.indexOf(quotation);

    const requirement = await service.createRequirement(
      "request-bakery",
      {
        description: "The website is for a bakery.",
        classification: "confirmed",
        sourceMessageId: source!.id,
        quoteStart: start,
        quoteEnd: start + quotation.length,
      },
    );

    expect(requirement.quotation).toBe(quotation);
    expect(requirement.createdBy).toBe("reviewer");
    expect(requirement.suggestedClassification).toBeNull();
    expect(requirement.reviewed).toBe(true);
  });

  it("rejects invalid quotation offsets", async () => {
    const service = new MockService();

    const detail = await service.getRequest("request-bakery");
    const source = detail.messages[0];

    expect(source).toBeDefined();

    await expect(
      service.createRequirement("request-bakery", {
        description: "Invalid evidence",
        classification: "confirmed",
        sourceMessageId: source!.id,
        quoteStart: -1,
        quoteEnd: 5,
      }),
    ).rejects.toThrow("Invalid quotation selection");
  });

  it("creates fallback extraction only as unclear requirements", async () => {
    const service = new MockService();

    const request = await service.createRequest({
      title: "New Website",
      clientName: "Test Client",
      messages: [
        {
          sender: "Test Client",
          channel: "email",
          sentAt: "2026-12-30T10:00:00.000Z",
          text: "Build a website. Include a gallery.",
        },
      ],
    });

    const extraction = await service.runExtraction(request.id);

    expect(extraction.requirements.length).toBeGreaterThan(0);

    expect(
      extraction.requirements.every(
        (item) => item.classification === "unclear",
      ),
    ).toBe(true);

    expect(extraction.missingDecisions).toHaveLength(0);
  });

  it("generates brief items using their allowed classifications", async () => {
    const service = new MockService();

    const brief = await service.generateBrief("request-bakery");

    expect(brief.deliverables.length).toBeGreaterThan(0);
    expect(brief.questions.length).toBeGreaterThan(0);
    expect(brief.exclusions.length).toBeGreaterThan(0);

    expect(
      brief.deliverables.every((item) => item.requirementIds.length > 0),
    ).toBe(true);

    expect(
      brief.checklist.every((item) =>
        brief.deliverables.some(
          (deliverable) => deliverable.id === item.deliverableId,
        ),
      ),
    ).toBe(true);
  });

  it("preserves manually edited brief content during regeneration", async () => {
    const service = new MockService();

    const brief = await service.generateBrief("request-bakery");

    brief.summary = "My manually edited summary.";
    brief.summaryManuallyEdited = true;

    await service.saveBrief("request-bakery", brief);

    const regenerated = await service.generateBrief("request-bakery");

    expect(regenerated.summary).toBe(
      "My manually edited summary.",
    );
    expect(regenerated.summaryManuallyEdited).toBe(true);
  });

  it("marks a generated brief stale after a source message is added", async () => {
    const service = new MockService();

    await service.generateBrief("request-bakery");

    await service.addMessage("request-bakery", {
      sender: "Sunrise Bakery",
      channel: "email",
      sentAt: "2026-12-30T11:00:00.000Z",
      text: "Please add an opening hours section.",
    });

    const brief = await service.getBrief("request-bakery");

    expect(brief?.stale).toBe(true);
  });
});
