import { describe, expect, it } from "vitest";

import { validateBriefIntegrity } from "@/lib/domain/integrity";
import { hasManualBriefEdits } from "@/lib/domain/rules";
import { MockService } from "@/lib/services/mock-service";

describe("ScopeTrace end-to-end mock workflow", () => {
  it("preserves exact verbatim source text, enforces evidence rules, and protects manual brief edits", async () => {
    const service = new MockService();
    const rawMessage = "  Need a landing page.  Do not build billing. ";

    const created = await service.createRequest({
      title: "Launch Site",
      clientName: "Acme Co",
      messages: [
        {
          sender: "Acme Co",
          channel: "email",
          sentAt: "2026-12-30T09:00:00.000Z",
          text: rawMessage,
        },
        {
          sender: "Acme Co",
          channel: "chat",
          sentAt: "2026-12-30T10:00:00.000Z",
          text: "Maybe add dark mode later.",
        },
      ],
    });

    const initialDetail = await service.getRequest(created.id);
    expect(initialDetail.messages).toHaveLength(2);
    // Verbatim preservation: leading and trailing spaces must remain untouched.
    expect(initialDetail.messages[0]?.text).toBe(rawMessage);

    const firstMsgId = initialDetail.messages[0]!.id;
    const confirmedQuote = "Need a landing page.";
    const confirmedStart = rawMessage.indexOf(confirmedQuote);

    const confirmedReq = await service.createRequirement(created.id, {
      description: "Build landing page",
      classification: "confirmed",
      sourceMessageId: firstMsgId,
      quoteStart: confirmedStart,
      quoteEnd: confirmedStart + confirmedQuote.length,
    });
    expect(confirmedReq.quotation).toBe(confirmedQuote);
    expect(confirmedReq.createdBy).toBe("reviewer");
    expect(confirmedReq.suggestedClassification).toBeNull();
    expect(confirmedReq.reviewed).toBe(true);

    const outOfScopeQuote = "Do not build billing.";
    const outStart = rawMessage.indexOf(outOfScopeQuote);
    await service.createRequirement(created.id, {
      description: "Billing is excluded",
      classification: "out-of-scope",
      sourceMessageId: firstMsgId,
      quoteStart: outStart,
      quoteEnd: outStart + outOfScopeQuote.length,
    });

    const secondMsgId = initialDetail.messages[1]!.id;
    const unclearQuote = "dark mode";
    const unclearStart = "Maybe add dark mode later.".indexOf(unclearQuote);
    await service.createRequirement(created.id, {
      description: "Dark mode support needs clarification",
      classification: "unclear",
      sourceMessageId: secondMsgId,
      quoteStart: unclearStart,
      quoteEnd: unclearStart + unclearQuote.length,
    });

    const decision = await service.createMissingDecision(created.id, {
      description: "Hosting provider",
      reason: "Client has not specified where the site will be hosted.",
    });
    expect("quotation" in decision).toBe(false);
    expect("sourceMessageId" in decision).toBe(false);

    const generated = await service.generateBrief(created.id);
    expect(generated.deliverables).toHaveLength(1);
    expect(generated.exclusions).toHaveLength(1);
    expect(generated.questions).toHaveLength(2);
    expect(generated.checklist).toHaveLength(1);
    expect(generated.stale).toBe(false);
    expect(generated.summary).toContain("1 confirmed deliverable");
    expect(generated.summary).toContain("2 clarification questions");
    expect(generated.summary).toContain("1 exclusion.");

    const detailAfterDecision = await service.getRequest(created.id);
    const integrity = validateBriefIntegrity(
      generated,
      detailAfterDecision.requirements,
      detailAfterDecision.missingDecisions,
      created.id,
    );
    expect(integrity.valid).toBe(true);

    // Edit summary and save changes
    const edited = await service.saveBrief(created.id, {
      ...generated,
      summary: "Reviewer-approved custom summary.",
      summaryManuallyEdited: true,
    });
    expect(hasManualBriefEdits(edited)).toBe(true);

    // Updating a missing decision marks brief stale and items affected
    await service.updateMissingDecision(created.id, decision.id, {
      resolved: true,
    });
    const staleBrief = await service.getBrief(created.id);
    expect(staleBrief?.stale).toBe(true);
    expect(staleBrief?.deliverables.every((d) => d.affected)).toBe(true);
    expect(staleBrief?.summary).toBe("Reviewer-approved custom summary.");

    // Regenerating preserves manually edited summary and excludes resolved decision question
    const regenerated = await service.generateBrief(created.id);
    expect(regenerated.summary).toBe("Reviewer-approved custom summary.");
    expect(regenerated.summaryManuallyEdited).toBe(true);
    expect(regenerated.questions).toHaveLength(1);
    expect(regenerated.stale).toBe(false);
  });
});
