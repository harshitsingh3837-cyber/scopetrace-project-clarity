
import { z } from "zod";

// Shared enums
export const messageChannelSchema = z.enum([
  "email",
  "chat",
  "call-notes",
  "other",
]);

export const requirementClassificationSchema = z.enum([
  "confirmed",
  "unclear",
  "out-of-scope",
]);

export const requirementCreatedBySchema = z.enum([
  "extraction",
  "reviewer",
]);

// Client request
export const clientRequestSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  clientName: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

// Original client message
export const sourceMessageSchema = z.strictObject({
  id: z.string().min(1),
  requestId: z.string().min(1),
  sender: z.string().min(1),
  channel: messageChannelSchema,
  sentAt: z.string().min(1),
  // Preserve the original message exactly. Do not trim or normalize it.
  text: z.string(),
});

// Requirement with source evidence
export const requirementSchema = z.strictObject({
  id: z.string().min(1),
  requestId: z.string().min(1),
  description: z.string().min(1),
  classification: requirementClassificationSchema,
  quotation: z.string().min(1),
  sourceMessageId: z.string().min(1),
  quoteStart: z.number().int().nonnegative(),
  quoteEnd: z.number().int().positive(),
  createdBy: requirementCreatedBySchema,
  evidenceOrigin: z.literal("client-message"),
  suggestedClassification: requirementClassificationSchema.nullable(),
  reviewed: z.boolean(),
}).refine(
  (requirement) => requirement.quoteStart < requirement.quoteEnd,
  {
    message: "quoteStart must be less than quoteEnd.",
    path: ["quoteEnd"],
  },
);

// Missing decisions are deliberately separate from requirements.
// Strict validation rejects quotation, source and offset fields.
export const missingDecisionSchema = z.strictObject({
  id: z.string().min(1),
  requestId: z.string().min(1),
  description: z.string().min(1),
  reason: z.string().min(1),
  origin: z.enum(["system-flagged", "reviewer-added"]),
  resolved: z.boolean(),
});

// New source message input
export const newMessageSchema = z.strictObject({
  sender: z.string().min(1),
  channel: messageChannelSchema,
  sentAt: z.string().min(1),
  text: z.string(),
});

// Requirement update input
export const requirementPatchSchema = z.strictObject({
  description: z.string().min(1).optional(),
  classification: requirementClassificationSchema.optional(),
  reviewed: z.boolean().optional(),
});

// Missing decision update input
export const missingDecisionPatchSchema = z.strictObject({
  description: z.string().min(1).optional(),
  reason: z.string().min(1).optional(),
  resolved: z.boolean().optional(),
});

// Brief item schemas
export const deliverableSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  requirementIds: z.array(z.string().min(1)).min(1),
  manuallyEdited: z.boolean(),
  affected: z.boolean(),
});

export const clarificationQuestionSourceSchema = z.discriminatedUnion(
  "kind",
  [
    z.strictObject({
      kind: z.literal("unclear-requirement"),
      requirementId: z.string().min(1),
    }),
    z.strictObject({
      kind: z.literal("missing-decision"),
      missingDecisionId: z.string().min(1),
    }),
  ],
);

export const clarificationQuestionSchema = z.strictObject({
  id: z.string().min(1),
  question: z.string().min(1),
  source: clarificationQuestionSourceSchema,
  answered: z.boolean(),
  manuallyEdited: z.boolean(),
  affected: z.boolean(),
});

export const exclusionSchema = z.strictObject({
  id: z.string().min(1),
  text: z.string().min(1),
  requirementId: z.string().min(1),
  manuallyEdited: z.boolean(),
  affected: z.boolean(),
});

export const checklistItemSchema = z.strictObject({
  id: z.string().min(1),
  text: z.string().min(1),
  done: z.boolean(),
  deliverableId: z.string().min(1),
  manuallyEdited: z.boolean(),
  affected: z.boolean(),
});

// Complete generated brief
export const briefSchema = z.strictObject({
  id: z.string().min(1),
  requestId: z.string().min(1),
  summary: z.string(),
  summaryManuallyEdited: z.boolean(),
  generatedAt: z.string().min(1),
  stale: z.boolean(),
  deliverables: z.array(deliverableSchema),
  questions: z.array(clarificationQuestionSchema),
  exclusions: z.array(exclusionSchema),
  checklist: z.array(checklistItemSchema),
});

// Complete request detail response
export const requestDetailSchema = z.strictObject({
  request: clientRequestSchema,
  messages: z.array(sourceMessageSchema),
  requirements: z.array(requirementSchema),
  missingDecisions: z.array(missingDecisionSchema),
});
