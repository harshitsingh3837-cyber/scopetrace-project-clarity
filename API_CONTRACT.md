# ScopeTrace Backend API Contract

This document captures the exact HTTP contract expected by [`src/lib/services/http-service.ts`](src/lib/services/http-service.ts) and validated at runtime by [`src/lib/domain/schemas.ts`](src/lib/domain/schemas.ts) and [`src/lib/domain/integrity.ts`](src/lib/domain/integrity.ts).

## Configuration

| Variable | Values | Notes |
| --- | --- | --- |
| `VITE_DATA_MODE` | `mock` \| `api` | Required, no default. |
| `VITE_API_BASE_URL` | e.g. `http://localhost:8080/api` | Required when `VITE_DATA_MODE=api`. All paths below are appended to this base URL. |

## Core Rules (Enforced by Frontend)

1. **Strict JSON shapes**: Zod uses `z.strictObject(...)`. Unexpected properties cause an integrity error.
2. **UTF-16 offsets**: `quoteStart` (inclusive) and `quoteEnd` (exclusive) are UTF-16 code-unit indices. Must satisfy:
   - `0 <= quoteStart < quoteEnd <= sourceMessage.text.length`
   - `sourceMessage.text.slice(quoteStart, quoteEnd) === requirement.quotation`
3. **Verbatim source text**: Never trim, collapse whitespace, normalize Unicode, or alter line endings in `SourceMessage.text`.
4. **Separate types**: `MissingDecision` must **never** include `quotation`, `sourceMessageId`, `quoteStart`, or `quoteEnd`.
5. **Brief derivation rules**:
   - `confirmed` requirements → `deliverables`
   - `unclear` requirements → `questions` (`source.kind = "unclear-requirement"`)
   - Unresolved `MissingDecision` records → `questions` (`source.kind = "missing-decision"`)
   - `out-of-scope` requirements → `exclusions`
   - `deliverables` → `checklist` items

## Error Responses

Non-2xx responses may return JSON:

```json
{
  "status": 400,
  "code": "VALIDATION_ERROR",
  "message": "Human-readable description",
  "fieldErrors": {
    "fieldName": "Field error message"
  }
}
```

| HTTP Status | Frontend Error Kind |
| --- | --- |
| `400`, `422` | `validation` |
| `404` | `not-found` |
| `5xx` | `server` |
| Network / CORS / other | `network` |
| > 30s timeout | `timeout` |
| Schema / integrity mismatch | `integrity` |

## Endpoints

All requests send `Accept: application/json` (and `Content-Type: application/json` when a body is sent). `DELETE` endpoints return `204 No Content`.

### Requests

#### `GET /requests`
Returns `ClientRequest[]`.

```json
[
  {
    "id": "request-bakery",
    "title": "Bakery Website",
    "clientName": "Sunrise Bakery",
    "createdAt": "2026-12-28T09:00:00.000Z",
    "updatedAt": "2026-12-28T09:00:00.000Z"
  }
]
```

#### `POST /requests`
Creates a request with initial source messages.

Request body:
```json
{
  "title": "Bakery Website",
  "clientName": "Sunrise Bakery",
  "messages": [
    {
      "sender": "Sunrise Bakery",
      "channel": "email",
      "sentAt": "2026-12-28T09:00:00.000Z",
      "text": "Original message text verbatim."
    }
  ]
}
```

Channel enum: `"email" | "chat" | "call-notes" | "other"`.

Response: `ClientRequest`.

#### `GET /requests/{id}`
Returns `RequestDetail`:

```json
{
  "request": { "...ClientRequest" },
  "messages": [ "...SourceMessage" ],
  "requirements": [ "...Requirement" ],
  "missingDecisions": [ "...MissingDecision" ]
}
```

### Source Messages

