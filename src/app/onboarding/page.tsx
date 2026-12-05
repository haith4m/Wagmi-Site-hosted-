import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/membership/onboarding-wizard";
import { getCurrentUser } from "@/lib/session";
import { services } from "@/lib/services";
import { safeReturnPath } from "@/lib/safe-return-path";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const query = await searchParams;
  const redirectTo = safeReturnPath(query.next);
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/onboarding?next=${redirectTo}`)}`);
  const profile = await services.profiles.getByUserId(user.id);
  if (profile?.onboardingCompletedAt) redirect(redirectTo);

  if (!profile) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-20 text-foreground">
        <p className="kicker kicker--muted">Member setup</p>
        <h1 className="mt-4 font-display text-5xl">We couldn&apos;t load your profile.</h1>
        <p className="mt-5 text-muted">Please sign out and back in. If the issue continues, contact WAGMI support.</p>
      </main>
    );
  }

  return <OnboardingWizard profile={profile} redirectTo={redirectTo} />;
}
