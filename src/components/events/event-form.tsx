"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { GRADIENT_OPTIONS } from "@/lib/services/event-constants";
import type { Event, EventCategory, EventInput, EventRecurrenceUnit } from "@/types";

const CATEGORIES: EventCategory[] = ["Community Run", "Training Session", "Race", "Social", "Community Event", "Special Event"];

function maximumRecurrenceEndDate(startDate: string): string | undefined {
  const maximum = new Date(`${startDate}T00:00:00.000Z`);
  if (!Number.isFinite(maximum.getTime())) return undefined;
  maximum.setUTCFullYear(maximum.getUTCFullYear() + 5);
  return maximum.toISOString().slice(0, 10);
}

function minimumRecurrenceEndDate(startDate: string): string | undefined {
  const minimum = new Date(`${startDate}T00:00:00.000Z`);
  if (!Number.isFinite(minimum.getTime())) return undefined;
  minimum.setUTCDate(minimum.getUTCDate() + 1);
  return minimum.toISOString().slice(0, 10);
}

interface EventFormProps {
  /** When provided we're editing; otherwise creating. */
  event?: Event;
}

export function EventForm({ event }: EventFormProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [title, setTitle] = useState(event?.title ?? "");
  const [category, setCategory] = useState<EventCategory>(event?.category ?? "Community Run");
  const [date, setDate] = useState(event?.date ?? "");
  const [time, setTime] = useState(event?.time ?? "");
  const [endTime, setEndTime] = useState(event?.endTime ?? "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [address, setAddress] = useState(event?.address ?? "");
  const [meetingPoint, setMeetingPoint] = useState(event?.meetingPoint ?? "");
  const [mapsUrl, setMapsUrl] = useState(event?.mapsUrl ?? "");
  const [registrationUrl, setRegistrationUrl] = useState(event?.registrationUrl ?? "");
  const [registrationLabel, setRegistrationLabel] = useState(event?.registrationLabel ?? "");
  const [cancelled, setCancelled] = useState(event?.cancelled ?? false);
  const [description, setDescription] = useState(event?.description ?? "");
  const [capacity, setCapacity] = useState(event ? String(event.capacity) : "40");
  const [featured, setFeatured] = useState(event?.featured ?? false);
  const [published, setPublished] = useState(event?.published ?? false);
  const [imageUrl, setImageUrl] = useState(event?.imageUrl ?? "");
  const [imageClass, setImageClass] = useState(event?.imageClass ?? GRADIENT_OPTIONS[0].value);
  const [recurring, setRecurring] = useState(false);
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<"weekly" | "custom">("weekly");
  const [recurrenceInterval, setRecurrenceInterval] = useState("2");
  const [recurrenceUnit, setRecurrenceUnit] = useState<EventRecurrenceUnit>("weeks");
  const [repeatForever, setRepeatForever] = useState(false);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});

    const payload: EventInput = {
      title,
      category,
      date,
      time,
      endTime: endTime || null,
      location,
      address: address || null,
      meetingPoint: meetingPoint || null,
      mapsUrl: mapsUrl || null,
      registrationUrl: registrationUrl || null,
      registrationLabel: registrationLabel || null,
      cancelled,
      description,
      capacity: Number(capacity),
      featured,
      published,
      imageUrl: imageUrl.trim() || null,
      imageClass,
      recurrence: recurring
        ? {
            frequency: recurrenceFrequency,
            interval: recurrenceFrequency === "weekly" ? 1 : Number(recurrenceInterval),
            unit: recurrenceFrequency === "weekly" ? "weeks" : recurrenceUnit,
            endDate: repeatForever ? null : recurrenceEndDate || null,
            forever: repeatForever,
          }
        : null,
    };

    try {
      const url = event ? `/api/events/${event.id}` : "/api/events";
      const method = event ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; fields?: Record<string, string>; event?: Event };
      if (!res.ok) {
        if (data.fields) setFieldErrors(data.fields);
        setError(data.error ?? "Could not save the event.");
        return;
      }
      router.push("/admin?tab=events");
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  function fieldError(key: string): string | null {
    return fieldErrors[key] ?? null;
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <Field label="Event name" htmlFor="title">
        <Input
          id="title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Sunrise 5K Social Run"
          required
          minLength={3}
          maxLength={90}
        />
        {fieldError("title") && <p className="mt-1.5 text-xs text-danger">{fieldError("title")}</p>}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Date" htmlFor="date">
          <Input id="date" name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          {fieldError("date") && <p className="mt-1.5 text-xs text-danger">{fieldError("date")}</p>}
        </Field>
        <Field label="Time" htmlFor="time">
          <Input id="time" name="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          {fieldError("time") && <p className="mt-1.5 text-xs text-danger">{fieldError("time")}</p>}
        </Field>
        <Field label="End time" htmlFor="endTime" hint="Optional, UK local time.">
          <Input id="endTime" name="endTime" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </Field>
      </div>

      {event?.recurrence ? (
        <div className="rounded-md border border-accent/30 bg-accent/5 p-4 text-sm leading-6 text-foreground/75">
          This is one occurrence in a recurring series. Editing or cancelling it affects this date only.
          {event.seriesId === event.id ? " Deleting this first event removes the whole series." : ""}
        </div>
      ) : null}

      {!event ? (
        <div className="space-y-4 rounded-md border border-foreground/10 bg-surface p-4">
          <label htmlFor="recurring" className="flex items-center gap-3 text-sm font-medium text-foreground">
            <input
              id="recurring"
              type="checkbox"
              checked={recurring}
              onChange={(e) => setRecurring(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Repeat this event
          </label>

          {recurring ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Schedule" htmlFor="recurrenceFrequency">
                <Select
                  id="recurrenceFrequency"
                  value={recurrenceFrequency}
                  onChange={(e) => setRecurrenceFrequency(e.target.value as "weekly" | "custom")}
                >
                  <option value="weekly">Weekly on the same weekday</option>
                  <option value="custom">Custom interval</option>
                </Select>
                {fieldError("recurrence") && <p className="mt-1.5 text-xs text-danger">{fieldError("recurrence")}</p>}
              </Field>

              {recurrenceFrequency === "custom" ? (
                <div className="grid grid-cols-[1fr_1.4fr] gap-3">
                  <Field label="Every" htmlFor="recurrenceInterval">
                    <Input
                      id="recurrenceInterval"
                      type="number"
                      min={1}
                      max={52}
                      value={recurrenceInterval}
                      onChange={(e) => setRecurrenceInterval(e.target.value)}
                      required
                    />
                    {fieldError("recurrenceInterval") && <p className="mt-1.5 text-xs text-danger">{fieldError("recurrenceInterval")}</p>}
                  </Field>
                  <Field label="Unit" htmlFor="recurrenceUnit">
                    <Select
                      id="recurrenceUnit"
                      value={recurrenceUnit}
                      onChange={(e) => setRecurrenceUnit(e.target.value as EventRecurrenceUnit)}
                    >
                      <option value="days">Days</option>
                      <option value="weeks">Weeks</option>
                      <option value="months">Months</option>
                    </Select>
                    {fieldError("recurrenceUnit") && <p className="mt-1.5 text-xs text-danger">{fieldError("recurrenceUnit")}</p>}
                  </Field>
                </div>
              ) : (
                <p className="self-center text-sm text-muted">
                  Repeats every week on the weekday selected above.
                </p>
              )}

              <Field label="Repeats" htmlFor="recurrenceEndMode">
                <Select
                  id="recurrenceEndMode"
                  value={repeatForever ? "forever" : "until"}
                  onChange={(e) => setRepeatForever(e.target.value === "forever")}
                >
                  <option value="until">Until an end date</option>
                  <option value="forever">Forever</option>
                </Select>
              </Field>

              {!repeatForever ? (
                <Field label="End date" htmlFor="recurrenceEndDate" hint="The selected date is included. Recurrence can run for up to five years.">
                  <Input
                    id="recurrenceEndDate"
                    type="date"
                    min={date ? minimumRecurrenceEndDate(date) : undefined}
                    max={date ? maximumRecurrenceEndDate(date) : undefined}
                    value={recurrenceEndDate}
                    onChange={(e) => setRecurrenceEndDate(e.target.value)}
                    required
                  />
                  {fieldError("recurrenceEndDate") && <p className="mt-1.5 text-xs text-danger">{fieldError("recurrenceEndDate")}</p>}
                </Field>
              ) : (
                <p className="self-center text-xs leading-5 text-muted">
                  Future dates are generated as needed, up to 12 months ahead.
                </p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      <Field label="Location" htmlFor="location">
        <Input
          id="location"
          name="location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Victoria Park Loop"
          required
          minLength={3}
        />
        {fieldError("location") && <p className="mt-1.5 text-xs text-danger">{fieldError("location")}</p>}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full address" htmlFor="address">
          <Input id="address" name="address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, area, postcode" />
        </Field>
        <Field label="Meeting point" htmlFor="meetingPoint">
          <Input id="meetingPoint" name="meetingPoint" value={meetingPoint} onChange={(e) => setMeetingPoint(e.target.value)} placeholder="e.g. By the park gates" />
        </Field>
      </div>

      <Field label="Google Maps URL" htmlFor="mapsUrl" hint="Optional link shown on the public event page.">
        <Input id="mapsUrl" name="mapsUrl" type="url" value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} placeholder="https://maps.google.com/..." />
      </Field>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Category" htmlFor="category">
          <Select id="category" name="category" value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          {fieldError("category") && <p className="mt-1.5 text-xs text-danger">{fieldError("category")}</p>}
        </Field>
        <Field label="Capacity" htmlFor="capacity">
          <Input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            max={1000}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            required
          />
          {fieldError("capacity") && <p className="mt-1.5 text-xs text-danger">{fieldError("capacity")}</p>}
        </Field>
        <Field label="Public event image URL" htmlFor="imageUrl" hint="Optional. This image is used in shared-link previews; the WAGMI logo is used when left blank.">
          <Input id="imageUrl" name="imageUrl" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="Fallback background" htmlFor="imageClass">
          <Select id="imageClass" name="imageClass" value={imageClass} onChange={(e) => setImageClass(e.target.value)}>
            {GRADIENT_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 text-xs text-muted/80">Shown when no event image is provided.</p>
        </Field>
      </div>

      <Field label="Description" htmlFor="description">
        <Textarea
          id="description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What should people expect? Pace, route, what to bring…"
          required
          minLength={10}
          rows={5}
        />
        {fieldError("description") && <p className="mt-1.5 text-xs text-danger">{fieldError("description")}</p>}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Registration URL" htmlFor="registrationUrl" hint="Optional external sign-up link.">
          <Input id="registrationUrl" name="registrationUrl" type="url" value={registrationUrl} onChange={(e) => setRegistrationUrl(e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="Registration button label" htmlFor="registrationLabel">
          <Input id="registrationLabel" name="registrationLabel" value={registrationLabel} onChange={(e) => setRegistrationLabel(e.target.value)} placeholder="Register for this event" maxLength={50} />
        </Field>
      </div>

      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
        <div className="mb-1.5 flex items-center gap-3">
          <input
            id="featured"
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          <label htmlFor="featured" className="text-sm font-medium text-foreground">
            Feature on the homepage
          </label>
        </div>
        <div className="flex items-center gap-3">
          <input
            id="published"
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          <label htmlFor="published" className="text-sm font-medium text-foreground">
            Publish immediately <span className="text-muted/80">(draft keeps it private)</span>
          </label>
        </div>
        {event ? <div className="mt-3 flex items-center gap-3">
          <input id="cancelled" type="checkbox" checked={cancelled} onChange={(e) => setCancelled(e.target.checked)} className="h-4 w-4 accent-accent" />
          <label htmlFor="cancelled" className="text-sm font-medium text-foreground">Mark event as cancelled</label>
        </div> : null}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : event ? "Save changes" : "Create event"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export { CATEGORIES };
