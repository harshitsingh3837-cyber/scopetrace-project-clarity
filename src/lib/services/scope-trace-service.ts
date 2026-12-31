
import type {
  Brief,
  ClientRequest,
  MissingDecision,
  MissingDecisionPatch,
  NewMessage,
  Requirement,
  RequirementPatch,
  RequestDetail,
  SourceMessage,
} from "../domain/types";

export interface CreateRequestInput {
  title: string;
  clientName: string;
  messages: NewMessage[];
}

export interface ScopeTraceService {
  // Requests
  listRequests(): Promise<ClientRequest[]>;

  createRequest(
    input: CreateRequestInput,
  ): Promise<ClientRequest>;

  getRequest(id: string): Promise<RequestDetail>;

  // Source messages
  addMessage(
    requestId: string,
    input: NewMessage,
  ): Promise<SourceMessage>;

  // Extraction
  runExtraction(
    requestId: string,
  ): Promise<{
    requirements: Requirement[];
    missingDecisions: MissingDecision[];
  }>;

  // Requirements
  createRequirement(
    requestId: string,
    input: {
      description: string;
      classification: Requirement["classification"];
      sourceMessageId: string;
      quoteStart: number;
      quoteEnd: number;
    },
  ): Promise<Requirement>;

  updateRequirement(
    requestId: string,
    id: string,
    patch: RequirementPatch,
  ): Promise<Requirement>;

  deleteRequirement(
    requestId: string,
    id: string,
  ): Promise<void>;

  // Missing decisions
  createMissingDecision(
    requestId: string,
    input: {
      description: string;
      reason: string;
    },
  ): Promise<MissingDecision>;

  updateMissingDecision(
    requestId: string,
    id: string,
    patch: MissingDecisionPatch,
  ): Promise<MissingDecision>;

  deleteMissingDecision(
    requestId: string,
    id: string,
  ): Promise<void>;

  // Brief
  generateBrief(requestId: string): Promise<Brief>;

  getBrief(requestId: string): Promise<Brief | null>;

  saveBrief(
    requestId: string,
    brief: Brief,
  ): Promise<Brief>;
}
