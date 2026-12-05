import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProgrammeApplicationForm } from "@/components/membership/programme-application-form";
import { getCurrentUser } from "@/lib/session";
import { services } from "@/lib/services";
import { editorialService } from "@/lib/services/editorial";
import { SupabaseMembershipService } from "@/lib/services/membership";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const programme = await editorialService.getProgrammeBySlug(slug);
  return {
    title: programme ? `Apply — ${programme.title} — WAGMI Club` : "Programme application — WAGMI Club",
    robots: { index: false, follow: false },
  };
}

export default async function ProgrammeApplicationPage({ params }: Props) {
  const { slug } = await params;
  const programme = await editorialService.getProgrammeBySlug(slug);
  if (!programme) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/programmes/${slug}/apply`)}`);
  const profile = await services.profiles.getByUserId(user.id);
  if (profile && !profile.onboardingCompletedAt) {
    redirect(`/onboarding?next=${encodeURIComponent(`/programmes/${slug}/apply`)}`);
  }

  const membership = new SupabaseMembershipService();
  const [settings, application, invitation] = await Promise.all([
    membership.getApplicationSettings(programme.id),
    membership.getMemberApplication(user.id, programme.id),
    membership.getMemberInvitation(user.id, programme.id),
  ]);

  return (
    <main className="bg-background text-foreground">
      <header className="mx-auto max-w-5xl px-5 pb-10 pt-14 sm:px-8 sm:pt-20">
        <p className="kicker kicker--beige">WAGMI / Programme application</p>
        <h1 className="mt-5 max-w-4xl font-display text-[clamp(48px,9vw,92px)] leading-[0.86]">
          A place in the work.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-muted">
          {programme.title} · {new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${programme.raceDate}T00:00:00.000Z`))}
        </p>
        <Link href={`/programmes/${programme.slug}`} className="mt-5 inline-flex font-kicker text-[10px] uppercase tracking-[0.16em] underline decoration-accent underline-offset-4">
          Return to programme
        </Link>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
        {settings ? (
          <ProgrammeApplicationForm
            programmeId={programme.id}
            programmeTitle={programme.title}
            questions={settings.questions}
            application={application}
            applicationMode={settings.applicationMode}
            invitation={invitation}
          />
        ) : (
          <p className="border-y border-line py-8 text-sm leading-7 text-muted">
            Applications for this programme are not configured yet.
          </p>
        )}
      </section>
    </main>
  );
}
