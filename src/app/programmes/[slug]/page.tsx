import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditorialMedia } from "@/components/editorial/editorial-media";
import { HeadingReveal, ScrollReveal } from "@/components/motion/scroll-reveal";
import { getCurrentUser } from "@/lib/session";
import { editorialService } from "@/lib/services/editorial";
import { SupabaseMembershipService } from "@/lib/services/membership";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function isEditor(role?: string): boolean {
  return role === "super_admin" || role === "event_manager" || role === "content_moderator";
}

function formatRaceDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const preview = query.preview === "1" && isEditor(user?.role);
  const programme = await editorialService.getProgrammeBySlug(slug, preview);
  if (!programme) return { title: "Programme not found — WAGMI Club" };

  const description = programme.introduction || `Follow the WAGMI ${programme.raceName} programme.`;
  return {
    title: `${programme.title} — WAGMI Club`,
    description,
    alternates: { canonical: `/programmes/${programme.slug}` },
    robots: preview ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title: programme.title,
      description,
      url: `/programmes/${programme.slug}`,
      images: programme.heroPhotoUrl ? [{ url: programme.heroPhotoUrl }] : undefined,
    },
    twitter: {
      card: programme.heroPhotoUrl ? "summary_large_image" : "summary",
      title: programme.title,
      description,
      images: programme.heroPhotoUrl ? [programme.heroPhotoUrl] : undefined,
    },
  };
}

