import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FolderOpen, LogIn, Plus, Search, UserPlus, X } from "lucide-react";

import {
  EmptyState,
  ErrorState,
  formatShortDate,
  LoadingState,
} from "@/components/scope/state-feedback";
import { useAuth } from "@/lib/auth/auth-context";
import { useAppConfig } from "@/lib/config/app-config-context";
import type { ProjectStatus } from "@/lib/services/backend-schemas";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const config = useAppConfig();
  if (config.dataMode === "api") {
    return <ApiProjectsDashboard />;
  }
  return <MockRequestsDashboard />;
}

function ApiProjectsDashboard() {
  const { isAuthenticated, user, projectsService } = useAuth();
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "">("");

  const {
    data: page,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["api-projects", statusFilter],
    enabled: isAuthenticated && Boolean(projectsService),
    queryFn: () =>
      projectsService!.listProjects({
        status: statusFilter,
        page: 0,
        size: 50,
      }),
  });

  if (!isAuthenticated) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          ScopeTrace Workspace
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Sign in to access your projects
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
          Connected to the live ScopeTrace API. Create an account or sign in to
          submit client requests, run analysis, and manage project lifecycle
          statuses.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised hover:opacity-85"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Sign in
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-lg border border-rule-strong bg-surface-raised px-5 py-2.5 text-sm font-medium text-ink hover:bg-surface-sunken"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Create account
          </Link>
        </div>
      </main>
    );
  }

  const projects = page?.content ?? [];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <header className="mb-10 flex flex-col justify-between gap-6 border-b border-rule pb-8 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            Live Workspace {user ? `· ${user.email}` : ""}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Your projects
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            Submit client descriptions, analyze requirements and gaps, and track
            every project stored in PostgreSQL via the ScopeTrace API.
          </p>
        </div>

        <Link
          to="/projects/new"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New project
        </Link>
      </header>

      <section aria-labelledby="api-projects-heading">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2
              id="api-projects-heading"
              className="text-base font-semibold text-ink"
            >
              All projects
            </h2>
            {!isPending && !isError && (
              <span className="rounded-full border border-rule bg-surface-raised px-3 py-0.5 text-xs font-medium text-ink-muted">
                {page?.totalElements ?? 0}{" "}
                {page?.totalElements === 1 ? "project" : "projects"}
              </span>
            )}
          </div>

          <select
            aria-label="Filter projects by status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as ProjectStatus | "")
            }
            className="rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink sm:w-52"
          >
            <option value="">All statuses</option>
            <option value="NEW">NEW</option>
            <option value="ANALYZING">ANALYZING</option>
            <option value="ANALYZED">ANALYZED</option>
            <option value="APPROVED">APPROVED</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>

        {isPending && <LoadingState message="Loading projects from API..." />}

        {isError && (
          <ErrorState
            title="Could not load projects"
            error={error}
            onRetry={() => void refetch()}
          />
        )}

        {!isPending && !isError && projects.length === 0 && (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" aria-hidden="true" />}
            title="No projects yet"
            description="Create your first project to submit a client description and run analysis."
            action={
              <Link
                to="/projects/new"
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create your first project
              </Link>
            }
          />
        )}

        {!isPending && !isError && projects.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Link
                key={project.id}
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                className="group flex flex-col justify-between rounded-xl border border-rule bg-surface-raised p-5 transition-all hover:border-rule-strong hover:shadow-sm"
              >
                <div className="min-w-0">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full border border-rule bg-surface-sunken px-2.5 py-0.5 text-xs font-medium text-ink">
                      {project.status}
                    </span>
                    {project.projectType && (
                      <span className="text-xs text-ink-muted">
                        {project.projectType}
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-3 text-sm leading-relaxed text-ink group-hover:text-link">
                    {project.clientRequest}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-rule pt-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      Updated
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-ink">
                      {formatShortDate(project.updatedAt)}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 text-sm font-medium text-ink transition-transform group-hover:translate-x-0.5">
                    Open
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

type SortOption = "updated-desc" | "updated-asc" | "title-asc";

function MockRequestsDashboard() {
  const service = useScopeTraceService();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("updated-desc");

  const {
    data: requests,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["requests"],
    queryFn: () => service.listRequests(),
  });

  const filteredRequests = useMemo(() => {
    if (!requests) return [];
    const query = searchQuery.trim().toLowerCase();

    const matched = query
      ? requests.filter(
          (req) =>
            req.title.toLowerCase().includes(query) ||
            req.clientName.toLowerCase().includes(query),
        )
      : [...requests];

    matched.sort((a, b) => {
      if (sortBy === "title-asc") {
        return a.title.localeCompare(b.title);
      }
      const timeA = Date.parse(a.updatedAt) || 0;
      const timeB = Date.parse(b.updatedAt) || 0;
      return sortBy === "updated-asc" ? timeA - timeB : timeB - timeA;
    });

    return matched;
  }, [requests, searchQuery, sortBy]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <header className="mb-10 flex flex-col justify-between gap-6 border-b border-rule pb-8 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            Workspace
          </p>

          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Your requests
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            Turn client conversations into clear, evidence-backed project briefs.
            Review requirements, resolve missing decisions, and keep every detail
            traceable to its original source message.
          </p>
        </div>

        <Link
          to="/requests/new"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New request
        </Link>
      </header>

      <section aria-labelledby="requests-heading">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2 id="requests-heading" className="text-base font-semibold text-ink">
              All requests
            </h2>

            {!isPending && !isError && (
              <span className="rounded-full border border-rule bg-surface-raised px-3 py-0.5 text-xs font-medium text-ink-muted">
                {searchQuery.trim()
                  ? `${filteredRequests.length} of ${requests?.length ?? 0}`
                  : `${requests?.length ?? 0} ${requests?.length === 1 ? "project" : "projects"}`}
              </span>
            )}
          </div>

          {!isPending && !isError && requests && requests.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search projects or clients..."
                  aria-label="Search requests"
                  className="w-full rounded-lg border border-rule-strong bg-surface-raised py-2 pr-8 pl-9 text-sm text-ink outline-none focus:border-ink sm:w-64"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-muted hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortOption)}
                aria-label="Sort requests"
                className="rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              >
                <option value="updated-desc">Newest updated</option>
                <option value="updated-asc">Oldest updated</option>
                <option value="title-asc">Title (A–Z)</option>
              </select>
            </div>
          )}
        </div>

        {isPending && <LoadingState message="Loading your requests..." />}

        {isError && (
          <ErrorState
            title="Could not load requests"
            error={error}
            onRetry={() => void refetch()}
          />
        )}

        {!isPending && !isError && requests?.length === 0 && (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" aria-hidden="true" />}
            title="No requests yet"
            description="Your projects will appear here once you add your first client conversation."
            action={
              <Link
                to="/requests/new"
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create your first request
              </Link>
            }
          />
        )}

        {!isPending &&
          !isError &&
          requests &&
          requests.length > 0 &&
          filteredRequests.length === 0 && (
            <EmptyState
              icon={<Search className="h-5 w-5" aria-hidden="true" />}
              title="No matching requests"
              description={`No projects or clients matched "${searchQuery.trim()}".`}
              action={
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface-raised px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Clear search
                </button>
              }
            />
          )}

        {!isPending && !isError && filteredRequests.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRequests.map((request) => (
              <Link
                key={request.id}
                to="/requests/$requestId"
                params={{ requestId: request.id }}
                className="group flex flex-col justify-between rounded-xl border border-rule bg-surface-raised p-5 transition-all hover:border-rule-strong hover:shadow-sm"
              >
                <div className="min-w-0">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-semibold text-ink group-hover:text-link">
                        {request.title}
                      </h3>
                      <p className="mt-1 truncate text-sm text-ink-muted">
                        {request.clientName}
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full border border-rule bg-surface-sunken px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                      Client request
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-rule pt-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      Updated
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-ink">
                      {formatShortDate(request.updatedAt)}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 text-sm font-medium text-ink transition-transform group-hover:translate-x-0.5">
                    Open
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
