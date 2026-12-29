# ScopeTrace frontend proposal (revision 3)

Nothing is built yet. This revision applies your final engineering refinements. Approving it starts Build Step 1 only (see "Build order").

## 1. Frontend architecture

- React + TypeScript + Tailwind CSS web app (scaffolded here as TanStack Start: React 19, Vite, file-based routes, TanStack Query).
- The Java Spring Boot REST API is the authoritative backend. No Supabase, no Lovable Cloud database, no Firebase, no other backend, no AI, no browser-storage persistence.

```text
routes (pages)
   -> features (intake, source, review, brief)
        -> ScopeTraceService  (single typed service interface, the only thing features import)
             |
     chosen once at startup from VITE_DATA_MODE
             |
   +---------+-----------+
   |                     |
MockService          HttpService
(in-memory,          (fetch to VITE_API_BASE_URL,
 fixtures)            typed request/response DTOs)
```

Revised: explicit environment configuration

- `VITE_DATA_MODE=mock | api` (required) and `VITE_API_BASE_URL=http://localhost:8080/api` (required when mode is `api`).
- Config is parsed and validated once at startup. A missing or unknown `VITE_DATA_MODE`, or `api` mode without a base URL, shows a full-page configuration error naming the variable. No default mode is assumed.
- No silent fallback: in `api` mode the mock service is never instantiated. A network failure, timeout or 5xx surfaces as a visible error state with the failing endpoint and a Retry button.
- The active mode is always visible in the top bar ("Mock data" / "API: localhost:8080").
- Components and pages never call `fetch`; all communication goes through the service layer.

Product rules live in pure domain functions (no React), shared by the UI and the mock service, and covered by unit tests (section 8).

## 2. Classification model (Revised)

Two separate concepts, two separate types, two separate lists on screen:

| Concept | Meaning | Has client quotation | Type |
|---|---|---|---|
| Confirmed | Explicitly supported by a client quotation | Yes, required | Requirement |
| Unclear | Explicitly mentioned but ambiguous | Yes, required | Requirement |
| Out of scope | Explicitly excluded by the client | Yes, required | Requirement |
| Missing | Important decision or information absent from the request | No, by definition | MissingDecision |

- `Requirement.classification` can only be `confirmed | unclear | out-of-scope`. "Missing" is not a value it can hold.
- A MissingDecision has no quotation and no source message field at all, so a quote cannot be attached or faked.
- Reclassifying a requirement to "Missing" is not offered. If a reviewer decides an extracted item is not really a client statement, they remove it and add a MissingDecision instead.

## 3. Route list and page structure

| Route | Page | Purpose |
|---|---|---|
| `/` | Requests | Plain list of client requests to reopen; "New request" |
| `/requests/new` | Intake | Title, client name, paste one or more client messages (sender, channel, date) |
| `/requests/$requestId` | (layout) | Header, step indicator, redirects to `review` |
| `/requests/$requestId/source` | Source messages | Read-only originals with quoted spans highlighted; add a later client reply |
| `/requests/$requestId/review` | Requirement review | Source beside requirements; classify, edit, add; separate Missing decisions list |
| `/requests/$requestId/brief` | Project brief | Editable brief: summary, deliverables, clarification questions, out of scope, deliverables checklist |
| `/requests/$requestId/brief/preview` | Brief preview | Read-only, print/copy friendly, with source references |
| (root) | Not found / Error / Config error | 404, service error with retry, invalid environment configuration |

Revised for scope: no dashboards, statuses, assignees, deadlines, comments or sharing. The Requests page is only a list to reopen work.

## 4. Component hierarchy

