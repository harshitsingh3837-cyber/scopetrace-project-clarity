
import type {
  Brief,
  ChecklistItem,
  ClarificationQuestion,
  ClientRequest,
  Deliverable,
  Exclusion,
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

import {
  mockMessages,
  mockMissingDecisions,
  mockRequests,
  mockRequirements,
} from "../../mocks/fixtures";

export class MockServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MockServiceError";
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function assertValid<T>(
  result: { success: boolean; error?: unknown },
  label: string,
): void {
  if (!result.success) {
    throw new MockServiceError(`${label} failed validation.`);
  }
}

export class MockService implements ScopeTraceService {
  private requests: ClientRequest[] = clone(mockRequests);
  private messages: SourceMessage[] = clone(mockMessages);
  private requirements: Requirement[] = clone(mockRequirements);
  private missingDecisions: MissingDecision[] = clone(
    mockMissingDecisions,
  );
  private briefs: Brief[] = [];

  private getRequestOrThrow(id: string): ClientRequest {
    const request = this.requests.find((item) => item.id === id);

    if (!request) {
      throw new MockServiceError(`Request "${id}" was not found.`);
    }

    return request;
  }

  private getMessageOrThrow(
    requestId: string,
    messageId: string,
  ): SourceMessage {
    const message = this.messages.find(
      (item) =>
        item.id === messageId && item.requestId === requestId,
    );

    if (!message) {
      throw new MockServiceError(
        "The selected source message does not belong to this request.",
      );
    }

    return message;
  }

  private getRequirementOrThrow(
    requestId: string,
    id: string,
  ): Requirement {
    const requirement = this.requirements.find(
      (item) => item.id === id && item.requestId === requestId,
    );

    if (!requirement) {
      throw new MockServiceError("Requirement was not found.");
    }

    return requirement;
  }

  private getDecisionOrThrow(
    requestId: string,
    id: string,
  ): MissingDecision {
    const decision = this.missingDecisions.find(
      (item) => item.id === id && item.requestId === requestId,
    );

    if (!decision) {
      throw new MockServiceError("Missing decision was not found.");
    }

    return decision;
  }

  private validateRequestData(requestId: string): void {
    const request = this.getRequestOrThrow(requestId);

    const messages = this.messages.filter(
      (item) => item.requestId === requestId,
    );

    const requirements = this.requirements.filter(
      (item) => item.requestId === requestId,
    );

    const decisions = this.missingDecisions.filter(
      (item) => item.requestId === requestId,
    );

    const requestResult = clientRequestSchema.safeParse(request);
    assertValid(requestResult, "Request");

    const requirementResult = validateAllRequirementIntegrity(
      requirements,
      messages,
      requestId,
    );

    if (!requirementResult.valid) {
      throw new MockServiceError(
        `Requirement integrity failed: ${requirementResult.issues
          .map((item) => item.message)
          .join(" ")}`,
      );
    }

    const decisionResult = validateMissingDecisions(
      decisions,
      requestId,
    );

    if (!decisionResult.valid) {
      throw new MockServiceError("Missing decision integrity failed.");
    }
  }

  private markBriefStale(requestId: string): void {
    const brief = this.briefs.find(
      (item) => item.requestId === requestId,
    );

    if (!brief) return;

    brief.stale = true;

    brief.deliverables = brief.deliverables.map((item) => ({
      ...item,
      affected: true,
    }));

    brief.questions = brief.questions.map((item) => ({
      ...item,
      affected: true,
    }));

    brief.exclusions = brief.exclusions.map((item) => ({
      ...item,
      affected: true,
    }));

    brief.checklist = brief.checklist.map((item) => ({
      ...item,
      affected: true,
    }));
  }

  async listRequests(): Promise<ClientRequest[]> {
    for (const request of this.requests) {
      const result = clientRequestSchema.safeParse(request);
      assertValid(result, "Request");
    }

    return clone(this.requests);
  }

  async createRequest(
    input: CreateRequestInput,
  ): Promise<ClientRequest> {
    const now = new Date().toISOString();

    const request: ClientRequest = {
      id: makeId("request"),
      title: input.title,
      clientName: input.clientName,
      createdAt: now,
      updatedAt: now,
    };

    const result = clientRequestSchema.safeParse(request);
    assertValid(result, "New request");

    this.requests.unshift(request);

    for (const messageInput of input.messages) {
      await this.addMessage(request.id, messageInput);
    }

    return clone(request);
  }

  async getRequest(id: string): Promise<RequestDetail> {
    this.getRequestOrThrow(id);
    this.validateRequestData(id);

    const detail: RequestDetail = {
      request: this.getRequestOrThrow(id),
      messages: this.messages.filter(
        (item) => item.requestId === id,
      ),
      requirements: this.requirements.filter(
        (item) => item.requestId === id,
      ),
      missingDecisions: this.missingDecisions.filter(
        (item) => item.requestId === id,
      ),
    };

    const result = requestDetailSchema.safeParse(detail);
    assertValid(result, "Request detail");

    return clone(detail);
  }

  async addMessage(
    requestId: string,
    input: NewMessage,
  ): Promise<SourceMessage> {
    const request = this.getRequestOrThrow(requestId);

    const message: SourceMessage = {
      id: makeId("message"),
      requestId,
      ...input,
    };

    const result = sourceMessageSchema.safeParse(message);
    assertValid(result, "Source message");

    this.messages.push(message);
    request.updatedAt = new Date().toISOString();

    this.markBriefStale(requestId);

    return clone(message);
  }

  async runExtraction(
    requestId: string,
  ): Promise<{
    requirements: Requirement[];
    missingDecisions: MissingDecision[];
  }> {
    this.getRequestOrThrow(requestId);

    const existing = this.requirements.filter(
      (item) => item.requestId === requestId,
    );

    // Sample requests already have hand-authored, traceable fixtures.
    if (existing.length > 0) {
      this.validateRequestData(requestId);

      return {
        requirements: clone(existing),
        missingDecisions: clone(
          this.missingDecisions.filter(
            (item) => item.requestId === requestId,
          ),
        ),
      };
    }

    // Fallback extraction: every sentence is Unclear.
    // It never invents Confirmed requirements or missing decisions.
    const messages = this.messages.filter(
      (item) => item.requestId === requestId,
    );

    const created: Requirement[] = [];

    for (const message of messages) {
      const sentencePattern = /[^.!?]+[.!?]?/g;
      const matches = message.text.matchAll(sentencePattern);

      for (const match of matches) {
        const raw = match[0];
        const leadingWhitespace = raw.length - raw.trimStart().length;
        const trailingWhitespace = raw.length - raw.trimEnd().length;

        const quotation = raw.trim();

        if (!quotation) continue;

        const quoteStart = match.index! + leadingWhitespace;
        const quoteEnd = match.index! + raw.length - trailingWhitespace;

        const requirement: Requirement = {
          id: makeId("requirement"),
          requestId,
          description: quotation,
          classification: "unclear",
          quotation,
          sourceMessageId: message.id,
          quoteStart,
          quoteEnd,
          createdBy: "extraction",
          evidenceOrigin: "client-message",
          suggestedClassification: "unclear",
          reviewed: false,
        };

        created.push(requirement);
      }
    }

    const integrity = validateAllRequirementIntegrity(
      created,
      messages,
      requestId,
    );

    if (!integrity.valid) {
      throw new MockServiceError(
        "Fallback extraction produced invalid evidence.",
      );
    }

    this.requirements.push(...created);

    return {
      requirements: clone(created),
      missingDecisions: clone(
        this.missingDecisions.filter(
          (item) => item.requestId === requestId,
        ),
      ),
    };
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
    this.getRequestOrThrow(requestId);

    const source = this.getMessageOrThrow(
      requestId,
      input.sourceMessageId,
    );

    if (
      !Number.isInteger(input.quoteStart) ||
      !Number.isInteger(input.quoteEnd) ||
      input.quoteStart < 0 ||
      input.quoteStart >= input.quoteEnd ||
      input.quoteEnd > source.text.length
    ) {
      throw new MockServiceError("Invalid quotation selection.");
    }

    const quotation = source.text.slice(
      input.quoteStart,
      input.quoteEnd,
    );

    const requirement: Requirement = {
      id: makeId("requirement"),
      requestId,
      description: input.description,
      classification: input.classification,
      quotation,
      sourceMessageId: source.id,
      quoteStart: input.quoteStart,
      quoteEnd: input.quoteEnd,
      createdBy: "reviewer",
      evidenceOrigin: "client-message",
      suggestedClassification: null,
      reviewed: true,
    };

    const result = requirementSchema.safeParse(requirement);
    assertValid(result, "New requirement");

    const integrity = validateAllRequirementIntegrity(
      [requirement],
      [source],
      requestId,
    );

    if (!integrity.valid) {
      throw new MockServiceError("Requirement evidence is invalid.");
    }

    this.requirements.push(requirement);
    this.markBriefStale(requestId);

    return clone(requirement);
  }

  async updateRequirement(
    requestId: string,
    id: string,
    patch: RequirementPatch,
  ): Promise<Requirement> {
    const requirement = this.getRequirementOrThrow(requestId, id);

    const updated: Requirement = {
      ...requirement,
      ...patch,
    };

    const result = requirementSchema.safeParse(updated);
    assertValid(result, "Updated requirement");

    Object.assign(requirement, updated);

    this.markBriefStale(requestId);

    return clone(requirement);
  }

  async deleteRequirement(
    requestId: string,
    id: string,
  ): Promise<void> {
    this.getRequirementOrThrow(requestId, id);

    this.requirements = this.requirements.filter(
      (item) => item.id !== id,
    );

    this.markBriefStale(requestId);
  }

  async createMissingDecision(
    requestId: string,
    input: {
      description: string;
      reason: string;
    },
  ): Promise<MissingDecision> {
    this.getRequestOrThrow(requestId);

    const decision: MissingDecision = {
      id: makeId("missing"),
      requestId,
      description: input.description,
      reason: input.reason,
      origin: "reviewer-added",
      resolved: false,
    };

    const result = missingDecisionSchema.safeParse(decision);
    assertValid(result, "New missing decision");

    this.missingDecisions.push(decision);
    this.markBriefStale(requestId);

    return clone(decision);
  }

  async updateMissingDecision(
    requestId: string,
    id: string,
    patch: MissingDecisionPatch,
  ): Promise<MissingDecision> {
    const decision = this.getDecisionOrThrow(requestId, id);

    const updated: MissingDecision = {
      ...decision,
      ...patch,
    };

    const result = missingDecisionSchema.safeParse(updated);
    assertValid(result, "Updated missing decision");

    Object.assign(decision, updated);

    this.markBriefStale(requestId);

    return clone(decision);
  }

  async deleteMissingDecision(
    requestId: string,
    id: string,
  ): Promise<void> {
    this.getDecisionOrThrow(requestId, id);

    this.missingDecisions = this.missingDecisions.filter(
      (item) => item.id !== id,
    );

    this.markBriefStale(requestId);
  }

  async generateBrief(requestId: string): Promise<Brief> {
    this.validateRequestData(requestId);

    const request = this.getRequestOrThrow(requestId);

    const requirements = this.requirements.filter(
      (item) => item.requestId === requestId,
    );

    const decisions = this.missingDecisions.filter(
      (item) => item.requestId === requestId,
    );

    const previous = this.briefs.find(
      (item) => item.requestId === requestId,
    );

    const deliverables: Deliverable[] = requirements
      .filter((item) => item.classification === "confirmed")
      .map((item) => {
        const old = previous?.deliverables.find(
          (entry) => entry.requirementIds.includes(item.id),
        );

        return {
          id: old?.id ?? makeId("deliverable"),
          title: old?.manuallyEdited
            ? old.title
            : item.description,
          description: old?.manuallyEdited
            ? old.description
            : item.quotation,
          requirementIds: [item.id],
          manuallyEdited: old?.manuallyEdited ?? false,
          affected: false,
        };
      });

    const questions: ClarificationQuestion[] = [
      ...requirements
        .filter((item) => item.classification === "unclear")
        .map((item) => {
          const old = previous?.questions.find(
            (entry) =>
              entry.source.kind === "unclear-requirement" &&
              entry.source.requirementId === item.id,
          );

          return {
            id: old?.id ?? makeId("question"),
            question: old?.manuallyEdited
              ? old.question
              : `Please clarify: ${item.description}`,
            source: {
              kind: "unclear-requirement" as const,
              requirementId: item.id,
            },
            answered: old?.answered ?? false,
            manuallyEdited: old?.manuallyEdited ?? false,
            affected: false,
          };
        }),
      ...decisions
        .filter((item) => !item.resolved)
        .map((item) => {
          const old = previous?.questions.find(
            (entry) =>
              entry.source.kind === "missing-decision" &&
              entry.source.missingDecisionId === item.id,
          );

          return {
            id: old?.id ?? makeId("question"),
            question: old?.manuallyEdited
              ? old.question
              : `Please decide: ${item.description}. ${item.reason}`,
            source: {
              kind: "missing-decision" as const,
              missingDecisionId: item.id,
            },
            answered: old?.answered ?? false,
            manuallyEdited: old?.manuallyEdited ?? false,
            affected: false,
          };
        }),
    ];

    const exclusions: Exclusion[] = requirements
      .filter((item) => item.classification === "out-of-scope")
      .map((item) => {
        const old = previous?.exclusions.find(
          (entry) => entry.requirementId === item.id,
        );

        return {
          id: old?.id ?? makeId("exclusion"),
          text: old?.manuallyEdited
            ? old.text
            : item.quotation,
          requirementId: item.id,
          manuallyEdited: old?.manuallyEdited ?? false,
          affected: false,
        };
      });

    const checklist: ChecklistItem[] = deliverables.map(
      (deliverable) => {
        const old = previous?.checklist.find(
          (entry) => entry.deliverableId === deliverable.id,
        );

        return {
          id: old?.id ?? makeId("checklist"),
          text: old?.manuallyEdited
            ? old.text
            : `Complete: ${deliverable.title}`,
          done: old?.done ?? false,
          deliverableId: deliverable.id,
          manuallyEdited: old?.manuallyEdited ?? false,
          affected: false,
        };
      },
    );

    const summary = previous?.summaryManuallyEdited
      ? previous.summary
      : `${request.title} for ${request.clientName}. This brief contains ${deliverables.length} confirmed ${deliverables.length === 1 ? "deliverable" : "deliverables"}, ${questions.length} clarification ${questions.length === 1 ? "question" : "questions"}, and ${exclusions.length} ${exclusions.length === 1 ? "exclusion" : "exclusions"}.`;

    const brief: Brief = {
      id: previous?.id ?? makeId("brief"),
      requestId,
      summary,
      summaryManuallyEdited:
        previous?.summaryManuallyEdited ?? false,
      generatedAt: new Date().toISOString(),
      stale: false,
      deliverables,
      questions,
      exclusions,
      checklist,
    };

    const schemaResult = briefSchema.safeParse(brief);
    assertValid(schemaResult, "Generated brief");

    const integrity = validateBriefIntegrity(
      brief,
      requirements,
      decisions,
      requestId,
    );

    if (!integrity.valid) {
      throw new MockServiceError(
        `Brief integrity failed: ${integrity.issues
          .map((item) => item.message)
          .join(" ")}`,
      );
    }

    const existingIndex = this.briefs.findIndex(
      (item) => item.requestId === requestId,
    );

    if (existingIndex >= 0) {
      this.briefs[existingIndex] = brief;
    } else {
      this.briefs.push(brief);
    }

    return clone(brief);
  }

  async getBrief(requestId: string): Promise<Brief | null> {
    this.getRequestOrThrow(requestId);

    const brief = this.briefs.find(
      (item) => item.requestId === requestId,
    );

    if (!brief) return null;

    const result = briefSchema.safeParse(brief);
    assertValid(result, "Stored brief");

    return clone(brief);
  }

  async saveBrief(
    requestId: string,
    brief: Brief,
  ): Promise<Brief> {
    this.getRequestOrThrow(requestId);

    const result = briefSchema.safeParse(brief);
    assertValid(result, "Saved brief");

    const requirements = this.requirements.filter(
      (item) => item.requestId === requestId,
    );

    const decisions = this.missingDecisions.filter(
      (item) => item.requestId === requestId,
    );

    const integrity = validateBriefIntegrity(
      brief,
      requirements,
      decisions,
      requestId,
    );

    if (!integrity.valid) {
      throw new MockServiceError(
        "The brief contains invalid references and cannot be saved.",
      );
    }

    const index = this.briefs.findIndex(
      (item) => item.requestId === requestId,
    );

    const saved = clone(brief);

    if (index >= 0) {
      this.briefs[index] = saved;
    } else {
      this.briefs.push(saved);
    }

    return clone(saved);
  }
}
