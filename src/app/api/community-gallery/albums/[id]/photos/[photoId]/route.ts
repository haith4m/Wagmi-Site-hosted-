import { NextResponse } from "next/server";
import { galleryErrorResponse, requireGalleryAdmin } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string; photoId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id, photoId } = await params;
  try {
    const body = await request.json() as { altText?: unknown; caption?: unknown };
    const photo = await communityGalleryService.updatePhoto(photoId, id, {
      altText: typeof body.altText === "string" ? body.altText : "",
      caption: typeof body.caption === "string" ? body.caption : "",
    });
    return NextResponse.json({ photo });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id, photoId } = await params;
  try {
    await communityGalleryService.removePhoto(photoId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
