import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HeadingReveal, ScrollReveal } from "@/components/motion/scroll-reveal";
import { editorialService } from "@/lib/services/editorial";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Runner Stories — WAGMI Club",
  description: "First races, personal milestones, race diaries, and the many reasons WAGMI runners show up.",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function isEditor(role?: string): boolean {
  return role === "super_admin" || role === "event_manager" || role === "content_moderator";
}

function formatDate(value: string | null): string {
  if (!value) return "Date not set";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

export default async function StoriesPage({ searchParams }: Props) {
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  const preview = query.preview === "1" && isEditor(user?.role);
  const stories = await editorialService.listStories({ includeDrafts: preview });

  return (
    <main className="bg-background text-foreground">
      {preview ? <p className="bg-accent px-4 py-2 text-center font-kicker text-[11px] uppercase tracking-[0.16em] text-accent-ink">Draft preview — visible only to editors</p> : null}
      <header className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <p className="kicker kicker--beige">WAGMI / Stories</p>
        <HeadingReveal
          as="h1"
          lines={["The people", "behind the miles."]}
          className="mt-5 max-w-5xl font-display text-[clamp(54px,10vw,112px)] leading-[0.82] text-foreground"
        />
        <ScrollReveal className="mt-8 max-w-2xl text-lg leading-8 text-muted">
          First races, personal milestones, race diaries, and the reasons people keep showing up.
          Every story is shared with the runner&apos;s permission.
        </ScrollReveal>
      </header>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8" aria-label="Published runner stories">
        {stories.length ? (
          <div className="space-y-12">
            {stories.map((story, index) => (
              <article key={story.id} className="grid gap-7 border-t border-line pt-8 md:grid-cols-[0.9fr_1.1fr] md:items-center md:gap-14 md:pt-12">
                <ScrollReveal className={index % 2 ? "md:order-2" : ""}>
                  <Link
                    href={`/stories/${story.slug}`}
                    className="group relative block overflow-hidden bg-surface-2"
                    aria-label={`Read ${story.title} by ${story.runnerName}`}
                  >
                    {story.profilePhotoUrl ? (
                      <div className="relative aspect-[4/3]">
                        <Image
                          src={story.profilePhotoUrl}
                          alt={`${story.runnerName}, WAGMI runner`}
                          fill
                          sizes="(max-width: 768px) 100vw, 45vw"
                          className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-[4/3] flex-col justify-between p-6 sm:p-10">
                        <span className="font-kicker text-[11px] uppercase tracking-[0.2em] text-muted">{story.category}</span>
                        <p className="font-display text-[clamp(56px,9vw,112px)] leading-[0.78] text-foreground/10">WAGMI</p>
                        <span className="font-kicker text-[11px] uppercase tracking-[0.2em] text-muted">{story.runnerName}</span>
                      </div>
                    )}
                  </Link>
                </ScrollReveal>

                <div className={index % 2 ? "md:order-1" : ""}>
                  <p className="kicker kicker--muted">{story.category}</p>
                  <h2 className="mt-5 font-display text-[clamp(38px,5vw,68px)] leading-[0.88]">
                    <Link href={`/stories/${story.slug}`} className="transition hover:text-accent">{story.title}</Link>
                  </h2>
                  <p className="mt-4 font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">
                    {story.runnerName} <span className="mx-2 text-accent">/</span> {formatDate(story.publicationDate)}
                  </p>
                  <p className="mt-6 line-clamp-4 max-w-xl whitespace-pre-line text-base leading-7 text-muted">
                    {story.content}
                  </p>
                  {story.tags.length ? (
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {story.tags.map((tag) => (
                        <li key={tag} className="border border-line px-2.5 py-1 font-kicker text-[9px] uppercase tracking-[0.14em] text-muted">{tag}</li>
                      ))}
                    </ul>
                  ) : null}
                  <Link href={`/stories/${story.slug}`} className="mt-6 inline-flex font-kicker text-[11px] uppercase tracking-[0.18em] underline decoration-accent decoration-2 underline-offset-4 transition hover:text-accent">
                    Read the story <span className="ml-3" aria-hidden>→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="border-y border-line py-14">
            <p className="kicker kicker--muted">No published stories yet</p>
            <h2 className="mt-4 max-w-2xl font-display text-4xl leading-[0.9] sm:text-6xl">Real voices, shared on their terms.</h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted">
              Runner profiles and personal stories will appear here only after they have been reviewed
              and approved by the people featured. No profiles have been published yet.
            </p>
          </div>
        )}
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <p className="kicker kicker--muted">Stories live inside the programme</p>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted">
            Follow a race programme alongside the runners&apos; own accounts of the journey.
            <Link href="/programmes" className="ml-1 text-foreground underline decoration-accent underline-offset-4">Explore WAGMI programmes</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
