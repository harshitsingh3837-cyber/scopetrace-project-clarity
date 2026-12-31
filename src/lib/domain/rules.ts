
import type {
  Brief,
  ClarificationQuestion,
  Deliverable,
  Exclusion,
  MissingDecision,
  Requirement,
} from "./types";

/**
 * Only Confirmed requirements can become deliverables.
 */
export function getDeliverableRequirements(
  requirements: Requirement[],
): Requirement[] {
  return requirements.filter(
    (requirement) =>
      requirement.classification === "confirmed",
  );
}

/**
 * Only Unclear requirements can become requirement-based questions.
 */
export function getUnclearRequirements(
  requirements: Requirement[],
): Requirement[] {
  return requirements.filter(
    (requirement) =>
      requirement.classification === "unclear",
  );
}

/**
 * Only Out-of-scope requirements can become exclusions.
 */
export function getOutOfScopeRequirements(
  requirements: Requirement[],
): Requirement[] {
  return requirements.filter(
    (requirement) =>
      requirement.classification === "out-of-scope",
  );
}

/**
 * Unresolved MissingDecisions can become clarification questions.
 * Resolved decisions are excluded.
 */
export function getUnresolvedDecisions(
  decisions: MissingDecision[],
): MissingDecision[] {
  return decisions.filter(
    (decision) => !decision.resolved,
  );
}

/**
 * Check whether a requirement is eligible to support a deliverable.
 */
export function canGenerateDeliverable(
  requirement: Requirement,
): boolean {
  return requirement.classification === "confirmed";
}

/**
 * Check whether a requirement is eligible to generate a question.
 */
export function canGenerateRequirementQuestion(
  requirement: Requirement,
): boolean {
  return requirement.classification === "unclear";
}

/**
 * Check whether a requirement is eligible to generate an exclusion.
 */
export function canGenerateExclusion(
  requirement: Requirement,
): boolean {
  return requirement.classification === "out-of-scope";
}

/**
 * Check whether a MissingDecision can generate a question.
 */
export function canGenerateDecisionQuestion(
  decision: MissingDecision,
): boolean {
  return !decision.resolved;
}

/**
 * Check whether a checklist item can reference a deliverable.
 */
export function canReferenceDeliverable(
  deliverable: Deliverable,
  deliverables: Deliverable[],
): boolean {
  return deliverables.some(
    (item) => item.id === deliverable.id,
  );
}

/**
 * Returns all requirement IDs eligible to support deliverables.
 */
export function getConfirmedRequirementIds(
  requirements: Requirement[],
): string[] {
  return getDeliverableRequirements(requirements).map(
    (requirement) => requirement.id,
  );
}

/**
 * Returns the source type for a clarification question.
 */
export function getQuestionSource(
  question: ClarificationQuestion,
): "unclear-requirement" | "missing-decision" {
  return question.source.kind;
}

/**
 * Checks whether a brief has any manually edited content.
 */
export function hasManualBriefEdits(
  brief: Brief,
): boolean {
  return (
    brief.summaryManuallyEdited ||
    brief.deliverables.some((item) => item.manuallyEdited) ||
    brief.questions.some((item) => item.manuallyEdited) ||
    brief.exclusions.some((item) => item.manuallyEdited) ||
    brief.checklist.some((item) => item.manuallyEdited)
  );
}

/**
 * Returns the IDs of all deliverables in a brief.
 */
export function getDeliverableIds(
  brief: Brief,
): string[] {
  return brief.deliverables.map(
    (deliverable) => deliverable.id,
  );
}

/**
 * Returns the IDs of requirements supporting a deliverable.
 */
export function getDeliverableRequirementIds(
  deliverable: Deliverable,
): string[] {
  return [...deliverable.requirementIds];
}


/**
 * Returns only exclusions supported by Out-of-scope
 * requirements belonging to the specified request.
 */
export function getValidExclusions(
  exclusions: Exclusion[],
  requirements: Requirement[],
  requestId: string,
): Exclusion[] {
  const requirementById = new Map(
    requirements.map((requirement) => [
      requirement.id,
      requirement,
    ]),
  );

  return exclusions.filter((exclusion) => {
    const requirement = requirementById.get(
      exclusion.requirementId,
    );

    return (
      requirement?.classification === "out-of-scope" &&
      requirement.requestId === requestId
    );
  });
}

function exclusionRequirementRequestId(
  _exclusion: Exclusion,
  requirement: Requirement,
): string {
  return requirement.requestId;
}
