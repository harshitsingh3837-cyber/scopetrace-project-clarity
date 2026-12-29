# ScopeTrace frontend proposal

Nothing is built yet. This is the proposed shape of the frontend for your approval.

## 1. Frontend architecture

- React + TypeScript + Tailwind CSS web app. In this project a web app is scaffolded as a TanStack Start app (React 19, Vite, file-based routes), so routing and data loading use TanStack Router and TanStack Query.
- No Supabase, no Lovable Cloud, no AI, no database. The frontend talks only to one typed API interface.
- Three layers, with a strict one-way dependency:

```text
routes (pages)  ->  features (intake, review, brief)  ->  api client interface
                                                              |
                                               +--------------+--------------+
                                               |                             |
                                        mock adapter                  http adapter
                                   (in-memory, fixtures,          (fetch to Spring Boot,
                                    simulated latency)             added when API exists)
```

- The adapter is chosen by one environment setting (API base URL present or not), so swapping mock for Spring Boot changes no page or component.
- Mock state lives in memory for the session and resets on reload. This is deliberate: no hidden persistence that the real backend would later contradict.
- Product rules are enforced in pure functions (not in components), with unit tests:
  - a deliverable can only be generated from a Confirmed requirement;
  - Unclear and Missing items can only become clarification questions;
  - an extracted requirement without a source quote is rejected;
  - anything the user types by hand is labelled as user-added, never as client-stated.

## 2. Page structure

| Route | Page | Purpose |
|---|---|---|
| `/` | Projects | List of briefs in progress with status counts; entry to a new one |
| `/projects/new` | Intake | Project name, client name, paste one or more client messages (channel, sender, date) |
| `/projects/$id/source` | Source | Read-only original messages, with extracted spans highlighted |
| `/projects/$id/review` | Review | Split view: source on the left, extracted requirements on the right; classify and edit |
| `/projects/$id/brief` | Brief | Editable brief: summary, deliverables, clarification questions, exclusions, checklist |
| `/projects/$id/brief/preview` | Preview | Clean read-only brief for printing or copying, with trace references |

`/projects/$id` is a layout route holding the project header and the step indicator.

## 3. Component hierarchy

```text
AppShell
  TopBar (logo, project switcher, "Mock data" indicator)
  ProjectsPage
    ProjectCard (name, client, StatusCountBar, last edited)
    EmptyState
  IntakePage
    ProjectMetaForm
    MessageComposer (repeatable: channel, sender, date, text)
    SampleRequestPicker (loads realistic mock client requests)
  ProjectLayout
    ProjectHeader + WorkflowStepper (Source > Review > Brief)
    SourcePage
      MessageThread
        MessageBlock -> SourceHighlight (span coloured by classification)
    ReviewPage
      SourcePane (MessageThread, scrolls to and pulses the linked quote)
      RequirementPane
        ReviewToolbar (filter by classification, counts, "add manually")
        RequirementCard
          StatusBadge + ClassificationSelect
          EditableStatement
          QuoteBlock (verbatim quote, message reference, "show in source")
          OriginTag (Extracted / Added by you / Edited)
          ReviewerNote
        MissingDecisionCard (gap with no client quote; shown visibly differently)
      ReviewSummaryBar (unreviewed count, "Generate brief")
    BriefPage
      BriefSection x5 (Summary, Deliverables, Clarification questions, Out of scope, Checklist)
        EditableListItem + TraceChip (opens the source quote in a popover)
      BriefStatusBar (open questions count, Draft / Ready to send)
    BriefPreviewPage
```

## 4. Navigation flow

```text
Projects --new--> Intake --extract--> Review <----> Source
                                        |
                                 generate brief
                                        v
                                      Brief ----> Preview (print / copy)
                                        ^
                                        +---- back to Review at any time
```

- The stepper is free-moving once extraction has run; no step is locked.
- Going back to Review and changing a classification marks the brief as "out of date" with a "Regenerate affected sections" action. User edits in the brief are kept and flagged if their source requirement changed.
- Every TraceChip and "show in source" link jumps to the exact quote, so any line of the brief can be traced back in one click.
- A brief can only be marked "Ready to send" with a visible warning listing how many clarification questions are still open; it is a warning, not a block.

## 5. Reusable design system

Direction: an "audit ledger" look. Calm, document-like, high legibility, evidence always visible.

- Surfaces: warm off-white paper background, near-black ink text, hairline rules instead of heavy cards. Dark mode supported through the same tokens.
- Type: a serif display face for page and section titles, a neutral sans for UI, a monospace face reserved exclusively for verbatim client quotes so quoted text is never confused with interpreted text.
- Classification tokens (each has colour, icon and text label, never colour alone):

