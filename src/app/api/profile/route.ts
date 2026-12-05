import { NextResponse } from "next/server";
import { services } from "@/lib/services";
import { getRequestUser } from "@/lib/route-auth";
import type { ProfilePatch } from "@/lib/services/profiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REASONS = ["meet_people", "get_into_running", "improve_fitness", "train_for_event", "community"];
const GOALS = ["first_5k", "10k", "half_marathon", "marathon", "consistency", "enjoy_running"];
const EXPERIENCES = new Set<NonNullable<ProfilePatch["runningExperience"]>>([
  "starting",
  "occasional",
  "regular",
  "race_training",
]);

function isStringList(value: unknown, allowed?: string[], maxItems = 8): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((item) => typeof item === "string" && item.length <= 60 && (!allowed || allowed.includes(item)))
  );
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your profile." }, { status: 401 });
  const profile = await services.profiles.getByUserId(user.id);
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to edit your profile." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Profile details are invalid." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Profile details are invalid." }, { status: 400 });
  }

  const patch: ProfilePatch = {};
  if (typeof body.firstName === "string") {
    const value = body.firstName.trim();
    if (!value || value.length > 80) return NextResponse.json({ error: "First name must be 1–80 characters." }, { status: 422 });
    patch.firstName = value;
  }
  if (typeof body.lastName === "string") {
    const value = body.lastName.trim();
    if (!value || value.length > 80) return NextResponse.json({ error: "Last name must be 1–80 characters." }, { status: 422 });
    patch.lastName = value;
  }
  if (typeof body.displayName === "string") {
    const value = body.displayName.trim();
    if (value.length < 3 || value.length > 160) return NextResponse.json({ error: "Name must be 3–160 characters." }, { status: 422 });
    patch.displayName = value;
  }
  if (typeof body.username === "string") {
    const value = body.username.trim().replace(/[^a-z0-9_]/gi, "").toLowerCase();
    if (value.length < 3 || value.length > 32) return NextResponse.json({ error: "Username must be 3–32 letters, numbers, or underscores." }, { status: 422 });
    patch.username = value;
  }
  if (typeof body.bio === "string") {
    if (body.bio.length > 240) return NextResponse.json({ error: "Bio must be 240 characters or fewer." }, { status: 422 });
    patch.bio = body.bio.trim();
  }
  if (typeof body.location === "string") {
    if (body.location.length > 100) return NextResponse.json({ error: "Location must be 100 characters or fewer." }, { status: 422 });
    patch.location = body.location.trim();
  }
  if (typeof body.runningInterests !== "undefined") {
    if (!isStringList(body.runningInterests)) return NextResponse.json({ error: "Choose up to eight running interests." }, { status: 422 });
    patch.runningInterests = body.runningInterests.map((value) => value.trim()).filter(Boolean);
  }
  if (typeof body.runningExperience !== "undefined") {
    if (
      body.runningExperience !== null &&
      (typeof body.runningExperience !== "string" || !EXPERIENCES.has(body.runningExperience as NonNullable<ProfilePatch["runningExperience"]>))
    ) {
      return NextResponse.json({ error: "Choose a valid running experience." }, { status: 422 });
    }
    if (body.runningExperience === null) patch.runningExperience = null;
    else if (typeof body.runningExperience === "string" && EXPERIENCES.has(body.runningExperience as NonNullable<ProfilePatch["runningExperience"]>)) {
      patch.runningExperience = body.runningExperience as NonNullable<ProfilePatch["runningExperience"]>;
    }
  }
  if (typeof body.runningReasons !== "undefined") {
    if (!isStringList(body.runningReasons, REASONS, REASONS.length)) return NextResponse.json({ error: "Choose valid reasons for joining WAGMI." }, { status: 422 });
    patch.runningReasons = body.runningReasons;
  }
  if (typeof body.runningGoals !== "undefined") {
    if (!isStringList(body.runningGoals, GOALS, GOALS.length)) return NextResponse.json({ error: "Choose valid running goals." }, { status: 422 });
    patch.runningGoals = body.runningGoals;
  }
  if (body.onboardingComplete !== undefined) {
    if (body.onboardingComplete !== true) return NextResponse.json({ error: "Onboarding completion is invalid." }, { status: 422 });
    const current = await services.profiles.getByUserId(user.id);
    const effectiveName = patch.displayName ?? current?.displayName ?? "";
    const nameParts = effectiveName.trim().split(/\s+/);
    const effectiveFirstName = patch.firstName ?? current?.firstName ?? nameParts[0] ?? "";
    const effectiveLastName = patch.lastName ?? current?.lastName ?? nameParts.slice(1).join(" ");
    if (!effectiveFirstName.trim() || !effectiveLastName.trim()) {
      return NextResponse.json({ error: "Add your first and last name to finish setting up your profile." }, { status: 422 });
    }
    patch.onboardingComplete = true;
  }

  try {
    const profile = await services.profiles.update(user.id, patch);
    return NextResponse.json({ profile });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    if (error instanceof Error && error.message === "Profile not found.") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (code === "23505") return NextResponse.json({ error: "That username is already in use." }, { status: 409 });
    console.error("Profile update failed", error);
    return NextResponse.json({ error: "Could not save your profile." }, { status: 500 });
  }
}
