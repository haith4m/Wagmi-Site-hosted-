import { galleryErrorResponse, requireGalleryAdmin } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const runtime = "nodejs";
type Context = { params: Promise<{ photoId: string }> };

function attachmentName(filename: string): string {
  const safe = filename.replace(/[\r\n"]/g, "_");
  return `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function GET(request: Request, { params }: Context) {
  const { photoId } = await params;
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  if (preview) {
    const access = await requireGalleryAdmin();
    if (access.response) return access.response;
  }
  try {
    const asset = await communityGalleryService.getPhotoAsset(photoId, "original", preview);
    return new Response(asset.blob, {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": attachmentName(asset.filename),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
