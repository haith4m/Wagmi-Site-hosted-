export default function EventsLoading() {
  return (
    <main className="bg-background text-foreground" aria-busy="true" aria-label="Loading events">
      <section className="mx-auto max-w-7xl animate-pulse px-4 py-20 sm:px-6 lg:px-8">
        <div className="h-3 w-32 bg-surface-2" />
        <div className="mt-5 h-16 max-w-2xl bg-surface-2 sm:h-24" />
        <div className="mt-12 h-12 border-y border-line bg-surface" />
        <div className="mt-10 h-96 border border-line bg-surface" />
      </section>
    </main>
  );
}
