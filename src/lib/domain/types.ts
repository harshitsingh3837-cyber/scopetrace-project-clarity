
export type MessageChannel = "email" | "chat" | "call-notes" | "other";

export type RequirementClassification =
  | "confirmed"
  | "unclear"
  | "out-of-scope";

export type RequirementCreatedBy = "extraction" | "reviewer";

export interface ClientRequest {
  id: string;
  title: string;
  clientName: string;
  createdAt: string;
  updatedAt: string;
}

export interface SourceMessage {
  id: string;
  requestId: string;
  sender: string;
  channel: MessageChannel;
  sentAt: string;
  text: string;
}

export interface Requirement {
  id: string;
  requestId: string;
  description: string;
  classification: RequirementClassification;

  // Exact, immutable quotation from the original client message.
  quotation: string;
  sourceMessageId: string;

  // UTF-16 offsets: start inclusive, end exclusive.
  quoteStart: number;
  quoteEnd: number;

  createdBy: RequirementCreatedBy;
  evidenceOrigin: "client-message";

  // Null for requirements created manually by a reviewer.
  suggestedClassification: RequirementClassification | null;

  reviewed: boolean;
}

export interface MissingDecision {
  id: string;
  requestId: string;
  description: string;
  reason: string;
  origin: "system-flagged" | "reviewer-added";
  resolved: boolean;
}

export interface NewMessage {
  sender: string;
  channel: MessageChannel;
  sentAt: string;
  text: string;
}

export interface RequirementPatch {
  description?: string;
  classification?: RequirementClassification;
  reviewed?: boolean;
}

export interface MissingDecisionPatch {
  description?: string;
  reason?: string;
  resolved?: boolean;
}

export interface Deliverable {
  id: string;
  title: string;
  description: string;
  requirementIds: string[];
  manuallyEdited: boolean;
  affected: boolean;
}

export type ClarificationQuestionSource =
  | {
      kind: "unclear-requirement";
      requirementId: string;
    }
  | {
      kind: "missing-decision";
      missingDecisionId: string;
    };

export interface ClarificationQuestion {
  id: string;
  question: string;
  source: ClarificationQuestionSource;
  answered: boolean;
  manuallyEdited: boolean;
  affected: boolean;
}

export interface Exclusion {
  id: string;
  text: string;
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
  generatedAt: string;
  stale: boolean;
  deliverables: Deliverable[];
  questions: ClarificationQuestion[];
  exclusions: Exclusion[];
  checklist: ChecklistItem[];
}

export interface RequestDetail {
  request: ClientRequest;
  messages: SourceMessage[];
  requirements: Requirement[];
  missingDecisions: MissingDecision[];
}
