<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# ScopeTrace project rules

The approved architecture is in `.lovable/plan/`. Work proceeds one approved build step at a time (`roadmap.md`).

## Backend and data access
- The Java Spring Boot REST API is the only backend. Never add Supabase, Lovable Cloud, Firebase, another backend, a database, AI calls, server functions that replace the API, or browser-storage persistence. Why: the owner runs the authoritative backend.
- All API communication lives in the typed service layer `src/lib/services` (one `ScopeTraceService` interface, `MockService` and `HttpService`). Pages, features and components never call `fetch`. Why: swapping mock for Spring Boot must not touch UI code.
- `VITE_DATA_MODE` (`mock` | `api`, required, no default) and `VITE_API_BASE_URL` (required in `api` mode) are parsed only in `src/lib/config`. `ConfigGate` blocks the app on invalid config. Why: the data source must always be explicit.
- Never fall back to mock data. In `api` mode the mock service is not constructed, and failures surface as visible error states with retry. Why: mock data must never be mistaken for real data.
- The active data mode stays visible in the top bar (`DataModeIndicator`).

## Domain model
- `Requirement` and `MissingDecision` are separate types. `Requirement.classification` is only `confirmed | unclear | out-of-scope`; "missing" is never a requirement value. Why: a missing decision has no client quotation.
- `Requirement` carries `createdBy: extraction | reviewer` and `evidenceOrigin: client-message` (only value). A reviewer creates a requirement only by selecting text in a real source message. `MissingDecision.origin` is `system-flagged | reviewer-added`, and it has no quotation, source message or offset fields.
- Quotation offsets are UTF-16 code units (start inclusive, end exclusive), identical in frontend and backend. Invariant: `text.slice(quoteStart, quoteEnd) === quotation`.
- Source message text is preserved exactly: no trimming, whitespace collapsing, line-ending or Unicode normalisation anywhere, including display.
- Never fabricate, repair, trim, re-search or re-anchor a quotation or source reference. An invalid one is an integrity error.
- Deliverables derive only from Confirmed requirements; Unclear requirements and MissingDecisions yield only clarification questions; Out of scope yields only exclusions; checklist items derive only from deliverables.

## Validation and integrity
- Every service response (mock included) is validated at runtime with Zod schemas in the service layer: classifications, source references, quotation integrity, deliverable references, strict MissingDecision shape.
- An invalid response raises a typed integrity error shown visibly in place of the data; never drop, correct or render the record as trusted.
- Product rules are pure functions in `src/lib/domain` (no React) with unit tests for classification rules, source traceability and deliverable generation restrictions.

## Brief edit protection
- When requirements or missing decisions change after brief generation: mark the brief stale, mark affected sections and items, preserve manual edits, and never overwrite manually edited content on regeneration without the reviewer's explicit choice.

## Scope and dependencies
- Scope is intake, source messages, requirement review, clarification questions, editable brief and deliverables checklist. No project management features (statuses, assignees, deadlines, comments, sharing).
- Add no dependency beyond the scaffold without the owner's approval; Zod and Vitest are already present.

## Code organisation
- `src/routes` pages; `src/features/*` feature code; `src/components/ui` primitives; `src/components/scope` domain components; `src/components/app` shell (ConfigGate, TopBar); `src/lib/config`, `src/lib/services`, `src/lib/domain`; `src/mocks` fixtures; tests in `src/test`.
- Components use semantic tokens from `src/styles.css` (surface, ink, rule, quote, status-*), never raw colours. Monospace (`font-mono`) is reserved for verbatim client quotations and literal technical values.
- A classification is always shown with colour, icon and text label together.
