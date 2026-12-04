"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RUNNER_STORY_CATEGORIES, type Programme, type RunnerStory } from "@/types";
import { inputClasses, Select } from "@/components/ui/form";
import type { RefObject } from "react";

type Props = {
  programmes: Programme[];
  stories: RunnerStory[];
  kind: "programmes" | "stories";
};

function lines(value: FormDataEntryValue | null): string[] {
  return typeof value === "string" ? value.split(/\r?\n/).map((part) => part.trim()).filter(Boolean) : [];
}

function FormActions({
  busy,
  status,
  onDelete,
  previewHref,
}: {
  busy: boolean;
  status?: string;
  onDelete?: () => void;
  previewHref?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
      <button type="submit" name="status" value="draft" disabled={busy} className="rounded-full border border-line px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] hover:border-accent disabled:opacity-50">
        Save draft
      </button>
      <button type="submit" name="status" value="published" disabled={busy} className="rounded-full bg-foreground px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-background hover:bg-accent hover:text-accent-ink disabled:opacity-50">
        {status === "published" ? "Update publication" : "Publish"}
      </button>
      {previewHref ? <a href={previewHref} target="_blank" rel="noreferrer" className="font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent underline-offset-4">Preview</a> : null}
      {onDelete ? <button type="button" onClick={onDelete} disabled={busy} className="ml-auto font-kicker text-[10px] uppercase tracking-[0.16em] text-danger underline underline-offset-4 disabled:opacity-50">Delete</button> : null}
    </div>
  );
}

async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/editorial/upload", { method: "POST", body: formData });
  const result = await response.json() as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error || "Image upload failed.");
  return result.url;
}

export function EditorialManager({ programmes, stories, kind }: Props) {
  if (kind === "programmes") return <ProgrammeManager programmes={programmes} />;
  return <StoryManager programmes={programmes} stories={stories} />;
}

