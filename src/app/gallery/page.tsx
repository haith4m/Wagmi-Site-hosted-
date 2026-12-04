import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PhotoLightboxGrid, type PhotoTile } from "@/components/gallery/photo-lightbox";
import { ScrollReveal } from "@/components/motion/scroll-reveal";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Community Gallery — WAGMI",
  description: "A documentary archive of WAGMI community runs, races and shared memories.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function dateLabel(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf())
    ? null
    : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function pageHref(params: SearchParams, page: number): string {
  const query = new URLSearchParams();
  for (const key of ["event", "year", "category", "programme"]) {
    const value = first(params[key]);
    if (value) query.set(key, value);
  }
  if (page > 0) query.set("page", String(page));
  const suffix = query.toString();
  return suffix ? `/gallery?${suffix}` : "/gallery";
}

export default async function GalleryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const rawYear = first(params.year);
  const year = rawYear && /^\d{4}$/.test(rawYear) ? Number(rawYear) : undefined;
  const eventId = first(params.event);
  const category = first(params.category);
  const programme = first(params.programme);
  const rawPage = Number(first(params.page) ?? "0");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 0;
  const filters = { year, eventId, category, raceProgramme: programme };
  const [allAlbums, albums, photoPage] = await Promise.all([
    communityGalleryService.listAlbums(),
    communityGalleryService.listAlbums(filters),
    communityGalleryService.listPhotos({ ...filters, limit: 60, offset: page * 60 }),
  ]);
  const albumsById = new Map(allAlbums.map((album) => [album.id, album]));
  const photos: PhotoTile[] = photoPage.photos.map((photo) => {
    const album = albumsById.get(photo.albumId);
    return {
      id: photo.id,
      src: photo.thumbnailUrl,
      fullSrc: photo.displayUrl,
      downloadUrl: photo.downloadUrl,
      width: photo.width,
      height: photo.height,
      title: album?.title ?? "Community photograph",
      caption: photo.caption || photo.altText,
      alt: photo.altText,
      tag: album?.eventCategory ?? album?.raceProgramme ?? String(album?.year ?? ""),
    };
  });
  const years = [...new Set(allAlbums.map((album) => album.year))].sort((a, b) => b - a);
  const categories = [...new Set(allAlbums.map((album) => album.eventCategory).filter((value): value is string => Boolean(value)))].sort();
  const programmes = [...new Set(allAlbums.map((album) => album.raceProgramme).filter((value): value is string => Boolean(value)))].sort();
  const events = [...new Map(allAlbums.filter((album) => album.eventId && album.eventTitle).map((album) => [album.eventId, { id: album.eventId!, title: album.eventTitle! }])).values()];
  const totalPages = Math.ceil(photoPage.total / 60);

  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <p className="kicker kicker--beige">WAGMI / Community Gallery</p>
        <h1 className="mt-5 font-display text-[clamp(48px,10vw,112px)] leading-[0.82] tracking-tight">THE COMMUNITY.</h1>
        <p className="mt-7 max-w-2xl text-lg leading-8 text-muted sm:text-xl">
          A collection of miles, moments and memories.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <form action="/gallery" className="grid gap-3 border-y border-line py-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted">
            Event
            <select name="event" defaultValue={eventId ?? ""} className="mt-2 w-full rounded-lg border border-line bg-background px-3 py-3 text-sm text-foreground normal-case">
              <option value="">All events</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-muted">
            Year
            <select name="year" defaultValue={year ? String(year) : ""} className="mt-2 w-full rounded-lg border border-line bg-background px-3 py-3 text-sm text-foreground normal-case">
              <option value="">All years</option>
              {years.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-muted">
            Category
            <select name="category" defaultValue={category ?? ""} className="mt-2 w-full rounded-lg border border-line bg-background px-3 py-3 text-sm text-foreground normal-case">
              <option value="">All categories</option>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-muted">
            Race or programme
            <select name="programme" defaultValue={programme ?? ""} className="mt-2 w-full rounded-lg border border-line bg-background px-3 py-3 text-sm text-foreground normal-case">
              <option value="">All programmes</option>
              {programmes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <button type="submit" className="self-end rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-background transition hover:bg-accent hover:text-accent-ink">Filter</button>
          <Link href="/gallery" className="self-end rounded-full border border-line px-5 py-3 text-center text-sm font-semibold transition hover:border-accent">Clear</Link>
        </form>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker kicker--muted">Event albums</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl">Collected together.</h2>
          </div>
          <p className="text-sm text-muted">{albums.length} album{albums.length === 1 ? "" : "s"}</p>
        </div>
        {albums.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {albums.map((album, index) => (
              <ScrollReveal key={album.id} delay={index % 3 * 70}>
                <Link href={`/gallery/${album.slug}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden bg-surface">
                    {album.coverPhotoId ? (
                      <Image
                        src={`/api/community-gallery/photos/${album.coverPhotoId}/image?size=thumb`}
                        alt=""
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.025]"
                      />
                    ) : null}
                    <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <span className="absolute bottom-4 left-4 font-kicker text-[10px] uppercase tracking-[0.2em] text-white">{album.year}</span>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-line py-4">
                    <div>
                      <h3 className="font-display text-2xl leading-tight transition group-hover:text-accent">{album.title}</h3>
                      <p className="mt-2 text-sm text-muted">
                        {[album.eventTitle, album.eventCategory, dateLabel(album.eventDate)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 pt-1 text-xs text-muted">{album.photoCount} photos</span>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        ) : (
          <p className="border-y border-dashed border-line py-10 text-sm text-muted">
            No published albums match these filters.
          </p>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-8">
          <div>
            <p className="kicker kicker--muted">All photos</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl">One moment at a time.</h2>
          </div>
          <p className="text-sm text-muted">{photoPage.total} photographs</p>
        </div>
        {photos.length ? (
          <PhotoLightboxGrid photos={photos} columns="columns-1 sm:columns-2 lg:columns-3" tilt />
        ) : (
          <div className="border-y border-dashed border-line px-6 py-16 text-center">
            <p className="font-kicker text-[10px] uppercase tracking-[0.2em] text-muted">The archive begins here</p>
            <h3 className="mt-3 font-display text-2xl">No photographs have been published yet.</h3>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">WAGMI administrators will add community photographs as permission is confirmed.</p>
          </div>
        )}
        {totalPages > 1 ? (
          <nav aria-label="Gallery pages" className="mt-8 flex items-center justify-between border-t border-line pt-5">
            {page > 0 ? <Link href={pageHref(params, page - 1)} className="min-h-11 rounded-full border border-line px-5 py-3 text-sm">Previous photographs</Link> : <span />}
            <span className="text-sm text-muted">Page {page + 1} of {totalPages}</span>
            {page + 1 < totalPages ? <Link href={pageHref(params, page + 1)} className="min-h-11 rounded-full border border-line px-5 py-3 text-sm">More photographs</Link> : <span />}
          </nav>
        ) : null}
        <ScrollReveal className="mt-8 text-xs leading-5 text-muted">
          Download links provide the original file. Thumbnails and gallery previews are optimised for browsing.
        </ScrollReveal>
      </section>
    </main>
  );
}
