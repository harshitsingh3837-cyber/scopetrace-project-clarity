/**
 * Integrity rules for ScopeTrace records. Pure functions, no React, no I/O.
 *
 * These functions only report. They never repair, trim, re-search or re-anchor
 * a quotation or a reference: an invalid record is an integrity error.
 */
import {
  CLASSIFICATIONS,
  EVIDENCE_ORIGIN,
  type Brief,
  type Classification,
  type MissingDecision,
  type RequestDetail,
  type Requirement,
  type SourceMessage,
} from "./types";

export type IntegrityRule =
  | "schema"
  | "classification"
  | "evidence-origin"
  | "suggested-classification"
  | "request-mismatch"
  | "duplicate-id"
  | "unknown-source-message"
  | "offsets-out-of-range"
  | "quotation-mismatch"
  | "deliverable-requires-confirmed"
  | "question-source"
  | "exclusion-requires-out-of-scope"
  | "checklist-requires-deliverable";

export type RecordType =
  | "response"
  | "request"
  | "message"
  | "requirement"
  | "missing-decision"
  | "brief"
  | "deliverable"
  | "question"
  | "exclusion"
  | "checklist-item";

export interface IntegrityIssue {
  readonly recordType: RecordType;
  /** The record's id, or null when the record could not be identified. */
  readonly recordId: string | null;
  readonly rule: IntegrityRule;
  readonly message: string;
}

export function isClassification(value: unknown): value is Classification {
  return typeof value === "string" && (CLASSIFICATIONS as readonly string[]).includes(value);
}

export type QuotationFailure = "offsets-out-of-range" | "quotation-mismatch";

/**
 * Checks the quotation invariant in UTF-16 code units:
 * 0 <= quoteStart < quoteEnd <= text.length and text.slice(quoteStart, quoteEnd) === quotation.
 * Returns null when the quotation is intact.
 */
export function checkQuotation(
  text: string,
  quoteStart: number,
  quoteEnd: number,
  quotation: string,
): QuotationFailure | null {
  if (
    !Number.isInteger(quoteStart) ||
    !Number.isInteger(quoteEnd) ||
    quoteStart < 0 ||
    quoteStart >= quoteEnd ||
    quoteEnd > text.length
  ) {
    return "offsets-out-of-range";
  }
  if (text.slice(quoteStart, quoteEnd) !== quotation) {
    return "quotation-mismatch";
  }
  return null;
}

/** Checks one requirement against the source messages of its request. */
export function checkRequirement(
  requirement: Requirement,
  requestId: string,
  messages: ReadonlyMap<string, SourceMessage>,
): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const issue = (rule: IntegrityRule, message: string) =>
    issues.push({ recordType: "requirement", recordId: requirement.id, rule, message });

  if (!isClassification(requirement.classification)) {
    issue(
      "classification",
      `Classification must be one of ${CLASSIFICATIONS.join(", ")}. "Missing" is never a requirement value.`,
    );
  }
  if (requirement.evidenceOrigin !== EVIDENCE_ORIGIN) {
    issue("evidence-origin", `Evidence origin must be "${EVIDENCE_ORIGIN}".`);
  }
  if (requirement.createdBy === "reviewer" && requirement.suggestedClassification !== null) {
    issue(
      "suggested-classification",
      "A reviewer-created requirement cannot carry an extraction suggestion.",
    );
  }
  if (requirement.createdBy === "extraction" && requirement.suggestedClassification === null) {
    issue("suggested-classification", "An extracted requirement must record what was suggested.");
  }
  if (requirement.requestId !== requestId) {
    issue("request-mismatch", "The requirement belongs to a different request.");
  }

  const message = messages.get(requirement.sourceMessageId);
  if (message === undefined || message.requestId !== requestId) {
    issue(
      "unknown-source-message",
      `Source message "${requirement.sourceMessageId}" is not a message of this request.`,
    );
    return issues;
  }

  const failure = checkQuotation(
    message.text,
    requirement.quoteStart,
    requirement.quoteEnd,
    requirement.quotation,
  );
  if (failure === "offsets-out-of-range") {
    issue(
      "offsets-out-of-range",
      `Offsets ${requirement.quoteStart} to ${requirement.quoteEnd} are not a valid range in a message of ${message.text.length} UTF-16 code units.`,
    );
  } else if (failure === "quotation-mismatch") {
    issue(
      "quotation-mismatch",
      "The quotation is not identical to the source message text at the given offsets.",
    );
  }
  return issues;
}

export function checkMissingDecision(decision: MissingDecision, requestId: string): IntegrityIssue[] {
  if (decision.requestId !== requestId) {
    return [
      {
        recordType: "missing-decision",
        recordId: decision.id,
        rule: "request-mismatch",
        message: "The missing decision belongs to a different request.",
      },
    ];
  }
  return [];
}

function duplicateIds(
  recordType: RecordType,
  records: ReadonlyArray<{ readonly id: string }>,
): IntegrityIssue[] {
  const seen = new Set<string>();
  const issues: IntegrityIssue[] = [];
  for (const record of records) {
    if (seen.has(record.id)) {
      issues.push({
        recordType,
        recordId: record.id,
        rule: "duplicate-id",
        message: `More than one ${recordType} has the id "${record.id}".`,
      });
    }
    seen.add(record.id);
  }
  return issues;
}

