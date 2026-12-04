import Link from "next/link";
import Image from "next/image";
import { LinkButton } from "@/components/ui/button";
import { PhotoLightboxGrid, type PhotoTile } from "@/components/gallery/photo-lightbox";
import { HeadingReveal, ScrollReveal } from "@/components/motion/scroll-reveal";
import { ScrollMedia } from "@/components/motion/scroll-media";
import { formatEventDate, formatTime } from "@/lib/format";
import { CATEGORY_LABELS, services } from "@/lib/services";
import { editorialService } from "@/lib/services/editorial";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const dynamic = "force-dynamic";

const GALLERY_FOLD: PhotoTile[] = [
  { id: "crew-in-the-lens", src: "/gallery/IMG_2205.JPG", title: "Crew in the lens", caption: "Post-run pause on the towpath.", tag: "Community" },
  { id: "night-run-crew-riverside", src: "/gallery/night-run-crew-riverside.jpg", title: "Night run, riverside", caption: "A quieter side of the city.", tag: "Run" },
  { id: "support-crew", src: "/gallery/marathon-support-crew.jpg", title: "Support crew", caption: "One of us, all of us.", tag: "Community" },
  { id: "marathon-finisher", src: "/gallery/london-marathon-finisher.jpg", title: "London Marathon finisher", caption: "The day the club got bigger.", tag: "Run" },
  { id: "with-mo-farah", src: "/gallery/with-mo-farah.jpg", title: "With Mo Farah", caption: "A proper London moment.", tag: "Community" },
  { id: "greenwich-dusk", src: "/gallery/greenwich-dusk-riverside.jpg", title: "North Greenwich at dusk", caption: "Where we meet.", tag: "Run" },
];

const SHOP_PROMO_IMAGE = "/wagmi/SnapInsta.to_683552316_17903362827408573_2520629407912285782_n.jpg";

function ukTodayKey() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}