#### `POST /requests/{requestId}/messages`
Request body (`NewMessage`):
```json
{
  "sender": "Sunrise Bakery",
  "channel": "email",
  "sentAt": "2026-12-28T09:00:00.000Z",
  "text": "Exact verbatim client text."
}
```

Response: `SourceMessage` (including `id` and `requestId`).

### Extraction

#### `POST /requests/{requestId}/extraction`
Runs extraction against existing source messages.

Response:
```json
{
  "requirements": [ "...Requirement" ],
  "missingDecisions": [ "...MissingDecision" ]
}
```

Every returned requirement must match a real `sourceMessageId` in this request with valid UTF-16 offsets and exact quotation substring.

### Requirements

#### `POST /requests/{requestId}/requirements`
Creates a reviewer-added requirement backed by selected source text.

Request body:
```json
{
  "description": "Build a five-page bakery website.",
  "classification": "confirmed",
  "sourceMessageId": "message-bakery-1",
  "quoteStart": 15,
  "quoteEnd": 32
}
```

Classification enum: `"confirmed" | "unclear" | "out-of-scope"`.

Response: `Requirement` with `createdBy: "reviewer"`, `evidenceOrigin: "client-message"`, `suggestedClassification: null`, and `reviewed: true`.

#### `PATCH /requests/{requestId}/requirements/{id}`
Request body (`RequirementPatch`, all fields optional):
```json
{
  "description": "Updated description",
  "classification": "unclear",
  "reviewed": true
}
```

Response: updated `Requirement` (with matching `id` and `requestId`).

#### `DELETE /requests/{requestId}/requirements/{id}`
Response: `204 No Content`.

### Missing Decisions

#### `POST /requests/{requestId}/missing-decisions`
Request body:
```json
{
  "description": "Catering enquiry form fields",
  "reason": "The client has not specified which details the form should collect."
}
```

Response: `MissingDecision` (`id`, `requestId`, `description`, `reason`, `origin`, `resolved`).

#### `PATCH /requests/{requestId}/missing-decisions/{id}`
Request body (`MissingDecisionPatch`, all fields optional):
```json
{
  "description": "Updated description",
  "reason": "Updated reason",
  "resolved": true
}
```

Response: updated `MissingDecision`.

#### `DELETE /requests/{requestId}/missing-decisions/{id}`
Response: `204 No Content`.

### Project Brief

#### `GET /requests/{requestId}/brief`
Response: `Brief` or `null` (JSON literal `null` if no brief exists yet).

#### `POST /requests/{requestId}/brief`
Generates or regenerates the brief while preserving items where `manuallyEdited: true`.

Response: `Brief`.

#### `PUT /requests/{requestId}/brief`
Saves manual edits to the brief. Request body and response: `Brief`.

```json
{
  "id": "brief-1",
  "requestId": "request-bakery",
  "summary": "Summary text",
  "summaryManuallyEdited": true,
  "generatedAt": "2026-12-31T08:00:00.000Z",
  "stale": false,
  "deliverables": [
    {
      "id": "del-1",
      "title": "Build a five-page bakery website.",
      "description": "five-page website",
      "requirementIds": ["req-bakery-1"],
      "manuallyEdited": false,
      "affected": false
    }
  ],
  "questions": [
    {
      "id": "q-1",
      "question": "Please decide: Catering enquiry form fields.",
      "source": {
        "kind": "missing-decision",
        "missingDecisionId": "missing-bakery-1"
      },
      "answered": false,
      "manuallyEdited": false,
      "affected": false
    }
  ],
  "exclusions": [
    {
      "id": "ex-1",
      "text": "I do not need online payments at launch.",
      "requirementId": "req-bakery-4",
      "manuallyEdited": false,
      "affected": false
    }
  ],
  "checklist": [
    {
      "id": "chk-1",
      "text": "Complete: Build a five-page bakery website.",
      "done": false,
      "deliverableId": "del-1",
      "manuallyEdited": false,
      "affected": false
    }
  ]
}
```
