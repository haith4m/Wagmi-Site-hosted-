import { NextResponse } from "next/server";
import { editorialErrorResponse, requireEditorialAdmin } from "@/lib/editorial-api";
import { parseProgrammeInput } from "@/lib/editorial-validation";
import { editorialService } from "@/lib/services/editorial";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const includeDrafts = new URL(request.url).searchParams.get("includeDrafts") === "1";
  if (includeDrafts) {
    const access = await requireEditorialAdmin();
    if (access.response) return access.response;
  }

  try {
    const programmes = await editorialService.listProgrammes({ includeDrafts });
    return NextResponse.json({ programmes });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  try {
    const parsed = parseProgrammeInput(await request.json());
    if (Object.keys(parsed.errors).length) {
      return NextResponse.json({ error: "Please correct the programme details.", fields: parsed.errors }, { status: 422 });
    }
    const programme = await editorialService.saveProgramme(parsed.input, access.user.id);
    return NextResponse.json({ programme }, { status: 201 });
  } catch (error) {
    return editorialErrorResponse(error);
  }
}