```text
RootLayout
  ConfigGate (blocks app with ConfigErrorScreen if env is invalid)
  TopBar (logo, DataModeIndicator)
  RequestsPage
    RequestRow (title, client, last edited)
    EmptyState
  IntakePage
    RequestMetaForm
    MessageComposer (repeatable: sender, channel, date, text)
    SampleRequestPicker (mock mode only)
  RequestLayout
    RequestHeader + WorkflowStepper (Source > Review > Brief)
    SourcePage
      MessageThread
        MessageBlock -> SourceHighlight
      AddClientReplyForm
    ReviewPage
      SourcePane (MessageThread; text selection -> "Create requirement from selection")
      ReviewPane
        ReviewToolbar (filter, counts, unreviewed)
        RequirementList
          RequirementCard
            StatusBadge + ClassificationSelect (3 options)
            EditableDescription
            QuoteBlock (verbatim quotation, source message ref, "Show in source")
            CreatedByTag (Extracted / Added by reviewer)
        MissingDecisionList (own section, own heading)
          MissingDecisionCard ("No client statement", editable text, reason)
          AddMissingDecisionForm
      ReviewFooter ("Generate brief")
    BriefPage
      StaleBriefBanner
      BriefSection: Summary
      BriefSection: Deliverables      -> DeliverableItem + TraceChip
      BriefSection: Clarification questions -> QuestionItem + TraceChip or "No client statement"
      (each section and item can show AffectedMarker and ManualEditMarker)
      BriefSection: Out of scope      -> ExclusionItem + TraceChip
      BriefSection: Deliverables checklist -> ChecklistItem
    BriefPreviewPage
  ServiceErrorState (endpoint, message, Retry)
  IntegrityErrorState (which record failed which check; shown instead of the data)
```

## 5. Navigation flow

```text
Requests --new--> Intake --extract--> Review <----> Source
                                        |
                                  generate brief
                                        v
                                      Brief ----> Preview
                                        ^
                                        +---- back to Review at any time
```

- Steps are free to move between once extraction has run.
- Brief edit protection, when a requirement or missing decision changes after the brief was generated:
  - the brief is marked stale and a banner says so;
  - each section and item that depends on a changed record is marked "Affected", with the reason (reclassified, reworded, removed);
  - manual edits are always preserved. Regeneration only replaces items that were never manually edited;
  - for a manually edited item whose source changed, regeneration keeps the edited text, marks it "Affected" and shows the newly generated suggestion beside it; the reviewer chooses Keep mine, Use suggestion or Remove. Nothing is overwritten or deleted without that choice.
- Every TraceChip and "Show in source" jumps to the exact quotation.
- A client answer to a clarification question is added as a new source message, so any resulting Confirmed requirement has its own real quotation.

## 6. Reusable design system

Direction: "audit ledger". Document-like, calm, evidence always visible.

- Warm off-white surface, near-black ink, hairline rules; dark mode from the same tokens.
- Serif display for titles, neutral sans for UI, monospace reserved exclusively for verbatim client quotations.
- Semantic tokens only (surface, ink, rule, quote, status-*); no raw colours in components.

| Concept | Treatment (colour + icon + label, never colour alone) |
|---|---|
| Confirmed | green, solid left rule, check icon |
| Unclear | amber, solid left rule, question icon |
| Out of scope | grey, muted text, slash icon |
| Missing decision | red dashed outline, empty-circle icon, "No client statement"; never styled as a requirement card |

- Primitives: Button, IconButton, Input, Textarea, Select, Popover, Dialog, Tooltip, Toast.
- Domain components: StatusBadge, ClassificationSelect, QuoteBlock, SourceHighlight, TraceChip, CreatedByTag, AffectedMarker, EditableText, EditableListItem, WorkflowStepper, DataModeIndicator, EmptyState, ServiceErrorState, IntegrityErrorState.

## 7. Data models

```text
ClientRequest      id, title, clientName, createdAt, updatedAt
SourceMessage      id, requestId, sender, channel (email|chat|call-notes|other), sentAt,
                   text                (stored and transmitted exactly as pasted)

Requirement        id                  unique
                   requestId
                   description         editable wording
                   classification      confirmed | unclear | out-of-scope
                   quotation           exact text copied from the source message
                   sourceMessageId     message the quotation comes from
                   quoteStart, quoteEnd  UTF-16 code-unit offsets, start inclusive, end exclusive
                   createdBy           extraction | reviewer
                   evidenceOrigin      client-message   (the only allowed value)
                   suggestedClassification   what extraction proposed (null if createdBy = reviewer)
                   reviewed            boolean

MissingDecision    id, requestId, description, reason,
                   origin              system-flagged | reviewer-added
                   resolved            boolean
                   (no quotation, no sourceMessageId, no offsets)

Brief              id, requestId, summary, summaryManuallyEdited, generatedAt, stale,
                   deliverables[], questions[], exclusions[], checklist[]
Deliverable        id, title, description, requirementIds[] (>= 1, all Confirmed),
                   manuallyEdited, affected
ClarificationQuestion  id, question,
                       source: { kind: "unclear-requirement", requirementId }
                             | { kind: "missing-decision", missingDecisionId },
                       answered, manuallyEdited, affected
Exclusion          id, text, requirementId (Out of scope), manuallyEdited, affected
ChecklistItem      id, text, done, deliverableId, manuallyEdited, affected
```

