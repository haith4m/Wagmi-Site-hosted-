import Image from "next/image";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { HeadingReveal, ScrollReveal } from "@/components/motion/scroll-reveal";
import { ScrollMedia } from "@/components/motion/scroll-media";

export const metadata = {
  title: "Run With Us - WAGMI Club",
  description: "WAGMI running sessions in Greenwich, London. All paces and all experience levels welcome.",
};

type RunFormat = {
  name: string;
  eyebrow: string;
  status: string;
  description: string;
  detail: string;
  schedule?: { label: string; value: string }[];
  sessions?: string[];
};

// Update confirmed times, locations, and formats here as the club schedule develops.
const RUN_FORMATS: RunFormat[] = [
  {
    name: "Easy Run",
    eyebrow: "Community run",
    status: "Confirmed weekly run",
    description: "A relaxed, social run focused on consistency, connection and enjoying running together.",
    detail: "Run at a comfortable conversational pace. No pressure, no racing. All abilities welcome.",
    schedule: [
      { label: "When", value: "Mondays, 7:00 PM" },
      { label: "Where", value: "North Greenwich" },
      { label: "Distance", value: "Around 5K" },
      { label: "Pace", value: "Social / conversational" },
    ],
  },
  {
    name: "Speed Session",
    eyebrow: "Day and location to be confirmed",
    status: "Schedule in development",
    description: "A structured session focused on developing running fitness, speed and confidence.",
    detail: "The weekly day, location and exact schedule have not yet been finalised. Details will be shared once confirmed.",
    sessions: ["Intervals", "Tempo running", "Hill repetitions", "Fartlek", "Running drills"],
  },
  {
    name: "Long Slow Run",
    eyebrow: "Endurance and exploration",
    status: "Schedule to be confirmed",
    description: "A relaxed endurance run focused on building distance, consistency and confidence.",
    detail: "An opportunity to explore routes and develop together without the pressure of racing.",
  },
];

const FIRST_RUN_NOTES = [
  ["Experience", "No previous running experience is needed. Come exactly as you are."],
  ["Pace", "We run to talk. There is no pressure to keep up or race anyone."],
  ["Bring", "Comfortable shoes, water if you need it, and a layer for the weather."],
  ["Join", "Turn up a few minutes before the confirmed Monday run and say hello."],
];

export default function RunsPage() {
  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:px-8 lg:py-20">
        <div>
          <p className="kicker kicker--beige">Greenwich, London</p>
          <HeadingReveal as="h1" lines={["Run with us."]} className="mt-4 font-display text-[clamp(48px,8vw,96px)] leading-[0.86] text-foreground" />
          <ScrollReveal delay={100} className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg">
            WAGMI is for every kind of runner. All paces. All backgrounds. You do not have to be fast to belong.
          </ScrollReveal>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <LinkButton href="#easy-run">See the Monday run</LinkButton>
            <LinkButton href="/gallery" variant="secondary">See the community</LinkButton>
          </div>
        </div>
        <div className="relative aspect-[4/5] overflow-hidden bg-surface-2 sm:aspect-[16/10] lg:aspect-[4/5]">
          <ScrollMedia className="absolute inset-0"><Image src="/gallery/greenwich-dusk-riverside.jpg" alt="North Greenwich at dusk" fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="photo-cover photo-authentic" /></ScrollMedia>
          <div className="absolute inset-0 photo-overlay opacity-45" />
          <p className="absolute bottom-5 left-5 font-kicker text-[11px] uppercase tracking-[0.22em] text-white/90">North Greenwich</p>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="font-kicker text-[11px] uppercase tracking-[0.22em] text-muted">One confirmed weekly meet</p>
          <p className="mt-2 font-display text-2xl text-foreground sm:text-3xl">Monday, 7:00 PM. North Greenwich.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="kicker kicker--beige">Our formats</p>
          <HeadingReveal as="h2" lines={["Move your way."]} className="mt-4 font-display text-[clamp(36px,6vw,64px)] leading-[0.88] text-foreground" />
        </div>
        <div className="mt-12 divide-y divide-line border-y border-line">
          {RUN_FORMATS.map((format, index) => (
            <article key={format.name} id={index === 0 ? "easy-run" : undefined} className="grid gap-8 py-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16 lg:py-14">
              <div>
                <p className="font-kicker text-[11px] uppercase tracking-[0.22em] text-accent">0{index + 1} / {format.eyebrow}</p>
                <h3 className="mt-3 font-display text-3xl text-foreground sm:text-4xl">{format.name}</h3>
                <p className="mt-4 font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">{format.status}</p>
              </div>
              <div>
                <p className="max-w-2xl text-lg leading-8 text-foreground">{format.description}</p>
                <p className="mt-4 max-w-2xl text-base leading-7 text-muted">{format.detail}</p>
                {format.schedule ? (
                  <dl className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    {format.schedule.map((item) => (
                      <div key={item.label} className="border-t border-line pt-3">
                        <dt className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">{item.label}</dt>
                        <dd className="mt-1 font-semibold text-foreground">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {format.sessions ? (
                  <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2" aria-label="Potential speed session formats">
                    {format.sessions.map((session) => (
                      <li key={session} className="font-kicker text-[11px] uppercase tracking-[0.14em] text-foreground/70">{session}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-8">
          <div>
            <p className="kicker kicker--muted">Your first run</p>
            <HeadingReveal as="h2" lines={["Come as you are."]} className="mt-4 font-display text-[clamp(36px,5vw,56px)] leading-[0.9] text-foreground" />
            <p className="mt-5 max-w-md text-base leading-7 text-muted">
              WAGMI is a friendly place to begin. We will make sure you know where to stand, who to speak to, and what is happening before you set off.
            </p>
          </div>
          <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {FIRST_RUN_NOTES.map(([label, detail]) => (
              <div key={label} className="border-t border-line pt-4">
                <h3 className="font-display text-xl text-foreground">{label}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-t border-line pt-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="kicker kicker--beige">See you Monday</p>
            <HeadingReveal as="h2" lines={["Ready when you are."]} className="mt-4 font-display text-3xl text-foreground sm:text-4xl" />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton href="https://maps.google.com/?q=North+Greenwich+London">Get directions</LinkButton>
            <Link href="/community" className="inline-flex items-center justify-center border border-foreground/25 px-6 py-3 text-sm font-bold uppercase tracking-[0.08em] text-foreground transition hover:border-foreground/60 hover:bg-foreground/5">Meet the community</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
