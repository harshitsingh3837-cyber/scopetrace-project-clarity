/**
 * Brief generation and edit protection. Pure functions, no React, no I/O.
 *
 * Generation rules:
 * - deliverables come only from Confirmed requirements (one per requirement);
 * - Unclear requirements and open missing decisions yield only clarification questions;
 * - Out of scope requirements yield only exclusions;
 * - checklist items derive only from deliverables.
 *
 * Item ids are derived from the source record id, so regenerating finds the
 * same item again instead of creating a duplicate.
 */
import type {
  Brief,
  ChecklistItem,
  ClarificationQuestion,
  Deliverable,
  Exclusion,
  RequestDetail,
} from "./types";

export const deliverableIdFor = (requirementId: string) => `del-${requirementId}`;
export const requirementQuestionIdFor = (requirementId: string) => `q-req-${requirementId}`;
export const decisionQuestionIdFor = (missingDecisionId: string) => `q-md-${missingDecisionId}`;
export const exclusionIdFor = (requirementId: string) => `ex-${requirementId}`;
export const checklistIdFor = (deliverableId: string) => `chk-${deliverableId}`;
export const briefIdFor = (requestId: string) => `brief-${requestId}`;

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** A factual, counted summary. It states nothing the records do not contain. */
export function buildSummary(detail: RequestDetail): string {
  const count = (classification: string) =>
    detail.requirements.filter((r) => r.classification === classification).length;
  const open = detail.missingDecisions.filter((d) => !d.resolved).length;
  return [
    `${detail.request.title} for ${detail.request.clientName}.`,
    `${plural(count("confirmed"), "confirmed requirement", "confirmed requirements")},`,
    `${plural(count("unclear"), "unclear requirement", "unclear requirements")} to clarify,`,
    `${plural(count("out-of-scope"), "exclusion", "exclusions")} and`,
    `${plural(open, "missing decision", "missing decisions")}.`,
  ].join(" ");
}

/** Generates a brief from scratch. Nothing is carried over from an earlier brief. */
export function generateBrief(detail: RequestDetail, generatedAt: string): Brief {
  const deliverables: Deliverable[] = [];
  const questions: ClarificationQuestion[] = [];
  const exclusions: Exclusion[] = [];

  for (const requirement of detail.requirements) {
    if (requirement.classification === "confirmed") {
      deliverables.push({
        id: deliverableIdFor(requirement.id),
        title: requirement.description,
        description: "",
        requirementIds: [requirement.id],
        manuallyEdited: false,
        affected: false,
      });
    } else if (requirement.classification === "unclear") {
      questions.push({
        id: requirementQuestionIdFor(requirement.id),
        question: `Please clarify: ${requirement.description}`,
        source: { kind: "unclear-requirement", requirementId: requirement.id },
        answered: false,
        manuallyEdited: false,
        affected: false,
      });
    } else {
      exclusions.push({
        id: exclusionIdFor(requirement.id),
        text: requirement.description,
        requirementId: requirement.id,
        manuallyEdited: false,
        affected: false,
      });
    }
  }

  for (const decision of detail.missingDecisions) {
    if (!decision.resolved) {
      questions.push({
        id: decisionQuestionIdFor(decision.id),
        question: `Please decide: ${decision.description}`,
        source: { kind: "missing-decision", missingDecisionId: decision.id },
        answered: false,
        manuallyEdited: false,
        affected: false,
      });
    }
  }

  const checklist: ChecklistItem[] = deliverables.map((deliverable) => ({
    id: checklistIdFor(deliverable.id),
    text: deliverable.title,
    done: false,
    deliverableId: deliverable.id,
    manuallyEdited: false,
    affected: false,
  }));

  return {
    id: briefIdFor(detail.request.id),
    requestId: detail.request.id,
    summary: buildSummary(detail),
    summaryManuallyEdited: false,
    generatedAt,
    stale: false,
    deliverables,
    questions,
    exclusions,
    checklist,
  };
}

export type BriefChange =
  | { kind: "requirement-added" }
  | { kind: "requirement-changed"; requirementId: string }
  | { kind: "requirement-removed"; requirementId: string }
  | { kind: "missing-decision-added" }
  | { kind: "missing-decision-changed"; missingDecisionId: string }
  | { kind: "missing-decision-removed"; missingDecisionId: string };