Creation method versus evidence origin:

- `createdBy` says who made the record: `extraction`, or `reviewer` by selecting text in a real source message.
- `evidenceOrigin` says what supports it, and is always `client-message`. A reviewer-created requirement is still backed by client evidence.
- There is no way to create a Requirement without a selection in a real message. Anything the client did not say is a MissingDecision.

Quotation offsets and integrity:

- Offsets are UTF-16 code units on both sides. This is what JavaScript `String.prototype.slice` and Java `String.substring` both use, so no conversion is needed; it is stated in the API contract so nobody switches to code points or bytes.
- Source message text is preserved exactly: no trimming, no whitespace collapsing, no line-ending or Unicode normalisation, on paste, in the mock, in transit or on display (rendered with preserved whitespace).
- Invariant, checked in the frontend and expected in the backend: `0 <= quoteStart < quoteEnd <= text.length` and `text.slice(quoteStart, quoteEnd) === quotation`.
- The quotation is immutable. An invalid quotation is never repaired, trimmed, re-searched or re-anchored; it is reported as an integrity error.

Generation rules:

- Deliverables come only from Confirmed requirements. Unclear requirements and MissingDecisions produce only clarification questions. Out of scope requirements produce only exclusions. Checklist items derive only from deliverables.

## 8. Proposed API interface

TypeScript service (implemented by both MockService and HttpService):

```text
interface ScopeTraceService {
  listRequests(): Promise<ClientRequest[]>
  createRequest(input: { title, clientName, messages: NewMessage[] }): Promise<ClientRequest>
  getRequest(id): Promise<RequestDetail>      // request + messages + requirements + missingDecisions
  addMessage(requestId, input: NewMessage): Promise<SourceMessage>

  runExtraction(requestId): Promise<{ requirements: Requirement[]; missingDecisions: MissingDecision[] }>

  createRequirement(requestId, input: { description, classification, sourceMessageId, quoteStart, quoteEnd }): Promise<Requirement>
  updateRequirement(requestId, id, patch: { description?, classification?, reviewed? }): Promise<Requirement>
  deleteRequirement(requestId, id): Promise<void>

  createMissingDecision(requestId, input: { description, reason }): Promise<MissingDecision>
  updateMissingDecision(requestId, id, patch: { description?, reason?, resolved? }): Promise<MissingDecision>
  deleteMissingDecision(requestId, id): Promise<void>

  generateBrief(requestId): Promise<Brief>
  getBrief(requestId): Promise<Brief | null>
  saveBrief(requestId, brief: Brief): Promise<Brief>
}
```

REST endpoints for Spring Boot (base `VITE_API_BASE_URL`):

| Method | Path | Body -> Response |
|---|---|---|
| GET | `/requests` | -> ClientRequest[] |
| POST | `/requests` | CreateRequest -> ClientRequest (201) |
| GET | `/requests/{id}` | -> RequestDetail |
| POST | `/requests/{id}/messages` | NewMessage -> SourceMessage (201) |
| POST | `/requests/{id}/extraction` | -> ExtractionResult |
| POST | `/requests/{id}/requirements` | CreateRequirement -> Requirement (201) |
| PATCH | `/requests/{id}/requirements/{rid}` | RequirementPatch -> Requirement |
| DELETE | `/requests/{id}/requirements/{rid}` | -> 204 |
| POST | `/requests/{id}/missing-decisions` | CreateMissingDecision -> MissingDecision (201) |
| PATCH | `/requests/{id}/missing-decisions/{mid}` | MissingDecisionPatch -> MissingDecision |
| DELETE | `/requests/{id}/missing-decisions/{mid}` | -> 204 |
| POST | `/requests/{id}/brief` | -> Brief (generate) |
| GET | `/requests/{id}/brief` | -> Brief, or 404 if none |
| PUT | `/requests/{id}/brief` | Brief -> Brief |

- JSON, camelCase, ISO-8601 timestamps, string IDs, enum values as lowercase strings shown above.
- Errors: `{ status, code, message, fieldErrors? }`. HttpService maps them to one typed `ServiceError` (kinds: network, timeout, not-found, validation, server, integrity).
- Offsets in every payload are UTF-16 code units; `text` is returned byte-for-byte as submitted.

