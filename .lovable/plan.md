# ScopeTrace frontend proposal (revision 2)

Nothing is built yet. This revision applies your six refinements; changed areas are marked "Revised".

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
            OriginTag (Client-stated / User-added)
        MissingDecisionList (own section, own heading)
          MissingDecisionCard ("No client statement", editable text, reason)
          AddMissingDecisionForm
      ReviewFooter ("Generate brief")
    BriefPage
      StaleBriefBanner
      BriefSection: Summary
      BriefSection: Deliverables      -> DeliverableItem + TraceChip
      BriefSection: Clarification questions -> QuestionItem + TraceChip or "No client statement"
      BriefSection: Out of scope      -> ExclusionItem + TraceChip
      BriefSection: Deliverables checklist -> ChecklistItem
    BriefPreviewPage
  ServiceErrorState (endpoint, message, Retry)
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
- Changing a classification after a brief exists marks the brief out of date and offers "Regenerate"; manual brief edits are kept and flagged.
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
- Domain components: StatusBadge, ClassificationSelect, QuoteBlock, SourceHighlight, TraceChip, OriginTag, EditableText, EditableListItem, WorkflowStepper, DataModeIndicator, EmptyState, ServiceErrorState.

## 7. Data models (Revised)

```text
ClientRequest      id, title, clientName, createdAt, updatedAt
SourceMessage      id, requestId, sender, channel (email|chat|call-notes|other), sentAt, text

Requirement        id                  unique
                   requestId
                   description         editable wording
                   classification      confirmed | unclear | out-of-scope
                   quotation           exact text copied from the source message
                   sourceMessageId     message the quotation comes from
                   quoteStart, quoteEnd  character offsets inside that message
                   origin              client-stated | user-added
                   suggestedClassification   what extraction proposed (null if user-added)
                   reviewed            boolean

MissingDecision    id, requestId, description, reason, origin (system-flagged | user-added),
                   resolved: boolean
                   (no quotation, no sourceMessageId)

Brief              id, requestId, summary, generatedAt, stale,
                   deliverables[], questions[], exclusions[], checklist[]
Deliverable        id, title, description, requirementIds[] (>= 1, all Confirmed), edited
ClarificationQuestion  id, question,
                       source: { kind: "unclear-requirement", requirementId }
                             | { kind: "missing-decision", missingDecisionId },
                       answered
Exclusion          id, text, requirementId (Out of scope)
ChecklistItem      id, text, done, deliverableId
```

Origin and quotation rules:

- `client-stated`: produced by extraction from a source message.
- `user-added`: created by the reviewer selecting text in a source message. The quotation and offsets are captured from that selection, never typed, so a user-added requirement also has a real quotation and source message ID.
- There is no way to create a Requirement without a selection in a real message. Anything the reviewer wants to record that the client did not say is a MissingDecision.
- The quotation is immutable; only the description and classification are editable. Invariant: `message.text.slice(quoteStart, quoteEnd) === quotation`.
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
- Errors: `{ status, code, message, fieldErrors? }`. HttpService maps them to one typed `ServiceError` (kinds: network, timeout, not-found, validation, server).
- The frontend validates responses: a requirement whose quotation does not match its source message is shown as an integrity error, not rendered as trusted.
- The backend should enforce the same rules (quotation matches offsets; deliverables only from Confirmed); the frontend does not rely on it alone.

## Technical details

- Folders: `src/routes`, `src/features/{intake,source,review,brief}`, `src/components/ui`, `src/components/scope`, `src/lib/config` (env parsing), `src/lib/services` (interface, mock, http, errors), `src/lib/domain` (types, rules, brief generation), `src/mocks` (fixtures).
- Mock extraction without AI: 3 to 4 realistic sample client requests with hand-authored requirements, exact offsets and hand-authored MissingDecisions. For any other pasted text, the mock splits into sentences and returns each as an unreviewed Unclear requirement with its exact quotation; it never returns Confirmed and never returns MissingDecisions.
- Unit tests (Vitest), revised:
  - Classification rules: allowed values; "missing" rejected on Requirement; MissingDecision cannot carry a quotation; fallback extraction never yields Confirmed.
  - Source traceability: every requirement has ID, description, classification, quotation, sourceMessageId, origin; quotation equals the message slice; unknown sourceMessageId rejected; user-added requirement requires a real selection; every fixture passes these checks.
  - Deliverable generation restrictions: deliverables only from Confirmed; Unclear and MissingDecision yield only questions; Out of scope yields only exclusions; checklist items only from deliverables; no brief item without a valid reference.
  - Config: missing/invalid `VITE_DATA_MODE` and `api` without base URL fail; `api` mode never constructs MockService; HTTP failure surfaces `ServiceError`.
- Architecture rules are recorded in AGENTS.md at the first build step.

## Build order after approval

1. Scaffold, env config and ConfigGate, design tokens, primitives.
2. Domain types and rule functions with tests; service interface, MockService and fixtures; HttpService.
3. Requests and Intake pages.
4. Review and Source pages.
5. Brief and Preview pages.
6. Check the full flow in the running app in mock mode, and the error state in api mode with no backend running.
