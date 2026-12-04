import { galleryErrorResponse, requireGalleryAdmin } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const runtime = "nodejs";
type Context = { params: Promise<{ photoId: string }> };

export async function GET(request: Request, { params }: Context) {
  const { photoId } = await params;
  const url = new URL(request.url);
  const preview = url.searchParams.get("preview") === "1";
  if (preview) {
    const access = await requireGalleryAdmin();
    if (access.response) return access.response;
  }
  const requestedSize = url.searchParams.get("size");
  const size = requestedSize === "thumb" ? "thumb" : "display";
  try {
    const asset = await communityGalleryService.getPhotoAsset(photoId, size, preview);
    return new Response(asset.blob, {
      headers: {
        "Content-Type": asset.mimeType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
