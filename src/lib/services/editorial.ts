import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  EditorialStatus,
  Programme,
  ProgrammeInput,
  RunnerStory,
  RunnerStoryInput,
} from "@/types";

type EditorialRow = Record<string, unknown>;

const EMPTY_PHOTOS: string[] = [];
const EMPTY_VIDEOS: string[] = [];
const EMPTY_OBJECTIVES: string[] = [];

const STARTER_PROGRAMMES: Programme[] = [
  {
    id: "starter-the-big-half-2027",
    slug: "the-big-half-2027",
    title: "The Big Half 2027",
    raceName: "The Big Half",
    raceDate: "2027-09-05",
    communityPlaces: 25,
    introduction: "WAGMI has 25 community places for The Big Half on 5 September 2027. Further programme details will be shared as they are confirmed.",
    purpose: "Programme purpose will be published when confirmed with the participants.",
    objectives: ["Objectives will be agreed with the runners and published here."],
    raceInformation: "Race date: 5 September 2027. Community places: 25.",
    trainingJourney: "The training journey will be shared here once the programme plan is confirmed.",
    updates: "Programme updates will appear here as details are confirmed.",
    heroPhotoUrl: null,
    additionalPhotoUrls: EMPTY_PHOTOS,
    videoEmbeds: EMPTY_VIDEOS,
    featured: true,
    status: "published",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "starter-tcs-london-marathon-2027",
    slug: "tcs-london-marathon-2027",
    title: "TCS London Marathon 2027",
    raceName: "TCS London Marathon",
    raceDate: "2027-04-24",
    communityPlaces: 7,
    introduction: "WAGMI has 7 community places for the TCS London Marathon on 24 April 2027. Further programme details will be shared as they are confirmed.",
    purpose: "Programme purpose will be published when confirmed with the participants.",
    objectives: ["Objectives will be agreed with the runners and published here."],
    raceInformation: "Race date: 24 April 2027. Community places: 7.",
    trainingJourney: "The training journey will be shared here once the programme plan is confirmed.",
    updates: "Programme updates will appear here as details are confirmed.",
    heroPhotoUrl: null,
    additionalPhotoUrls: EMPTY_PHOTOS,
    videoEmbeds: EMPTY_VIDEOS,
    featured: true,
    status: "published",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

export function editorialDatabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function stringList(value: unknown, fallback: string[] = []): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : fallback;
}

function bool(value: unknown): boolean {
  return value === true;
}

function number(value: unknown): number {
  return typeof value === "number" ? value : Number(value) || 0;
}

function mapProgramme(row: EditorialRow): Programme {
  return {
    id: text(row.id),
    slug: text(row.slug),
    title: text(row.title),
    raceName: text(row.race_name),
    raceDate: text(row.race_date),
    communityPlaces: number(row.community_places),
    introduction: text(row.introduction),
    purpose: text(row.purpose),
    objectives: stringList(row.objectives, EMPTY_OBJECTIVES),
    raceInformation: text(row.race_information),
    trainingJourney: text(row.training_journey),
    updates: text(row.updates),
    heroPhotoUrl: nullableText(row.hero_photo_url),
    additionalPhotoUrls: stringList(row.additional_photo_urls, EMPTY_PHOTOS),
    videoEmbeds: stringList(row.video_embeds, EMPTY_VIDEOS),
    featured: bool(row.featured),
    status: text(row.status, "draft") as EditorialStatus,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function mapStory(row: EditorialRow, permission?: EditorialRow): RunnerStory {
  return {
    id: text(row.id),
    slug: text(row.slug),
    title: text(row.title),
    runnerName: text(row.runner_name),
    category: text(row.category) as RunnerStory["category"],
    profilePhotoUrl: nullableText(row.profile_photo_url),
    content: text(row.content),
    additionalPhotoUrls: stringList(row.additional_photo_urls, EMPTY_PHOTOS),
    videoEmbeds: stringList(row.video_embeds, EMPTY_VIDEOS),
    programmeId: nullableText(row.programme_id),
    publicationDate: nullableText(row.publication_date),
    tags: stringList(row.tags, EMPTY_PHOTOS),
    consentConfirmed: bool(row.consent_confirmed),
    consentNote: text(permission?.permission_note),
    consentRecordedAt: nullableText(permission?.recorded_at),
    consentRecordedBy: nullableText(permission?.recorded_by),
    status: text(row.status, "draft") as EditorialStatus,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function throwDatabaseError(error: { message: string; code?: string } | null): void {
  if (error) {
    const failure = new Error(error.message);
    Object.assign(failure, { code: error.code });
    throw failure;
  }
}

export class EditorialService {
  async listProgrammes(options?: { includeDrafts?: boolean }): Promise<Programme[]> {
    if (!editorialDatabaseConfigured()) {
      return STARTER_PROGRAMMES.filter((item) => options?.includeDrafts || item.status === "published");
    }

    const supabase = await createSupabaseServerClient();
    let query = supabase.from("programmes").select("*").order("race_date", { ascending: true });
    if (!options?.includeDrafts) query = query.eq("status", "published");
    const { data, error } = await query;
    throwDatabaseError(error);
    return (data ?? []).map((row) => mapProgramme(row as EditorialRow));
  }

  async getProgrammeBySlug(slug: string, includeDrafts = false): Promise<Programme | null> {
    if (!editorialDatabaseConfigured()) {
      return STARTER_PROGRAMMES.find(
        (item) => item.slug === slug && (includeDrafts || item.status === "published"),
      ) ?? null;
    }

    const supabase = await createSupabaseServerClient();
    let query = supabase.from("programmes").select("*").eq("slug", slug);
    if (!includeDrafts) query = query.eq("status", "published");
    const { data, error } = await query.maybeSingle();
    throwDatabaseError(error);
    return data ? mapProgramme(data as EditorialRow) : null;
  }

  async listStories(options?: { includeDrafts?: boolean; programmeId?: string }): Promise<RunnerStory[]> {
    if (!editorialDatabaseConfigured()) return [];

    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("runner_stories")
      .select("*")
      .order("publication_date", { ascending: false, nullsFirst: false });
    if (!options?.includeDrafts) query = query.eq("status", "published");
    if (options?.programmeId) query = query.eq("programme_id", options.programmeId);
    const { data, error } = await query;
    throwDatabaseError(error);
    const stories = (data ?? []).map((row) => mapStory(row as EditorialRow));
    if (!options?.includeDrafts || !stories.length) return stories;

    const { data: permissions, error: permissionError } = await supabase
      .from("runner_story_permissions")
      .select("story_id, permission_note, recorded_at, recorded_by")
      .in("story_id", stories.map((story) => story.id));
    throwDatabaseError(permissionError);
    const permissionByStoryId = new Map(
      (permissions ?? []).map((permission) => {
        const record = permission as EditorialRow;
        return [text(record.story_id), record] as const;
      }),
    );
    return stories.map((story) => ({
      ...story,
      consentNote: text(permissionByStoryId.get(story.id)?.permission_note),
      consentRecordedAt: nullableText(permissionByStoryId.get(story.id)?.recorded_at),
      consentRecordedBy: nullableText(permissionByStoryId.get(story.id)?.recorded_by),
    }));
  }

  async getStoryBySlug(slug: string, includeDrafts = false): Promise<RunnerStory | null> {
    if (!editorialDatabaseConfigured()) return null;

    const supabase = await createSupabaseServerClient();
    let query = supabase.from("runner_stories").select("*").eq("slug", slug);
    if (!includeDrafts) query = query.eq("status", "published");
    const { data, error } = await query.maybeSingle();
    throwDatabaseError(error);
    if (!data) return null;
    const story = mapStory(data as EditorialRow);
    if (!includeDrafts) return story;

    const { data: permission, error: permissionError } = await supabase
      .from("runner_story_permissions")
      .select("permission_note, recorded_at, recorded_by")
      .eq("story_id", story.id)
      .maybeSingle();
    throwDatabaseError(permissionError);
    return mapStory(data as EditorialRow, (permission as EditorialRow | null) ?? undefined);
  }

  async saveProgramme(input: ProgrammeInput, userId: string, id?: string): Promise<Programme> {
    if (!editorialDatabaseConfigured()) throw new Error("Editorial publishing requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const record = {
      slug: slugify(input.slug || input.title),
      title: input.title.trim(),
      race_name: input.raceName.trim(),
      race_date: input.raceDate,
      community_places: input.communityPlaces,
      introduction: input.introduction.trim(),
      purpose: input.purpose.trim(),
      objectives: input.objectives,
      race_information: input.raceInformation.trim(),
      training_journey: input.trainingJourney.trim(),
      updates: input.updates.trim(),
      hero_photo_url: input.heroPhotoUrl,
      additional_photo_urls: input.additionalPhotoUrls,
      video_embeds: input.videoEmbeds,
      featured: input.featured,
      status: input.status,
      updated_at: new Date().toISOString(),
    };

    const response = id
      ? await supabase.from("programmes").update(record).eq("id", id).select("*").maybeSingle()
      : await supabase.from("programmes").insert({ ...record, created_by: userId }).select("*").maybeSingle();
    throwDatabaseError(response.error);
    if (!response.data) throw new Error("Programme not found.");
    return mapProgramme(response.data as EditorialRow);
  }

  async saveStory(input: RunnerStoryInput, userId: string, id?: string): Promise<RunnerStory> {
    if (!editorialDatabaseConfigured()) throw new Error("Editorial publishing requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const now = new Date().toISOString();
    const record = {
      slug: slugify(input.slug || input.title),
      title: input.title.trim(),
      runner_name: input.runnerName.trim(),
      category: input.category,
      profile_photo_url: input.profilePhotoUrl,
      content: input.content.trim(),
      additional_photo_urls: input.additionalPhotoUrls,
      video_embeds: input.videoEmbeds,
      programme_id: input.programmeId,
      publication_date: input.publicationDate,
      tags: input.tags,
      updated_at: now,
    };

    let storyId = id;
    if (!storyId) {
      const { data, error } = await supabase
        .from("runner_stories")
        .insert({ ...record, status: "draft", consent_confirmed: false, created_by: userId })
        .select("*")
        .single();
      throwDatabaseError(error);
      storyId = text((data as EditorialRow | null)?.id);
      if (!storyId) throw new Error("Runner story could not be created.");
    }

    if (input.consentConfirmed) {
      const { error } = await supabase.from("runner_story_permissions").upsert({
        story_id: storyId,
        permission_note: input.consentNote.trim(),
        recorded_at: now,
        recorded_by: userId,
      });
      throwDatabaseError(error);
    }

    const { data, error } = await supabase
      .from("runner_stories")
      .update({
        ...record,
        status: input.status,
        consent_confirmed: input.consentConfirmed,
      })
      .eq("id", storyId)
      .select("*")
      .maybeSingle();
    throwDatabaseError(error);
    if (!data) throw new Error("Runner story not found.");

    if (!input.consentConfirmed) {
      const { error: permissionError } = await supabase
        .from("runner_story_permissions")
        .delete()
        .eq("story_id", storyId);
      throwDatabaseError(permissionError);
    }

    const { data: permission, error: permissionError } = await supabase
      .from("runner_story_permissions")
      .select("permission_note, recorded_at, recorded_by")
      .eq("story_id", storyId)
      .maybeSingle();
    throwDatabaseError(permissionError);
    return mapStory(data as EditorialRow, (permission as EditorialRow | null) ?? undefined);
  }

  async removeProgramme(id: string): Promise<void> {
    if (!editorialDatabaseConfigured()) throw new Error("Editorial publishing requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("programmes").delete().eq("id", id).select("id").maybeSingle();
    throwDatabaseError(error);
    if (!data) throw new Error("Programme not found.");
  }

  async removeStory(id: string): Promise<void> {
    if (!editorialDatabaseConfigured()) throw new Error("Editorial publishing requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("runner_stories").delete().eq("id", id).select("id").maybeSingle();
    throwDatabaseError(error);
    if (!data) throw new Error("Runner story not found.");
  }
}

export const editorialService = new EditorialService();