| Classification | Treatment |
|---|---|
| Confirmed | green, solid left rule, check icon |
| Unclear | amber, solid left rule, question icon |
| Missing | red, dashed outline, empty-circle icon, "No client statement" label |
| Out of scope | grey, muted text, slash icon |

- Tokens are semantic CSS variables (background, ink, rule, quote, status-confirmed, etc.) defined once and mapped into Tailwind; components never use raw colours.
- Primitives: Button, IconButton, Input, Textarea, Select, Tabs, Popover, Dialog, Tooltip, Toast (shadcn-based, restyled to the tokens).
- Domain components reused across pages: StatusBadge, ClassificationSelect, QuoteBlock, SourceHighlight, TraceChip, OriginTag, StatusCountBar, EditableText, EditableListItem, WorkflowStepper, EmptyState, SectionHeader.

## 6. Frontend data models

```text
Project            id, name, clientName, createdAt, updatedAt, stage (intake|review|brief)
SourceMessage      id, projectId, channel (email|chat|call-notes|other), sender, sentAt, text
SourceQuote        messageId, start, end, text      (text must equal message.text[start..end])
Requirement        id, projectId, statement, classification, originalClassification,
                   origin (extracted|user-added), quotes: SourceQuote[], note,
                   reviewed: boolean, edited: boolean
Classification     confirmed | unclear | missing | out-of-scope
Brief              id, projectId, status (draft|ready), summary, generatedAt, stale: boolean,
                   deliverables: Deliverable[], questions: ClarificationQuestion[],
                   exclusions: Exclusion[], checklist: ChecklistItem[]
Deliverable        id, title, description, requirementIds[], origin, edited
ClarificationQuestion  id, question, reason (unclear|missing), requirementIds[],
                       answered: boolean, answer?
Exclusion          id, text, requirementIds[]
ChecklistItem      id, text, done, linkedTo? (deliverable or question id), origin
```

Modelling decisions that follow from your product rules:

- Confirmed, Unclear and Out of scope requirements with origin `extracted` must carry at least one SourceQuote.
- Missing is a gap, not a client statement, so it has no quote of its own. It may point to a related quote as context ("mentions payments, no provider named") and is always rendered as "No client statement".
- `originalClassification` and `edited` keep the system's suggestion distinguishable from the reviewer's decision.
- Answering a clarification question does not silently create a Confirmed requirement; the user adds the client's reply as a new SourceMessage so the confirmation has its own quote.

## Technical details

- Folders: `src/routes` (pages), `src/features/{intake,review,brief}`, `src/components/ui` (primitives), `src/components/scope` (domain components), `src/lib/api` (interface, mock adapter, later http adapter), `src/lib/domain` (types, rule functions, brief generation), `src/mocks` (fixtures).
- Proposed REST contract for the Spring Boot side, mirrored by the mock adapter:
  - `GET /api/projects`, `POST /api/projects`, `GET /api/projects/{id}`
  - `POST /api/projects/{id}/messages`
  - `POST /api/projects/{id}/extraction` -> Requirement[]
  - `PATCH /api/projects/{id}/requirements/{rid}`, `POST .../requirements`, `DELETE .../requirements/{rid}`
  - `POST /api/projects/{id}/brief` (generate), `GET` and `PUT /api/projects/{id}/brief`
- Mock extraction without AI:
  - 3 to 4 realistic sample client requests (e-commerce rebuild, booking app, internal dashboard, vague one-line request) ship with hand-authored extractions and exact character offsets.
  - For any other pasted text, the mock splits into sentences and returns each as an unreviewed Unclear candidate with its exact quote. It never marks anything Confirmed and never produces Missing items, so the mock itself cannot break the "never invent" rule.
- Brief generation in the mock is a pure function of reviewed requirements, with unit tests for the rules listed in section 1.
- TanStack Query for all reads and mutations, with optimistic updates on classification changes.
- Architecture rules (API-interface boundary, no Supabase/AI, rule functions outside components) are recorded in AGENTS.md at the first build step.

## Build order after approval

1. Scaffold the app, design tokens, primitives and domain components.
2. Domain types, rule functions with tests, mock adapter and fixtures.
3. Projects and Intake pages.
4. Review page (the core screen) and Source page.
5. Brief and Preview pages, staleness handling.
6. Check the full flow in the running app with each sample request.

## Optional ideas (not included unless you ask)

- Export brief as PDF or Markdown.
- Change history per requirement.
- Shareable read-only link for the client to answer questions.
