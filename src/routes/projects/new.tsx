import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";

import { ErrorState } from "@/components/scope/state-feedback";
import { useAuth } from "@/lib/auth/auth-context";
import { useAppConfig } from "@/lib/config/app-config-context";

export const Route = createFileRoute("/projects/new")({
  component: NewBackendProjectPage,
});

function NewBackendProjectPage() {
  const config = useAppConfig();
  const { isAuthenticated, projectsService } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [clientRequest, setClientRequest] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () => {
      if (!projectsService) {
        throw new Error("Projects API service is unavailable.");
      }
      return projectsService.createProject(clientRequest);
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["api-projects"] });
      await navigate({
        to: "/projects/$projectId",
        params: { projectId: created.id },
      });
    },
  });

  if (config.dataMode === "mock") {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-12">
        <p className="text-sm text-ink-muted">
          In Mock mode, create requests from{" "}
          <Link to="/requests/new" className="font-medium text-link underline">
            New Request
          </Link>
          .
        </p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-14 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">
          Sign in required
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Please sign in to create a project on the ScopeTrace API.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-flex rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised"
        >
          Sign in
        </Link>
      </main>
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientRequest.trim()) {
      setFormError("Client project description cannot be empty.");
      return;
    }
    if (clientRequest.length > 5000) {
      setFormError("Project description cannot exceed 5000 characters.");
      return;
    }
    setFormError(null);
    createMutation.mutate();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to projects
      </Link>

      <header className="mb-8">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          New Project
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          Submit a client request
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Paste the client&apos;s original project description verbatim (max
          5,000 characters). You can analyze it right after saving.
        </p>
      </header>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-rule bg-surface-raised p-6"
      >
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="client-request"
              className="text-sm font-medium text-ink"
            >
              Client project description
            </label>
            <span className="font-mono text-xs text-ink-muted">
              {clientRequest.length} / 5000
            </span>
          </div>
          <textarea
            id="client-request"
            rows={9}
            value={clientRequest}
            onChange={(event) => {
              setClientRequest(event.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="e.g. We need a five-page bakery website with a menu page, catering enquiry form, and mobile support. Budget is $3000. Do not include online payments for launch."
            className="w-full resize-y rounded-lg border border-rule-strong bg-surface p-3.5 font-mono text-sm leading-relaxed text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
          />
          {formError && (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-status-missing"
            >
              {formError}
            </p>
          )}
        </div>

        {createMutation.isError && (
          <ErrorState
            title="Could not create project"
            error={createMutation.error}
          />
        )}

        <div className="flex flex-wrap justify-end gap-3 border-t border-rule pt-4">
          <Link
            to="/"
            className="rounded-lg border border-rule-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-5 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {createMutation.isPending ? "Creating..." : "Create project"}
          </button>
        </div>
      </form>
    </main>
  );
}
