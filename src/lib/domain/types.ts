/**
 * ScopeTrace domain model. Pure types, no React, no I/O.
 *
 * A Requirement is something the client said (it always carries a verbatim
 * quotation). A MissingDecision is something the client did not say; it has no
 * quotation, source message or offset fields at all.
 */

export const CLASSIFICATIONS = ["confirmed", "unclear", "out-of-scope"] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

export const MESSAGE_CHANNELS = ["email", "chat", "call-notes", "other"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

export const REQUIREMENT_CREATORS = ["extraction", "reviewer"] as const;
export type RequirementCreator = (typeof REQUIREMENT_CREATORS)[number];

/** The only evidence a requirement can rest on. */
export const EVIDENCE_ORIGIN = "client-message";
export type EvidenceOrigin = typeof EVIDENCE_ORIGIN;

export const MISSING_DECISION_ORIGINS = ["system-flagged", "reviewer-added"] as const;
export type MissingDecisionOrigin = (typeof MISSING_DECISION_ORIGINS)[number];

export interface ClientRequest {
  id: string;
  title: string;
  clientName: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
  /** ISO-8601 timestamp. */
  updatedAt: string;
}

export interface SourceMessage {
  id: string;
  requestId: string;
  sender: string;
  channel: MessageChannel;
  /** ISO-8601 timestamp. */
  sentAt: string;
  /** Exactly as pasted. Never trimmed, collapsed or normalised. */
  text: string;
}

export interface Requirement {
  id: string;
  requestId: string;
  /** Editable wording. */
  description: string;
  classification: Classification;
  /** Verbatim: text.slice(quoteStart, quoteEnd) of the source message. Immutable. */
  quotation: string;
  sourceMessageId: string;
  /** UTF-16 code unit offset, inclusive. */
  quoteStart: number;
  /** UTF-16 code unit offset, exclusive. */
  quoteEnd: number;
  createdBy: RequirementCreator;
  evidenceOrigin: EvidenceOrigin;
  /** What extraction proposed; null when createdBy is "reviewer". */
  suggestedClassification: Classification | null;
  reviewed: boolean;
}

export interface MissingDecision {
  id: string;
  requestId: string;
  description: string;
  reason: string;
  origin: MissingDecisionOrigin;
  resolved: boolean;
}

export interface RequestDetail {
  request: ClientRequest;
  messages: SourceMessage[];
  requirements: Requirement[];
  missingDecisions: MissingDecision[];
}

export interface ExtractionResult {
  requirements: Requirement[];
  missingDecisions: MissingDecision[];
}

export interface Deliverable {
  id: string;
  title: string;
  description: string;
  /** At least one; all Confirmed. */
  requirementIds: string[];
  manuallyEdited: boolean;
  affected: boolean;
}

export type QuestionSource =
  | { kind: "unclear-requirement"; requirementId: string }
  | { kind: "missing-decision"; missingDecisionId: string };

export interface ClarificationQuestion {
  id: string;
  question: string;
  source: QuestionSource;
  answered: boolean;
  manuallyEdited: boolean;
  affected: boolean;
}

export interface Exclusion {
  id: string;
  text: string;
  /** An Out of scope requirement. */
  requirementId: string;
  manuallyEdited: boolean;
  affected: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  deliverableId: string;
  manuallyEdited: boolean;
  affected: boolean;
}

export interface Brief {
  id: string;
  requestId: string;
  summary: string;
  summaryManuallyEdited: boolean;
  /** ISO-8601 timestamp. */
  generatedAt: string;
  stale: boolean;
  deliverables: Deliverable[];
  questions: ClarificationQuestion[];
  exclusions: Exclusion[];
  checklist: ChecklistItem[];
}
