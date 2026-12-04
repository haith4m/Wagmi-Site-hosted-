"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";

type SessionUser = { displayName: string; role: string };

const NAV_ITEMS = [
  { href: "/runs", label: "Runs" },
  { href: "/events", label: "Events" },
  { href: "/programmes", label: "Programmes" },
  { href: "/stories", label: "Stories" },
  { href: "/community", label: "Community" },
  { href: "/gallery", label: "Gallery" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About" },
];

function accountHref(user: SessionUser) {
  return user.role === "super_admin" || user.role === "event_manager" ? "/admin" : "/dashboard";
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((response) => response.ok ? response.json() : { user: null })
      .then((data: { user: SessionUser | null }) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => { active = false; };
  }, [pathname]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOpen(false);
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-background">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex shrink-0 items-center" aria-label="WAGMI Club home">
          <span className="logo-mask w-[50px] sm:w-[58px]" style={{ aspectRatio: "1 / 1" }} />
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
            return <Link key={item.href} href={item.href} className={`font-kicker text-[12px] font-bold uppercase tracking-[0.18em] transition ${active ? "text-foreground underline decoration-accent decoration-2 underline-offset-8" : "text-muted hover:text-foreground"}`}>{item.label}</Link>;
          })}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          {user ? (
            <>
              <Link href={accountHref(user)} className="hidden font-kicker text-[12px] font-bold uppercase tracking-[0.16em] text-muted transition hover:text-foreground sm:inline-flex">{user.displayName}</Link>
              <button type="button" onClick={signOut} className="hidden font-kicker text-[12px] font-bold uppercase tracking-[0.16em] text-muted transition hover:text-foreground sm:inline-flex">Sign out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden font-kicker text-[12px] font-bold uppercase tracking-[0.16em] text-muted transition hover:text-foreground sm:inline-flex">Sign in</Link>
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-[13px] font-bold uppercase tracking-[0.06em] text-accent-ink transition hover:bg-accent/85 sm:inline-flex">Join us <span aria-hidden>-&gt;</span></Link>
            </>
          )}

          <button type="button" className="inline-flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden" aria-label="Toggle menu" aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen((value) => !value)}>
            <span className={`h-px w-6 bg-foreground transition ${open ? "translate-y-[3.5px] rotate-45" : ""}`} />
            <span className={`h-px w-6 bg-foreground transition ${open ? "-translate-y-[3.5px] -rotate-45" : ""}`} />
          </button>
        </div>
      </div>

      {open ? (
        <nav id="mobile-navigation" className="fixed inset-x-0 bottom-0 top-[82px] z-[60] flex flex-col overflow-y-auto bg-background px-6 pb-10 pt-8 sm:top-[90px] lg:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-2">
            {NAV_ITEMS.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="rule-t py-4 font-display text-5xl text-foreground">{item.label}</Link>)}
          </div>
          <div className="mt-6 flex items-center justify-between rule-t pt-6"><span className="font-kicker text-[11px] uppercase tracking-[0.22em] text-muted">Theme</span><ThemeToggle /></div>
          {user ? <div className="mt-6 flex gap-5 rule-t pt-6"><Link href={accountHref(user)} onClick={() => setOpen(false)} className="font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent decoration-2 underline-offset-4">Account</Link><button type="button" onClick={signOut} className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted hover:text-foreground">Sign out</button></div> : <Link href="/signup" onClick={() => setOpen(false)} className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-4 text-sm font-bold uppercase tracking-[0.08em] text-accent-ink transition hover:bg-accent/85">Join us <span aria-hidden>-&gt;</span></Link>}
        </nav>
      ) : null}
    </header>
  );
}
