import { describe, expect, it } from "vitest";
import {
  mockMessages,
  mockRequirements,
} from "@/mocks/fixtures";

describe("Fixture evidence integrity", () => {
  it("contains a valid source message for every requirement", () => {
    for (const requirement of mockRequirements) {
      const message = mockMessages.find(
        (item) => item.id === requirement.sourceMessageId,
      );

      expect(message, `Missing source for ${requirement.id}`).toBeDefined();

      if (!message) continue;

      expect(message.requestId).toBe(requirement.requestId);
    }
  });

  it("matches every quotation to its exact source text", () => {
    for (const requirement of mockRequirements) {
      const message = mockMessages.find(
        (item) => item.id === requirement.sourceMessageId,
      );

      if (!message) continue;

      expect(
        message.text.slice(
          requirement.quoteStart,
          requirement.quoteEnd,
        ),
        `Incorrect quotation or offsets in ${requirement.id}`,
      ).toBe(requirement.quotation);
    }
  });

  it("uses valid quotation boundaries", () => {
    for (const requirement of mockRequirements) {
      const message = mockMessages.find(
        (item) => item.id === requirement.sourceMessageId,
      );

      if (!message) continue;

      expect(requirement.quoteStart).toBeGreaterThanOrEqual(0);
      expect(requirement.quoteEnd).toBeGreaterThan(
        requirement.quoteStart,
      );
      expect(requirement.quoteEnd).toBeLessThanOrEqual(
        message.text.length,
      );
    }
  });
});