function ProgrammeManager({ programmes }: { programmes: Programme[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = programmes.find((programme) => programme.id === selectedId) ?? null;

  return (
    <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
      <aside>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl">Programmes</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Create and preview programme features before publishing.</p>
          </div>
          <button type="button" onClick={() => setSelectedId(null)} className="shrink-0 rounded-full bg-accent px-4 py-2 font-kicker text-[10px] uppercase tracking-[0.14em] text-accent-ink">New</button>
        </div>
        {!programmes.length ? <p className="mt-6 text-sm text-muted">No programmes have been created.</p> : (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {programmes.map((programme) => (
              <li key={programme.id}>
                <button type="button" onClick={() => setSelectedId(programme.id)} className={`w-full py-4 text-left ${selectedId === programme.id ? "text-accent" : "text-foreground"}`}>
                  <span className="flex items-center justify-between gap-3 font-display text-xl">
                    {programme.title}
                    <span className={`font-kicker text-[9px] uppercase tracking-[0.14em] ${programme.status === "published" ? "text-accent" : "text-muted"}`}>{programme.status}</span>
                  </span>
                  <span className="mt-1 block text-xs text-muted">{programme.communityPlaces} community places · {programme.raceDate}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      <ProgrammeEditor key={selected ? `${selected.id}-${selected.updatedAt}` : "new-programme"} programme={selected} onSaved={setSelectedId} />
    </div>
  );
}

function ProgrammeEditor({ programme, onSaved }: { programme: Programme | null; onSaved: (id: string) => void }) {
  const router = useRouter();
  const heroPhotoRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadsInProgress, setUploadsInProgress] = useState(0);
  const [error, setError] = useState("");

  async function handleUpload(file: File | undefined, target: "hero" | "photos") {
    if (!file) return;
    setUploadsInProgress((value) => value + 1);
    setError("");
    try {
      const url = await uploadImage(file);
      if (target === "hero" && heroPhotoRef.current) heroPhotoRef.current.value = url;
      if (target === "photos" && photosRef.current) {
        photosRef.current.value = [...lines(photosRef.current.value), url].join("\n");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Image upload failed.");
    } finally {
      setUploadsInProgress((value) => Math.max(0, value - 1));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploadsInProgress) {
      setError("Wait for image uploads to finish before saving.");
      return;
    }
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const payload = {
      title: data.get("title"),
      slug: data.get("slug"),
      raceName: data.get("raceName"),
      raceDate: data.get("raceDate"),
      communityPlaces: Number(data.get("communityPlaces")),
      introduction: data.get("introduction"),
      purpose: data.get("purpose"),
      objectives: lines(data.get("objectives")),
      raceInformation: data.get("raceInformation"),
      trainingJourney: data.get("trainingJourney"),
      updates: data.get("updates"),
      heroPhotoUrl: heroPhotoRef.current?.value ?? "",
      additionalPhotoUrls: lines(photosRef.current?.value ?? ""),
      videoEmbeds: lines(data.get("videoEmbeds")),
      featured: data.has("featured"),
      status: submitter?.value === "published" ? "published" : "draft",
    };

    try {
      const response = await fetch(programme ? `/api/programmes/${programme.id}` : "/api/programmes", {
        method: programme ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { programme?: Programme; error?: string; fields?: Record<string, string> };
      if (!response.ok || !result.programme) throw new Error(result.fields ? Object.values(result.fields).join(" ") : result.error || "Programme could not be saved.");
      onSaved(result.programme.id);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Programme could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!programme || !window.confirm(`Delete "${programme.title}"? Associated stories will no longer link to it.`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/programmes/${programme.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Programme could not be deleted.");
      onSaved("");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Programme could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form key={programme?.id ?? "new-programme-form"} onSubmit={submit} className="space-y-5 border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
      <h3 className="font-display text-2xl">{programme ? "Edit programme" : "New programme draft"}</h3>
      {error ? <p role="alert" className="border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Programme title" name="title" defaultValue={programme?.title} required />
        <Field label="URL slug" name="slug" defaultValue={programme?.slug} hint="Leave blank to create it from the title." />
        <Field label="Race name" name="raceName" defaultValue={programme?.raceName} required />
        <Field label="Race date" name="raceDate" type="date" defaultValue={programme?.raceDate} required />
        <Field label="Community places" name="communityPlaces" type="number" defaultValue={programme?.communityPlaces ?? 1} required />
      </div>
      <TextField label="Introduction" name="introduction" defaultValue={programme?.introduction} />
      <TextField label="Purpose" name="purpose" defaultValue={programme?.purpose} />
      <TextField label="Objectives (one per line)" name="objectives" defaultValue={programme?.objectives.join("\n")} />
      <TextField label="Race information" name="raceInformation" defaultValue={programme?.raceInformation} />
      <TextField label="Training journey" name="trainingJourney" defaultValue={programme?.trainingJourney} />
      <TextField label="Programme updates" name="updates" defaultValue={programme?.updates} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="programme-hero" className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Hero photo URL</label>
          <input ref={heroPhotoRef} id="programme-hero" name="heroPhotoUrl" defaultValue={programme?.heroPhotoUrl ?? ""} className={inputClasses} />
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => void handleUpload(event.currentTarget.files?.[0], "hero")} className="mt-2 block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-foreground" />
        </div>
        <label className="flex items-center gap-3 self-end pb-3 text-sm text-foreground/80">
          <input type="checkbox" name="featured" defaultChecked={programme?.featured ?? true} className="h-4 w-4 accent-accent" />
          Feature on the homepage
        </label>
      </div>
      <TextField refElement={photosRef} label="Additional photo URLs (one per line)" name="additionalPhotoUrls" defaultValue={programme?.additionalPhotoUrls.join("\n")} />
      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        files.forEach((file) => void handleUpload(file, "photos"));
        event.currentTarget.value = "";
      }} className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-foreground" aria-label="Upload programme gallery photos" />
      {uploadsInProgress ? <p role="status" className="text-xs text-muted">Uploading {uploadsInProgress} image{uploadsInProgress === 1 ? "" : "s"}…</p> : null}
      <TextField label="YouTube embed / Vimeo player URLs (one per line)" name="videoEmbeds" defaultValue={programme?.videoEmbeds.join("\n")} />
      <FormActions busy={busy || uploadsInProgress > 0} status={programme?.status} onDelete={programme ? () => void remove() : undefined} previewHref={programme ? `/programmes/${programme.slug}?preview=1` : undefined} />
      {!programme && !busy ? <p className="text-xs leading-5 text-muted">Drafts can be saved before the full programme story is ready. Keep unconfirmed details clearly marked.</p> : null}
    </form>
  );
}

function StoryManager({ programmes, stories }: { programmes: Programme[]; stories: RunnerStory[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = stories.find((story) => story.id === selectedId) ?? null;

  return (
    <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
      <aside>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl">Runner stories</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Only publish stories and identifiable media with recorded permission.</p>
          </div>
          <button type="button" onClick={() => setSelectedId(null)} className="shrink-0 rounded-full bg-accent px-4 py-2 font-kicker text-[10px] uppercase tracking-[0.14em] text-accent-ink">New</button>
        </div>
        {!stories.length ? <p className="mt-6 border-y border-line py-5 text-sm text-muted">No runner stories yet. Create a draft when a real story is ready to edit.</p> : (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {stories.map((story) => (
              <li key={story.id}>
                <button type="button" onClick={() => setSelectedId(story.id)} className={`w-full py-4 text-left ${selectedId === story.id ? "text-accent" : "text-foreground"}`}>
                  <span className="flex items-center justify-between gap-3 font-display text-xl">
                    {story.title}
                    <span className={`font-kicker text-[9px] uppercase tracking-[0.14em] ${story.status === "published" ? "text-accent" : "text-muted"}`}>{story.status}</span>
                  </span>
                  <span className="mt-1 block text-xs text-muted">{story.runnerName} · {story.category}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 border-l-2 border-accent pl-4 text-xs leading-5 text-muted">
          Record who approved publication, how permission was obtained, and which story and media are covered. Obtain permission from every identifiable person shown.
        </p>
      </aside>
      <StoryEditor
        key={selected ? `${selected.id}-${selected.updatedAt}` : "new-story"}
        programmes={programmes}
        story={selected}
        onSaved={setSelectedId}
      />
    </div>
  );
}

function StoryEditor({
  programmes,
  story,
  onSaved,
}: {
  programmes: Programme[];
  story: RunnerStory | null;
  onSaved: (id: string) => void;
}) {
  const router = useRouter();
  const profilePhotoRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadsInProgress, setUploadsInProgress] = useState(0);
  const [error, setError] = useState("");

  async function handleUpload(file: File | undefined, target: "profile" | "photos") {
    if (!file) return;
    setUploadsInProgress((value) => value + 1);
    setError("");
    try {
      const url = await uploadImage(file);
      if (target === "profile" && profilePhotoRef.current) profilePhotoRef.current.value = url;
      if (target === "photos" && photosRef.current) {
        photosRef.current.value = [...lines(photosRef.current.value), url].join("\n");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Image upload failed.");
    } finally {
      setUploadsInProgress((value) => Math.max(0, value - 1));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploadsInProgress) {
      setError("Wait for image uploads to finish before saving.");
      return;
    }
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const payload = {
      title: data.get("title"),
      slug: data.get("slug"),
      runnerName: data.get("runnerName"),
      category: data.get("category"),
      profilePhotoUrl: profilePhotoRef.current?.value ?? "",
      content: data.get("content"),
      additionalPhotoUrls: lines(photosRef.current?.value ?? ""),
      videoEmbeds: lines(data.get("videoEmbeds")),
      programmeId: data.get("programmeId") || null,
      publicationDate: data.get("publicationDate") || null,
      tags: lines(data.get("tags")),
      consentConfirmed: data.has("consentConfirmed"),
      consentNote: data.get("consentNote"),
      status: submitter?.value === "published" ? "published" : "draft",
    };

    try {
      const response = await fetch(story ? `/api/stories/${story.id}` : "/api/stories", {
        method: story ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { story?: RunnerStory; error?: string; fields?: Record<string, string> };
      if (!response.ok || !result.story) throw new Error(result.fields ? Object.values(result.fields).join(" ") : result.error || "Story could not be saved.");
      onSaved(result.story.id);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Story could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!story || !window.confirm(`Delete "${story.title}"? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/stories/${story.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Story could not be deleted.");
      onSaved("");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Story could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form key={story?.id ?? "new-story-form"} onSubmit={submit} className="space-y-5 border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
      <h3 className="font-display text-2xl">{story ? "Edit runner story" : "New runner story draft"}</h3>
      {error ? <p role="alert" className="border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Story title" name="title" defaultValue={story?.title} required />
        <Field label="URL slug" name="slug" defaultValue={story?.slug} hint="Leave blank to create it from the title." />
        <Field label="Runner name / approved display name" name="runnerName" defaultValue={story?.runnerName} required />
        <div>
          <label htmlFor="story-category" className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Category</label>
          <Select id="story-category" name="category" defaultValue={story?.category ?? RUNNER_STORY_CATEGORIES[0]}>
            {RUNNER_STORY_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </Select>
        </div>
        <div>
          <label htmlFor="story-programme" className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Associated programme</label>
          <Select id="story-programme" name="programmeId" defaultValue={story?.programmeId ?? ""}>
            <option value="">No programme association</option>
            {programmes.map((programme) => <option key={programme.id} value={programme.id}>{programme.title}</option>)}
          </Select>
        </div>
        <Field label="Publication date" name="publicationDate" type="date" defaultValue={story?.publicationDate ?? ""} />
      </div>
      <div>
        <label htmlFor="story-content" className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Story content</label>
        <textarea id="story-content" name="content" defaultValue={story?.content} rows={14} placeholder="Write only material approved by the runner. Separate paragraphs with a blank line." className={`${inputClasses} min-h-64 resize-y`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="story-profile-photo" className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Profile photograph URL</label>
          <input ref={profilePhotoRef} id="story-profile-photo" name="profilePhotoUrl" defaultValue={story?.profilePhotoUrl ?? ""} className={inputClasses} />
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => void handleUpload(event.currentTarget.files?.[0], "profile")} className="mt-2 block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-foreground" />
        </div>
        <TextField label="Tags (one per line)" name="tags" defaultValue={story?.tags.join("\n")} />
      </div>
      <TextField refElement={photosRef} label="Additional photo URLs (one per line)" name="additionalPhotoUrls" defaultValue={story?.additionalPhotoUrls.join("\n")} />
      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        files.forEach((file) => void handleUpload(file, "photos"));
        event.currentTarget.value = "";
      }} className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-foreground" aria-label="Upload additional story photos" />
      {uploadsInProgress ? <p role="status" className="text-xs text-muted">Uploading {uploadsInProgress} image{uploadsInProgress === 1 ? "" : "s"}…</p> : null}
      <TextField label="YouTube embed / Vimeo player URLs (one per line)" name="videoEmbeds" defaultValue={story?.videoEmbeds.join("\n")} />
      <fieldset className="border-y border-line py-5">
        <legend className="font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground">Publication permission</legend>
        <label className="mt-3 flex items-start gap-3 text-sm leading-6 text-foreground/80">
          <input type="checkbox" name="consentConfirmed" defaultChecked={story?.consentConfirmed ?? false} className="mt-1 h-4 w-4 shrink-0 accent-accent" />
          I have obtained permission from the runner to publish this story and the identifiable media selected.
        </label>
        <label htmlFor="consent-note" className="mb-1.5 mt-4 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Permission record</label>
        <textarea id="consent-note" name="consentNote" defaultValue={story?.consentNote} rows={3} placeholder="Record who approved, when/how permission was obtained, and which media are covered." className={`${inputClasses} min-h-24 resize-y`} />
        <p className="mt-2 text-xs leading-5 text-muted">Publishing is blocked unless permission is confirmed and the record is completed. Drafts remain private.</p>
      </fieldset>
      <FormActions busy={busy || uploadsInProgress > 0} status={story?.status} onDelete={story ? () => void remove() : undefined} previewHref={story ? `/stories/${story.slug}?preview=1` : undefined} />
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  defaultValue,
  required = false,
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={`editorial-${name}`} className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">{label}</label>
      <input id={`editorial-${name}`} name={name} type={type} defaultValue={defaultValue} required={required} min={type === "number" ? 1 : undefined} className={inputClasses} />
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function TextField({
  label,
  name,
  defaultValue,
  refElement,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  refElement?: RefObject<HTMLTextAreaElement | null>;
}) {
  return (
    <div>
      <label htmlFor={`editorial-${name}`} className="mb-1.5 block font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">{label}</label>
      <textarea ref={refElement} id={`editorial-${name}`} name={name} defaultValue={defaultValue} className={`${inputClasses} min-h-32 resize-y`} />
    </div>
  );
}
