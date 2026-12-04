"use client";

export default function EventsError({ reset }: { reset: () => void }) {
  return (
    <main className="bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <p className="font-kicker text-[10px] uppercase tracking-[0.2em] text-accent">WAGMI Club / Events</p>
        <h1 className="mt-4 font-display text-5xl leading-[0.86]">Couldn&apos;t load events.</h1>
        <button type="button" onClick={reset} className="mt-7 border border-foreground px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] hover:bg-foreground hover:text-background">Try again</button>
      </section>
    </main>
  );
}
