import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/password-recovery-forms";

export const metadata = {
  title: "Reset Password — WAGMI Club",
};

export default function ForgotPasswordPage() {
  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto w-full max-w-md px-4 pb-24 pt-14 sm:px-6 lg:pt-20">
        <p className="kicker text-foreground/60">Account access</p>
        <h1 className="mt-4 font-display text-4xl leading-[0.9] sm:text-5xl">Reset your password</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/55">
          Enter your account email and we’ll send a secure reset link.
        </p>
        <div className="rule-t mt-8 pt-8">
          <ForgotPasswordForm />
        </div>
        <p className="mt-6 text-sm text-foreground/45">
          Or use an email link to sign in from the <Link href="/login" className="font-semibold text-accent hover:text-accent/85">login page</Link>.
        </p>
      </section>
    </main>
  );
}
