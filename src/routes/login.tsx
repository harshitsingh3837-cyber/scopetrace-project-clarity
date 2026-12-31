import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LogIn } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { useAppConfig } from "@/lib/config/app-config-context";
import { HttpServiceError } from "@/lib/services/http-service";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const config = useAppConfig();
  const { login, authNotice, clearAuthNotice } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (config.dataMode === "mock") {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-14">
        <div className="rounded-xl border border-rule bg-surface-raised p-6 text-center">
          <h1 className="font-display text-2xl font-semibold text-ink">
            Mock mode active
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in is only required when running with{" "}
            <code className="font-mono text-xs">VITE_DATA_MODE=api</code>.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised"
          >
            Go to dashboard
          </Link>
        </div>
      </main>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearAuthNotice();

    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await login({ email, password });
      await navigate({ to: "/" });
    } catch (err) {
      if (err instanceof HttpServiceError) {
        setError(err.message);
      } else {
        setError(
          err instanceof Error ? err.message : "Could not sign in. Try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-xl border border-rule bg-surface-raised p-6 sm:p-8">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          ScopeTrace Account
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          Sign in
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Connect to your ScopeTrace workspace on{" "}
          <span className="font-mono text-xs">
            {new URL(config.apiBaseUrl).host}
          </span>
          .
        </p>

        {authNotice && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-status-unclear/40 bg-status-unclear-surface px-3.5 py-2.5 text-sm text-status-unclear"
          >
            {authNotice}
          </p>
        )}

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-status-missing/35 bg-status-missing-surface px-3.5 py-2.5 text-sm text-status-missing"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-4 text-xs leading-relaxed text-ink-muted">
          Note: the staging backend runs on Render&apos;s free tier and may take
          1–2 minutes to wake up after inactivity.
        </p>

        <p className="mt-6 border-t border-rule pt-4 text-center text-sm text-ink-muted">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="font-medium text-link hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