export default async function ProgrammeDetailPage({ params, searchParams }: Props) {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const preview = query.preview === "1" && isEditor(user?.role);
  const programme = await editorialService.getProgrammeBySlug(slug, preview);
  if (!programme) notFound();

  const stories = await editorialService.listStories({
    includeDrafts: preview,
    programmeId: programme.id,
  });
  const applicationSettings = preview
    ? null
    : await new SupabaseMembershipService().getApplicationSettings(programme.id);

  return (
    <main className="bg-background text-foreground">
      {preview ? <p className="bg-accent px-4 py-2 text-center font-kicker text-[11px] uppercase tracking-[0.16em] text-accent-ink">Draft preview — visible only to editors</p> : null}
      <header className="mx-auto max-w-7xl px-4 pb-12 pt-14 sm:px-6 lg:px-8 lg:pb-20 lg:pt-20">
        <p className="kicker kicker--beige">WAGMI / Programme feature</p>
        <HeadingReveal
          as="h1"
          lines={[programme.title]}
          className="mt-5 max-w-6xl font-display text-[clamp(50px,10vw,116px)] leading-[0.82] text-foreground"
        />
        <ScrollReveal className="mt-8 max-w-3xl text-lg leading-8 text-muted">{programme.introduction}</ScrollReveal>
        <div className="mt-10 grid max-w-3xl grid-cols-2 gap-6 border-y border-line py-5 sm:grid-cols-3">
          <div>
            <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">Race</p>
            <p className="mt-2 text-sm font-medium">{programme.raceName}</p>
          </div>
          <div>
            <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">Race day</p>
            <p className="mt-2 text-sm font-medium">{formatRaceDate(programme.raceDate)}</p>
          </div>
          <div>
            <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">Community places</p>
            <p className="mt-2 font-display text-2xl">{programme.communityPlaces}</p>
          </div>
        </div>
        {!preview && applicationSettings ? (
          <div className="mt-8 flex flex-wrap items-center gap-5">
            {applicationSettings.applicationMode === "open" ? (
              <Link href={`/programmes/${programme.slug}/apply`} className="inline-flex items-center gap-3 bg-accent px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-accent-ink hover:bg-accent/85">
                Apply for this programme <span aria-hidden>→</span>
              </Link>
            ) : (
              <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">
                {applicationSettings.applicationMode === "closed" ? "Applications are currently closed" : "Applications by invitation"}
              </p>
            )}
            {applicationSettings.applicationMode === "invite_only" ? (
              <Link href={`/programmes/${programme.slug}/apply`} className="text-sm underline decoration-accent underline-offset-4">
                Sign in to check an invitation
              </Link>
            ) : null}
          </div>
        ) : null}
      </header>

      {programme.heroPhotoUrl ? (
        <ScrollReveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <figure>
            <div className="relative aspect-[16/9] overflow-hidden bg-surface-2">
              <Image
                src={programme.heroPhotoUrl}
                alt={`${programme.title} programme`}
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
            </div>
          </figure>
        </ScrollReveal>
      ) : null}

      <div className="mx-auto grid max-w-7xl gap-14 px-4 py-14 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 lg:px-8 lg:py-20">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <p className="kicker kicker--muted">On this programme</p>
          <nav aria-label="Programme sections" className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-muted lg:flex-col">
            <a href="#purpose" className="hover:text-foreground">Purpose</a>
            <a href="#training" className="hover:text-foreground">Training journey</a>
            <a href="#participants" className="hover:text-foreground">Runners</a>
            <a href="#updates" className="hover:text-foreground">Updates</a>
            <a href="#stories" className="hover:text-foreground">Related stories</a>
          </nav>
          {preview ? (
            <Link href="/admin?tab=programmes" className="mt-8 inline-flex font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent underline-offset-4">Back to editorial admin</Link>
          ) : null}
        </aside>

        <div className="space-y-14">
          <section id="purpose" className="scroll-mt-28">
            <p className="kicker kicker--beige">01 / Purpose</p>
            <h2 className="mt-4 font-display text-4xl leading-[0.9] sm:text-6xl">Why we&apos;re here.</h2>
            <p className="mt-6 whitespace-pre-line text-base leading-8 text-muted">{programme.purpose || "Programme purpose will be published when confirmed with the participants."}</p>
            {programme.objectives.length ? (
              <ul className="mt-6 space-y-3 border-t border-line pt-5">
                {programme.objectives.map((objective, index) => (
                  <li key={`${objective}-${index}`} className="flex gap-4 text-sm leading-6 text-foreground/80">
                    <span className="font-kicker text-[10px] text-accent">{String(index + 1).padStart(2, "0")}</span>
                    <span>{objective}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="border-y border-line py-8">
            <p className="kicker kicker--muted">Race information</p>
            <p className="mt-4 whitespace-pre-line text-base leading-8 text-muted">{programme.raceInformation || `Race day is ${formatRaceDate(programme.raceDate)}.`}</p>
          </section>

          <section id="training" className="scroll-mt-28">
            <p className="kicker kicker--beige">02 / The work</p>
            <h2 className="mt-4 font-display text-4xl leading-[0.9] sm:text-6xl">The training journey.</h2>
            <p className="mt-6 whitespace-pre-line text-base leading-8 text-muted">{programme.trainingJourney || "The training journey will be shared here once the programme plan is confirmed."}</p>
          </section>

          <section id="participants" className="scroll-mt-28 border-t border-line pt-8">
            <p className="kicker kicker--muted">03 / The runners</p>
            <h2 className="mt-4 font-display text-4xl leading-[0.9] sm:text-5xl">People, not numbers.</h2>
            {stories.length ? (
              <div className="mt-6 divide-y divide-line border-y border-line">
                {stories.map((story) => (
                  <Link key={story.id} href={`/stories/${story.slug}`} className="group flex items-center gap-5 py-5">
                    {story.profilePhotoUrl ? (
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-surface-2">
                        <Image src={story.profilePhotoUrl} alt="" fill sizes="64px" className="object-cover" />
                      </div>
                    ) : null}
                    <div>
                      <p className="font-display text-2xl group-hover:text-accent">{story.runnerName}</p>
                      <p className="mt-1 text-sm text-muted">{story.title}</p>
                    </div>
                    <span className="ml-auto text-accent" aria-hidden>→</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-5 max-w-xl text-sm leading-7 text-muted">
                Runner profiles will appear here only after each runner has approved their story for publication.
              </p>
            )}
          </section>

          <section id="updates" className="scroll-mt-28 border-t border-line pt-8">
            <p className="kicker kicker--beige">04 / Field notes</p>
            <h2 className="mt-4 font-display text-4xl leading-[0.9] sm:text-5xl">Programme updates.</h2>
            <p className="mt-5 whitespace-pre-line text-base leading-8 text-muted">{programme.updates || "Programme updates will appear here as details are confirmed."}</p>
          </section>

          <section id="stories" className="scroll-mt-28 border-t border-line pt-8">
            <p className="kicker kicker--muted">05 / Related stories</p>
            {stories.length ? (
              <div className="mt-5 space-y-4">
                {stories.map((story) => (
                  <Link key={story.id} href={`/stories/${story.slug}`} className="block border-b border-line pb-4">
                    <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-accent">{story.category}</p>
                    <p className="mt-2 font-display text-2xl hover:text-accent">{story.title}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm leading-7 text-muted">Related runner stories will be added when participants choose to share them.</p>
            )}
          </section>

          <EditorialMedia
            photos={programme.additionalPhotoUrls}
            videos={programme.videoEmbeds}
            label={programme.title}
          />
        </div>
      </div>
    </main>
  );
}
