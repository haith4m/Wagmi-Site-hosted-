"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Event } from "@/types";
import { CATEGORY_LABELS } from "@/lib/services/event-constants";
import { formatEventDate, formatTime } from "@/lib/format";

type ViewMode = "calendar" | "list";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PUBLIC_EVENT_CATEGORIES = ["Community Run", "Training Session", "Race", "Social", "Community Event", "Special Event"];

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function ukTodayKey() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Europe/London" }).format(date);
}

function categoryLabel(category: string) {
  return CATEGORY_LABELS[category] ?? category;
}

function EventPreview({ event }: { event: Event }) {
  return (
    <article className="grid gap-5 border-t border-line py-7 sm:grid-cols-[180px_1fr] sm:gap-7">
      <div className={`relative aspect-[4/3] overflow-hidden bg-surface-2 ${event.imageUrl ? "" : `bg-gradient-to-br ${event.imageClass}`}`}>
        {event.imageUrl ? <img src={event.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : null}
        {event.cancelled ? <span className="absolute left-3 top-3 border border-white/40 bg-black/70 px-2 py-1 font-kicker text-[9px] uppercase tracking-[0.16em] text-white">Cancelled</span> : null}
      </div>
      <div className="min-w-0">
        <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-accent">{categoryLabel(event.category)}</p>
        <h3 className={`mt-2 font-display text-2xl text-foreground ${event.cancelled ? "line-through decoration-accent" : ""}`}>{event.title}</h3>
        <p className="mt-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">{formatEventDate(event.date)} / {formatTime(event.time)} / {event.location}</p>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{event.description}</p>
        <Link href={`/events/${event.slug}`} className="mt-4 inline-flex font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
          View event details
        </Link>
      </div>
    </article>
  );
}

export function EventsExplorer({ events }: { events: Event[] }) {
  const today = ukTodayKey();
  const currentDate = new Date(`${today}T12:00:00`);
  const [view, setView] = useState<ViewMode>("calendar");
  const [month, setMonth] = useState(() => new Date(currentDate.getFullYear(), currentDate.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today);
  const [category, setCategory] = useState("All");
  const [visibleCount, setVisibleCount] = useState(6);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set([...PUBLIC_EVENT_CATEGORIES, ...events.map((event) => event.category)]))],
    [events],
  );
  const filteredEvents = useMemo(
    () => events.filter((event) => category === "All" || event.category === category),
    [category, events],
  );
  const sortedUpcoming = useMemo(
    () => filteredEvents.filter((event) => event.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
    [filteredEvents, today],
  );
  const selectedEvents = useMemo(
    () => filteredEvents.filter((event) => event.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time)),
    [filteredEvents, selectedDate],
  );

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const leadingDays = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const calendarDays = Array.from({ length: leadingDays + daysInMonth }, (_, index) => index - leadingDays + 1);

  function changeCategory(nextCategory: string) {
    setCategory(nextCategory);
    setVisibleCount(6);
  }

  return (
    <div>
      <div className="flex flex-col gap-6 border-y border-line py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-fit border border-line" role="tablist" aria-label="Events display mode">
          {(["calendar", "list"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={view === mode}
              onClick={() => setView(mode)}
              className={`px-4 py-2 font-kicker text-[10px] uppercase tracking-[0.16em] ${view === mode ? "bg-foreground text-background" : "text-muted hover:text-foreground"}`}
            >
              {mode}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Event category filters">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => changeCategory(item)}
              className={`font-kicker text-[10px] uppercase tracking-[0.14em] ${category === item ? "text-foreground underline decoration-accent decoration-2 underline-offset-4" : "text-muted hover:text-foreground"}`}
            >
              {item === "All" ? "All events" : categoryLabel(item)}
            </button>
          ))}
        </div>
      </div>

      {view === "calendar" ? (
        <section className="pt-10" aria-labelledby="calendar-heading">
          <div className="flex items-center justify-between gap-4">
            <h2 id="calendar-heading" className="font-display text-3xl text-foreground sm:text-4xl">{monthLabel(month)}</h2>
            <div className="flex border border-line">
              <button type="button" aria-label="Previous month" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() - 1, 1))} className="grid h-10 w-10 place-items-center text-lg text-foreground hover:bg-surface">&#8592;</button>
              <button type="button" aria-label="Next month" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() + 1, 1))} className="grid h-10 w-10 place-items-center border-l border-line text-lg text-foreground hover:bg-surface">&#8594;</button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-7 border-l border-t border-line" role="grid" aria-label={`${monthLabel(month)} events calendar`}>
            {WEEKDAYS.map((day) => <div key={day} className="border-b border-r border-line px-1 py-2 text-center font-kicker text-[9px] uppercase tracking-[0.12em] text-muted sm:px-2">{day}</div>)}
            {calendarDays.map((day, index) => {
              if (day < 1) return <div key={`blank-${index}`} className="min-h-20 border-b border-r border-line bg-surface/50 sm:min-h-28" aria-hidden />;
              const key = dateKey(month.getFullYear(), month.getMonth(), day);
              const dayEvents = filteredEvents.filter((event) => event.date === key);
              const isSelected = key === selectedDate;
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  aria-label={`${key}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length === 1 ? "" : "s"}` : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDate(key)}
                  className={`min-h-20 border-b border-r border-line p-1 text-left transition sm:min-h-28 sm:p-2 ${isSelected ? "bg-surface-2" : "hover:bg-surface"}`}
                >
                  <span className={`grid h-6 w-6 place-items-center font-kicker text-[10px] ${isToday ? "bg-foreground text-background" : "text-foreground"}`}>{day}</span>
                  <span className="mt-2 flex flex-col gap-1">
                    {dayEvents.slice(0, 2).map((event) => <span key={event.id} className={`truncate border-l-2 pl-1 font-kicker text-[8px] uppercase tracking-[0.08em] ${event.cancelled ? "border-danger text-danger line-through" : "border-accent text-foreground/70"}`}>{event.title}</span>)}
                    {dayEvents.length > 2 ? <span className="font-kicker text-[8px] text-muted">+{dayEvents.length - 2} more</span> : null}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-10 border-t border-line pt-6" aria-live="polite">
            <p className="font-kicker text-[10px] uppercase tracking-[0.18em] text-muted">{selectedDate === today ? "Today" : formatEventDate(selectedDate)}</p>
            {selectedEvents.length ? selectedEvents.map((event) => <EventPreview key={event.id} event={event} />) : <p className="mt-3 text-sm text-muted">No events scheduled for this date.</p>}
          </div>
        </section>
      ) : (
        <section className="pt-10" aria-labelledby="upcoming-heading">
          <h2 id="upcoming-heading" className="font-display text-3xl text-foreground sm:text-4xl">Upcoming events.</h2>
          {sortedUpcoming.length ? (
            <div className="mt-7 border-b border-line">
              {sortedUpcoming.slice(0, visibleCount).map((event) => <EventPreview key={event.id} event={event} />)}
              {visibleCount < sortedUpcoming.length ? <button type="button" onClick={() => setVisibleCount((count) => count + 6)} className="mb-8 border border-foreground/25 px-5 py-3 font-kicker text-[10px] uppercase tracking-[0.16em] text-foreground hover:border-foreground">Show more events</button> : null}
            </div>
          ) : <p className="mt-5 border-t border-line pt-5 text-sm text-muted">There are no upcoming events in this category yet. Check back soon.</p>}
        </section>
      )}
    </div>
  );
}
