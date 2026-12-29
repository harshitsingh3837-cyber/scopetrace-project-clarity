# ScopeTrace Project Clarity

I am building a product called ScopeTrace.

PRODUCT PURPOSE:
ScopeTrace helps freelance developers and small development teams convert unstructured client messages into structured, verifiable project briefs.

CORE PROBLEM:
Client requirements are often scattered across emails and chat messages. Developers can miss requirements, misunderstand ambiguous statements, or make assumptions about what the client wants.

CORE WORKFLOW:
1. User pastes an original client request.
2. The system extracts individual requirements.
3. Each requirement is classified as Confirmed, Unclear, Missing, or Out of scope.
4. Each extracted requirement must preserve its original source quotation.
5. User reviews and manually edits classifications.
6. The system produces an editable project brief.
7. The final brief includes deliverables, clarification questions and a checklist.

TECHNOLOGY:
- React
- TypeScript
- Tailwind CSS
- Java Spring Boot REST API will be the backend.
- No database initially.
- No Supabase.
- No AI integration initially.
- Use realistic local mock data for frontend development.

IMPORTANT PRODUCT RULES:
- Never invent client requirements.
- Never present assumptions as confirmed requirements.
- Preserve traceability to original client messages.
- Clearly distinguish confirmed information from missing decisions.

Do not build the application yet.

First analyze the requirements and propose:
1. Frontend architecture.
2. Page structure.
3. Component hierarchy.
4. Navigation flow.
5. Reusable design system.
6. Data models required by the frontend.

Wait for my approval before implementation.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bb4210a7-bca5-4032-ba9b-f6c0fdaa796e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
