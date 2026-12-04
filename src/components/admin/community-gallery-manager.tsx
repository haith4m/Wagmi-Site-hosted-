"use client";

import Image from "next/image";
import { useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Event, GalleryAdminAlbum, GalleryPhoto } from "@/types";

type Props = { albums: GalleryAdminAlbum[]; events: Event[] };
type UploadItem = { id: string; name: string; progress: number; status: "queued" | "uploading" | "done" | "failed"; error?: string };

function messageFrom(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function uploadFile(
  albumId: string,
  file: File,
  progress: (value: number) => void,
): Promise<GalleryPhoto> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", file);
    const request = new XMLHttpRequest();
    request.open("POST", `/api/community-gallery/albums/${albumId}/photos`);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error("Network error while uploading the photograph."));
    request.onload = () => {
      let result: { photo?: GalleryPhoto; error?: string };
      try {
        result = JSON.parse(request.responseText) as { photo?: GalleryPhoto; error?: string };
      } catch {
        reject(new Error("The upload server returned an invalid response."));
        return;
      }
      if (request.status < 200 || request.status >= 300 || !result.photo) {
        reject(new Error(result.error || "Photograph upload failed."));
        return;
      }
      resolve(result.photo);
    };
    request.send(formData);
  });
}

export function CommunityGalleryManager({ albums, events }: Props) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<GalleryAdminAlbum | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");

  async function selectAlbum(id: string) {
    setSelectedId(id);
    setLoadingId(id);
    setLoadError("");
    try {
      const response = await fetch(`/api/community-gallery/albums/${id}`);
      const result = await response.json() as { album?: GalleryAdminAlbum; error?: string };
      if (!response.ok || !result.album) throw new Error(result.error || "Album details could not be loaded.");
      setSelectedAlbum(result.album);
    } catch (error) {
      setLoadError(messageFrom(error, "Album details could not be loaded."));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
      <aside>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl">Community Gallery</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Create albums, organise photographs and publish only when permission is recorded.</p>
          </div>
          <button
            type="button"
            onClick={() => { setSelectedId(null); setSelectedAlbum(null); setLoadError(""); }}
            className="shrink-0 rounded-full bg-accent px-4 py-2 font-kicker text-[10px] uppercase tracking-[0.14em] text-accent-ink"
          >
            New album
          </button>
        </div>
        {loadError ? <p role="alert" className="mt-4 text-sm text-danger">{loadError}</p> : null}
        {!albums.length ? <p className="mt-6 text-sm text-muted">No albums yet. Create a draft to start an archive.</p> : (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {albums.map((album) => (
              <li key={album.id}>
                <button
                  type="button"
                  onClick={() => void selectAlbum(album.id)}
                  aria-current={selectedId === album.id ? "true" : undefined}
                  className={`flex w-full items-center gap-4 py-4 text-left ${selectedId === album.id ? "text-accent" : "text-foreground"}`}
                >
                  {album.coverPhotoId ? (
                    <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded">
                      <Image src={`/api/community-gallery/photos/${album.coverPhotoId}/image?size=thumb&preview=1`} alt="" fill unoptimized sizes="80px" loading="lazy" className="object-cover" />
                    </span>
                  ) : <span aria-hidden="true" className="h-16 w-20 rounded bg-surface-2" />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3 font-display text-lg">
                      <span className="truncate">{album.title}</span>
                      <span className={`font-kicker text-[9px] uppercase tracking-[0.14em] ${album.status === "published" ? "text-accent" : "text-muted"}`}>{album.status}</span>
                    </span>
                    <span className="mt-1 block text-xs text-muted">{album.year} · {album.photoCount} photos</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section>
        {loadingId ? <p role="status" className="py-10 text-sm text-muted">Loading album…</p> : (
          <AlbumEditor
            key={selectedAlbum ? `${selectedAlbum.id}-${selectedAlbum.updatedAt}` : selectedId ?? "new-album"}
            album={selectedAlbum}
            events={events}
            onSaved={(album) => {
              setSelectedId(album.id);
              setSelectedAlbum(album);
              router.refresh();
            }}
            onDeleted={() => {
              setSelectedId(null);
              setSelectedAlbum(null);
              router.refresh();
            }}
          />
        )}
      </section>
    </div>
  );
}

function AlbumEditor({
  album,
  events,
  onSaved,
  onDeleted,
}: {
  album: GalleryAdminAlbum | null;
  events: Event[];
  onSaved: (album: GalleryAdminAlbum) => void;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const [eventId, setEventId] = useState(album?.eventId ?? "");
  const [photos, setPhotos] = useState(album?.photos ?? []);
  const [coverPhotoId, setCoverPhotoId] = useState(album?.coverPhotoId ?? "");
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [orderChanged, setOrderChanged] = useState(false);
  const selectedEvent = events.find((event) => event.id === eventId);
  const uploading = uploads.some((item) => item.status === "queued" || item.status === "uploading");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const payload = {
      title: data.get("title"),
      slug: data.get("slug"),
      description: data.get("description"),
      eventId: data.get("eventId"),
      eventDate: data.get("eventDate"),
      eventCategory: data.get("eventCategory"),
      raceProgramme: data.get("raceProgramme"),
      year: data.get("year"),
      photographerCredit: data.get("photographerCredit"),
      coverPhotoId: coverPhotoId || null,
      permissionConfirmed: data.has("permissionConfirmed"),
      permissionNote: data.get("permissionNote"),
      status: submitter?.value === "published" ? "published" : "draft",
    };
    setBusy(true);
    setError("");
    try {
      const response = await fetch(album ? `/api/community-gallery/albums/${album.id}` : "/api/community-gallery/albums", {
        method: album ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { album?: GalleryAdminAlbum; error?: string };
      if (!response.ok || !result.album) throw new Error(result.error || "Album could not be saved.");
      setPhotos(result.album.photos);
      setCoverPhotoId(result.album.coverPhotoId ?? "");
      onSaved(result.album);
      router.refresh();
    } catch (reason) {
      setError(messageFrom(reason, "Album could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  async function uploadBatch(files: FileList | File[]) {
    if (!album) {
      setError("Save the album as a draft before uploading photographs.");
      return;
    }
    const filesToUpload = Array.from(files).filter((file) => file.type.startsWith("image/"));
    if (!filesToUpload.length) {
      setError("Choose JPEG, PNG, WebP or AVIF photographs.");
      return;
    }
    const items = filesToUpload.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      progress: 0,
      status: "queued" as const,
    }));
    setUploads((current) => [...current, ...items]);
    setError("");
    let cursor = 0;
    const workers = Array.from({ length: Math.min(3, filesToUpload.length) }, async () => {
      while (cursor < filesToUpload.length) {
        const index = cursor++;
        const file = filesToUpload[index];
        const item = items[index];
        setUploads((current) => current.map((upload) => upload.id === item.id ? { ...upload, status: "uploading" } : upload));
        try {
          const photo = await uploadFile(album.id, file, (progress) => {
            setUploads((current) => current.map((upload) => upload.id === item.id ? { ...upload, progress } : upload));
          });
          setPhotos((current) => [...current, photo].sort((a, b) => a.position - b.position));
          setUploads((current) => current.map((upload) => upload.id === item.id ? { ...upload, status: "done", progress: 100 } : upload));
        } catch (reason) {
          setUploads((current) => current.map((upload) => upload.id === item.id ? { ...upload, status: "failed", error: messageFrom(reason, "Upload failed.") } : upload));
        }
      }
    });
    await Promise.all(workers);
    router.refresh();
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void uploadBatch(event.dataTransfer.files);
  }

  async function saveOrder() {
    if (!album) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/community-gallery/albums/${album.id}/photos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoIds: photos.map((photo) => photo.id) }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Photograph order could not be saved.");
      setOrderChanged(false);
      router.refresh();
    } catch (reason) {
      setError(messageFrom(reason, "Photograph order could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAlbum() {
    if (!album || !window.confirm(`Permanently delete "${album.title}" and all its photographs?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/community-gallery/albums/${album.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Album could not be deleted.");
      onDeleted();
    } catch (reason) {
      setError(messageFrom(reason, "Album could not be deleted."));
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(photo: GalleryPhoto) {
    if (!album || !window.confirm(`Delete "${photo.originalName}"?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/community-gallery/albums/${album.id}/photos/${photo.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Photograph could not be deleted.");
      const next = photos.filter((item) => item.id !== photo.id);
      setPhotos(next);
      if (coverPhotoId === photo.id) setCoverPhotoId("");
    } catch (reason) {
      setError(messageFrom(reason, "Photograph could not be deleted."));
    } finally {
      setBusy(false);
    }
  }

  function movePhoto(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    setPhotos(next);
    setOrderChanged(true);
  }

  return (
    <div>
      <div className="mb-6">
        <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-accent">{album ? "Edit album" : "New archive"}</p>
        <h3 className="mt-2 font-display text-3xl">{album?.title ?? "Create an album"}</h3>
      </div>

      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Album title
            <input name="title" required maxLength={140} defaultValue={album?.title} className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
          </label>
          <label className="block text-sm font-semibold">Shareable URL slug
            <input name="slug" maxLength={140} defaultValue={album?.slug} placeholder="leave blank to use title" className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
          </label>
        </div>
        <label className="block text-sm font-semibold">Description
          <textarea name="description" rows={3} maxLength={8000} defaultValue={album?.description} className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Associate with an existing event
            <select name="eventId" value={eventId} onChange={(event) => setEventId(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground">
              <option value="">Standalone activity (no event record)</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.title} — {event.date}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Race or programme
            <input name="raceProgramme" maxLength={120} defaultValue={album?.raceProgramme ?? ""} placeholder="Optional" className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
          </label>
        </div>
        {selectedEvent ? (
          <div className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
            Event details from the event record: <strong className="text-foreground">{selectedEvent.category}</strong> · {selectedEvent.date} · {selectedEvent.location}
            <input type="hidden" name="eventDate" value={selectedEvent.date} />
            <input type="hidden" name="eventCategory" value={selectedEvent.category} />
            <input type="hidden" name="year" value={selectedEvent.date.slice(0, 4)} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-semibold">Activity date
              <input name="eventDate" type="date" defaultValue={album?.eventDate ?? ""} className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
            </label>
            <label className="block text-sm font-semibold">Category
              <select name="eventCategory" defaultValue={album?.eventCategory ?? "Community"} className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground">
                {["Community Run", "Training Session", "Race", "Social", "Community Event", "Special Event", "Community", "Trail", "Wellbeing"].map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Year
              <input name="year" type="number" min={1900} max={2200} defaultValue={album?.year ?? new Date().getFullYear()} required className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
            </label>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Photographer credit
            <input name="photographerCredit" maxLength={160} defaultValue={album?.photographerCredit} placeholder="Optional" className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
          </label>
          <label className="block text-sm font-semibold">Album cover
            <select value={coverPhotoId} onChange={(event) => setCoverPhotoId(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" disabled={!photos.length}>
              <option value="">Choose after adding photographs</option>
              {photos.map((photo) => <option key={photo.id} value={photo.id}>{photo.originalName}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-2 text-sm font-semibold">Permission to publish</legend>
          <label className="flex items-start gap-3 text-sm text-foreground/80">
            <input name="permissionConfirmed" type="checkbox" defaultChecked={album?.permissionConfirmed} className="mt-1 accent-accent" />
            I confirm WAGMI has permission to publish the photographs in this album.
          </label>
          <label className="mt-4 block text-sm font-semibold">Private permission record
            <textarea name="permissionNote" rows={2} minLength={10} defaultValue={album?.permissionNote} placeholder="Record how and when permission was obtained. This note is admin-only." className="mt-2 w-full rounded-xl border border-line bg-background px-4 py-3 text-foreground" />
          </label>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <button type="submit" name="status" value="draft" disabled={busy || uploading} className="rounded-full border border-line px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] hover:border-accent disabled:opacity-50">
            {album?.status === "published" ? "Unpublish / save draft" : "Save draft"}
          </button>
          <button type="submit" name="status" value="published" disabled={busy || uploading || !photos.length || !coverPhotoId} className="rounded-full bg-foreground px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-background hover:bg-accent hover:text-accent-ink disabled:opacity-50">
            {album?.status === "published" ? "Update publication" : "Publish album"}
          </button>
          {album ? <button type="button" onClick={() => void deleteAlbum()} disabled={busy || uploading} className="ml-auto font-kicker text-[10px] uppercase tracking-[0.16em] text-danger underline underline-offset-4 disabled:opacity-50">Delete album</button> : null}
        </div>
      </form>

      {album ? (
        <section className="mt-10">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h4 className="font-display text-2xl">Photographs</h4>
              <p className="mt-1 text-sm text-muted">{photos.length} attached · Original files remain available for download.</p>
            </div>
            {orderChanged ? <button type="button" onClick={() => void saveOrder()} disabled={busy} className="rounded-full border border-line px-4 py-2 text-xs font-semibold hover:border-accent disabled:opacity-50">Save order</button> : null}
          </div>

          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${dragging ? "border-accent bg-accent/5" : "border-line"}`}
          >
            <p className="font-display text-xl">Drop photographs here</p>
            <p className="mt-1 text-sm text-muted">JPEG, PNG, WebP or AVIF · up to 25 MB per image</p>
            <label className="mt-4 inline-flex cursor-pointer rounded-full bg-foreground px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-background">
              Choose multiple files
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" onChange={(event) => { if (event.target.files) void uploadBatch(event.target.files); event.currentTarget.value = ""; }} />
            </label>
          </div>

          {uploads.length ? (
            <ul className="mt-4 space-y-2" aria-live="polite">
              {uploads.map((upload) => (
                <li key={upload.id} className="rounded-lg border border-line p-3 text-sm">
                  <div className="flex justify-between gap-4"><span className="truncate">{upload.name}</span><span>{upload.status === "done" ? "Uploaded" : upload.status === "failed" ? "Failed" : `${upload.progress}%`}</span></div>
                  <div className="mt-2 h-1.5 rounded bg-surface-2"><div className={`h-full rounded ${upload.status === "failed" ? "bg-danger" : "bg-accent"}`} style={{ width: `${upload.progress}%` }} /></div>
                  {upload.error ? <p className="mt-1 text-xs text-danger">{upload.error}</p> : null}
                </li>
              ))}
            </ul>
          ) : null}

          <ol className="mt-6 divide-y divide-line border-y border-line">
            {photos.map((photo, index) => (
              <PhotoEditor
                key={photo.id}
                albumId={album.id}
                photo={photo}
                index={index}
                total={photos.length}
                isCover={photo.id === coverPhotoId}
                busy={busy || uploading}
                onMove={movePhoto}
                onDelete={() => void removePhoto(photo)}
                onUpdated={(updated) => setPhotos((current) => current.map((item) => item.id === updated.id ? updated : item))}
                onSetCover={() => setCoverPhotoId(photo.id)}
              />
            ))}
          </ol>
        </section>
      ) : (
        <p className="mt-8 rounded-xl bg-surface p-4 text-sm text-muted">Save a draft album before adding photographs. Uploads are stored privately until the album is published.</p>
      )}
      {error ? <p role="alert" className="mt-5 text-sm text-danger">{error}</p> : null}
    </div>
  );
}

function PhotoEditor({
  albumId,
  photo,
  index,
  total,
  isCover,
  busy,
  onMove,
  onDelete,
  onUpdated,
  onSetCover,
}: {
  albumId: string;
  photo: GalleryPhoto;
  index: number;
  total: number;
  isCover: boolean;
  busy: boolean;
  onMove: (index: number, direction: -1 | 1) => void;
  onDelete: () => void;
  onUpdated: (photo: GalleryPhoto) => void;
  onSetCover: () => void;
}) {
  const [altText, setAltText] = useState(photo.altText);
  const [caption, setCaption] = useState(photo.caption);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveMetadata() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/community-gallery/albums/${albumId}/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ altText, caption }),
      });
      const result = await response.json() as { photo?: GalleryPhoto; error?: string };
      if (!response.ok || !result.photo) throw new Error(result.error || "Photograph details could not be saved.");
      onUpdated(result.photo);
    } catch (reason) {
      setError(messageFrom(reason, "Photograph details could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="grid gap-4 py-5 sm:grid-cols-[120px_1fr]">
      <span className="relative h-28 w-full overflow-hidden rounded-lg sm:w-[120px]">
        <Image src={photo.thumbnailUrl} alt={photo.altText} fill unoptimized sizes="120px" loading="lazy" className="object-cover" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">{photo.originalName} <span className="font-normal text-muted">· {photo.width} × {photo.height}</span></p>
          {isCover ? <span className="font-kicker text-[9px] uppercase tracking-[0.14em] text-accent">Cover photo</span> : null}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">Alt text
            <input value={altText} onChange={(event) => setAltText(event.target.value)} maxLength={240} className="mt-1 w-full rounded-lg border border-line bg-background px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold">Caption
            <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={500} className="mt-1 w-full rounded-lg border border-line bg-background px-3 py-2 text-sm" />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <button type="button" disabled={busy || saving} onClick={() => void saveMetadata()} className="underline underline-offset-4 disabled:opacity-50">Save details</button>
          <button type="button" disabled={busy || saving || index === 0} onClick={() => onMove(index, -1)} className="underline underline-offset-4 disabled:opacity-40">Move up</button>
          <button type="button" disabled={busy || saving || index === total - 1} onClick={() => onMove(index, 1)} className="underline underline-offset-4 disabled:opacity-40">Move down</button>
          {!isCover ? <button type="button" disabled={busy || saving} onClick={onSetCover} className="underline underline-offset-4 disabled:opacity-50">Choose as cover</button> : null}
          <a href={photo.downloadUrl} className="underline underline-offset-4">Download original</a>
          <button type="button" disabled={busy || saving} onClick={onDelete} className="text-danger underline underline-offset-4 disabled:opacity-50">Delete</button>
        </div>
        {error ? <p role="alert" className="mt-2 text-xs text-danger">{error}</p> : null}
      </div>
    </li>
  );
}