export default async function HomePage() {
  const today = ukTodayKey();
  const [allEvents, allProgrammes, allStories, galleryAlbums, recentGalleryPhotos] = await Promise.all([
    services.events.list(),
    editorialService.listProgrammes(),
    editorialService.listStories(),
    communityGalleryService.listAlbums(),
    communityGalleryService.listPhotos({ limit: 6, offset: 0 }),
  ]);
  const galleryAlbumsById = new Map(galleryAlbums.map((album) => [album.id, album]));
  const communityHighlights: PhotoTile[] = recentGalleryPhotos.photos.map((photo) => {
    const album = galleryAlbumsById.get(photo.albumId);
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
  const seenSeries = new Set<string>();
  const upcomingEvents = allEvents
    .filter((event) => event.published && event.status === "published" && !event.cancelled && event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .filter((event) => {
      if (!event.seriesId) return true;
      if (seenSeries.has(event.seriesId)) return false;
      seenSeries.add(event.seriesId);
      return true;
    })
    .slice(0, 4);
  const featuredProgrammes = allProgrammes
    .filter((programme) => programme.featured)
    .sort((a, b) => a.raceDate.localeCompare(b.raceDate))
    .slice(0, 2);
  const latestStories = allStories.slice(0, 2);

  return (
    <main className="bg-background text-foreground">
      {false && <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl px-4 pb-14 pt-0 sm:px-6 lg:px-8 lg:pb-20">
          <div className="relative aspect-[4/5] sm:aspect-[16/10] lg:aspect-[4/3] overflow-hidden bg-surface-2">
            <ScrollMedia hero className="absolute inset-0"><Image src="/gallery/marathon-support-crew.jpg" alt="WAGMI Club support crew out on course" fill className="photo-cover photo-authentic" priority sizes="100vw" /></ScrollMedia>
            <div className="absolute inset-0 photo-overlay opacity-70" />
            <div className="glass-panel absolute left-4 top-4 flex items-center gap-3 px-3 py-2 sm:left-5 sm:top-5">
              <span className="font-kicker text-[11px] uppercase tracking-[0.22em] text-white/85">London</span>
              <span className="font-kicker text-[11px] uppercase tracking-[0.22em] text-white/50">and beyond</span>
            </div>
            <div className="glass-panel absolute right-4 bottom-4 flex items-center gap-3 px-3 py-2 sm:right-5 sm:bottom-5">
              <span className="font-kicker text-[11px] uppercase tracking-[0.22em] text-white/85">People move differently</span>
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-start px-6 pt-[8%] text-center sm:pt-[7%]">
              <div className="max-w-[92%] sm:max-w-[80%] lg:max-w-[70%]">
                <Link href="/" aria-label="WAGMI Club" className="inline-block">
                  <span
                    className="logo-mask logo-mask--glass block w-[clamp(140px,20vw,260px)]"
                    style={{ aspectRatio: "1 / 1" }}
                  />
                </Link>
                <p className="mt-4 font-kicker text-[11px] uppercase tracking-[0.22em] text-white/90 sm:text-[12px] sm:tracking-[0.26em] [text-shadow:0_1px_12px_rgba(0,0,0,0.45)]">Running · Community · Progress</p>
                <p className="mt-3 font-kicker text-[11px] font-bold uppercase tracking-[0.22em] text-white/80 sm:text-[12px] sm:tracking-[0.26em] [text-shadow:0_1px_12px_rgba(0,0,0,0.45)]">Mondays · 7PM · North Greenwich</p>
                <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                  <LinkButton href="/signup">Join the next run</LinkButton>
                  <LinkButton href="/runs" variant="secondary" className="glass-action !text-white">When and where we run</LinkButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>}

      <section className="grid border-b border-line bg-background lg:min-h-[calc(100svh-82px)] lg:grid-cols-[0.92fr_1.08fr]">
        <div className="order-2 flex min-h-[52svh] items-end px-4 py-14 sm:px-6 sm:py-20 lg:order-1 lg:min-h-0 lg:px-10 lg:py-16 xl:px-16">
          <div className="w-full max-w-2xl lg:ml-auto lg:max-w-xl">
            <ScrollReveal className="font-kicker text-[10px] uppercase tracking-[0.2em] text-accent">WAGMI Club / Greenwich, London</ScrollReveal>
            <HeadingReveal as="h1" lines={["WE'RE ALL", "GONNA MAKE IT."]} className="mt-6 font-display text-[clamp(58px,7.4vw,124px)] leading-[0.78] text-foreground" />
            <ScrollReveal delay={130} className="mt-8 max-w-md text-lg leading-8 text-muted sm:text-xl">The run is just the start.</ScrollReveal>
            <ScrollReveal delay={190} className="mt-9"><LinkButton href="/signup">Join the community</LinkButton></ScrollReveal>
            <ScrollReveal delay={240} className="mt-8 font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">All paces. All backgrounds.</ScrollReveal>
          </div>
        </div>
        <div className="relative order-1 min-h-[56svh] overflow-hidden bg-surface-2 lg:order-2 lg:min-h-0">
          <ScrollMedia hero className="absolute inset-0"><Image src="/gallery/marathon-support-crew.jpg" alt="WAGMI Club support crew out on course" fill className="photo-cover photo-authentic" priority sizes="(max-width: 1024px) 100vw, 55vw" /></ScrollMedia>
          <p className="absolute bottom-5 left-5 font-kicker text-[10px] uppercase tracking-[0.18em] text-white [text-shadow:0_1px_12px_rgba(0,0,0,0.4)]">WAGMI Club / On course</p>
        </div>
      </section>

      <section className="border-y border-line bg-background">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="kicker kicker--beige">Events</p>
              <HeadingReveal as="h2" lines={["WHAT'S COMING UP."]} className="mt-4 font-display text-[clamp(40px,6vw,64px)] leading-[0.86] text-foreground" />
              <ScrollReveal delay={90} className="mt-5 max-w-xl text-base leading-7 text-muted">Runs, races, training and experiences. See what&apos;s happening with WAGMI.</ScrollReveal>
            </div>
            <LinkButton href="/events" variant="secondary">View all events</LinkButton>
          </div>

          {upcomingEvents.length ? (
            <div className="divide-y divide-line">
              {upcomingEvents.map((event, index) => (
                <Link key={event.id} href={`/events/${event.slug}`} className="group grid gap-5 py-7 sm:grid-cols-[94px_1fr_auto] sm:items-center sm:gap-7">
                  <div className={`relative aspect-square overflow-hidden bg-surface-2 ${event.imageUrl ? "" : `bg-gradient-to-br ${event.imageClass}`}`}>
                    {event.imageUrl ? <img src={event.imageUrl} alt="" loading={index === 0 ? "eager" : "lazy"} className="absolute inset-0 h-full w-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0">
                    <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-accent">{CATEGORY_LABELS[event.category] ?? event.category}</p>
                    <h3 className="mt-2 font-display text-3xl leading-[0.9] text-foreground transition group-hover:text-accent sm:text-4xl">{event.title}</h3>
                    <p className="mt-3 font-kicker text-[10px] uppercase tracking-[0.15em] text-muted">{formatEventDate(event.date)} / {formatTime(event.time)} / {event.location}</p>
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{event.description}</p>
                  </div>
                  <span className="font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent decoration-2 underline-offset-4 group-hover:text-accent">View event</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-12 sm:py-16">
              <h3 className="font-display text-3xl leading-[0.9] text-foreground sm:text-4xl">NOTHING SCHEDULED JUST YET.</h3>
              <p className="mt-4 max-w-md text-base leading-7 text-muted">We&apos;re planning what&apos;s next. Check back soon.</p>
              <div className="mt-7 flex flex-wrap gap-5"><Link href="/runs" className="font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">Weekly running sessions</Link><Link href="/community" className="font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">Explore the community</Link></div>
            </div>
          )}
        </div>
      </section>

      <section className="border-b border-line bg-background">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="kicker kicker--beige">The longer effort</p>
              <HeadingReveal as="h2" lines={["Featured programmes."]} className="mt-4 font-display text-[clamp(38px,6vw,64px)] leading-[0.86] text-foreground" />
            </div>
            <LinkButton href="/programmes" variant="secondary">All programmes</LinkButton>
          </div>
          {featuredProgrammes.length ? (
            <div className="divide-y divide-line">
              {featuredProgrammes.map((programme, index) => (
                <Link key={programme.id} href={`/programmes/${programme.slug}`} className="group grid gap-5 py-7 sm:grid-cols-[100px_1fr_auto] sm:items-center sm:gap-8">
                  <span className="font-display text-5xl leading-none text-foreground/15">{String(index + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block font-display text-3xl leading-[0.9] transition group-hover:text-accent sm:text-4xl">{programme.title}</span>
                    <span className="mt-3 block max-w-2xl text-sm leading-6 text-muted">{programme.introduction}</span>
                  </span>
                  <span className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">{programme.communityPlaces} places · {programme.raceDate}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-8 text-sm text-muted">Featured programmes will appear here when published.</p>
          )}
        </div>
      </section>

      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="kicker kicker--beige">Runner stories</p>
              <HeadingReveal as="h2" lines={["The people behind the miles."]} className="mt-4 max-w-4xl font-display text-[clamp(38px,6vw,64px)] leading-[0.86] text-foreground" />
            </div>
            <LinkButton href="/stories" variant="secondary">All stories</LinkButton>
          </div>
          {latestStories.length ? (
            <div className="grid gap-8 pt-8 md:grid-cols-2">
              {latestStories.map((story) => (
                <article key={story.id} className={`grid gap-5 sm:items-center ${story.profilePhotoUrl ? "sm:grid-cols-[0.8fr_1.2fr]" : ""}`}>
                  {story.profilePhotoUrl ? (
                    <Link href={`/stories/${story.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-surface-2">
                      <Image src={story.profilePhotoUrl} alt={`${story.runnerName}, WAGMI runner`} fill sizes="(max-width: 640px) 100vw, 35vw" className="object-cover" />
                    </Link>
                  ) : null}
                  <div>
                    <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-accent">{story.category}</p>
                    <h3 className="mt-3 font-display text-2xl leading-[0.92]">
                      <Link href={`/stories/${story.slug}`} className="hover:text-accent">{story.title}</Link>
                    </h3>
                    <p className="mt-2 font-kicker text-[10px] uppercase tracking-[0.14em] text-muted">{story.runnerName}</p>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted">{story.content}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="max-w-2xl py-8 text-sm leading-6 text-muted">
              No runner stories have been published yet. Profiles will appear here only when runners have approved their story and photographs.
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="relative order-2 lg:order-1 aspect-[4/5] overflow-hidden bg-surface-2">
            <ScrollMedia className="absolute inset-0"><Image src={GALLERY_FOLD[4].src} alt="WAGMI members with Mo Farah" fill className="photo-cover photo-authentic" sizes="(max-width: 1024px) 100vw, 50vw" /></ScrollMedia>
            <div className="absolute inset-0 photo-overlay opacity-50" />
            <div className="absolute left-4 top-4 font-kicker text-[11px] uppercase tracking-[0.22em] text-accent">Community</div>
          </div>
          <div className="order-1 lg:order-2 flex flex-col">
            <p className="kicker kicker--beige">More than running</p>
            <HeadingReveal as="h2" lines={["More than", "running."]} className="mt-4 font-display text-[clamp(40px,7vw,72px)] leading-[0.88] tracking-tight text-foreground" />
            <ScrollReveal delay={120} className="mt-6 max-w-lg text-base leading-7 text-muted">WAGMI is a London-based running community bringing people together through movement, connection and self-improvement.</ScrollReveal>
            <ScrollReveal delay={180} className="mt-4 max-w-lg text-base leading-7 text-muted">All paces. All backgrounds.</ScrollReveal>
            <p className="mt-4 max-w-lg text-base leading-7 text-foreground">A brighter tomorrow, together.</p>
            <div className="mt-8"><LinkButton href="/about">Our story</LinkButton></div>
          </div>
        </div>
      </section>

      {false && <section className="relative overflow-hidden bg-background">
        <div className="mx-auto grid max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="relative aspect-[16/9] overflow-hidden bg-surface-2 lg:aspect-[21/9]">
            <Image src={GALLERY_FOLD[5].src} alt="WAGMI group beside the Thames at night" fill className="photo-cover photo-authentic" priority sizes="100vw" />
            <div className="absolute inset-0 photo-overlay opacity-55" />
            <div className="absolute inset-0 flex flex-col items-start justify-end px-6 sm:px-10 lg:px-14">
              <p className="font-display text-[clamp(28px,5vw,56px)] leading-[0.9] text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.4)]">North Greenwich<br />London<br />and beyond</p>
              <p className="mt-4 font-kicker text-[12px] uppercase tracking-[0.26em] text-white/90 [text-shadow:0_1px_12px_rgba(0,0,0,0.45)]">Good people. Better days.</p>
            </div>
          </div>
        </div>
      </section>}

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mb-10 flex items-end justify-between gap-6">
          <div>
            <p className="kicker kicker--beige">Community highlights</p>
            <HeadingReveal as="h2" lines={["The moments", "in between."]} className="mt-4 font-display text-[clamp(36px,6vw,60px)] leading-[0.88] tracking-tight text-foreground" />
          </div>
          <LinkButton href="/gallery" variant="secondary">See more</LinkButton>
        </div>
        {communityHighlights.length ? (
          <PhotoLightboxGrid photos={communityHighlights} columns="columns-1 sm:columns-2 lg:columns-3" tilt />
        ) : (
          <p className="border-y border-dashed border-line py-8 text-sm text-muted">
            Community photographs will appear here after WAGMI administrators confirm permission to share them.
          </p>
        )}
      </section>

      <section className="relative overflow-hidden bg-surface">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 px-4 py-20 sm:px-6 lg:px-8">
          <div className="relative aspect-[4/5] overflow-hidden bg-surface-2">
            <ScrollMedia className="absolute inset-0"><Image src={GALLERY_FOLD[3].src} alt="WAGMI race finisher with medal" fill className="photo-cover photo-authentic" sizes="(max-width: 1024px) 100vw, 45vw" /></ScrollMedia>
            <div className="absolute inset-0 photo-overlay opacity-40" />
          </div>
          <div className="flex flex-col">
            <p className="kicker kicker--beige">The story</p>
            <HeadingReveal as="h2" lines={["It started with", "one run."]} className="mt-4 font-display text-[clamp(36px,6vw,56px)] leading-[0.9] tracking-tight text-foreground" />
            <p className="mt-6 max-w-lg text-base leading-7 text-muted">WAGMI was built around running, community and helping people move forward — one run, one conversation, one better day at a time.</p>
            <p className="mt-4 text-base leading-7 text-foreground">We are all gonna make it. Slowly. Together.</p>
            <div className="mt-8"><LinkButton href="/about">Our story</LinkButton></div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-background">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="relative aspect-[4/5] overflow-hidden bg-surface-2">
            <ScrollMedia className="absolute inset-0"><Image src={SHOP_PROMO_IMAGE} alt="WAGMI Club clothing" fill className="photo-cover photo-authentic" priority sizes="(max-width: 1024px) 100vw, 45vw" /></ScrollMedia>
            <div className="absolute inset-0 photo-overlay opacity-45" />
            <div className="absolute left-4 top-4 font-kicker text-[11px] uppercase tracking-[0.22em] text-white/85">WAGMI CLUB SHOP</div>
          </div>
          <div className="flex flex-col">
            <p className="kicker kicker--beige">Shop</p>
            <HeadingReveal as="h2" lines={["Wear the", "movement."]} className="mt-4 font-display text-[clamp(40px,7vw,72px)] leading-[0.88] tracking-tight text-foreground" />
            <p className="mt-3 font-kicker text-[12px] uppercase tracking-[0.24em] text-muted">WAGMI Club Shop</p>
            <p className="mt-6 max-w-md text-base leading-7 text-muted">Clothing made for the run, the recovery day, and everything in between. Designed in London, built to last more than one season.</p>
            <div className="mt-8"><LinkButton href="/shop">Browse shop</LinkButton></div>
          </div>
        </div>
      </section>
    </main>
  );
}
