import { NextResponse } from "next/server";
import { galleryErrorResponse, parseGalleryAlbumInput, requireGalleryAdmin } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id } = await params;
  try {
    const album = await communityGalleryService.getAdminAlbum(id);
    if (!album) return NextResponse.json({ error: "Gallery album not found." }, { status: 404 });
    return NextResponse.json({ album });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id } = await params;
  try {
    const input = await parseGalleryAlbumInput(await request.json());
    const album = await communityGalleryService.saveAlbum(input, access.user.id, id);
    return NextResponse.json({ album });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  const { id } = await params;
  try {
    await communityGalleryService.removeAlbum(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
