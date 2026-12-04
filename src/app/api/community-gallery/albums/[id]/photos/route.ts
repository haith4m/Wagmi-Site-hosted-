import { NextResponse } from "next/server";
import { galleryErrorResponse, requireGalleryAdmin } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id } = await params;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image to upload." }, { status: 422 });
    }
    const altText = formData.get("altText");
    const caption = formData.get("caption");
    const photo = await communityGalleryService.addPhoto(
      id,
      access.user.id,
      file,
      typeof altText === "string" ? altText : "",
      typeof caption === "string" ? caption : "",
    );
    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id } = await params;
  try {
    const body = await request.json() as { photoIds?: unknown };
    if (!Array.isArray(body.photoIds) || body.photoIds.some((photoId) => typeof photoId !== "string")) {
      return NextResponse.json({ error: "Provide the complete photograph order." }, { status: 422 });
    }
    await communityGalleryService.reorderPhotos(id, body.photoIds);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
