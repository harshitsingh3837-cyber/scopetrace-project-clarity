
import type {
  Brief,
  MissingDecision,
  Requirement,
  SourceMessage,
} from "./types";

export interface IntegrityIssue {
  code:
    | "SOURCE_NOT_FOUND"
    | "SOURCE_REQUEST_MISMATCH"
    | "REQUEST_MISMATCH"
    | "INVALID_OFFSETS"
    | "QUOTATION_MISMATCH"
    | "INVALID_CREATION_ORIGIN"
    | "INVALID_SUGGESTED_CLASSIFICATION"
    | "INVALID_DELIVERABLE_REFERENCE"
    | "INVALID_QUESTION_REFERENCE"
    | "INVALID_EXCLUSION_REFERENCE"
    | "INVALID_CHECKLIST_REFERENCE";
  recordId: string;
  message: string;
}

export interface IntegrityResult {
  valid: boolean;
  issues: IntegrityIssue[];
}

function issue(
  code: IntegrityIssue["code"],
  recordId: string,
  message: string,
): IntegrityIssue {
  return { code, recordId, message };
}

export function validateRequirementIntegrity(
  requirement: Requirement,
  messages: SourceMessage[],
): IntegrityResult {
  const issues: IntegrityIssue[] = [];

  const source = messages.find(
    (message) => message.id === requirement.sourceMessageId,
  );

  if (!source) {
    issues.push(
      issue(
        "SOURCE_NOT_FOUND",
        requirement.id,
        `Source message "${requirement.sourceMessageId}" was not found.`,
      ),
    );

    return { valid: false, issues };
  }

  if (source.requestId !== requirement.requestId) {
    issues.push(
      issue(
        "SOURCE_REQUEST_MISMATCH",
        requirement.id,
        "The source message does not belong to this request.",
      ),
    );
  }

  if (
    !Number.isInteger(requirement.quoteStart) ||
    !Number.isInteger(requirement.quoteEnd) ||
    requirement.quoteStart < 0 ||
    requirement.quoteStart >= requirement.quoteEnd ||
    requirement.quoteEnd > source.text.length
  ) {
    issues.push(
      issue(
        "INVALID_OFFSETS",
        requirement.id,
        "Quotation offsets are outside the source message or invalid.",
      ),
    );
  } else {
    const actualQuotation = source.text.slice(
      requirement.quoteStart,
      requirement.quoteEnd,
    );

    if (actualQuotation !== requirement.quotation) {
      issues.push(
        issue(
          "QUOTATION_MISMATCH",
          requirement.id,
          "The stored quotation does not exactly match the original source text.",
        ),
      );
    }
  }

  if (
    requirement.createdBy === "reviewer" &&
    requirement.suggestedClassification !== null
  ) {
    issues.push(
      issue(
        "INVALID_SUGGESTED_CLASSIFICATION",
        requirement.id,
        "Reviewer-created requirements must not have an extraction suggestion.",
      ),
    );
  }

  if (
    requirement.createdBy === "reviewer" &&
    !requirement.reviewed
  ) {
    issues.push(
      issue(
        "INVALID_CREATION_ORIGIN",
        requirement.id,
        "A reviewer-created requirement must be reviewed.",
      ),
    );
  }

  return { valid: issues.length === 0, issues };
}

export function validateAllRequirementIntegrity(
  requirements: Requirement[],
  messages: SourceMessage[],
  requestId: string,
): IntegrityResult {
  const issues: IntegrityIssue[] = [];

  for (const requirement of requirements) {
    if (requirement.requestId !== requestId) {
      issues.push(
        issue(
          "REQUEST_MISMATCH",
          requirement.id,
          "The requirement belongs to a different request.",
        ),
      );
    }

    const result = validateRequirementIntegrity(
      requirement,
      messages,
    );

    issues.push(...result.issues);
  }

  return { valid: issues.length === 0, issues };
}

export function validateMissingDecisions(
  decisions: MissingDecision[],
  requestId: string,
): IntegrityResult {
  const issues: IntegrityIssue[] = [];

  for (const decision of decisions) {
    if (decision.requestId !== requestId) {
      issues.push(
        issue(
          "REQUEST_MISMATCH",
          decision.id,
          "The missing decision belongs to a different request.",
        ),
      );
    }
  }

  return { valid: issues.length === 0, issues };
}

export function validateBriefIntegrity(
  brief: Brief,
  requirements: Requirement[],
  decisions: MissingDecision[],
  requestId: string,
): IntegrityResult {
  const issues: IntegrityIssue[] = [];

  if (brief.requestId !== requestId) {
    issues.push(
      issue(
        "REQUEST_MISMATCH",
        brief.id,
        "The brief belongs to a different request.",
      ),
    );
  }

  const requirementById = new Map(
    requirements.map((requirement) => [
      requirement.id,
      requirement,
    ]),
  );

  const decisionById = new Map(
    decisions.map((decision) => [decision.id, decision]),
  );

  const deliverableIds = new Set(
    brief.deliverables.map((deliverable) => deliverable.id),
  );

  // Deliverables may reference Confirmed requirements only.
  for (const deliverable of brief.deliverables) {
    for (const requirementId of deliverable.requirementIds) {
      const requirement = requirementById.get(requirementId);

      if (
        !requirement ||
        requirement.requestId !== requestId ||
        requirement.classification !== "confirmed"
      ) {
        issues.push(
          issue(
            "INVALID_DELIVERABLE_REFERENCE",
            deliverable.id,
            `Deliverable references missing, unrelated, or non-confirmed requirement "${requirementId}".`,
          ),
        );
      }
    }
  }

  // Questions may reference Unclear requirements or MissingDecisions.
  for (const question of brief.questions) {
    if (question.source.kind === "unclear-requirement") {
      const requirement = requirementById.get(
        question.source.requirementId,
      );

      if (
        !requirement ||
        requirement.requestId !== requestId ||
        requirement.classification !== "unclear"
      ) {
        issues.push(
          issue(
            "INVALID_QUESTION_REFERENCE",
            question.id,
            "Question must reference an unclear requirement in this request.",
          ),
        );
      }
    } else {
      const missingDecisionId =
        question.source.missingDecisionId;

      const decision = decisionById.get(missingDecisionId);

      if (!decision || decision.requestId !== requestId) {
        issues.push(
          issue(
            "INVALID_QUESTION_REFERENCE",
            question.id,
            "Question must reference a missing decision in this request.",
          ),
        );
      }
    }
  }

  // Exclusions may reference Out-of-scope requirements only.
  for (const exclusion of brief.exclusions) {
    const requirement = requirementById.get(
      exclusion.requirementId,
    );

    if (
      !requirement ||
      requirement.requestId !== requestId ||
      requirement.classification !== "out-of-scope"
    ) {
      issues.push(
        issue(
          "INVALID_EXCLUSION_REFERENCE",
          exclusion.id,
          "Exclusion must reference an out-of-scope requirement in this request.",
        ),
      );
    }
  }

  // Checklist items must reference an existing deliverable.
  for (const item of brief.checklist) {
    if (!deliverableIds.has(item.deliverableId)) {
      issues.push(
        issue(
          "INVALID_CHECKLIST_REFERENCE",
          item.id,
          "Checklist item must reference an existing deliverable.",
        ),
      );
    }
  }

  return { valid: issues.length === 0, issues };
}
