import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/session";
import { safeReturnPath } from "@/lib/safe-return-path";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ auth?: string | string[]; next?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const [user, query] = await Promise.all([getCurrentUser(), searchParams]);
  const redirectTo = safeReturnPath(query.next);
  if (user) redirect(redirectTo);
  const authStatus = Array.isArray(query.auth) ? query.auth[0] : query.auth;
  const initialError =
    authStatus === "link-error"
      ? "That email link is invalid or expired. Request a new sign-in email or reset your password."
      : undefined;

  return (
    <main className="bg-background text-foreground">
      <div className="mx-auto grid max-w-6xl lg:grid-cols-2">
        <div className="grain relative hidden min-h-[560px] overflow-hidden bg-surface lg:block">
          <div className="bw-photo absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(115deg, color-mix(in srgb, var(--foreground) 12%, transparent) 0 2px, transparent 2px 16px), radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--foreground) 16%, transparent), transparent 72%)" }} aria-hidden />
          <div className="absolute inset-0 bg-background/45" aria-hidden />
          <div className="brush-slash -right-8 top-12 h-[24px] w-[55%] opacity-95" />
          <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
            <Image
              src="/wagmi-logo.png"
              alt="WAGMI Club logo"
              width={600}
              height={600}
              priority
              className="login-brand-logo h-auto w-56"
            />
          </div>
        </div>
        <section className="mx-auto w-full max-w-md px-4 pb-24 pt-14 sm:px-6 lg:pt-20">
          <p className="kicker text-foreground/60">Welcome back</p>
          <h1 className="font-display mt-4 text-4xl leading-[0.9] text-foreground sm:text-5xl">Sign in to WAGMI</h1>
          <p className="mt-3 text-sm text-foreground/45">
            Your sessions, RSVPs, and streak are waiting.
          </p>
          <div className="rule-t mt-8 pt-8">
            <LoginForm initialError={initialError} redirectTo={redirectTo} />
          </div>
          <p className="mt-6 text-sm text-foreground/45">
            New here?{" "}
            <Link href={`/signup?next=${encodeURIComponent(redirectTo)}`} className="font-semibold text-accent transition hover:text-accent/85">
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}