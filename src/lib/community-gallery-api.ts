import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { editorialDatabaseConfigured } from "@/lib/services/editorial";
import { services } from "@/lib/services";
import type { GalleryAlbumInput, GalleryAlbumStatus, User } from "@/types";

const GALLERY_ROLES = new Set(["super_admin", "event_manager", "content_moderator"]);

type JsonRecord = Record<string, unknown>;

export async function requireGalleryAdmin(): Promise<
  { user: User; response: null } | { user: null; response: NextResponse }
> {
  if (!editorialDatabaseConfigured()) {
    return {
      user: null,
      response: NextResponse.json({ error: "Gallery management requires Supabase configuration and the gallery schema." }, { status: 503 }),
    };
  }
  const user = await getRequestUser();
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Sign in to manage gallery albums." }, { status: 401 }) };
  }
  if (!GALLERY_ROLES.has(user.role)) {
    return { user: null, response: NextResponse.json({ error: "You do not have permission to manage gallery albums." }, { status: 403 }) };
  }
  return { user, response: null };
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function string(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

export async function parseGalleryAlbumInput(value: unknown): Promise<GalleryAlbumInput> {
  if (!isRecord(value)) throw new Error("Provide album details.");
  const title = string(value.title);
  if (!title || title.length > 140) throw new Error("Album titles must be between 1 and 140 characters.");
  const description = string(value.description);
  if (description.length > 8000) throw new Error("Album descriptions must be 8,000 characters or fewer.");
  const slug = string(value.slug) || title;
  if (slug.length > 140) throw new Error("The album URL must be 140 characters or fewer.");

  const eventId = string(value.eventId) || null;
  let eventTitle: string | null = null;
  let eventCategory: string | null = null;
  let eventDate: string | null = null;
  if (eventId) {
    const event = (await services.events.list()).find((item) => item.id === eventId);
    if (!event) throw new Error("Choose an existing event or select a standalone album.");
    eventTitle = event.title;
    eventCategory = event.category;
    eventDate = event.date;
  } else {
    eventCategory = string(value.eventCategory) || null;
    eventDate = string(value.eventDate) || null;
    if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      throw new Error("Enter the event date in YYYY-MM-DD format.");
    }
  }

  const year = eventDate ? Number(eventDate.slice(0, 4)) : Number(value.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new Error("Choose a valid event year.");
  }
  const status = value.status === "published" ? "published" : value.status === "draft" ? "draft" : null;
  if (!status) throw new Error("Choose draft or published status.");
  const photographerCredit = string(value.photographerCredit);
  if (photographerCredit.length > 160) throw new Error("Photographer credits must be 160 characters or fewer.");
  const raceProgramme = string(value.raceProgramme);
  if (raceProgramme.length > 120) throw new Error("Race or programme names must be 120 characters or fewer.");
  const permissionNote = string(value.permissionNote);
  const permissionConfirmed = value.permissionConfirmed === true;
  if (status === "published" && (!permissionConfirmed || permissionNote.length < 10)) {
    throw new Error("Confirm and record photo permission before publishing this album.");
  }

  const coverPhotoId = string(value.coverPhotoId) || null;
  return {
    title,
    slug,
    description,
    eventId,
    eventTitle,
    eventCategory,
    eventDate,
    raceProgramme: raceProgramme || null,
    year,
    photographerCredit,
    coverPhotoId,
    status: status as GalleryAlbumStatus,
    permissionConfirmed,
    permissionNote,
  };
}

export function galleryErrorResponse(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : "";
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return NextResponse.json({ error: "That album URL is already in use." }, { status: 409 });
  if (message.toLowerCase().includes("not found")) return NextResponse.json({ error: message }, { status: 404 });
  if (message && (
    message.startsWith("Album ") ||
    message.startsWith("Choose ") ||
    message.startsWith("Enter ") ||
    message.startsWith("The album ") ||
    message.startsWith("The cover ") ||
    message.startsWith("The photo ") ||
    message.startsWith("Record ") ||
    message.startsWith("Add ") ||
    message.startsWith("Upload ") ||
    message.startsWith("Each ") ||
    message.startsWith("The file ") ||
    message.startsWith("The decoded ") ||
    message.startsWith("Confirm ") ||
    message.startsWith("Photograph ") ||
    message.startsWith("Photographer ") ||
    message.startsWith("Race ") ||
    message.startsWith("Provide ")
  )) {
    return NextResponse.json({ error: message }, { status: 422 });
  }
  return NextResponse.json({ error: "Gallery content could not be saved. Try again or contact an administrator." }, { status: 500 });
}
