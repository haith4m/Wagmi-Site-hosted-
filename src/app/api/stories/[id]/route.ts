import { NextResponse } from "next/server";
import { editorialErrorResponse, requireEditorialAdmin } from "@/lib/editorial-api";
import { parseRunnerStoryInput } from "@/lib/editorial-validation";
import { editorialService } from "@/lib/services/editorial";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  try {
    const { id } = await params;
    const parsed = parseRunnerStoryInput(await request.json());
    if (Object.keys(parsed.errors).length) {
      return NextResponse.json({ error: "Please correct the story details.", fields: parsed.errors }, { status: 422 });
    }
    const story = await editorialService.saveStory(parsed.input, access.user.id, id);
    return NextResponse.json({ story });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  try {
    const { id } = await params;
    await editorialService.removeStory(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}
