import sharp from "sharp";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { editorialDatabaseConfigured } from "@/lib/services/editorial";
import type {
  GalleryAdminAlbum,
  GalleryAlbum,
  GalleryAlbumInput,
  GalleryAlbumStatus,
  GalleryPhoto,
} from "@/types";

const BUCKET = "community-gallery";
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MIME_EXTENSIONS: Record<string, string> = {
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type Row = Record<string, unknown>;
type PhotoAsset = { blob: Blob; mimeType: string; filename: string };
type AlbumFilters = {
  year?: number;
  eventId?: string;
  category?: string;
  raceProgramme?: string;
  limit?: number;
  offset?: number;
};

function string(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function integer(value: unknown): number {
  return typeof value === "number" ? value : Number(value) || 0;
}

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function throwDatabaseError(error: { message: string; code?: string } | null): void {
  if (!error) return;
  const failure = new Error(error.message);
  Object.assign(failure, { code: error.code });
  throw failure;
}

function imageUrl(id: string, size: "thumb" | "display", preview = false): string {
  const query = new URLSearchParams({ size });
  if (preview) query.set("preview", "1");
  return `/api/community-gallery/photos/${id}/image?${query.toString()}`;
}

function mapPhoto(row: Row, preview = false): GalleryPhoto {
  const id = string(row.id);
  return {
    id,
    albumId: string(row.album_id),
    originalName: string(row.original_name),
    altText: string(row.alt_text),
    caption: string(row.caption),
    mimeType: string(row.mime_type),
    fileSize: integer(row.file_size),
    width: integer(row.width),
    height: integer(row.height),
    position: integer(row.position),
    thumbnailUrl: imageUrl(id, "thumb", preview),
    displayUrl: imageUrl(id, "display", preview),
    downloadUrl: `/api/community-gallery/photos/${id}/download${preview ? "?preview=1" : ""}`,
  };
}

function mapAlbum(row: Row, photos: GalleryPhoto[] = []): GalleryAlbum {
  const photoCount = Array.isArray(row.photo_counts)
    ? integer((row.photo_counts[0] as Row | undefined)?.count)
    : photos.length;
  return {
    id: string(row.id),
    slug: string(row.slug),
    title: string(row.title),
    description: string(row.description),
    eventId: nullableString(row.event_id),
    eventTitle: nullableString(row.event_title),
    eventCategory: nullableString(row.event_category),
    eventDate: nullableString(row.event_date),
    raceProgramme: nullableString(row.race_programme),
    year: integer(row.year),
    photographerCredit: string(row.photographer_credit),
    coverPhotoId: nullableString(row.cover_photo_id),
    status: string(row.status, "draft") as GalleryAlbumStatus,
    publishedAt: nullableString(row.published_at),
    photos,
    photoCount,
    createdAt: string(row.created_at),
    updatedAt: string(row.updated_at),
  };
}

function safeFilename(filename: string): string {
  return filename
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "wagmi-photo";
}

function matchesSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (mimeType === "image/avif") return buffer.toString("ascii", 4, 12).includes("ftyp") && /avif|avis/.test(buffer.toString("ascii", 8, 16));
  return false;
}

export class CommunityGalleryService {
  async listAlbums(filters: AlbumFilters = {}): Promise<GalleryAlbum[]> {
    if (!editorialDatabaseConfigured()) return [];
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("gallery_albums")
      .select("*, photo_counts:gallery_photos!gallery_photos_album_id_fkey(count)")
      .eq("status", "published")
      .order("event_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (filters.year) query = query.eq("year", filters.year);
    if (filters.eventId) query = query.eq("event_id", filters.eventId);
    if (filters.category) query = query.eq("event_category", filters.category);
    if (filters.raceProgramme) query = query.ilike("race_programme", `%${filters.raceProgramme}%`);
    const { data, error } = await query;
    throwDatabaseError(error);
    return (data ?? []).map((row) => mapAlbum(row as Row));
  }

  async listAdminAlbums(): Promise<GalleryAdminAlbum[]> {
    if (!editorialDatabaseConfigured()) return [];
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("gallery_albums")
      .select("*, photo_counts:gallery_photos!gallery_photos_album_id_fkey(count)")
      .order("updated_at", { ascending: false });
    throwDatabaseError(error);

    const rows = (data ?? []) as Row[];
    if (!rows.length) return [];
    const { data: permissions, error: permissionError } = await supabase
      .from("gallery_album_permissions")
      .select("album_id, permission_note")
      .in("album_id", rows.map((row) => string(row.id)));
    throwDatabaseError(permissionError);
    const noteById = new Map(
      (permissions ?? []).map((permission) => {
        const row = permission as Row;
        return [string(row.album_id), string(row.permission_note)] as const;
      }),
    );
    return rows.map((row) => {
      const album = mapAlbum(row);
      const permissionNote = noteById.get(album.id) ?? "";
      return { ...album, permissionConfirmed: permissionNote.length > 0, permissionNote };
    });
  }

  async getAlbumBySlug(slug: string, page = 0): Promise<GalleryAlbum | null> {
    if (!editorialDatabaseConfigured()) return null;
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("gallery_albums")
      .select("*, photo_counts:gallery_photos!gallery_photos_album_id_fkey(count)")
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    throwDatabaseError(error);
    if (!data) return null;
    const album = mapAlbum(data as Row);
    const photoPage = await this.listPhotos({ albumId: album.id, limit: 60, offset: Math.max(0, page) * 60 });
    return { ...album, photos: photoPage.photos, photoCount: photoPage.total };
  }

  async getAdminAlbum(id: string): Promise<GalleryAdminAlbum | null> {
    if (!editorialDatabaseConfigured()) return null;
    const supabase = await createSupabaseServerClient();
    const [{ data, error }, { data: photos, count, error: photosError }] = await Promise.all([
      supabase
      .from("gallery_albums")
      .select("*, photo_counts:gallery_photos!gallery_photos_album_id_fkey(count)")
      .eq("id", id)
      .maybeSingle(),
      supabase
        .from("gallery_photos")
        .select("*", { count: "exact" })
        .eq("album_id", id)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);
    throwDatabaseError(error);
    throwDatabaseError(photosError);
    if (!data) return null;
    const { data: permission, error: permissionError } = await supabase
      .from("gallery_album_permissions")
      .select("permission_note")
      .eq("album_id", id)
      .maybeSingle();
    throwDatabaseError(permissionError);
    const permissionNote = string((permission as Row | null)?.permission_note);
    return {
      ...mapAlbum(data as Row, (photos ?? []).map((photo) => mapPhoto(photo as Row, true))),
      photoCount: count ?? 0,
      permissionConfirmed: permissionNote.length > 0,
      permissionNote,
    };
  }

  async listPhotos(filters: AlbumFilters & {
    albumId?: string;
    includeDrafts?: boolean;
  }): Promise<{ photos: GalleryPhoto[]; total: number }> {
    if (!editorialDatabaseConfigured()) return { photos: [], total: 0 };
    const supabase = await createSupabaseServerClient();
    let albumsQuery = supabase.from("gallery_albums").select("id");
    if (!filters.includeDrafts) albumsQuery = albumsQuery.eq("status", "published");
    if (filters.albumId) albumsQuery = albumsQuery.eq("id", filters.albumId);
    if (filters.year) albumsQuery = albumsQuery.eq("year", filters.year);
    if (filters.eventId) albumsQuery = albumsQuery.eq("event_id", filters.eventId);
    if (filters.category) albumsQuery = albumsQuery.eq("event_category", filters.category);
    if (filters.raceProgramme) albumsQuery = albumsQuery.ilike("race_programme", `%${filters.raceProgramme}%`);
    const { data: albums, error: albumError } = await albumsQuery;
    throwDatabaseError(albumError);
    const albumIds = (albums ?? []).map((album) => string((album as Row).id));
    if (!albumIds.length) return { photos: [], total: 0 };

    let photosQuery = supabase
      .from("gallery_photos")
      .select("*", { count: "exact" })
      .in("album_id", albumIds)
      .order(filters.albumId ? "position" : "created_at", { ascending: Boolean(filters.albumId) })
      .order("created_at", { ascending: Boolean(filters.albumId) });
    const offset = Math.max(0, filters.offset ?? 0);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 60));
    photosQuery = photosQuery.range(offset, offset + limit - 1);
    const { data, count, error } = await photosQuery;
    throwDatabaseError(error);
    return {
      photos: (data ?? []).map((row) => mapPhoto(row as Row)),
      total: count ?? 0,
    };
  }

  async saveAlbum(input: GalleryAlbumInput, userId: string, id?: string): Promise<GalleryAdminAlbum> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery publishing requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    if (input.status === "published" && (!input.permissionConfirmed || input.permissionNote.trim().length < 10)) {
      throw new Error("Record photo permission before publishing this album.");
    }

    if (id && input.coverPhotoId) {
      const { data: cover, error: coverError } = await supabase
        .from("gallery_photos")
        .select("id")
        .eq("id", input.coverPhotoId)
        .eq("album_id", id)
        .maybeSingle();
      throwDatabaseError(coverError);
      if (!cover) throw new Error("The cover photograph must belong to this album.");
    }

    const now = new Date().toISOString();
    const record = {
      slug: slugify(input.slug || input.title),
      title: input.title.trim(),
      description: input.description.trim(),
      event_id: input.eventId,
      event_title: input.eventTitle,
      event_category: input.eventCategory,
      event_date: input.eventDate,
      race_programme: input.raceProgramme?.trim() || null,
      year: input.year,
      photographer_credit: input.photographerCredit.trim(),
      cover_photo_id: input.coverPhotoId,
      status: "draft",
      published_at: input.status === "published" ? now : null,
      updated_at: now,
    };

    let albumId = id;
    if (input.permissionConfirmed) {
      if (input.permissionNote.trim().length < 10) {
        throw new Error("Add a short note describing how photo permission was obtained.");
      }
      if (!albumId) {
        const { data, error } = await supabase
          .from("gallery_albums")
          .insert({ ...record, created_by: userId })
          .select("id")
          .single();
        throwDatabaseError(error);
        albumId = string((data as Row | null)?.id);
      }
      if (albumId) {
        const { error } = await supabase.from("gallery_album_permissions").upsert({
          album_id: albumId,
          permission_note: input.permissionNote.trim(),
          recorded_at: now,
          recorded_by: userId,
        });
        throwDatabaseError(error);
      }
    } else if (albumId) {
      const { error } = await supabase.from("gallery_album_permissions").delete().eq("album_id", albumId);
      throwDatabaseError(error);
    }

    if (albumId) {
      const { error } = await supabase.from("gallery_albums").update(record).eq("id", albumId);
      throwDatabaseError(error);
    } else {
      const { data, error } = await supabase
        .from("gallery_albums")
        .insert({ ...record, created_by: userId })
        .select("id")
        .single();
      throwDatabaseError(error);
      albumId = string((data as Row | null)?.id);
    }

    if (input.status === "published") {
      const { count, error } = await supabase
        .from("gallery_photos")
        .select("id", { count: "exact", head: true })
        .eq("album_id", albumId);
      throwDatabaseError(error);
      if (!count) throw new Error("Upload at least one photograph before publishing this album.");
      if (!input.coverPhotoId) throw new Error("Choose a cover photograph before publishing this album.");
      const { error: publishError } = await supabase
        .from("gallery_albums")
        .update({ status: "published", published_at: now })
        .eq("id", albumId);
      throwDatabaseError(publishError);
    }

    const album = await this.getAdminAlbum(albumId);
    if (!album) throw new Error("Gallery album not found after saving.");
    return album;
  }

  async addPhoto(albumId: string, userId: string, file: File, altText: string, caption: string): Promise<GalleryPhoto> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery uploads require Supabase configuration.");
    if (!file.size || file.size > MAX_FILE_BYTES) {
      throw new Error("Each photograph must be smaller than 25 MB.");
    }
    if (altText.trim().length > 240) throw new Error("Photograph alt text must be 240 characters or fewer.");
    if (caption.trim().length > 500) throw new Error("Photograph captions must be 500 characters or fewer.");
    const extension = MIME_EXTENSIONS[file.type];
    if (!extension) throw new Error("Upload a JPEG, PNG, WebP, or AVIF photograph.");

    const input = Buffer.from(await file.arrayBuffer());
    if (!matchesSignature(input, file.type)) throw new Error("The file contents do not match its image type.");
    const processor = sharp(input, { limitInputPixels: 80_000_000 });
    const metadata = await processor.metadata();
    if (!metadata.width || !metadata.height || !metadata.format) {
      throw new Error("The image could not be decoded.");
    }
    const expectedFormat = file.type === "image/jpeg" ? "jpeg" : file.type.split("/")[1];
    if (metadata.format !== expectedFormat && !(file.type === "image/avif" && metadata.format === "heif")) {
      throw new Error("The decoded image format does not match the uploaded file type.");
    }
    const swapsDimensions = [5, 6, 7, 8].includes(metadata.orientation ?? 1);
    const width = swapsDimensions ? metadata.height : metadata.width;
    const height = swapsDimensions ? metadata.width : metadata.height;

    const [thumbnail, display] = await Promise.all([
      sharp(input, { limitInputPixels: 80_000_000 })
        .rotate()
        .resize({ width: 720, height: 720, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82, effort: 5 })
        .toBuffer(),
      sharp(input, { limitInputPixels: 80_000_000 })
        .rotate()
        .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88, effort: 5 })
        .toBuffer(),
    ]);

    const supabase = await createSupabaseServerClient();
    const { data: lastPhoto, error: lastPhotoError } = await supabase
      .from("gallery_photos")
      .select("position")
      .eq("album_id", albumId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    throwDatabaseError(lastPhotoError);
    const position = integer((lastPhoto as Row | null)?.position) + 1;
    const originalName = safeFilename(file.name);
    const root = `${userId}/${albumId}/${crypto.randomUUID()}`;
    const paths = {
      original: `${root}.${extension}`,
      thumbnail: `${root}-thumb.webp`,
      display: `${root}-display.webp`,
    };
    const objects = [
      { path: paths.original, body: input, contentType: file.type },
      { path: paths.thumbnail, body: thumbnail, contentType: "image/webp" },
      { path: paths.display, body: display, contentType: "image/webp" },
    ];
    const uploaded: string[] = [];

    try {
      for (const object of objects) {
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(object.path, object.body, { contentType: object.contentType, upsert: false });
        if (error) throw new Error(`Image upload failed: ${error.message}`);
        uploaded.push(object.path);
      }

      const { data, error } = await supabase
        .from("gallery_photos")
        .insert({
          album_id: albumId,
          storage_path: paths.original,
          thumbnail_path: paths.thumbnail,
          display_path: paths.display,
          original_name: originalName,
          alt_text: altText.trim() || `Photograph from ${file.name}`,
          caption: caption.trim(),
          mime_type: file.type,
          file_size: file.size,
          width,
          height,
          position,
          created_by: userId,
        })
        .select("*")
        .single();
      throwDatabaseError(error);
      return mapPhoto(data as Row, true);
    } catch (error) {
      const { error: cleanupError } = await supabase.storage.from(BUCKET).remove(uploaded);
      if (cleanupError) {
        throw new Error(`${error instanceof Error ? error.message : "Image upload failed."} Cleanup failed: ${cleanupError.message}`);
      }
      throw error;
    }
  }

  async reorderPhotos(albumId: string, ids: string[]): Promise<void> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery management requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("gallery_photos").select("id, position").eq("album_id", albumId);
    throwDatabaseError(error);
    const rows = (data ?? []) as Row[];
    if (rows.length !== ids.length || new Set(ids).size !== ids.length || ids.some((id) => !rows.some((row) => row.id === id))) {
      throw new Error("The photo order must include every photograph in this album exactly once.");
    }
    const offset = Math.max(0, ...rows.map((row) => integer(row.position))) + ids.length + 1;
    for (const row of rows) {
      const { error: shiftError } = await supabase
        .from("gallery_photos")
        .update({ position: integer(row.position) + offset })
        .eq("id", string(row.id));
      throwDatabaseError(shiftError);
    }
    for (const [position, id] of ids.entries()) {
      const { error: positionError } = await supabase
        .from("gallery_photos")
        .update({ position })
        .eq("id", id)
        .eq("album_id", albumId);
      throwDatabaseError(positionError);
    }
  }

  async updatePhoto(id: string, albumId: string, input: { altText: string; caption: string }): Promise<GalleryPhoto> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery management requires Supabase configuration.");
    if (!input.altText.trim() || input.altText.trim().length > 240) {
      throw new Error("Add alt text between 1 and 240 characters for accessibility.");
    }
    if (input.caption.trim().length > 500) throw new Error("Photograph captions must be 500 characters or fewer.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("gallery_photos")
      .update({ alt_text: input.altText.trim(), caption: input.caption.trim() })
      .eq("id", id)
      .eq("album_id", albumId)
      .select("*")
      .maybeSingle();
    throwDatabaseError(error);
    if (!data) throw new Error("Gallery photograph not found.");
    return mapPhoto(data as Row, true);
  }

  async removePhoto(id: string, albumId: string): Promise<void> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery management requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("gallery_photos")
      .select("storage_path, thumbnail_path, display_path")
      .eq("id", id)
      .eq("album_id", albumId)
      .maybeSingle();
    throwDatabaseError(error);
    if (!data) throw new Error("Gallery photograph not found.");
    const row = data as Row;
    const paths = [string(row.storage_path), string(row.thumbnail_path), string(row.display_path)];
    const { error: storageError } = await supabase.storage.from(BUCKET).remove(paths);
    if (storageError) throw new Error(`Photograph files could not be removed: ${storageError.message}`);
    const { error: deleteError } = await supabase.from("gallery_photos").delete().eq("id", id).eq("album_id", albumId);
    throwDatabaseError(deleteError);
  }

  async removeAlbum(id: string): Promise<void> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery management requires Supabase configuration.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("gallery_photos")
      .select("storage_path, thumbnail_path, display_path")
      .eq("album_id", id);
    throwDatabaseError(error);
    const paths = (data ?? []).flatMap((photo) => {
      const row = photo as Row;
      return [string(row.storage_path), string(row.thumbnail_path), string(row.display_path)];
    });
    for (let index = 0; index < paths.length; index += 100) {
      const { error: storageError } = await supabase.storage.from(BUCKET).remove(paths.slice(index, index + 100));
      if (storageError) throw new Error(`Album images could not be removed: ${storageError.message}`);
    }
    const { data: deleted, error: deleteError } = await supabase
      .from("gallery_albums")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    throwDatabaseError(deleteError);
    if (!deleted) throw new Error("Gallery album not found.");
  }

  async getPhotoAsset(id: string, size: "thumb" | "display" | "original", includeDrafts = false): Promise<PhotoAsset> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery storage is not configured.");
    const supabase = await createSupabaseServerClient();
    const { data: photo, error } = await supabase.from("gallery_photos").select("*").eq("id", id).maybeSingle();
    throwDatabaseError(error);
    if (!photo) throw new Error("Gallery photograph not found.");
    const row = photo as Row;
    const { data: album, error: albumError } = await supabase
      .from("gallery_albums")
      .select("status")
      .eq("id", string(row.album_id))
      .maybeSingle();
    throwDatabaseError(albumError);
    if (!album || (!includeDrafts && (album as Row).status !== "published")) {
      throw new Error("Gallery photograph not found.");
    }
    const path = size === "thumb"
      ? string(row.thumbnail_path)
      : size === "display"
        ? string(row.display_path)
        : string(row.storage_path);
    const { data: blob, error: downloadError } = await supabase.storage.from(BUCKET).download(path);
    if (downloadError || !blob) {
      throw new Error(`Photograph could not be retrieved: ${downloadError?.message ?? "Storage returned no file."}`);
    }
    return {
      blob,
      mimeType: size === "original" ? string(row.mime_type) : "image/webp",
      filename: string(row.original_name, "wagmi-photo"),
    };
  }

  async getAlbumZipEntries(id: string): Promise<{ title: string; photos: Array<{ id: string; filename: string }> }> {
    if (!editorialDatabaseConfigured()) throw new Error("Gallery storage is not configured.");
    const supabase = await createSupabaseServerClient();
    const { data: album, error: albumError } = await supabase
      .from("gallery_albums")
      .select("id, title, status")
      .eq("id", id)
      .eq("status", "published")
      .maybeSingle();
    throwDatabaseError(albumError);
    if (!album) throw new Error("Published gallery album not found.");
    const { data: photos, error: photosError } = await supabase
      .from("gallery_photos")
      .select("id, original_name")
      .eq("album_id", id)
      .order("position", { ascending: true });
    throwDatabaseError(photosError);
    if (!photos?.length) throw new Error("This gallery album has no photographs.");

    return {
      title: string((album as Row).title),
      photos: (photos as Row[]).map((photo) => ({
        id: string(photo.id),
        filename: safeFilename(string(photo.original_name)),
      })),
    };
  }

}

export const communityGalleryService = new CommunityGalleryService();
export type { AlbumFilters, PhotoAsset };
