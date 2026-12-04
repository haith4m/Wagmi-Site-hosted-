import Image from "next/image";
import { ScrollReveal } from "@/components/motion/scroll-reveal";

function safeEmbedUrl(source: string): string | null {
  try {
    const url = new URL(source);
    const allowed =
      url.protocol === "https:" &&
      ((url.hostname === "www.youtube-nocookie.com" && url.pathname.startsWith("/embed/")) ||
        (url.hostname === "www.youtube.com" && url.pathname.startsWith("/embed/")) ||
        (url.hostname === "player.vimeo.com" && url.pathname.startsWith("/video/")));
    return allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

export function EditorialMedia({
  photos,
  videos,
  label,
}: {
  photos: string[];
  videos: string[];
  label: string;
}) {
  const validVideos = videos.map(safeEmbedUrl).filter((url): url is string => url !== null);

  return (
    <section className="mt-16 border-t border-line pt-8" aria-label={`${label} media`}>
      <p className="kicker kicker--muted">Photographs and film</p>
      {!photos.length && !validVideos.length ? (
        <p className="mt-4 max-w-xl text-sm leading-7 text-muted">
          Photographs and video will appear here when the programme or story has approved media to share.
        </p>
      ) : null}
      {photos.length ? (
        <div className="mt-6 columns-1 gap-4 sm:columns-2">
          {photos.map((photo, index) => (
            <ScrollReveal key={`${photo}-${index}`} className="mb-4 break-inside-avoid">
              <figure className="mb-4 break-inside-avoid">
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                  <Image
                    src={photo}
                    alt={`${label}, photograph ${index + 1}`}
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
              </figure>
            </ScrollReveal>
          ))}
        </div>
      ) : null}
      {validVideos.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {validVideos.map((video, index) => (
            <div key={`${video}-${index}`} className="aspect-video overflow-hidden bg-surface-2">
              <iframe
                src={video}
                title={`${label} video ${index + 1}`}
                loading="lazy"
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