export function indexMessages(messages: readonly SourceMessage[]): Map<string, SourceMessage> {
  return new Map(messages.map((message) => [message.id, message]));
}

/** Checks a request with its messages, requirements and missing decisions. */
export function checkRequestDetail(detail: RequestDetail): IntegrityIssue[] {
  const requestId = detail.request.id;
  const issues: IntegrityIssue[] = [
    ...duplicateIds("message", detail.messages),
    ...duplicateIds("requirement", detail.requirements),
    ...duplicateIds("missing-decision", detail.missingDecisions),
  ];
  for (const message of detail.messages) {
    if (message.requestId !== requestId) {
      issues.push({
        recordType: "message",
        recordId: message.id,
        rule: "request-mismatch",
        message: "The message belongs to a different request.",
      });
    }
  }
  const messages = indexMessages(detail.messages);
  for (const requirement of detail.requirements) {
    issues.push(...checkRequirement(requirement, requestId, messages));
  }
  for (const decision of detail.missingDecisions) {
    issues.push(...checkMissingDecision(decision, requestId));
  }
  return issues;
}

/**
 * Checks a brief against the current records of its request.
 *
 * An item with affected = false must have fully valid references. An item
 * marked affected is waiting for the reviewer's choice after its source record
 * changed, so its reference may point at a record that was reclassified or
 * removed; it is kept, flagged, and never treated as valid generated content.
 */
export function checkBrief(brief: Brief, detail: RequestDetail): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [
    ...duplicateIds("deliverable", brief.deliverables),
    ...duplicateIds("question", brief.questions),
    ...duplicateIds("exclusion", brief.exclusions),
    ...duplicateIds("checklist-item", brief.checklist),
  ];
  if (brief.requestId !== detail.request.id) {
    issues.push({
      recordType: "brief",
      recordId: brief.id,
      rule: "request-mismatch",
      message: "The brief belongs to a different request.",
    });
  }

  const requirements = new Map(detail.requirements.map((r) => [r.id, r]));
  const decisions = new Map(detail.missingDecisions.map((d) => [d.id, d]));
  const deliverableIds = new Set(brief.deliverables.map((d) => d.id));

  for (const deliverable of brief.deliverables) {
    const problems: string[] = [];
    if (deliverable.requirementIds.length === 0) {
      // Never excused: a deliverable without any requirement has no evidence at all.
      issues.push({
        recordType: "deliverable",
        recordId: deliverable.id,
        rule: "deliverable-requires-confirmed",
        message: "A deliverable must reference at least one requirement.",
      });
      continue;
    }
    for (const id of deliverable.requirementIds) {
      const requirement = requirements.get(id);
      if (requirement === undefined) {
        problems.push(`requirement "${id}" does not exist`);
      } else if (requirement.classification !== "confirmed") {
        problems.push(`requirement "${id}" is ${requirement.classification}, not confirmed`);
      }
    }
    if (problems.length > 0 && !deliverable.affected) {
      issues.push({
        recordType: "deliverable",
        recordId: deliverable.id,
        rule: "deliverable-requires-confirmed",
        message: `Deliverables derive only from Confirmed requirements: ${problems.join("; ")}.`,
      });
    }
  }

  for (const question of brief.questions) {
    let problem: string | null = null;
    if (question.source.kind === "unclear-requirement") {
      const requirement = requirements.get(question.source.requirementId);
      if (requirement === undefined) {
        problem = `requirement "${question.source.requirementId}" does not exist`;
      } else if (requirement.classification !== "unclear") {
        problem = `requirement "${requirement.id}" is ${requirement.classification}, not unclear`;
      }
    } else {
      const decision = decisions.get(question.source.missingDecisionId);
      if (decision === undefined) {
        problem = `missing decision "${question.source.missingDecisionId}" does not exist`;
      } else if (decision.resolved) {
        problem = `missing decision "${decision.id}" is already resolved`;
      }
    }
    if (problem !== null && !question.affected) {
      issues.push({
        recordType: "question",
        recordId: question.id,
        rule: "question-source",
        message: `Clarification questions derive only from Unclear requirements and open missing decisions: ${problem}.`,
      });
    }
  }

  for (const exclusion of brief.exclusions) {
    const requirement = requirements.get(exclusion.requirementId);
    let problem: string | null = null;
    if (requirement === undefined) {
      problem = `requirement "${exclusion.requirementId}" does not exist`;
    } else if (requirement.classification !== "out-of-scope") {
      problem = `requirement "${requirement.id}" is ${requirement.classification}, not out of scope`;
    }
    if (problem !== null && !exclusion.affected) {
      issues.push({
        recordType: "exclusion",
        recordId: exclusion.id,
        rule: "exclusion-requires-out-of-scope",
        message: `Exclusions derive only from Out of scope requirements: ${problem}.`,
      });
    }
  }

  for (const item of brief.checklist) {
    if (!deliverableIds.has(item.deliverableId) && !item.affected) {
      issues.push({
        recordType: "checklist-item",
        recordId: item.id,
        rule: "checklist-requires-deliverable",
        message: `Checklist items derive only from deliverables: deliverable "${item.deliverableId}" is not in this brief.`,
      });
    }
  }

  return issues;
}
