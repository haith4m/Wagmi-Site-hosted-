import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/password-recovery-forms";

export const metadata = {
  title: "Choose a New Password — WAGMI Club",
};

export default function ResetPasswordPage() {
  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto w-full max-w-md px-4 pb-24 pt-14 sm:px-6 lg:pt-20">
        <p className="kicker text-foreground/60">Account access</p>
        <h1 className="mt-4 font-display text-4xl leading-[0.9] sm:text-5xl">Choose a new password</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/55">
          Set a new password for your WAGMI account.
        </p>
        <div className="rule-t mt-8 pt-8">
          <ResetPasswordForm />
        </div>
        <p className="mt-6 text-sm text-foreground/45">
          Need a fresh link? <Link href="/forgot-password" className="font-semibold text-accent hover:text-accent/85">Request another reset email</Link>.
        </p>
      </section>
    </main>
  );
}
