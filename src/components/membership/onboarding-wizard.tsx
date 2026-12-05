"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import type { Profile } from "@/types";

const EXPERIENCE_OPTIONS = [
  ["starting", "I'm just getting started"],
  ["occasional", "I run occasionally"],
  ["regular", "I run regularly"],
  ["race_training", "I'm training for a race"],
] as const;

const REASON_OPTIONS = [
  ["meet_people", "Meet new people"],
  ["get_into_running", "Get into running"],
  ["improve_fitness", "Improve my fitness"],
  ["train_for_event", "Train for an event"],
  ["community", "Be part of a community"],
] as const;

const GOAL_OPTIONS = [
  ["first_5k", "Complete my first 5K"],
  ["10k", "Run a 10K"],
  ["half_marathon", "Complete a half marathon"],
  ["marathon", "Complete a marathon"],
  ["consistency", "Build consistency"],
  ["enjoy_running", "Just enjoy running"],
] as const;

export function OnboardingWizard({
  profile,
  redirectTo = "/dashboard",
}: {
  profile: Profile;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [firstName, setFirstName] = useState(profile.firstName ?? profile.displayName.split(" ")[0] ?? "");
  const [lastName, setLastName] = useState(profile.lastName ?? profile.displayName.split(" ").slice(1).join(" "));
  const [experience, setExperience] = useState(profile.runningExperience ?? "");
  const [reasons, setReasons] = useState(profile.runningReasons ?? []);
  const [goals, setGoals] = useState(profile.runningGoals ?? []);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleValue(values: string[], value: string): string[] {
    return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
  }

  async function finishOnboarding(skipQuestions = false) {
    setBusy(true);
    setError(null);
    try {
      const cleanFirstName = firstName.trim();
      const cleanLastName = lastName.trim();
      const profileResponse = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: cleanFirstName,
          lastName: cleanLastName,
          displayName: `${cleanFirstName} ${cleanLastName}`.trim(),
          runningExperience: skipQuestions ? null : experience || null,
          runningReasons: skipQuestions ? [] : reasons,
          runningGoals: skipQuestions ? [] : goals,
        }),
      });
      const profileResult = (await profileResponse.json()) as { error?: string };
      if (!profileResponse.ok) throw new Error(profileResult.error ?? "Could not save your profile.");

      if (avatar) {
        const formData = new FormData();
        formData.set("avatar", avatar);
        const avatarResponse = await fetch("/api/profile/avatar", { method: "POST", body: formData });
        const avatarResult = (await avatarResponse.json()) as { error?: string };
        if (!avatarResponse.ok) throw new Error(avatarResult.error ?? "Could not upload your profile picture.");
      }

      const completeResponse = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingComplete: true }),
      });
      const completeResult = (await completeResponse.json()) as { error?: string };
      if (!completeResponse.ok) throw new Error(completeResult.error ?? "Could not finish setting up your profile.");
      setStep(4);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  const progress = step === 4 ? 100 : (step / 4) * 100;

  return (
    <main className="min-h-[75vh] bg-background text-foreground">
      <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
        <div className="flex items-center justify-between gap-5">
          <p className="kicker kicker--beige">WAGMI / Member welcome</p>
          <span className="font-kicker text-[10px] uppercase tracking-[0.15em] text-muted" aria-live="polite">
            {step < 4 ? `${step} / 3` : "You’re in"}
          </span>
        </div>
        <div
          className="mt-5 h-1 w-full overflow-hidden bg-foreground/10"
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="h-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
        </div>

        <div key={step} className="onboarding-enter min-h-[520px] py-12 sm:py-16">
          {step === 1 && (
            <section aria-labelledby="welcome-title">
              <p className="kicker kicker--muted">A good thing starts here</p>
              <h1 id="welcome-title" className="mt-6 max-w-3xl font-display text-[clamp(48px,10vw,104px)] leading-[0.84]">
                YOU&apos;RE PART OF SOMETHING.
              </h1>
              <p className="mt-8 max-w-xl text-xl leading-8 text-muted">
                We&apos;re All Gonna Make It. Slowly. Together.
              </p>
              <p className="mt-4 max-w-xl text-base leading-7 text-muted">
                WAGMI is a running community built around showing up for one another. Let&apos;s make your space here feel like yours.
              </p>
              <Button className="mt-10" onClick={() => setStep(2)}>Continue</Button>
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="profile-title">
              <p className="kicker kicker--muted">01 / Your profile</p>
              <h1 id="profile-title" className="mt-5 font-display text-5xl leading-[0.9] sm:text-7xl">First, your name.</h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-muted">The details you share stay on your member profile.</p>
              <div className="mt-10 grid max-w-2xl gap-5 sm:grid-cols-2">
                <Field label="First name" htmlFor="onboarding-first-name">
                  <Input id="onboarding-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" maxLength={80} required />
                </Field>
                <Field label="Last name" htmlFor="onboarding-last-name">
                  <Input id="onboarding-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" maxLength={80} required />
                </Field>
              </div>
              <div className="mt-6 max-w-2xl">
                <Field label="Profile picture (optional)" htmlFor="onboarding-avatar" hint="JPEG, PNG, WebP or AVIF; up to 5 MB.">
                  <Input
                    id="onboarding-avatar"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(event) => setAvatar(event.target.files?.[0] ?? null)}
                  />
                </Field>
              </div>
              <div className="mt-10 flex flex-wrap gap-3">
                <Button onClick={() => setStep(3)} disabled={!firstName.trim() || !lastName.trim()}>Continue</Button>
                <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section aria-labelledby="journey-title">
              <p className="kicker kicker--muted">02 / Your running journey</p>
              <h1 id="journey-title" className="mt-5 font-display text-5xl leading-[0.9] sm:text-7xl">What brings you here?</h1>
              <p className="mt-4 text-sm leading-6 text-muted">These questions are optional. You can skip them or change your answers later.</p>

              <fieldset className="mt-9">
                <legend className="font-display text-xl">How would you describe your running experience?</legend>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {EXPERIENCE_OPTIONS.map(([value, label]) => (
                    <ChoiceButton key={value} selected={experience === value} onClick={() => setExperience(experience === value ? "" : value)}>{label}</ChoiceButton>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-8">
                <legend className="font-display text-xl">What&apos;s bringing you to WAGMI?</legend>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {REASON_OPTIONS.map(([value, label]) => (
                    <ChoiceButton key={value} selected={reasons.includes(value)} onClick={() => setReasons(toggleValue(reasons, value))}>{label}</ChoiceButton>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-8">
                <legend className="font-display text-xl">What are you working towards?</legend>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {GOAL_OPTIONS.map(([value, label]) => (
                    <ChoiceButton key={value} selected={goals.includes(value)} onClick={() => setGoals(toggleValue(goals, value))}>{label}</ChoiceButton>
                  ))}
                </div>
              </fieldset>
              <div className="mt-10 flex flex-wrap gap-3">
                <Button onClick={() => finishOnboarding()} disabled={busy}>{busy ? "Saving…" : "Continue"}</Button>
                <Button variant="secondary" onClick={() => finishOnboarding(true)} disabled={busy}>{busy ? "Saving…" : "Skip questions"}</Button>
                <Button variant="ghost" onClick={() => setStep(2)} disabled={busy}>Back</Button>
              </div>
            </section>
          )}

          {step === 4 && (
            <section aria-labelledby="finished-title" className="flex min-h-[440px] flex-col justify-center">
              <p className="kicker kicker--beige">WAGMI / Together</p>
              <h1 id="finished-title" className="mt-6 max-w-3xl font-display text-[clamp(52px,10vw,108px)] leading-[0.84]">
                WELCOME TO WAGMI.
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-8 text-muted">
                Explore community runs, meet the crew, and apply for a race programme when applications are available. Your next step is yours to choose.
              </p>
              <Button className="mt-10 self-start" onClick={() => { router.push(redirectTo); router.refresh(); }}>
                Go to your dashboard
              </Button>
            </section>
          )}

          {error && (
            <p role="alert" className="mt-6 max-w-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function ChoiceButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-12 border px-4 py-3 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
        selected ? "border-accent bg-accent/15 text-foreground" : "border-foreground/15 text-foreground/70 hover:border-accent/60"
      }`}
    >
      {children}
    </button>
  );
}
