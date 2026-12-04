import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoLightboxGrid, type PhotoTile } from "@/components/gallery/photo-lightbox";
import { ShareAlbumButton } from "@/components/gallery/share-album-button";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function dateLabel(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf())
    ? null
    : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const album = await communityGalleryService.getAlbumBySlug(slug);
  if (!album) return { title: "Gallery album not found — WAGMI" };
  return {
    title: `${album.title} — WAGMI Community Gallery`,
    description: album.description || `${album.title}, a community photo album from WAGMI.`,
    openGraph: {
      title: `${album.title} — WAGMI Community Gallery`,
      description: album.description || `Photographs from ${album.title}.`,
      type: "website",
      images: album.coverPhotoId
        ? [{ url: `/api/community-gallery/photos/${album.coverPhotoId}/image?size=display` }]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${album.title} — WAGMI Community Gallery`,
      description: album.description || `Photographs from ${album.title}.`,
    },
  };
}

export default async function GalleryAlbumPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const rawPage = Number(typeof query.page === "string" ? query.page : "0");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 0;
  const album = await communityGalleryService.getAlbumBySlug(slug, page);
  if (!album) notFound();

  const photos: PhotoTile[] = album.photos.map((photo) => ({
    id: photo.id,
    src: photo.thumbnailUrl,
    fullSrc: photo.displayUrl,
    downloadUrl: photo.downloadUrl,
    width: photo.width,
    height: photo.height,
    title: album.title,
    caption: photo.caption || photo.altText,
    alt: photo.altText,
    tag: album.eventCategory ?? album.raceProgramme ?? String(album.year),
  }));
  const totalPages = Math.ceil(album.photoCount / 60);
  const relatedAlbums = (album.eventId || album.raceProgramme
    ? await communityGalleryService.listAlbums({
      eventId: album.eventId ?? undefined,
      raceProgramme: album.eventId ? undefined : album.raceProgramme ?? undefined,
    })
    : []
  ).filter((item) => item.id !== album.id).slice(0, 3);

  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 pb-8 pt-12 sm:px-6 sm:pt-20 lg:px-8">
        <Link href="/gallery" className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted underline decoration-accent underline-offset-4 hover:text-foreground">
          ← Community Gallery
        </Link>
        <p className="mt-8 kicker kicker--beige">{album.eventCategory ?? "WAGMI / Community"}</p>
        <h1 className="mt-4 max-w-5xl font-display text-[clamp(42px,8vw,88px)] leading-[0.86] tracking-tight">{album.title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-muted">
          {album.description || "A collection of miles, moments and memories."}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted">
          {album.eventTitle ? <span>{album.eventTitle}</span> : null}
          {dateLabel(album.eventDate) ? <span>{dateLabel(album.eventDate)}</span> : null}
          {album.raceProgramme ? <span>{album.raceProgramme}</span> : null}
          <span>{album.year}</span>
          <span>{album.photoCount} photographs</span>
          {album.photographerCredit ? <span>Photographs: {album.photographerCredit}</span> : null}
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <ShareAlbumButton />
          <a
            href={`/api/community-gallery/albums/${album.id}/download`}
            className="inline-flex min-h-11 items-center rounded-full bg-foreground px-5 text-sm font-semibold text-background transition hover:bg-accent hover:text-accent-ink"
          >
            Download album ZIP
          </a>
        </div>
        {album.coverPhotoId ? (
          <div className="relative mt-10 aspect-[4/3] max-h-[72vh] overflow-hidden bg-surface">
            <Image
              src={`/api/community-gallery/photos/${album.coverPhotoId}/image?size=display`}
              alt={`${album.title} — album cover`}
              fill
              unoptimized
              sizes="100vw"
              className="object-contain"
            />
          </div>
        ) : null}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4 border-t border-line pt-7">
          <div>
            <p className="kicker kicker--muted">The photographs</p>
            <h2 className="mt-2 font-display text-3xl">In their own order.</h2>
          </div>
          <p className="text-sm text-muted">Original files available to download</p>
        </div>
        <PhotoLightboxGrid photos={photos} columns="columns-1 sm:columns-2 lg:columns-3" tilt />
        {totalPages > 1 ? (
          <nav aria-label="Album pages" className="mt-8 flex items-center justify-between border-t border-line pt-5">
            {page > 0 ? <Link href={`/gallery/${album.slug}?page=${page - 1}`} className="min-h-11 rounded-full border border-line px-5 py-3 text-sm">Previous photographs</Link> : <span />}
            <span className="text-sm text-muted">Page {page + 1} of {totalPages}</span>
            {page + 1 < totalPages ? <Link href={`/gallery/${album.slug}?page=${page + 1}`} className="min-h-11 rounded-full border border-line px-5 py-3 text-sm">More photographs</Link> : <span />}
          </nav>
        ) : null}
      </section>

      {relatedAlbums.length ? (
        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <p className="kicker kicker--muted">Continue the story</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {relatedAlbums.map((related) => (
                <Link key={related.id} href={`/gallery/${related.slug}`} className="border-b border-line py-4 font-display text-xl hover:text-accent">
                  {related.title}<span className="mt-2 block font-sans text-xs text-muted">{related.year} · {related.photoCount} photos</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
