import { NextResponse } from "next/server";
import { editorialErrorResponse, requireEditorialAdmin } from "@/lib/editorial-api";
import { parseRunnerStoryInput } from "@/lib/editorial-validation";
import { editorialService } from "@/lib/services/editorial";
import type { RunnerStory } from "@/types";

export const runtime = "nodejs";

function publicStory(story: RunnerStory) {
  return {
    id: story.id,
    slug: story.slug,
    title: story.title,
    runnerName: story.runnerName,
    category: story.category,
    profilePhotoUrl: story.profilePhotoUrl,
    content: story.content,
    additionalPhotoUrls: story.additionalPhotoUrls,
    videoEmbeds: story.videoEmbeds,
    programmeId: story.programmeId,
    publicationDate: story.publicationDate,
    tags: story.tags,
    status: story.status,
    createdAt: story.createdAt,
    updatedAt: story.updatedAt,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const includeDrafts = url.searchParams.get("includeDrafts") === "1";
  if (includeDrafts) {
    const access = await requireEditorialAdmin();
    if (access.response) return access.response;
  }

  try {
    const stories = await editorialService.listStories({
      includeDrafts,
      programmeId: url.searchParams.get("programmeId") || undefined,
    });
    const publicStories = includeDrafts ? stories : stories.map(publicStory);
    return NextResponse.json({ stories: publicStories });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  try {
    const parsed = parseRunnerStoryInput(await request.json());
    if (Object.keys(parsed.errors).length) {
      return NextResponse.json({ error: "Please correct the story details.", fields: parsed.errors }, { status: 422 });
    }
    const story = await editorialService.saveStory(parsed.input, access.user.id);
    return NextResponse.json({ story }, { status: 201 });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}
