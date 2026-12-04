import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditorialMedia } from "@/components/editorial/editorial-media";
import { HeadingReveal, ScrollReveal } from "@/components/motion/scroll-reveal";
import { getCurrentUser } from "@/lib/session";
import { editorialService } from "@/lib/services/editorial";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function isEditor(role?: string): boolean {
  return role === "super_admin" || role === "event_manager" || role === "content_moderator";
}

function formatDate(value: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function storyExcerpt(content: string): string {
  const plainText = content.replace(/\s+/g, " ").trim();
  return plainText.length > 180 ? `${plainText.slice(0, 177)}…` : plainText;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const preview = query.preview === "1" && isEditor(user?.role);
  const story = await editorialService.getStoryBySlug(slug, preview);
  if (!story) return { title: "Story not found — WAGMI Club" };

  const description = storyExcerpt(story.content);
  return {
    title: `${story.title} — WAGMI Stories`,
    description,
    alternates: { canonical: `/stories/${story.slug}` },
    robots: preview ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title: story.title,
      description,
      url: `/stories/${story.slug}`,
      publishedTime: story.publicationDate ? `${story.publicationDate}T00:00:00.000Z` : undefined,
      images: story.profilePhotoUrl ? [{ url: story.profilePhotoUrl }] : undefined,
    },
    twitter: {
      card: story.profilePhotoUrl ? "summary_large_image" : "summary",
      title: story.title,
      description,
      images: story.profilePhotoUrl ? [story.profilePhotoUrl] : undefined,
    },
  };
}

export default async function RunnerStoryPage({ params, searchParams }: Props) {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const preview = query.preview === "1" && isEditor(user?.role);
  const story = await editorialService.getStoryBySlug(slug, preview);
  if (!story) notFound();

  const programmes = story.programmeId
    ? await editorialService.listProgrammes({ includeDrafts: preview })
    : [];
  const programme = programmes.find((item) => item.id === story.programmeId);

  return (
    <main className="bg-background text-foreground">
      {preview ? <p className="bg-accent px-4 py-2 text-center font-kicker text-[11px] uppercase tracking-[0.16em] text-accent-ink">Draft preview — visible only to editors</p> : null}
      <article>
        <header className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 lg:px-8 lg:pb-16 lg:pt-20">
          <p className="kicker kicker--beige">{story.category}</p>
          <HeadingReveal
            as="h1"
            lines={[story.title]}
            className="mt-5 max-w-6xl font-display text-[clamp(48px,9vw,104px)] leading-[0.84] text-foreground"
          />
          <div className="mt-8 flex flex-wrap items-baseline gap-x-6 gap-y-2 border-y border-line py-4">
            <p className="font-display text-2xl">{story.runnerName}</p>
            {story.publicationDate ? (
              <time dateTime={story.publicationDate} className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">
                {formatDate(story.publicationDate)}
              </time>
            ) : null}
            {story.tags.map((tag) => (
              <span key={tag} className="font-kicker text-[9px] uppercase tracking-[0.14em] text-accent">{tag}</span>
            ))}
          </div>
        </header>

        {story.profilePhotoUrl ? (
          <ScrollReveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <figure>
              <div className="relative aspect-[16/9] overflow-hidden bg-surface-2">
                <Image
                  src={story.profilePhotoUrl}
                  alt={`${story.runnerName}, WAGMI runner`}
                  fill
                  priority
                  sizes="100vw"
                  className="object-cover"
                />
              </div>
            </figure>
          </ScrollReveal>
        ) : null}

        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[0.55fr_1.45fr] lg:gap-24 lg:px-8 lg:py-20">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">A WAGMI runner story</p>
            {programme ? (
              <Link href={`/programmes/${programme.slug}`} className="mt-5 block border-t border-line pt-4">
                <p className="font-kicker text-[9px] uppercase tracking-[0.16em] text-accent">Part of the programme</p>
                <p className="mt-2 font-display text-2xl hover:text-accent">{programme.title}</p>
                <span className="mt-3 inline-flex text-sm text-muted underline decoration-accent underline-offset-4">Follow the programme</span>
              </Link>
            ) : null}
            {preview ? (
              <Link href="/admin?tab=stories" className="mt-8 inline-flex font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent underline-offset-4">Back to editorial admin</Link>
            ) : null}
          </aside>

          <div>
            <div className="max-w-3xl space-y-6">
              {story.content.split(/\n{2,}/).filter(Boolean).map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line text-base leading-8 text-foreground/80 sm:text-lg sm:leading-9">
                  {paragraph}
                </p>
              ))}
            </div>

            <EditorialMedia
              photos={story.additionalPhotoUrls}
              videos={story.videoEmbeds}
              label={`Story by ${story.runnerName}`}
            />

            {programme ? (
              <section className="mt-16 border-y border-line py-8">
                <p className="kicker kicker--muted">The wider journey</p>
                <h2 className="mt-4 font-display text-3xl sm:text-5xl">Follow the programme.</h2>
                <Link href={`/programmes/${programme.slug}`} className="mt-5 inline-flex font-kicker text-[11px] uppercase tracking-[0.16em] underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
                  {programme.title} <span className="ml-3" aria-hidden>→</span>
                </Link>
              </section>
            ) : null}
          </div>
        </div>
      </article>
    </main>
  );
}
