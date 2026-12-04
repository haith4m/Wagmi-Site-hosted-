import { RUNNER_STORY_CATEGORIES, type ProgrammeInput, type RunnerStoryInput } from "@/types";

type Parsed<T> = { input: T; errors: Record<string, string> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validStatus(value: unknown): "draft" | "published" {
  return value === "published" ? "published" : "draft";
}

function validMediaUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    const storageUrlValue = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!storageUrlValue) return false;
    const storageUrl = new URL(storageUrlValue);
    return url.protocol === storageUrl.protocol &&
      url.hostname === storageUrl.hostname &&
      url.pathname.startsWith("/storage/v1/object/public/editorial-media/");
  } catch {
    return false;
  }
}

function validVideoUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (
      (url.hostname === "www.youtube-nocookie.com" && url.pathname.startsWith("/embed/")) ||
      (url.hostname === "www.youtube.com" && url.pathname.startsWith("/embed/")) ||
      (url.hostname === "player.vimeo.com" && url.pathname.startsWith("/video/"))
    );
  } catch {
    return false;
  }
}

export function parseProgrammeInput(value: unknown): Parsed<ProgrammeInput> {
  const body = isRecord(value) ? value : {};
  const title = stringValue(body.title);
  const raceName = stringValue(body.raceName);
  const raceDate = stringValue(body.raceDate);
  const communityPlaces = Number(body.communityPlaces);
  const heroPhotoUrl = stringValue(body.heroPhotoUrl);
  const additionalPhotoUrls = stringList(body.additionalPhotoUrls);
  const videoEmbeds = stringList(body.videoEmbeds);
  const status = validStatus(body.status);
  const errors: Record<string, string> = {};

  if (title.length < 3 || title.length > 140) errors.title = "Use a title between 3 and 140 characters.";
  if (raceName.length < 2) errors.raceName = "Race name is required.";
  if (!validDate(raceDate)) errors.raceDate = "Enter a valid race date.";
  if (!Number.isInteger(communityPlaces) || communityPlaces < 1 || communityPlaces > 1000) {
    errors.communityPlaces = "Enter a whole number of community places.";
  }
  if (!validMediaUrl(heroPhotoUrl) || additionalPhotoUrls.some((url) => !validMediaUrl(url))) {
    errors.photos = "Use an uploaded editorial-media photo or a local public image path.";
  }
  if (additionalPhotoUrls.length > 40) errors.photos = "A programme can have at most 40 additional photos.";
  if (videoEmbeds.length > 10 || videoEmbeds.some((url) => !validVideoUrl(url))) {
    errors.videoEmbeds = "Use up to 10 YouTube embed or Vimeo player URLs.";
  }

  const slug = stringValue(body.slug);
  if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = "Use lowercase letters, numbers, and hyphens in the URL.";

  return {
    errors,
    input: {
      slug,
      title,
      raceName,
      raceDate,
      communityPlaces,
      introduction: stringValue(body.introduction),
      purpose: stringValue(body.purpose),
      objectives: stringList(body.objectives),
      raceInformation: stringValue(body.raceInformation),
      trainingJourney: stringValue(body.trainingJourney),
      updates: stringValue(body.updates),
      heroPhotoUrl: heroPhotoUrl || null,
      additionalPhotoUrls,
      videoEmbeds,
      featured: body.featured === true,
      status,
    },
  };
}

export function parseRunnerStoryInput(value: unknown): Parsed<RunnerStoryInput> {
  const body = isRecord(value) ? value : {};
  const title = stringValue(body.title);
  const runnerName = stringValue(body.runnerName);
  const category = stringValue(body.category);
  const content = stringValue(body.content);
  const profilePhotoUrl = stringValue(body.profilePhotoUrl);
  const additionalPhotoUrls = stringList(body.additionalPhotoUrls);
  const videoEmbeds = stringList(body.videoEmbeds);
  const publicationDate = stringValue(body.publicationDate);
  const consentConfirmed = body.consentConfirmed === true;
  const consentNote = stringValue(body.consentNote);
  const status = validStatus(body.status);
  const errors: Record<string, string> = {};

  if (title.length < 3 || title.length > 180) errors.title = "Use a title between 3 and 180 characters.";
  if (runnerName.length < 2 || runnerName.length > 100) errors.runnerName = "Enter the runner's name or approved display name.";
  if (!RUNNER_STORY_CATEGORIES.includes(category as (typeof RUNNER_STORY_CATEGORIES)[number])) {
    errors.category = "Choose a story category.";
  }
  if (status === "published" && content.length < 40) errors.content = "Add the approved story before publishing.";
  if (status === "published" && !validDate(publicationDate)) errors.publicationDate = "Add a valid publication date.";
  if (status === "published" && !consentConfirmed) errors.consentConfirmed = "Record the runner's permission before publishing.";
  if (status === "published" && consentNote.length < 10) errors.consentNote = "Record how permission was obtained (at least 10 characters).";
  if (!validMediaUrl(profilePhotoUrl) || additionalPhotoUrls.some((url) => !validMediaUrl(url))) {
    errors.photos = "Use an uploaded editorial-media photo or a local public image path.";
  }
  if (additionalPhotoUrls.length > 40) errors.photos = "A story can have at most 40 additional photos.";
  if (videoEmbeds.length > 10 || videoEmbeds.some((url) => !validVideoUrl(url))) {
    errors.videoEmbeds = "Use up to 10 YouTube embed or Vimeo player URLs.";
  }

  const slug = stringValue(body.slug);
  if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = "Use lowercase letters, numbers, and hyphens in the URL.";

  return {
    errors,
    input: {
      slug,
      title,
      runnerName,
      category: category as RunnerStoryInput["category"],
      profilePhotoUrl: profilePhotoUrl || null,
      content,
      additionalPhotoUrls,
      videoEmbeds,
      programmeId: stringValue(body.programmeId) || null,
      publicationDate: validDate(publicationDate) ? publicationDate : null,
      tags: stringList(body.tags).slice(0, 20),
      consentConfirmed,
      consentNote,
      status,
    },
  };
}
