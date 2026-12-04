"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { Event, EventInput } from "@/types";

interface EventActionsProps {
  event: Event;
}

export function EventActions({ event }: EventActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function togglePublish() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !event.published }),
      });
      if (!res.ok) setError("Could not update publish status.");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent() {
    const message = event.seriesId === event.id
      ? "Delete this event and every occurrence in its recurring series, including all RSVPs? This can't be undone."
      : "Delete this event? This also removes all RSVPs. This can't be undone.";
    if (!window.confirm(message)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, { method: "DELETE" });
      if (!res.ok) setError("Could not delete the event.");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function duplicateEvent() {
    setBusy(true);
    setError(null);
    const copy: EventInput = {
      title: `${event.title} copy`,
      category: event.category,
      date: event.date,
      time: event.time,
      endTime: event.endTime ?? null,
      location: event.location,
      address: event.address ?? null,
      meetingPoint: event.meetingPoint ?? null,
      mapsUrl: event.mapsUrl ?? null,
      registrationUrl: event.registrationUrl ?? null,
      registrationLabel: event.registrationLabel ?? null,
      cancelled: false,
      description: event.description,
      capacity: event.capacity,
      featured: false,
      published: false,
      imageUrl: event.imageUrl,
      imageClass: event.imageClass,
    };
    try {
      const res = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(copy) });
      if (!res.ok) setError("Could not duplicate the event.");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleCancellation() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cancelled: !event.cancelled }),
      });
      if (!res.ok) setError("Could not update cancellation status.");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <p className="text-xs text-danger">{error}</p>}
      <Button
        variant={event.published ? "secondary" : "primary"}
        className="!px-3 !py-1.5 !text-xs"
        disabled={busy}
        onClick={togglePublish}
      >
        {event.published ? "Unpublish" : "Publish"}
      </Button>
      <Button variant="ghost" className="!px-3 !py-1.5 !text-xs" disabled={busy} onClick={duplicateEvent}>Duplicate</Button>
      <Button variant="ghost" className="!px-3 !py-1.5 !text-xs" disabled={busy} onClick={toggleCancellation}>{event.cancelled ? "Restore" : "Cancel"}</Button>
      <Button variant="ghost" className="!px-3 !py-1.5 !text-xs !text-danger hover:!text-danger" disabled={busy} onClick={deleteEvent}>
        Delete
      </Button>
    </div>
  );
}
