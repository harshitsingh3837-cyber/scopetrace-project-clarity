import { TriangleAlert } from "lucide-react";

import type { ConfigIssue } from "@/lib/config/env";

interface ConfigErrorScreenProps {
  issues: readonly ConfigIssue[];
}

const EXAMPLE_ENV = `VITE_DATA_MODE=mock
VITE_API_BASE_URL=http://localhost:8080/api`;

export function ConfigErrorScreen({ issues }: ConfigErrorScreenProps) {
  return (
    <main className="flex min-h-screen items-start justify-center bg-surface px-4 py-16 text-ink sm:items-center">
      <div
        role="alert"
        aria-labelledby="config-error-title"
        className="w-full max-w-2xl border border-dashed border-status-missing bg-surface-raised"
      >
        <header className="flex items-start gap-3 border-b border-rule px-6 py-5">
          <TriangleAlert className="mt-1 size-5 shrink-0 text-status-missing" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-label font-medium uppercase tracking-widest text-status-missing">
              ScopeTrace cannot start
            </p>
            <h1 id="config-error-title" className="mt-1 font-display text-title text-ink">
              Configuration error
            </h1>
            <p className="mt-2 text-body text-ink-muted">
              The environment configuration is missing or invalid. No data mode is assumed and the
              application does not fall back to mock data.
            </p>
          </div>
        </header>

        <ul className="divide-y divide-rule">
          {issues.map((issue) => (
            <li
              key={`${issue.variable}-${issue.kind}`}
              className="px-6 py-5"
              data-testid="config-issue"
            >
              <div className="flex flex-wrap items-center gap-2">
                <code className="font-mono text-small font-medium text-ink">{issue.variable}</code>
                <span className="border border-status-missing px-1.5 py-0.5 text-label font-medium uppercase tracking-wide text-status-missing">
                  {issue.kind === "missing" ? "Missing" : "Invalid"}
                </span>
              </div>
              <p className="mt-2 text-body text-ink">{issue.message}</p>
              <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-small">
                <dt className="text-ink-muted">Received</dt>
                <dd className="break-all font-mono text-ink">
                  {issue.received === null ? "(not set)" : JSON.stringify(issue.received)}
                </dd>
                <dt className="text-ink-muted">Expected</dt>
                <dd className="text-ink">{issue.expected}</dd>
              </dl>
            </li>
          ))}
        </ul>

        <footer className="border-t border-rule bg-surface-sunken px-6 py-5">
          <p className="text-body text-ink-muted">
            Set the variables in <code className="font-mono text-ink">.env</code> (see{" "}
            <code className="font-mono text-ink">.env.example</code>) and restart the dev server or
            rebuild.
          </p>
          <pre className="mt-3 overflow-x-auto border border-rule bg-surface-raised px-3 py-2 font-mono text-small text-ink">
            {EXAMPLE_ENV}
          </pre>
        </footer>
      </div>
    </main>
  );
}
