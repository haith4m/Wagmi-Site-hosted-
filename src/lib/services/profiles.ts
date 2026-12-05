import type { Profile, User } from "@/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ProfileRow = {
  id: string;
  display_name: string;
  first_name: string;
  last_name: string;
  username: string;
  bio: string;
  location: string;
  avatar_url: string | null;
  running_interests: string[];
  running_experience: Profile["runningExperience"];
  running_reasons: string[];
  running_goals: string[];
  onboarding_completed_at: string | null;
  created_at: string;
};

export type ProfilePatch = Partial<
  Pick<
    Profile,
    | "displayName"
    | "firstName"
    | "lastName"
    | "username"
    | "bio"
    | "location"
    | "avatarUrl"
    | "runningInterests"
    | "runningExperience"
    | "runningReasons"
    | "runningGoals"
  >
> & { onboardingComplete?: boolean };

function throwDatabaseError(error: { message: string; code?: string } | null): void {
  if (!error) return;
  const failure = new Error(error.message);
  Object.assign(failure, { code: error.code });
  throw failure;
}

async function mapProfile(row: ProfileRow): Promise<Profile> {
  let avatarUrl = row.avatar_url;
  if (avatarUrl && !/^https?:\/\//i.test(avatarUrl)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.storage
      .from("member-avatars")
      .createSignedUrl(avatarUrl, 60 * 60);
    throwDatabaseError(error);
    if (!data) throw new Error("Could not create a private profile image URL.");
    avatarUrl = data.signedUrl;
  }

  return {
    id: row.id,
    userId: row.id,
    displayName: row.display_name,
    firstName: row.first_name,
    lastName: row.last_name,
    username: row.username,
    bio: row.bio,
    location: row.location,
    avatarUrl,
    runningInterests: row.running_interests ?? [],
    runningExperience: row.running_experience ?? null,
    runningReasons: row.running_reasons ?? [],
    runningGoals: row.running_goals ?? [],
    onboardingCompletedAt: row.onboarding_completed_at,
    favouriteActivities: [],
    streak: 0,
    joinedAt: row.created_at,
  };
}

export class SupabaseProfilesService {
  async getByUserId(userId: string): Promise<Profile | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, display_name, first_name, last_name, username, bio, location, avatar_url, running_interests, running_experience, running_reasons, running_goals, onboarding_completed_at, created_at",
      )
      .eq("id", userId)
      .maybeSingle();
    throwDatabaseError(error);
    return data ? mapProfile(data as ProfileRow) : null;
  }

  async update(userId: string, patch: ProfilePatch): Promise<Profile> {
    const changes: Record<string, unknown> = {};
    if (patch.firstName !== undefined) changes.first_name = patch.firstName;
    if (patch.lastName !== undefined) changes.last_name = patch.lastName;
    if (patch.displayName !== undefined) changes.display_name = patch.displayName;
    if (patch.username !== undefined) changes.username = patch.username;
    if (patch.bio !== undefined) changes.bio = patch.bio;
    if (patch.location !== undefined) changes.location = patch.location;
    if (patch.avatarUrl !== undefined) changes.avatar_url = patch.avatarUrl;
    if (patch.runningInterests !== undefined) changes.running_interests = patch.runningInterests;
    if (patch.runningExperience !== undefined) changes.running_experience = patch.runningExperience;
    if (patch.runningReasons !== undefined) changes.running_reasons = patch.runningReasons;
    if (patch.runningGoals !== undefined) changes.running_goals = patch.runningGoals;
    if (patch.onboardingComplete) changes.onboarding_completed_at = new Date().toISOString();

    if (!Object.keys(changes).length) {
      const current = await this.getByUserId(userId);
      if (!current) throw new Error("Profile not found.");
      return current;
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .update(changes)
      .eq("id", userId)
      .select(
        "id, display_name, first_name, last_name, username, bio, location, avatar_url, running_interests, running_experience, running_reasons, running_goals, onboarding_completed_at, created_at",
      )
      .maybeSingle();
    throwDatabaseError(error);
    if (!data) throw new Error("Profile not found.");
    return mapProfile(data as ProfileRow);
  }
}

export async function getUserDisplayName(user: User | null): Promise<string> {
  if (!user) return "Guest";
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  throwDatabaseError(error);
  return data?.display_name ?? user.displayName;
}
