"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";

export function ForgotPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email") }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not request a password reset.");
        return;
      }
      setNotice(data.message ?? "Check your email for a password reset link.");
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p role="status" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-foreground">{notice}</p> : null}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" placeholder="you@example.com" required autoComplete="email" />
      </Field>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Sending email…" : "Send password reset link"}
      </Button>
      <p className="text-center text-sm text-foreground/55">
        Remember your password?{" "}
        <Link href="/login" className="font-semibold text-accent hover:text-accent/85">Sign in</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmation = String(form.get("confirmation") ?? "");
    if (password !== confirmation) {
      setError("The passwords do not match.");
      setBusy(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not update your password.");
        return;
      }
      setUpdated(true);
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (updated) {
    return (
      <div className="space-y-5">
        <p role="status" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-foreground">
          Your password has been updated.
        </p>
        <Link href="/dashboard" className="inline-flex w-full justify-center rounded-full bg-accent px-6 py-3 text-sm font-bold uppercase tracking-[0.08em] text-accent-ink">
          Continue to WAGMI
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
      <Field label="New password" htmlFor="password" hint="Use at least 8 characters.">
        <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmation">
        <Input id="confirmation" name="confirmation" type="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Updating password…" : "Update password"}
      </Button>
    </form>
  );
}
