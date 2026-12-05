"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";

type LoginMode = "password" | "email";

export function LoginForm({
  initialError,
  redirectTo = "/dashboard",
}: {
  initialError?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>("password");
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not sign in.");
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendEmailLink() {
    setBusy(true);
    setError(null);
    setNotice(null);
    setCode("");
    try {
      const res = await fetch("/api/auth/email-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next: redirectTo }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not send a sign-in email.");
        return;
      }
      setCodeSent(true);
      setNotice(data.message ?? "Check your email for a sign-in link or code.");
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!codeSent) {
      await sendEmailLink();
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "The sign-in code could not be verified.");
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-foreground">
          {notice}
        </p>
      )}
      <div className="grid grid-cols-2 rounded-full bg-surface-2 p-1" role="group" aria-label="Sign-in method">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setError(null);
            setNotice(null);
          }}
          aria-pressed={mode === "password"}
          className={`rounded-full px-3 py-2 text-sm font-semibold transition ${mode === "password" ? "bg-background text-foreground shadow-sm" : "text-foreground/55 hover:text-foreground"}`}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("email");
            setError(null);
            setNotice(null);
          }}
          aria-pressed={mode === "email"}
          className={`rounded-full px-3 py-2 text-sm font-semibold transition ${mode === "email" ? "bg-background text-foreground shadow-sm" : "text-foreground/55 hover:text-foreground"}`}
        >
          Email link or code
        </button>
      </div>
      {mode === "password" ? (
        <form onSubmit={handlePasswordSubmit} className="space-y-5">
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input id="password" name="password" type="password" placeholder="••••••••" required minLength={8} autoComplete="current-password" />
          </Field>
          <div className="-mt-2 text-right text-sm">
            <Link href="/forgot-password" className="font-semibold text-accent transition hover:text-accent/85">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleEmailSubmit} className="space-y-5">
          <Field label="Email" htmlFor="email-link">
            <Input
              id="email-link"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
              value={email}
              disabled={codeSent}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          {codeSent ? (
            <>
              <button
                type="button"
                className="text-sm font-semibold text-accent transition hover:text-accent/85"
                onClick={() => {
                  setCodeSent(false);
                  setCode("");
                  setError(null);
                  setNotice(null);
                }}
              >
                Use a different email
              </button>
              <Field label="Email code" htmlFor="email-code" hint="Enter the 8-digit code from your email to verify and sign in. You can also use the secure link in the email.">
                <Input
                  id="email-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter your code"
                  maxLength={8}
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                />
              </Field>
            </>
          ) : (
            <p className="text-sm leading-6 text-foreground/55">
              We’ll email an 8-digit sign-in code and a secure link. Enter the code here to verify and sign in, or use the link in your email.
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? (codeSent ? "Checking code…" : "Sending email…") : codeSent ? "Verify code" : "Send me a sign-in code"}
          </Button>
          {codeSent ? (
            <Button type="button" variant="secondary" className="w-full" disabled={busy} onClick={sendEmailLink}>
              Send another email
            </Button>
          ) : null}
        </form>
      )}
    </div>
  );
}
