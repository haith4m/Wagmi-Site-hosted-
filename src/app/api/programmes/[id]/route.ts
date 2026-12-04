import { NextResponse } from "next/server";
import { editorialErrorResponse, requireEditorialAdmin } from "@/lib/editorial-api";
import { parseProgrammeInput } from "@/lib/editorial-validation";
import { editorialService } from "@/lib/services/editorial";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  try {
    const { id } = await params;
    const parsed = parseProgrammeInput(await request.json());
    if (Object.keys(parsed.errors).length) {
      return NextResponse.json({ error: "Please correct the programme details.", fields: parsed.errors }, { status: 422 });
    }
    const programme = await editorialService.saveProgramme(parsed.input, access.user.id, id);
    return NextResponse.json({ programme });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  try {
    const { id } = await params;
    await editorialService.removeProgramme(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}