/**
 * Records that a requirement or missing decision changed after the brief was
 * generated: the brief becomes stale and every item that depends on the
 * changed record is marked affected. No text is changed and nothing is removed.
 */
export function markBriefForChange(brief: Brief, change: BriefChange): Brief {
  const requirementId = "requirementId" in change ? change.requirementId : null;
  const missingDecisionId = "missingDecisionId" in change ? change.missingDecisionId : null;

  const deliverables = brief.deliverables.map((deliverable) =>
    requirementId !== null && deliverable.requirementIds.includes(requirementId)
      ? { ...deliverable, affected: true }
      : deliverable,
  );
  const affectedDeliverables = new Set(deliverables.filter((d) => d.affected).map((d) => d.id));

  return {
    ...brief,
    stale: true,
    deliverables,
    questions: brief.questions.map((question) => {
      const hit =
        question.source.kind === "unclear-requirement"
          ? question.source.requirementId === requirementId
          : question.source.missingDecisionId === missingDecisionId;
      return hit ? { ...question, affected: true } : question;
    }),
    exclusions: brief.exclusions.map((exclusion) =>
      exclusion.requirementId === requirementId ? { ...exclusion, affected: true } : exclusion,
    ),
    checklist: brief.checklist.map((item) =>
      affectedDeliverables.has(item.deliverableId) ? { ...item, affected: true } : item,
    ),
  };
}

function mergeItems<T extends { id: string; manuallyEdited: boolean; affected: boolean }>(
  existing: readonly T[],
  fresh: readonly T[],
  carryOver: (previous: T, generated: T) => T,
): T[] {
  const freshById = new Map(fresh.map((item) => [item.id, item]));
  const existingById = new Map(existing.map((item) => [item.id, item]));
  const result: T[] = [];

  // Existing items keep their position.
  for (const item of existing) {
    const generated = freshById.get(item.id);
    if (item.manuallyEdited) {
      // Never overwritten or removed. It stays affected when it already was,
      // and becomes affected when its source no longer produces it.
      result.push(generated === undefined ? { ...item, affected: true } : item);
    } else if (generated !== undefined) {
      result.push(carryOver(item, generated));
    }
    // An unedited item whose source no longer produces it is dropped.
  }
  for (const item of fresh) {
    if (!existingById.has(item.id)) {
      result.push(item);
    }
  }
  return result;
}

/**
 * Regenerates a brief while protecting manual edits.
 *
 * - Items that were never manually edited are replaced by the newly generated
 *   ones (their done / answered state is kept).
 * - Manually edited items are returned unchanged. If the record they depend on
 *   changed, they stay marked affected until the reviewer chooses what to do.
 * - A manually edited summary is kept.
 */
export function regenerateBrief(existing: Brief, detail: RequestDetail, generatedAt: string): Brief {
  const fresh = generateBrief(detail, generatedAt);

  const deliverables = mergeItems(existing.deliverables, fresh.deliverables, (_p, g) => g);
  const deliverableIds = new Set(deliverables.map((d) => d.id));

  // Checklist items follow the deliverables that are actually in the result,
  // including manually edited deliverables that were kept.
  const freshChecklist: ChecklistItem[] = deliverables.map((deliverable) => ({
    id: checklistIdFor(deliverable.id),
    text: deliverable.title,
    done: false,
    deliverableId: deliverable.id,
    manuallyEdited: false,
    affected: deliverable.affected,
  }));
  const checklist = mergeItems(existing.checklist, freshChecklist, (previous, generated) => ({
    ...generated,
    done: previous.done,
  })).map((item) =>
    deliverableIds.has(item.deliverableId) ? item : { ...item, affected: true },
  );

  return {
    ...fresh,
    id: existing.id,
    summary: existing.summaryManuallyEdited ? existing.summary : fresh.summary,
    summaryManuallyEdited: existing.summaryManuallyEdited,
    deliverables,
    questions: mergeItems(existing.questions, fresh.questions, (previous, generated) => ({
      ...generated,
      answered: previous.answered,
    })),
    exclusions: mergeItems(existing.exclusions, fresh.exclusions, (_p, g) => g),
    checklist,
  };
}
