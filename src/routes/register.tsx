import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { useAppConfig } from "@/lib/config/app-config-context";
import { HttpServiceError } from "@/lib/services/http-service";

export const Route = createFileRoute("/register")({
  component: RegisterPage,
});

function RegisterPage() {
  const config = useAppConfig();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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
            Registration is only required when running with{" "}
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

    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError("Password must be between 8 and 72 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await register({ email, password });
      await navigate({ to: "/" });
    } catch (err) {
      if (err instanceof HttpServiceError) {
        setError(err.message);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Could not create account. Try again.",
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
          Create account
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Register to save and analyze projects with the ScopeTrace API.
        </p>

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Email
            </label>
            <input
              id="register-email"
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
              htmlFor="register-password"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
            />
            <p className="mt-1 text-xs text-ink-muted">
              Must be 8–72 characters.
            </p>
          </div>

          <div>
            <label
              htmlFor="register-confirm"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Confirm password
            </label>
            <input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Repeat your password"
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
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 border-t border-rule pt-4 text-center text-sm text-ink-muted">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-link hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
