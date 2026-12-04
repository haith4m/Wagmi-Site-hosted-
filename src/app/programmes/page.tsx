import Image from "next/image";
import Link from "next/link";
import { HeadingReveal, ScrollReveal } from "@/components/motion/scroll-reveal";
import { editorialService } from "@/lib/services/editorial";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Programmes — WAGMI Club",
  description: "Follow WAGMI community race programmes, the training journey, and stories from the runners.",
};

function formatRaceDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

export default async function ProgrammesPage() {
  const programmes = (await editorialService.listProgrammes())
    .filter((programme) => programme.status === "published")
    .sort((a, b) => a.raceDate.localeCompare(b.raceDate));

  return (
    <main className="bg-background text-foreground">
      <header className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <p className="kicker kicker--beige">WAGMI / Programmes</p>
        <HeadingReveal
          as="h1"
          lines={["The work", "behind the race."]}
          className="mt-5 max-w-5xl font-display text-[clamp(54px,10vw,112px)] leading-[0.82] text-foreground"
        />
        <ScrollReveal className="mt-8 max-w-2xl text-lg leading-8 text-muted">
          A closer look at the people, preparation, and shared effort behind WAGMI race programmes.
          Details are added as they are confirmed.
        </ScrollReveal>
      </header>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8" aria-label="Published programmes">
        {programmes.length ? (
          <div className="divide-y divide-line border-y border-line">
            {programmes.map((programme, index) => (
              <article key={programme.id} className="grid gap-8 py-10 md:grid-cols-[1.05fr_0.95fr] md:items-center md:gap-14 md:py-16">
                <ScrollReveal className={index % 2 ? "md:order-2" : ""}>
                  <Link
                    href={`/programmes/${programme.slug}`}
                    className="group relative block overflow-hidden bg-surface-2"
                    aria-label={`Read about ${programme.title}`}
                  >
                    {programme.heroPhotoUrl ? (
                      <div className="relative aspect-[4/3]">
                        <Image
                          src={programme.heroPhotoUrl}
                          alt={`${programme.title} programme`}
                          fill
                          sizes="(max-width: 768px) 100vw, 50vw"
                          className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-[4/3] flex-col justify-between p-6 sm:p-10">
                        <span className="font-kicker text-[11px] uppercase tracking-[0.2em] text-muted">Programme / 2027</span>
                        <p className="font-display text-[clamp(64px,12vw,144px)] leading-[0.76] text-foreground/10">WAGMI</p>
                        <span className="font-kicker text-[11px] uppercase tracking-[0.2em] text-muted">{programme.raceName}</span>
                      </div>
                    )}
                  </Link>
                </ScrollReveal>

                <div className={index % 2 ? "md:order-1" : ""}>
                  <p className="kicker kicker--muted">Programme {String(index + 1).padStart(2, "0")}</p>
                  <h2 className="mt-5 font-display text-[clamp(38px,5vw,68px)] leading-[0.88]">
                    <Link href={`/programmes/${programme.slug}`} className="transition hover:text-accent">
                      {programme.title}
                    </Link>
                  </h2>
                  <p className="mt-5 max-w-xl text-base leading-7 text-muted">{programme.introduction}</p>
                  <div className="mt-7 grid max-w-lg grid-cols-2 gap-6 border-y border-line py-5">
                    <div>
                      <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">Race day</p>
                      <p className="mt-2 text-sm font-medium">{formatRaceDate(programme.raceDate)}</p>
                    </div>
                    <div>
                      <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">Community places</p>
                      <p className="mt-2 font-display text-2xl">{programme.communityPlaces}</p>
                    </div>
                  </div>
                  <Link
                    href={`/programmes/${programme.slug}`}
                    className="mt-6 inline-flex font-kicker text-[11px] uppercase tracking-[0.18em] underline decoration-accent decoration-2 underline-offset-4 transition hover:text-accent"
                  >
                    Enter the programme story <span className="ml-3" aria-hidden>→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="border-y border-line py-12 text-muted">Published programmes will appear here.</p>
        )}
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <p className="kicker kicker--muted">The people in the programme</p>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted">
            Runner profiles and race diaries are published only when the people involved have approved
            their story. <Link href="/stories" className="text-foreground underline decoration-accent underline-offset-4">Explore runner stories</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
