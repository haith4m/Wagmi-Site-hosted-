import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { LinkButton } from "@/components/ui/button";
import {
  StatCard,
  NextSessionCard,
  JoinedEventRow,
  initials,
} from "@/components/dashboard/dashboard-cards";
import { services } from "@/lib/services";
import { getCurrentUser } from "@/lib/session";
import { daysUntil, isUpcoming } from "@/lib/format";
import { editorialService } from "@/lib/services/editorial";
import {
  SupabaseMembershipService,
  type ApplicationStatus,
} from "@/lib/services/membership";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const profile = await services.profiles.getByUserId(user.id);
  if (profile && !profile.onboardingCompletedAt) redirect("/onboarding");

  const membershipService = new SupabaseMembershipService();
  const [allEvents, participants, community, programmes, applications, enrolments, applicationSettings] = await Promise.all([
    services.events.list(),
    services.events.listRsvpsForUser(user.id),
    services.community.list({ limit: 3 }),
    editorialService.listProgrammes(),
    membershipService.getMemberApplications(user.id),
    membershipService.getMemberEnrolments(user.id),
    membershipService.listApplicationSettings(),
  ]);

  const published = allEvents.filter((e) => e.published);
  const upcoming = published
    .filter((e) => isUpcoming(e))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const nextClubEvent = upcoming[0] ?? null;

  const rsvpEventIds = new Set(participants.map((p) => p.eventId));
  const myEvents = allEvents
    .filter((e) => rsvpEventIds.has(e.id))
    .filter((e) => {
      const rsvp = participants.find((p) => p.eventId === e.id);
      return rsvp ? rsvp.status !== "canceled" : false;
    });
  const myUpcoming = myEvents
    .filter((e) => isUpcoming(e))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const nextMyEvent = myUpcoming[0] ?? nextClubEvent;
  const joinedYear = profile ? new Date(profile.joinedAt).getFullYear() : null;
  const canAccessAdmin = ["super_admin", "event_manager", "content_moderator"].includes(user.role);
  const applicationByProgramme = new Map(applications.map((application) => [application.programmeId, application]));
  const settingByProgramme = new Map(applicationSettings.map((setting) => [setting.programmeId, setting]));
  const activeProgrammes = new Set(enrolments.filter((enrolment) => enrolment.status === "active").map((enrolment) => enrolment.programmeId));
  const applicationStatusLabels: Record<ApplicationStatus, string> = {
    draft: "Draft",
    submitted: "Submitted",
    under_review: "Under review",
    approved: "Approved",
    rejected: "Not approved",
    withdrawn: "Withdrawn",
  };

  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-xs uppercase tracking-[0.22em] text-accent">Dashboard</p>
        <h1 className="mt-3 text-4xl font-display tracking-tight text-foreground sm:text-5xl">
          Good to see you, {profile?.firstName || user.displayName.split(" ")[0]}.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-foreground/60">
          Your running momentum in one place — next sessions, milestones, and what the crew is up to.
        </p>
        {canAccessAdmin && (
          <div className="mt-6">
            <LinkButton href="/admin" variant="secondary">
              Admin dashboard
            </LinkButton>
          </div>
        )}
      </section>

      {/* Stat cards */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Running experience"
            value={profile?.runningExperience ? profile.runningExperience.replace("_", " ") : "—"}
            note="Your running journey"
          />
          <StatCard label="Events on your list" value={String(myEvents.length)} note={`${myUpcoming.length} upcoming`} />
          <StatCard
            label="Next session"
            value={nextMyEvent ? `${Math.max(0, daysUntil(nextMyEvent.date))}d` : "—"}
            note={nextMyEvent ? nextMyEvent.title : "No sessions yet"}
          />
          <StatCard label="Joined WAGMI" value={joinedYear ? String(joinedYear) : "—"} note="Member milestone" />
        </div>
      </section>
<div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        {/* Left column */}
        <div>
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-accent">Next up</p>
              <h2 className="mt-2 text-2xl font-display text-foreground sm:text-3xl">Your next session</h2>
            </div>
            <LinkButton href="/events" variant="secondary" className="!px-4 !py-2 !text-xs">
              All events
            </LinkButton>
          </div>

          {nextMyEvent ? (
            <NextSessionCard event={nextMyEvent} />
          ) : (
            <div className="flex flex-col items-center gap-4 rounded-md border border-dashed border-foreground/15 bg-surface px-6 py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-2xl">🏃</div>
              <h3 className="text-xl font-display text-foreground">No sessions on your list yet</h3>
              <p className="max-w-md text-sm text-foreground/45">
                Join a run, trail or strength session and it&apos;ll show up here with the details you need.
              </p>
              <LinkButton href="/events" className="mt-2">
                Find your first event
              </LinkButton>
            </div>
          )}

          {/* Joined events */}
          <div className="mt-12">
            <div className="mb-6">
              <p className="text-xs uppercase tracking-[0.22em] text-accent">Your calendar</p>
              <h2 className="mt-2 text-2xl font-display text-foreground sm:text-3xl">Joined events</h2>
            </div>
            {myEvents.length === 0 ? (
              <p className="rounded-md border border-foreground/10 bg-surface px-6 py-10 text-center text-sm text-foreground/45">
                When you RSVP to an event it will appear here.
              </p>
            ) : (
              <div className="grid gap-4">
                {myEvents.map((event) => (
                  <JoinedEventRow
                    key={event.id}
                    event={event}
                    rsvp={participants.find((p) => p.eventId === event.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-8">
          {/* Quick profile */}
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Profile</p>
            <div className="mt-4 rounded-md border border-foreground/10 bg-surface p-6">
              <div className="flex items-center gap-4">
                <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-accent text-xl font-display text-accent-ink">
                  {profile?.avatarUrl ? (
                    <Image src={profile.avatarUrl} alt={`${profile.displayName} profile`} fill sizes="64px" className="object-cover" />
                  ) : initials(profile?.displayName ?? user.displayName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xl font-display text-foreground">{profile?.displayName ?? user.displayName}</p>
                  <p className="text-sm text-foreground/45">@{profile?.username ?? user.username}</p>
                </div>
              </div>
              {profile?.bio && <p className="mt-4 text-sm leading-6 text-foreground/60">{profile.bio}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {(profile?.runningInterests ?? []).slice(0, 3).map((i) => (
                  <span key={i} className="rounded-full border border-foreground/10 bg-foreground/5 px-3 py-1 text-xs text-foreground/60">
                    {i}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex gap-3">
                <LinkButton href="/profile" variant="secondary" className="!px-4 !py-2 !text-xs">
                  View profile
                </LinkButton>
                <LinkButton href="/profile" className="!px-4 !py-2 !text-xs">
                  Edit
                </LinkButton>
              </div>
            </div>
          </div>

          {/* Community activity */}
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Community activity</p>
            <div className="mt-4 space-y-4">
              {community.map((post) => (
                <div key={post.id} className="rounded-md border border-foreground/10 bg-surface p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-foreground">{post.authorName}</p>
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-accent">
                      Community
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-foreground">{post.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-foreground/60">{post.body}</p>
                  <p className="mt-3 text-xs text-foreground/35">
                    ❤ {post.likes} · 💬 {post.comments}
                  </p>
                </div>
              ))}
              <LinkButton href="/community" variant="secondary" className="w-full !px-4 !py-2 !text-xs">
                Open the feed
              </LinkButton>
            </div>

            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-accent">Your programme journey</p>
              <div className="mt-4 space-y-3">
                {applications.filter((application) => application.status !== "withdrawn").map((application) => (
                  <Link
                    key={application.id}
                    href={application.programme ? `/programmes/${application.programme.slug}/apply` : "/programmes"}
                    className="block border-y border-foreground/10 py-4 transition hover:border-accent/50"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-display text-xl">{application.programme?.title ?? "WAGMI programme"}</p>
                        <p className="mt-1 text-xs uppercase tracking-[0.12em] text-foreground/45">Application · {applicationStatusLabels[application.status]}</p>
                      </div>
                      <span aria-hidden className="text-accent">→</span>
                    </div>
                    {application.memberFeedback ? (
                      <p className="mt-3 line-clamp-2 text-sm leading-6 text-foreground/60">{application.memberFeedback}</p>
                    ) : null}
                  </Link>
                ))}
                {enrolments.filter((enrolment) => enrolment.status === "active").map((enrolment) => (
                  <Link
                    key={enrolment.id}
                    href={enrolment.programme ? `/programmes/${enrolment.programme.slug}` : "/programmes"}
                    className="block border-y border-accent/35 bg-accent/5 px-4 py-4"
                  >
                    <p className="text-[10px] uppercase tracking-[0.16em] text-accent">Approved participant</p>
                    <p className="mt-2 font-display text-xl">{enrolment.programme?.title ?? "WAGMI programme"}</p>
                  </Link>
                ))}
                {programmes.map((programme) => {
                  const setting = settingByProgramme.get(programme.id);
                  const application = applicationByProgramme.get(programme.id);
                  if (activeProgrammes.has(programme.id) || application) return null;
                  const mode = setting?.applicationMode ?? "closed";
                  return (
                    <div key={programme.id} className="border-y border-foreground/10 py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-display text-xl">{programme.title}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.12em] text-foreground/45">
                            {mode === "open" ? "Applications open" : mode === "invite_only" ? "By invitation" : "Applications closed"}
                          </p>
                        </div>
                        {mode !== "closed" ? (
                          <Link href={`/programmes/${programme.slug}/apply`} className="shrink-0 text-sm underline decoration-accent underline-offset-4">Explore</Link>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
                {applications.length === 0 && programmes.length === 0 ? (
                  <p className="py-4 text-sm text-foreground/45">Programme opportunities will appear here when available.</p>
                ) : null}
                <LinkButton href="/programmes" variant="secondary" className="w-full !px-4 !py-2 !text-xs">
                  Explore programmes
                </LinkButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}