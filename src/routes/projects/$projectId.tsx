import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  ErrorState,
  formatDateTime,
  LoadingState,
} from "@/components/scope/state-feedback";
import { useAuth } from "@/lib/auth/auth-context";
import { useAppConfig } from "@/lib/config/app-config-context";
import {
  ALLOWED_STATUS_TRANSITIONS,
  type ProjectAnalysis,
  type ProjectStatus,
} from "@/lib/services/backend-schemas";
import { HttpServiceError } from "@/lib/services/http-service";

export const Route = createFileRoute("/projects/$projectId")({
  component: BackendProjectDetailPage,
});

function AnalysisSection({
  title,
  items,
  tone = "neutral",
}: {
  title: string;
  items: string[];
  tone?: "confirmed" | "unclear" | "missing" | "neutral";
}) {
  if (items.length === 0) return null;

  const badgeTone =
    tone === "confirmed"
      ? "border-status-confirmed/35 bg-status-confirmed-surface text-status-confirmed"
      : tone === "unclear"
        ? "border-status-unclear/35 bg-status-unclear-surface text-status-unclear"
        : tone === "missing"
          ? "border-status-missing/35 bg-status-missing-surface text-status-missing"
          : "border-rule bg-surface-sunken text-ink-muted";

  return (
    <section className="rounded-xl border border-rule bg-surface-raised p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeTone}`}
        >
          {items.length}
        </span>
      </div>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
        {items.map((item, idx) => (
          <li key={`${title}-${idx}`}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function TechRecommendationsBlock({
  analysis,
}: {
  analysis: ProjectAnalysis;
}) {
  const recs = analysis.technologyRecommendations;
  if (!recs) return null;

  const groups: { label: string; items: { name: string; reason: string }[] }[] =
    [
      { label: "Frontend", items: recs.frontend },
      { label: "Backend", items: recs.backend },
      { label: "Database", items: recs.database },
      { label: "Authentication", items: recs.authentication },
      { label: "Hosting", items: recs.hosting },
      { label: "External services", items: recs.externalServices },
    ].filter((group) => group.items.length > 0);

  if (groups.length === 0) return null;

  return (
    <section className="rounded-xl border border-rule bg-surface-raised p-5">
      <h3 className="text-base font-semibold text-ink">
        Technology suggestions
      </h3>
      {recs.note && (
        <p className="mt-1 text-xs text-ink-muted">{recs.note}</p>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {groups.map((group) => (
          <div
            key={group.label}
            className="rounded-lg border border-rule bg-surface p-3.5"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {group.label}
            </p>
            <ul className="mt-2 space-y-2 text-sm">
              {group.items.map((item) => (
                <li key={`${group.label}-${item.name}`}>
                  <span className="font-medium text-ink">{item.name}</span>
                  <span className="block text-xs text-ink-muted">
                    {item.reason}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function BackendProjectDetailPage() {
  const { projectId } = Route.useParams();
  const config = useAppConfig();
  const { isAuthenticated, projectsService } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState(false);
  const [draftRequest, setDraftRequest] = useState("");
  const [draftType, setDraftType] = useState("");
  const [draftPageCount, setDraftPageCount] = useState("");
  const [draftDeadline, setDraftDeadline] = useState("");
  const [draftComplexity, setDraftComplexity] = useState("");
  const [draftFeatures, setDraftFeatures] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const projectQuery = useQuery({
    queryKey: ["api-project", projectId],
    enabled: config.dataMode === "api" && isAuthenticated && Boolean(projectsService),
    queryFn: () => projectsService!.getProject(projectId),
  });

  const analysisQuery = useQuery({
    queryKey: ["api-project-analysis", projectId],
    enabled:
      config.dataMode === "api" &&
      isAuthenticated &&
      Boolean(projectsService) &&
      Boolean(projectQuery.data),
    queryFn: async () => {
      try {
        return await projectsService!.getProjectAnalysis(projectId);
      } catch (err) {
        // A project in NEW status legitimately has no persisted analysis yet (404).
        if (err instanceof HttpServiceError && err.status === 404) {
          return null;
        }
        throw err;
      }
    },
  });

  useEffect(() => {
    const p = projectQuery.data;
    if (!p) return;
    setDraftRequest(p.clientRequest);
    setDraftType(p.projectType ?? "");
    setDraftPageCount(p.pageCount !== null ? String(p.pageCount) : "");
    setDraftDeadline(p.deadline ?? "");
    setDraftComplexity(p.complexity ?? "");
    setDraftFeatures(p.features.join(", "));
  }, [projectQuery.data]);

  const analyzeMutation = useMutation({
    mutationFn: () => projectsService!.analyzeProject(projectId),
    onSuccess: async (result) => {
      setActionError(null);
      setActionNotice(
        result.analysisSource === "AI_ASSISTED"
          ? "Analysis completed (AI-assisted)."
          : "Analysis completed (deterministic rule-based engine).",
      );
      queryClient.setQueryData(["api-project-analysis", projectId], result);
      await queryClient.invalidateQueries({ queryKey: ["api-project", projectId] });
      await queryClient.invalidateQueries({ queryKey: ["api-projects"] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(
        err instanceof Error ? err.message : "Could not analyze project.",
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      const parsedPages =
        draftPageCount.trim() === "" ? null : Number(draftPageCount);
      if (parsedPages !== null && (!Number.isInteger(parsedPages) || parsedPages < 0)) {
        throw new Error("Page count must be a non-negative integer.");
      }
      const features = draftFeatures
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      return projectsService!.updateProject(projectId, {
        clientRequest: draftRequest,
        projectType: draftType.trim() || null,
        pageCount: parsedPages,
        deadline: draftDeadline.trim() || null,
        complexity: draftComplexity.trim() || null,
        features,
      });
    },
    onSuccess: async (updated) => {
      setActionError(null);
      setActionNotice("Project updated successfully.");
      setEditing(false);
      queryClient.setQueryData(["api-project", projectId], updated);
      await queryClient.invalidateQueries({ queryKey: ["api-projects"] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(
        err instanceof Error ? err.message : "Could not update project.",
      );
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: ProjectStatus) =>
      projectsService!.updateProjectStatus(projectId, status),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionNotice(`Status updated to ${updated.status}.`);
      queryClient.setQueryData(["api-project", projectId], updated);
      await queryClient.invalidateQueries({ queryKey: ["api-projects"] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(
        err instanceof Error ? err.message : "Could not update status.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => projectsService!.deleteProject(projectId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["api-projects"] });
      await navigate({ to: "/" });
    },
    onError: (err) => {
      setConfirmDelete(false);
      setActionError(
        err instanceof Error ? err.message : "Could not delete project.",
      );
    },
  });

  if (config.dataMode === "mock") {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-12">
        <p className="text-sm text-ink-muted">
          Backend project pages are only available in API mode.{" "}
          <Link to="/" className="font-medium text-link underline">
            Return to dashboard
          </Link>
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
          Please sign in to view this project.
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

  if (projectQuery.isPending) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <LoadingState message="Loading project from API..." />
      </main>
    );
  }

  if (projectQuery.isError) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ErrorState
          title="Could not load project"
          error={projectQuery.error}
          onRetry={() => void projectQuery.refetch()}
          backTo="/"
          backLabel="Back to projects"
        />
      </main>
    );
  }

  const project = projectQuery.data;
  if (!project) return null;

  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[project.status] ?? [];
  const persistedAnalysis = analysisQuery.data;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to projects
      </Link>

      <header className="mb-8 flex flex-col justify-between gap-4 border-b border-rule pb-6 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-rule-strong bg-surface-sunken px-2.5 py-0.5 text-xs font-medium text-ink">
              {project.status}
            </span>
            {project.projectType && (
              <span className="rounded-full border border-rule bg-surface-raised px-2.5 py-0.5 text-xs text-ink-muted">
                {project.projectType}
              </span>
            )}
            {project.complexity && (
              <span className="rounded-full border border-rule bg-surface-raised px-2.5 py-0.5 text-xs text-ink-muted">
                Complexity: {project.complexity}
              </span>
            )}
          </div>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink">
            Project details
          </h1>
          <p className="mt-1.5 text-xs text-ink-muted">
            ID: <span className="font-mono">{project.id}</span> · Updated{" "}
            {formatDateTime(project.updatedAt)} · v{project.version}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={analyzeMutation.isPending}
            onClick={() => analyzeMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {analyzeMutation.isPending
              ? "Analyzing..."
              : persistedAnalysis
                ? "Re-analyze"
                : "Analyze project"}
          </button>

          {!editing && (
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setEditing(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              Edit
            </button>
          )}

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-surface-raised px-3 py-2 text-sm font-medium text-status-missing hover:bg-status-missing-surface"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
                className="rounded-lg bg-status-missing px-3 py-2 text-xs font-medium text-surface-raised hover:opacity-90 disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Deleting..." : "Confirm delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-rule bg-surface px-2.5 py-2 text-xs text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </header>

      {actionNotice && (
        <p
          role="status"
          className="mb-6 flex items-center gap-2 rounded-lg border border-status-confirmed/35 bg-status-confirmed-surface px-4 py-2.5 text-sm font-medium text-status-confirmed"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {actionNotice}
        </p>
      )}

      {actionError && (
        <p
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-lg border border-status-missing/35 bg-status-missing-surface px-4 py-2.5 text-sm text-status-missing"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {actionError}
        </p>
      )}

      {allowedTransitions.length > 0 && (
        <section className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-rule bg-surface-raised px-4 py-3 text-sm">
          <span className="font-medium text-ink-muted">Transition status:</span>
          {allowedTransitions.map((nextStatus) => (
            <button
              key={nextStatus}
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate(nextStatus)}
              className="rounded-full border border-rule-strong bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
            >
              → {nextStatus}
            </button>
          ))}
        </section>
      )}

      <section className="mb-8 rounded-xl border border-rule bg-surface-raised p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-semibold text-ink">
          Original client request
        </h2>

        {editing ? (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="edit-client-req"
                className="mb-1 block text-xs font-medium text-ink"
              >
                Client request description
              </label>
              <textarea
                id="edit-client-req"
                rows={6}
                value={draftRequest}
                onChange={(event) => setDraftRequest(event.target.value)}
                className="w-full resize-y rounded-lg border border-rule-strong bg-surface p-3 font-mono text-sm leading-relaxed text-ink outline-none focus:border-ink"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="edit-type"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Project type
                </label>
                <input
                  id="edit-type"
                  value={draftType}
                  onChange={(event) => setDraftType(event.target.value)}
                  className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-pages"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Page count
                </label>
                <input
                  id="edit-pages"
                  type="number"
                  min={0}
                  value={draftPageCount}
                  onChange={(event) => setDraftPageCount(event.target.value)}
                  className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-deadline"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Deadline
                </label>
                <input
                  id="edit-deadline"
                  value={draftDeadline}
                  onChange={(event) => setDraftDeadline(event.target.value)}
                  className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-complexity"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Complexity
                </label>
                <input
                  id="edit-complexity"
                  value={draftComplexity}
                  onChange={(event) => setDraftComplexity(event.target.value)}
                  className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="edit-features"
                className="mb-1 block text-xs font-medium text-ink"
              >
                Features (comma-separated)
              </label>
              <input
                id="edit-features"
                value={draftFeatures}
                onChange={(event) => setDraftFeatures(event.target.value)}
                placeholder="LOGIN, CONTACT_FORM, RESPONSIVE"
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-rule-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </button>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate()}
                className="inline-flex items-center gap-1 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {updateMutation.isPending ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="whitespace-pre-wrap break-words rounded-r-md border-l-2 border-quote-rule bg-quote p-4 font-mono text-sm leading-7 text-quote-foreground">
              {project.clientRequest}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-lg border border-rule bg-surface p-3">
                <dt className="text-xs text-ink-muted">Type</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {project.projectType ?? "—"}
                </dd>
              </div>
              <div className="rounded-lg border border-rule bg-surface p-3">
                <dt className="text-xs text-ink-muted">Pages</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {project.pageCount ?? "—"}
                </dd>
              </div>
              <div className="rounded-lg border border-rule bg-surface p-3">
                <dt className="text-xs text-ink-muted">Deadline</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {project.deadline ?? "—"}
                </dd>
              </div>
              <div className="rounded-lg border border-rule bg-surface p-3">
                <dt className="text-xs text-ink-muted">Complexity</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {project.complexity ?? "—"}
                </dd>
              </div>
            </dl>
            {project.features.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {project.features.map((feature) => (
                  <span
                    key={feature}
                    className="rounded-full border border-rule bg-surface-sunken px-2.5 py-0.5 font-mono text-xs text-ink"
                  >
                    {feature}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-ink">Analysis results</h2>
          {persistedAnalysis && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span className="rounded-full border border-rule-strong bg-surface-raised px-2.5 py-0.5 font-mono text-ink">
                {persistedAnalysis.analysisSource === "AI_ASSISTED"
                  ? "AI-assisted"
                  : "Rule-based"}
              </span>
              <span>
                Analyzed {formatDateTime(persistedAnalysis.analyzedAt)}
              </span>
            </div>
          )}
        </div>

        {analysisQuery.isPending && (
          <LoadingState message="Checking for persisted analysis..." />
        )}

        {analysisQuery.isError && (
          <ErrorState
            title="Could not load analysis"
            error={analysisQuery.error}
            onRetry={() => void analysisQuery.refetch()}
          />
        )}

        {!analysisQuery.isPending && !analysisQuery.isError && !persistedAnalysis && (
          <div className="rounded-xl border border-dashed border-rule-strong bg-surface-raised p-10 text-center">
            <HelpCircle
              className="mx-auto mb-3 h-7 w-7 text-ink-muted"
              aria-hidden="true"
            />
            <h3 className="text-base font-semibold text-ink">
              Not analyzed yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
              Click <strong>Analyze project</strong> to run ScopeTrace&apos;s
              backend analyzer and persist structured requirements, gaps, and
              clarification questions.
            </p>
          </div>
        )}

        {persistedAnalysis && (
          <div className="space-y-4">
            <AnalysisSection
              title="Confirmed requirements"
              items={persistedAnalysis.analysis.confirmedRequirements}
              tone="confirmed"
            />
            <AnalysisSection
              title="Functional requirements"
              items={persistedAnalysis.analysis.functionalRequirements}
            />
            <AnalysisSection
              title="Non-functional requirements"
              items={persistedAnalysis.analysis.nonFunctionalRequirements}
            />
            <AnalysisSection
              title="Missing information"
              items={persistedAnalysis.analysis.missingInformation}
              tone="missing"
            />
            <AnalysisSection
              title="Clarification questions"
              items={persistedAnalysis.analysis.clarificationQuestions}
              tone="unclear"
            />
            <AnalysisSection
              title="Contradictory requirements"
              items={persistedAnalysis.analysis.contradictoryRequirements}
              tone="missing"
            />
            <AnalysisSection
              title="Assumptions"
              items={persistedAnalysis.analysis.assumptions}
              tone="unclear"
            />
            <AnalysisSection
              title="Complexity reasons"
              items={persistedAnalysis.analysis.complexityReasons}
            />
            <AnalysisSection
              title="Technical constraints"
              items={persistedAnalysis.analysis.technicalConstraints}
            />
            <AnalysisSection
              title="Third-party integrations"
              items={persistedAnalysis.analysis.thirdPartyIntegrations}
            />
            <TechRecommendationsBlock analysis={persistedAnalysis.analysis} />
          </div>
        )}
      </section>
    </main>
  );
}
