import type { Metadata } from "next";
import { EventsExplorer } from "@/components/events/events-explorer";
import { services } from "@/lib/services";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events",
  description: "Find WAGMI Club runs, races, training sessions and community events in London.",
  alternates: { canonical: "/events" },
  openGraph: {
    title: "WAGMI Club Events",
    description: "Runs, races, training sessions and time together. All paces and experience levels are welcome.",
    url: "/events",
    images: [{ url: "/wagmi-logo.png", alt: "WAGMI Club events" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "WAGMI Club Events",
    description: "Runs, races, training sessions and time together.",
    images: ["/wagmi-logo.png"],
  },
};

export default async function EventsPage() {
  const events = (await services.events.list())
    .filter((event) => event.published && event.status === "published")
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <p className="font-kicker text-[10px] uppercase tracking-[0.2em] text-accent">WAGMI Club / Greenwich</p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[0.86] text-foreground sm:text-6xl lg:text-7xl">What&apos;s happening.</h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg">
          Runs, races and time together. All paces and experience levels are welcome.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <EventsExplorer events={events} />
      </section>
    </main>
  );
}
