import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/form";
import { RsvpPanel } from "@/components/events/rsvp-panel";
import { ShareEventButton } from "@/components/events/share-event-button";
import { services } from "@/lib/services";
import { getCurrentUser } from "@/lib/session";
import { formatEventDate, formatTime, initials, daysUntil, isUpcoming } from "@/lib/format";

export const dynamic = "force-dynamic";

type EventPageProps = { params: Promise<{ slug: string }> };

const SITE_BASE_URL = new URL("https://wagmiclub.co.uk");

function getSocialImageUrl(imageUrl: string | null): string {
  const fallback = new URL("/wagmi-logo.png", SITE_BASE_URL).toString();
  if (!imageUrl) return fallback;
  try {
    const url = new URL(imageUrl, SITE_BASE_URL);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await services.events.getBySlug(slug);
  if (!event) {
    return { title: "Event not found", robots: { index: false, follow: false } };
  }

  const description = `${formatEventDate(event.date)} at ${formatTime(event.time)} in ${event.location}. ${event.description}`
    .replace(/\s+/g, " ")
    .slice(0, 160);
  const image = getSocialImageUrl(event.imageUrl ?? null);
  const title = `${event.title} | WAGMI Club`;

  return {
    title: event.title,
    description,
    alternates: { canonical: `/events/${event.slug}` },
    robots: event.published ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      title,
      description,
      url: `/events/${event.slug}`,
      siteName: "WAGMI Club",
      locale: "en_GB",
      type: "website",
      images: [{ url: image, alt: `${event.title} — WAGMI Club` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function EventDetailPage({
  params,
}: EventPageProps) {
  const { slug } = await params;
  const event = await services.events.getBySlug(slug);
  if (!event) notFound();

  const user = await getCurrentUser();
  const isAdmin = user?.role === "super_admin" || user?.role === "event_manager";
  // Keep drafts inaccessible to the public.
  if ((!event.published || event.status !== "published") && !isAdmin) notFound();

  const [participants, myRsvp] = await Promise.all([
    isAdmin ? services.events.listParticipants(event.id) : Promise.resolve([]),
    user ? services.events.getRsvp(event.id, user.id) : Promise.resolve(null),
  ]);
  const isFull = event.attending >= event.capacity;
  const d = daysUntil(event.date);
  const upcoming = isUpcoming(event);

  return (
    <main className="bg-background text-foreground">
      <section className="relative h-64 overflow-hidden bg-surface-2 sm:h-80">
        {event.imageUrl ? <img src={event.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
        <div className="absolute inset-0 bg-foreground/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap gap-2">
            <Badge tone="accent">{event.category}</Badge>
            {event.featured && <Badge tone="neutral">Featured</Badge>}
            {!event.published && <Badge tone="warning">Draft</Badge>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Event details</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
              <h1 className="text-3xl font-display tracking-tight text-foreground sm:text-5xl">{event.title}</h1>
              <ShareEventButton title={event.title} text={`${formatEventDate(event.date)} · ${event.location}`} />
            </div>
            {upcoming && (
              <p className="mt-3 text-sm text-accent">
                {d === 0 ? "Happening today" : d === 1 ? "Happening tomorrow" : `In ${d} days`}
              </p>
            )}

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="border-t border-foreground/10 py-4">
                <p className="font-kicker text-[11px] uppercase tracking-[0.18em] text-foreground/45">Date & time</p>
                <p className="mt-2 font-display text-xl text-foreground">{formatEventDate(event.date)}</p>
                <p className="text-sm text-foreground/60">{formatTime(event.time)}{event.endTime ? ` - ${formatTime(event.endTime)}` : ""}</p>
              </div>
              <div className="border-t border-foreground/10 py-4">
                <p className="font-kicker text-[11px] uppercase tracking-[0.18em] text-foreground/45">Location</p>
                <p className="mt-2 font-display text-xl text-foreground">{event.location}</p>
                {event.meetingPoint ? <p className="mt-1 text-sm text-foreground/60">Meet: {event.meetingPoint}</p> : null}
                {event.address ? <p className="mt-1 text-sm text-foreground/60">{event.address}</p> : null}
                {event.mapsUrl ? <a href={event.mapsUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex font-kicker text-[10px] uppercase tracking-[0.14em] text-foreground underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">Open map</a> : null}
              </div>
              <div className="border-t border-foreground/10 py-4">
                <p className="font-kicker text-[11px] uppercase tracking-[0.18em] text-foreground/45">Capacity</p>
                <p className="mt-2 font-display text-xl text-foreground">{event.capacity} people</p>
              </div>
              <div className="border-t border-foreground/10 py-4">
                <p className="font-kicker text-[11px] uppercase tracking-[0.18em] text-foreground/45">Category</p>
                <p className="mt-2 font-display text-xl text-foreground">{event.category}</p>
              </div>
              {event.recurrence ? (
                <div className="border-t border-foreground/10 py-4">
                  <p className="font-kicker text-[11px] uppercase tracking-[0.18em] text-foreground/45">Repeat schedule</p>
                  <p className="mt-2 font-display text-xl text-foreground">
                    {event.recurrence.frequency === "weekly"
                      ? "Weekly"
                      : `Every ${event.recurrence.interval} ${event.recurrence.unit.replace(/s$/, "")}${event.recurrence.interval === 1 ? "" : "s"}`}
                  </p>
                  <p className="text-sm text-foreground/60">
                    {event.recurrence.forever
                      ? "No end date"
                      : event.recurrence.endDate
                        ? `Through ${formatEventDate(event.recurrence.endDate)}`
                        : "End date not set"}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-8">
              <h2 className="text-lg font-display uppercase tracking-[0.18em] text-foreground/60">About the session</h2>
              <p className="mt-4 text-base leading-8 text-foreground/60">{event.description}</p>
            </div>

            {event.cancelled ? <div className="mt-8 border border-danger/40 bg-danger/5 p-5"><p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-danger">This event has been cancelled</p><p className="mt-2 text-sm leading-6 text-muted">Please do not travel to this event. Any updates will be shared through WAGMI channels.</p></div> : null}

            {event.registrationUrl && !event.cancelled ? <div className="mt-8"><a href={event.registrationUrl} target="_blank" rel="noreferrer" className="inline-flex border border-foreground bg-foreground px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-background hover:bg-accent hover:text-accent-ink">{event.registrationLabel || "Register for this event"}</a></div> : null}

            <div className="mt-10">
              <h2 className="text-lg font-display uppercase tracking-[0.18em] text-foreground/60">
                Who&apos;s in ({event.attending})
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {event.attending === 0 ? (
                  <li className="text-sm text-foreground/35">No RSVPs yet — be the first.</li>
                ) : !isAdmin ? (
                  <li className="text-sm text-foreground/60">
                    {event.attending} {event.attending === 1 ? "person is" : "people are"} on the list.
                  </li>
                ) : (
                  participants.slice(0, 12).map((p) => (
                    <li key={p.id} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent/20 text-xs font-display text-accent" title={p.displayName}>
                      {initials(p.displayName)}
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>

          <div className="lg:sticky lg:top-24 self-start">
            {event.cancelled ? <div className="border border-danger/35 p-6"><p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-danger">RSVPs are closed</p><p className="mt-3 text-sm leading-6 text-muted">This event is no longer going ahead.</p></div> : <RsvpPanel event={event} hasRsvp={myRsvp !== null} isFull={isFull} />}
            {isAdmin && (
              <div className="mt-5 space-y-3 rounded-md border border-foreground/10 bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-foreground/45">Admin</p>
                <div className="flex flex-col gap-2 text-sm">
                  <Link href={`/events/${event.slug}/edit`} className="rounded-xl border border-foreground/10 bg-foreground/5 px-3 py-2.5 font-semibold text-foreground transition hover:bg-foreground/10">
                    Edit event
                  </Link>
                  <Link
                    href={`/admin?open=${event.id}`}
                    className="rounded-xl border border-foreground/10 bg-foreground/5 px-3 py-2.5 font-semibold text-foreground transition hover:bg-foreground/10"
                  >
                    Manage attendance
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
