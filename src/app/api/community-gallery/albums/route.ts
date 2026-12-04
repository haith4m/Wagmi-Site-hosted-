import { NextResponse } from "next/server";
import { galleryErrorResponse, parseGalleryAlbumInput, requireGalleryAdmin } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";
import { services } from "@/lib/services";

export const runtime = "nodejs";

type Search = { [key: string]: string | string[] | undefined };

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export async function GET(request: Request) {
  const search = Object.fromEntries(new URL(request.url).searchParams.entries()) as Search;
  if (first(search.includeDrafts) === "1") {
    const access = await requireGalleryAdmin();
    if (access.response) return access.response;
    try {
      const [albums, events] = await Promise.all([
        communityGalleryService.listAdminAlbums(),
        services.events.list(),
      ]);
      return NextResponse.json({
        albums,
        events: events.map(({ id, title, category, date }) => ({ id, title, category, date })),
      });
    } catch (error) {
      return galleryErrorResponse(error);
    }
  }

  try {
    const yearValue = first(search.year);
    const year = yearValue && /^\d{4}$/.test(yearValue) ? Number(yearValue) : undefined;
    const albums = await communityGalleryService.listAlbums({
      year,
      eventId: first(search.event),
      category: first(search.category),
      raceProgramme: first(search.programme),
    });
    return NextResponse.json({ albums });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const access = await requireGalleryAdmin();
  if (access.response) return access.response;
  try {
    const input = await parseGalleryAlbumInput(await request.json());
    const album = await communityGalleryService.saveAlbum(input, access.user.id);
    return NextResponse.json({ album }, { status: 201 });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
