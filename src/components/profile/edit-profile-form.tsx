"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import type { Profile } from "@/types";

const EXPERIENCES = [
  ["starting", "I'm just getting started"],
  ["occasional", "I run occasionally"],
  ["regular", "I run regularly"],
  ["race_training", "I'm training for a race"],
] as const;

const REASONS = [
  ["meet_people", "Meet new people"],
  ["get_into_running", "Get into running"],
  ["improve_fitness", "Improve my fitness"],
  ["train_for_event", "Train for an event"],
  ["community", "Be part of a community"],
] as const;

const GOALS = [
  ["first_5k", "Complete my first 5K"],
  ["10k", "Run a 10K"],
  ["half_marathon", "Complete a half marathon"],
  ["marathon", "Complete a marathon"],
  ["consistency", "Build consistency"],
  ["enjoy_running", "Just enjoy running"],
] as const;

interface EditProfileFormProps {
  profile: Profile;
  onDone: () => void;
}

export function EditProfileForm({ profile, onDone }: EditProfileFormProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState(profile.firstName ?? profile.displayName.split(" ")[0] ?? "");
  const [lastName, setLastName] = useState(profile.lastName ?? profile.displayName.split(" ").slice(1).join(" "));
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [interests, setInterests] = useState(profile.runningInterests.join(", "));
  const [experience, setExperience] = useState(profile.runningExperience ?? "");
  const [reasons, setReasons] = useState(profile.runningReasons ?? []);
  const [goals, setGoals] = useState(profile.runningGoals ?? []);
  const [avatar, setAvatar] = useState<File | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const cleanFirstName = firstName.trim();
      const cleanLastName = lastName.trim();
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: cleanFirstName,
          lastName: cleanLastName,
          displayName: `${cleanFirstName} ${cleanLastName}`.trim(),
          username: username.trim(),
          bio: bio.trim(),
          location: location.trim(),
          runningInterests: interests.split(",").map((item) => item.trim()).filter(Boolean),
          runningExperience: experience || null,
          runningReasons: reasons,
          runningGoals: goals,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not save your profile.");
        return;
      }

      if (avatar) {
        const formData = new FormData();
        formData.set("avatar", avatar);
        const avatarResponse = await fetch("/api/profile/avatar", { method: "POST", body: formData });
        const avatarResult = (await avatarResponse.json()) as { error?: string };
        if (!avatarResponse.ok) {
          setError(`Your profile details were saved, but ${avatarResult.error ?? "the picture could not be uploaded."}`);
          return;
        }
      }
      router.refresh();
      onDone();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <p role="alert" className="border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" htmlFor="edit-first-name">
          <Input id="edit-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} maxLength={80} required />
        </Field>
        <Field label="Last name" htmlFor="edit-last-name">
          <Input id="edit-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} maxLength={80} required />
        </Field>
      </div>
      <Field label="Username" htmlFor="edit-username">
        <Input id="edit-username" value={username} onChange={(event) => setUsername(event.target.value)} required minLength={3} maxLength={32} />
      </Field>
      <Field label="Profile picture (optional)" htmlFor="edit-avatar" hint="JPEG, PNG, WebP or AVIF; up to 5 MB.">
        <Input
          id="edit-avatar"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={(event) => setAvatar(event.target.files?.[0] ?? null)}
        />
      </Field>
      <Field label="Location" htmlFor="edit-location">
        <Input id="edit-location" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. Hackney, London" maxLength={100} />
      </Field>
      <Field label="Bio" htmlFor="edit-bio">
        <Textarea id="edit-bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={4} maxLength={240} />
      </Field>
      <Field label="Running interests" htmlFor="edit-interests" hint="Comma separated, up to eight.">
        <Input id="edit-interests" value={interests} onChange={(event) => setInterests(event.target.value)} />
      </Field>
      <Field label="Running experience" htmlFor="edit-experience">
        <Select id="edit-experience" value={experience} onChange={(event) => setExperience(event.target.value)}>
          <option value="">Prefer not to say</option>
          {EXPERIENCES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </Field>
      <CheckboxGroup title="What brings you to WAGMI?" options={REASONS} selected={reasons} onChange={setReasons} />
      <CheckboxGroup title="What are you working towards?" options={GOALS} selected={goals} onChange={setGoals} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function CheckboxGroup({
  title,
  options,
  selected,
  onChange,
}: {
  title: string;
  options: ReadonlyArray<readonly [string, string]>;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 font-kicker text-[11px] font-bold uppercase tracking-[0.18em] text-foreground/60">{title}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-3 border border-foreground/10 px-3 py-2 text-sm text-foreground/75">
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={() => onChange(toggleValue(selected, value))}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function toggleValue(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}
