"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/form";
import type { ApplicationQuestion, MemberApplication } from "@/lib/services/membership";

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Not approved",
  withdrawn: "Withdrawn",
};

export function ProgrammeApplicationForm({
  programmeId,
  programmeTitle,
  questions,
  application,
  applicationMode,
  invitation,
}: {
  programmeId: string;
  programmeTitle: string;
  questions: ApplicationQuestion[];
  application: MemberApplication | null;
  applicationMode: "closed" | "open" | "invite_only";
  invitation: "pending" | "accepted" | null;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(application?.answers ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canWithdraw = ["draft", "submitted", "under_review", "approved"].includes(application?.status ?? "");
  const isLocked = Boolean(application && application.status !== "draft");
  const canStart = applicationMode !== "closed" && (applicationMode !== "invite_only" || Boolean(invitation));

  async function save(submit: boolean) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/membership/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programmeId,
          applicationId: application?.id,
          answers,
          submit,
        }),
      });
      const result = (await response.json()) as { error?: string; notificationStatus?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not save your application.");
        return;
      }
      setNotice(
        submit
          ? result.notificationStatus === "sent"
            ? "Your application is submitted. A confirmation email is on its way."
            : result.notificationStatus === "failed"
              ? "Your application is submitted, but we couldn’t send the confirmation email. You can still check its status on your dashboard."
              : "Your application is submitted. You can check its status on your dashboard."
          : "Your draft has been saved.",
      );
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!application) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/membership/applications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: application.id }),
      });
      const result = (await response.json()) as { error?: string; notificationStatus?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not withdraw your application.");
        return;
      }
      setNotice(
        result.notificationStatus === "failed"
          ? "Your application has been withdrawn, but we couldn’t send the confirmation email."
          : "Your application has been withdrawn.",
      );
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (application && application.status !== "draft") {
    return (
      <section className="border-y border-line py-8" aria-labelledby="application-status-title">
        <p className="kicker kicker--muted">Your application</p>
        <h2 id="application-status-title" className="mt-3 font-display text-3xl">{STATUS_LABELS[application.status] ?? application.status}</h2>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
          {application.status === "approved"
            ? "Your application was approved. Programme access is managed separately by WAGMI administrators."
            : "You can return to your dashboard to follow its status."}
        </p>
        {application.memberFeedback ? (
          <div className="mt-5 border-l-2 border-accent pl-4">
            <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Message from WAGMI</p>
            <p className="mt-2 whitespace-pre-line text-sm leading-6">{application.memberFeedback}</p>
          </div>
        ) : null}
        {canWithdraw ? (
          <Button className="mt-6" variant="secondary" onClick={withdraw} disabled={busy}>
            {busy ? "Updating…" : "Withdraw application"}
          </Button>
        ) : null}
        {notice ? <p role="status" className="mt-4 text-sm text-accent">{notice}</p> : null}
        {error ? <p role="alert" className="mt-4 text-sm text-danger">{error}</p> : null}
      </section>
    );
  }

  if (!canStart && !application) {
    return (
      <section className="border-y border-line py-8">
        <p className="kicker kicker--muted">Applications</p>
        <h2 className="mt-3 font-display text-3xl">
          {applicationMode === "closed" ? "Applications are currently closed." : "An invitation is needed to apply."}
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
          {applicationMode === "closed"
            ? "WAGMI administrators will share an update if applications open."
            : "This programme is invitation-only. WAGMI will contact you directly if you are invited."}
        </p>
      </section>
    );
  }

  return (
    <section className="border-y border-line py-8" aria-labelledby="application-title">
      <p className="kicker kicker--muted">{application ? "Your saved application" : "Programme application"}</p>
      <h2 id="application-title" className="mt-3 font-display text-3xl">
        {application ? "Pick up where you left off." : `Apply for ${programmeTitle}.`}
      </h2>
      <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
        Your answers are private to you and the WAGMI programme review team. Save a draft and return any time before submitting.
      </p>
      <div className="mt-8 max-w-2xl space-y-6">
        {questions.map((question, index) => (
          <Field key={question.key} label={`${String(index + 1).padStart(2, "0")} / ${question.label}`} htmlFor={`application-${question.key}`}>
            {question.type === "select" ? (
              <Select
                id={`application-${question.key}`}
                value={answers[question.key] ?? ""}
                onChange={(event) => setAnswers((current) => ({ ...current, [question.key]: event.target.value }))}
                required={question.required}
                disabled={isLocked}
              >
                <option value="">Choose an option</option>
                {(question.options ?? []).map((option) => (
                  <option key={option} value={option}>{option.replaceAll("_", " ")}</option>
                ))}
              </Select>
            ) : (
              <Textarea
                id={`application-${question.key}`}
                value={answers[question.key] ?? ""}
                maxLength={4000}
                rows={4}
                required={question.required}
                disabled={isLocked}
                onChange={(event) => setAnswers((current) => ({ ...current, [question.key]: event.target.value }))}
              />
            )}
          </Field>
        ))}
      </div>
      {!isLocked ? (
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={() => save(false)} disabled={busy}>{busy ? "Saving…" : "Save draft"}</Button>
          <Button variant="secondary" onClick={() => save(true)} disabled={busy}>{busy ? "Submitting…" : "Submit application"}</Button>
        </div>
      ) : null}
      {notice ? <p role="status" className="mt-5 text-sm text-accent">{notice}</p> : null}
      {error ? <p role="alert" className="mt-5 text-sm text-danger">{error}</p> : null}
    </section>
  );
}