Runtime validation of every API response (Zod schemas, one per DTO, in the service layer; applied to MockService output too):

- Requirement classification is one of the three allowed values; `evidenceOrigin` is `client-message`; `createdBy` is valid.
- `sourceMessageId` refers to a message of the same request.
- Quotation integrity: offsets in range and slice equals quotation.
- Deliverables reference at least one existing requirement and all referenced requirements are Confirmed; question, exclusion and checklist references exist and are of the right kind.
- MissingDecision has a valid origin and carries no quotation, source or offset fields (strict schema; extra fields rejected).
- A failed check raises a typed `IntegrityError` naming the record and the rule. The page shows IntegrityErrorState in place of the data; the invalid record is never rendered as trusted, dropped quietly or corrected.
- The backend should enforce the same rules (quotation matches offsets; deliverables only from Confirmed); the frontend does not rely on it alone.

## Technical details

- Folders: `src/routes`, `src/features/{intake,source,review,brief}`, `src/components/ui`, `src/components/scope`, `src/lib/config` (env parsing), `src/lib/services` (interface, mock, http, errors), `src/lib/domain` (types, rules, brief generation), `src/mocks` (fixtures).
- Mock extraction without AI: 3 to 4 realistic sample client requests with hand-authored requirements, exact offsets and hand-authored MissingDecisions. For any other pasted text, the mock splits into sentences and returns each as an unreviewed Unclear requirement with its exact quotation; it never returns Confirmed and never returns MissingDecisions.
- Unit tests (Vitest), revised:
  - Classification rules: allowed values; "missing" rejected on Requirement; MissingDecision cannot carry a quotation; fallback extraction never yields Confirmed.
  - Source traceability: every requirement has ID, description, classification, quotation, sourceMessageId, createdBy, evidenceOrigin; quotation equals the message slice, including with emoji, non-BMP characters, CRLF and leading/trailing whitespace; unknown sourceMessageId rejected; out-of-range or mismatched offsets rejected and not repaired; reviewer-created requirement requires a real selection; every fixture passes these checks.
  - Response validation: each invalid payload kind produces an IntegrityError.
  - Brief edit protection: change after generation sets stale and affected markers; regeneration never alters a manually edited item.
  - Deliverable generation restrictions: deliverables only from Confirmed; Unclear and MissingDecision yield only questions; Out of scope yields only exclusions; checklist items only from deliverables; no brief item without a valid reference.
  - Config: missing/invalid `VITE_DATA_MODE` and `api` without base URL fail; `api` mode never constructs MockService; HTTP failure surfaces `ServiceError`.
- Dependencies: only what the scaffold provides plus Zod for runtime validation and Vitest for tests. No state library, form library or date library is added.
- AGENTS.md (written in Build Step 1) records: Spring Boot as the only backend and the banned alternatives; the typed service layer as the only place that talks to the API; `VITE_DATA_MODE` / `VITE_API_BASE_URL` and no silent fallback; Requirement versus MissingDecision separation; `createdBy` / `evidenceOrigin` / MissingDecision `origin`; UTF-16 offsets, exact text preservation and never repairing quotations; Zod validation with visible integrity errors; brief edit protection; no extra features or unnecessary dependencies.

## Build order

Approval of this plan starts Build Step 1 only. Later steps each wait for your go-ahead.

Build Step 1 (on approval):

- Scaffold the frontend (React, TypeScript, Tailwind).
- Environment configuration: `.env.example`, validated config module for `VITE_DATA_MODE` and `VITE_API_BASE_URL`, with tests.
- ConfigGate and ConfigErrorScreen; DataModeIndicator in the top bar.
- Design tokens (surface, ink, rule, quote, status colours, type scale, light and dark).
- Basic UI primitives: Button, IconButton, Input, Textarea, Select, Popover, Dialog, Tooltip, Toast.
- A single placeholder home page showing the tokens and primitives; no product pages.
- AGENTS.md with the decisions above.
- Report: list of files created, and confirmation from the running app that it starts in mock mode and shows the configuration error when the mode is missing or invalid.

Not in Step 1: domain types, services, fixtures, any Requests, Intake, Source, Review or Brief page.

Later steps:

2. Domain types, Zod schemas and rule functions with tests; service interface, MockService and fixtures; HttpService.
3. Requests and Intake pages.
4. Review and Source pages.
5. Brief and Preview pages, including edit protection.
6. Full-flow check in mock mode, and the error state in api mode with no backend running.
