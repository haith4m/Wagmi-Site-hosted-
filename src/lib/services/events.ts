import type { Event, EventInput, EventParticipant, EventRecurrence, RsvpInput } from "@/types";
import { mockEvents, mockParticipants } from "@/data/mock-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface EventsService {
  /** All events (including drafts — filtering for public display is the caller's job). */
  list(): Promise<Event[]>;
  getBySlug(slug: string): Promise<Event | null>;
  getById(id: string): Promise<Event | null>;
  create(input: EventInput, createdBy: string): Promise<Event>;
  update(id: string, patch: Partial<EventInput>): Promise<Event>;
  remove(id: string): Promise<void>;
  setPublished(id: string, published: boolean): Promise<Event>;
  rsvp(eventId: string, input: RsvpInput): Promise<{ event: Event; participant: EventParticipant }>;
  cancelRsvp(eventId: string, userId: string): Promise<Event>;
  getRsvp(eventId: string, userId: string): Promise<EventParticipant | null>;
  listParticipants(eventId: string): Promise<EventParticipant[]>;
  listRsvpsForUser(userId: string): Promise<EventParticipant[]>;
  isFull(event: Event): boolean;
  getSummary(): Promise<{ total: number; published: number; draft: number; totalRsvps: number }>;
}

export class MockEventsService implements EventsService {
  async list(): Promise<Event[]> {
    this.#ensureRecurringOccurrences();
    return [...mockEvents];
  }

  async getBySlug(slug: string): Promise<Event | null> {
    this.#ensureRecurringOccurrences();
    return mockEvents.find((e) => e.slug === slug) ?? null;
  }

  async getById(id: string): Promise<Event | null> {
    this.#ensureRecurringOccurrences();
    return mockEvents.find((e) => e.id === id) ?? null;
  }

  async create(input: EventInput, createdBy: string): Promise<Event> {
    const now = new Date().toISOString();
    const id = `evt_${globalThis.crypto.randomUUID()}`;
    const event: Event = {
      id,
      seriesId: input.recurrence ? id : null,
      recurrence: input.recurrence ?? null,
      title: input.title.trim(),
      slug: uniqueSlug(input.title),
      category: input.category,
      date: input.date,
      time: input.time,
      endTime: input.endTime ?? null,
      location: input.location.trim(),
      address: input.address?.trim() || null,
      meetingPoint: input.meetingPoint?.trim() || null,
      mapsUrl: input.mapsUrl?.trim() || null,
      registrationUrl: input.registrationUrl?.trim() || null,
      registrationLabel: input.registrationLabel?.trim() || null,
      cancelled: input.cancelled ?? false,
      description: input.description.trim(),
      capacity: input.capacity,
      attending: 0,
      featured: input.featured,
      published: input.published,
      status: input.published ? "published" : "draft",
      imageUrl: input.imageUrl ?? null,
      imageClass: input.imageClass ?? "from-[#8a6f52] via-[#a5876a] to-[#6b5138]",
      createdBy,
      createdAt: now,
      updatedAt: now,
    };
    mockEvents.unshift(event);
    this.#ensureRecurringOccurrences();
    return event;
  }

  async update(id: string, patch: Partial<EventInput>): Promise<Event> {
    const event = mockEvents.find((e) => e.id === id);
    if (!event) throw new Error("Event not found.");
    if (patch.title !== undefined) event.title = patch.title.trim();
    if (patch.category !== undefined) event.category = patch.category;
    if (patch.date !== undefined) event.date = patch.date;
    if (patch.time !== undefined) event.time = patch.time;
    if (patch.endTime !== undefined) event.endTime = patch.endTime;
    if (patch.location !== undefined) event.location = patch.location.trim();
    if (patch.address !== undefined) event.address = patch.address?.trim() || null;
    if (patch.meetingPoint !== undefined) event.meetingPoint = patch.meetingPoint?.trim() || null;
    if (patch.mapsUrl !== undefined) event.mapsUrl = patch.mapsUrl?.trim() || null;
    if (patch.registrationUrl !== undefined) event.registrationUrl = patch.registrationUrl?.trim() || null;
    if (patch.registrationLabel !== undefined) event.registrationLabel = patch.registrationLabel?.trim() || null;
    if (patch.cancelled !== undefined) event.cancelled = patch.cancelled;
    if (patch.description !== undefined) event.description = patch.description.trim();
    if (patch.capacity !== undefined) event.capacity = patch.capacity;
    if (patch.featured !== undefined) event.featured = patch.featured;
    if (patch.published !== undefined) {
      event.published = patch.published;
      event.status = patch.published ? "published" : "draft";
    }
    if (patch.imageUrl !== undefined) event.imageUrl = patch.imageUrl;
    if (patch.imageClass !== undefined) event.imageClass = patch.imageClass;
    event.updatedAt = new Date().toISOString();
    if (event.seriesId === event.id) {
      for (const occurrence of mockEvents) {
        if (occurrence.seriesId !== event.id || occurrence.id === event.id) continue;
        if (patch.published !== undefined) {
          occurrence.published = patch.published;
          occurrence.status = patch.published ? "published" : "draft";
        }
        if (patch.cancelled !== undefined) occurrence.cancelled = patch.cancelled;
      }
    }
    this.#ensureRecurringOccurrences();
    return { ...event };
  }

  async remove(id: string): Promise<void> {
    const event = mockEvents.find((item) => item.id === id);
    if (!event) throw new Error("Event not found.");
    const removedIds = event.seriesId === id
      ? new Set(mockEvents.filter((item) => item.seriesId === id).map((item) => item.id))
      : new Set([id]);
    for (let i = mockParticipants.length - 1; i >= 0; i -= 1) {
      if (removedIds.has(mockParticipants[i].eventId)) mockParticipants.splice(i, 1);
    }
    for (let i = mockEvents.length - 1; i >= 0; i -= 1) {
      if (removedIds.has(mockEvents[i].id)) mockEvents.splice(i, 1);
    }
  }

  async setPublished(id: string, published: boolean): Promise<Event> {
    return this.update(id, { published });
  }

  async rsvp(
    eventId: string,
    input: RsvpInput,
  ): Promise<{ event: Event; participant: EventParticipant }> {
    const event = mockEvents.find((e) => e.id === eventId);
    if (!event) throw new Error("Event not found.");
    if (event.cancelled) throw new Error("This event has been cancelled.");
    if (this.isFull(event)) throw new Error("This event is full.");

    const existing = mockParticipants.findIndex((p) => p.eventId === eventId && p.userId === input.userId);
    const participant: EventParticipant = {
      id: existing !== -1 ? mockParticipants[existing].id : `rsvp_${Date.now().toString(36)}`,
      eventId,
      userId: input.userId,
      displayName: input.displayName,
      status: input.status,
      plusGuests: Math.max(0, Math.min(input.plusGuests ?? 0, 4)),
      confirmedAt: new Date().toISOString(),
    };

    if (existing !== -1) {
      mockParticipants[existing] = participant;
    } else {
      mockParticipants.push(participant);
      event.attending += 1;
    }
    return { event: { ...event }, participant: { ...participant } };
  }

  async cancelRsvp(eventId: string, userId: string): Promise<Event> {
    const event = mockEvents.find((e) => e.id === eventId);
    if (!event) throw new Error("Event not found.");
    const index = mockParticipants.findIndex((p) => p.eventId === eventId && p.userId === userId);
    if (index !== -1) {
      mockParticipants.splice(index, 1);
      event.attending = Math.max(0, event.attending - 1);
    }
    return { ...event };
  }

  async getRsvp(eventId: string, userId: string): Promise<EventParticipant | null> {
    const participant = mockParticipants.find((p) => p.eventId === eventId && p.userId === userId);
    return participant ? { ...participant } : null;
  }

  async listParticipants(eventId: string): Promise<EventParticipant[]> {
    return mockParticipants.filter((p) => p.eventId === eventId);
  }

  async listRsvpsForUser(userId: string): Promise<EventParticipant[]> {
    return mockParticipants.filter((p) => p.userId === userId);
  }

  async getSummary(): Promise<{ total: number; published: number; draft: number; totalRsvps: number }> {
    return {
      total: mockEvents.length,
      published: mockEvents.filter((e) => e.published).length,
      draft: mockEvents.filter((e) => !e.published).length,
      totalRsvps: mockParticipants.length,
    };
  }

  isFull(event: Event): boolean {
    return event.attending >= event.capacity;
  }

  #ensureRecurringOccurrences(): void {
    const roots = mockEvents.filter(
      (event) => event.seriesId === event.id && event.recurrence && event.published && event.status === "published",
    );
    for (const root of roots) {
      if (!root.recurrence) continue;
      const existingDates = new Set(
        mockEvents.filter((event) => event.seriesId === root.id).map((event) => event.date),
      );
      for (const date of recurrenceDates(root.date, root.recurrence)) {
        if (existingDates.has(date)) continue;
        const now = new Date().toISOString();
        const occurrence: Event = {
          ...root,
          id: `evt_${globalThis.crypto.randomUUID()}`,
          seriesId: root.id,
          slug: uniqueSlug(`${root.title}-${date}`),
          date,
          attending: 0,
          featured: false,
          createdAt: now,
          updatedAt: now,
        };
        mockEvents.push(occurrence);
        existingDates.add(date);
      }
    }
  }
}

type EventRow = Record<string, unknown>;

export function eventsDatabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}

function recurrenceDates(startDate: string, recurrence: EventRecurrence): string[] {
  if (!recurrence.forever && !recurrence.endDate) return [];
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const horizon = new Date(today > start ? today : start);
  horizon.setUTCDate(horizon.getUTCDate() + 365);
  const end = recurrence.forever
    ? horizon
    : new Date(`${recurrence.endDate}T00:00:00.000Z`);
  const todayKey = today.toISOString().slice(0, 10);
  const dates: string[] = [];
  const daysSinceStart = Math.max(0, Math.floor((today.getTime() - start.getTime()) / 86400000));
  let firstIndex = 1;
  if (recurrence.unit === "days") {
    firstIndex = Math.max(1, Math.ceil(daysSinceStart / recurrence.interval));
  } else if (recurrence.unit === "weeks") {
    firstIndex = Math.max(1, Math.ceil(daysSinceStart / (recurrence.interval * 7)));
  } else {
    const monthsSinceStart = Math.max(
      0,
      (today.getUTCFullYear() - start.getUTCFullYear()) * 12 + today.getUTCMonth() - start.getUTCMonth(),
    );
    firstIndex = Math.max(1, Math.ceil(monthsSinceStart / recurrence.interval));
  }

  for (let index = firstIndex; index <= firstIndex + 2000; index += 1) {
    const occurrence = new Date(start);
    const amount = index * recurrence.interval;
    if (recurrence.unit === "days") {
      occurrence.setUTCDate(occurrence.getUTCDate() + amount);
    } else if (recurrence.unit === "weeks") {
      occurrence.setUTCDate(occurrence.getUTCDate() + amount * 7);
    } else {
      const targetMonth = occurrence.getUTCMonth() + amount;
      const targetYear = occurrence.getUTCFullYear() + Math.floor(targetMonth / 12);
      const normalizedMonth = targetMonth % 12;
      const day = occurrence.getUTCDate();
      const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
      occurrence.setUTCFullYear(targetYear, normalizedMonth, Math.min(day, lastDay));
    }

    if (occurrence > end) break;
    const key = occurrence.toISOString().slice(0, 10);
    if (key >= todayKey) dates.push(key);
  }
  return dates;
}

function rowText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function rowNullableText(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function rowNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value) || 0;
}

function rowBoolean(value: unknown): boolean {
  return value === true;
}

function mapEvent(row: EventRow): Event {
  const frequency = row.recurrence_frequency;
  const unit = row.recurrence_unit;
  return {
    id: rowText(row.id),
    seriesId: rowNullableText(row.series_id),
    recurrence:
      (frequency === "weekly" || frequency === "custom") &&
      (unit === "days" || unit === "weeks" || unit === "months")
        ? {
            frequency,
            interval: rowNumber(row.recurrence_interval),
            unit,
            endDate: rowNullableText(row.recurrence_end_date),
            forever: rowBoolean(row.recurrence_forever),
          }
        : null,
    title: rowText(row.title),
    slug: rowText(row.slug),
    category: rowText(row.category) as Event["category"],
    date: rowText(row.date),
    time: rowText(row.time).slice(0, 5),
    endTime: rowNullableText(row.end_time)?.slice(0, 5) ?? null,
    location: rowText(row.location),
    address: rowNullableText(row.address),
    meetingPoint: rowNullableText(row.meeting_point),
    mapsUrl: rowNullableText(row.maps_url),
    registrationUrl: rowNullableText(row.registration_url),
    registrationLabel: rowNullableText(row.registration_label),
    cancelled: rowBoolean(row.cancelled),
    description: rowText(row.description),
    capacity: rowNumber(row.capacity),
    attending: rowNumber(row.attending),
    featured: rowBoolean(row.featured),
    published: rowBoolean(row.published),
    status: rowText(row.status, "draft") as Event["status"],
    imageUrl: rowNullableText(row.image_url),
    imageClass: rowText(row.image_class, "from-[#8a6f52] via-[#a5876a] to-[#6b5138]"),
    createdBy: rowText(row.created_by),
    createdAt: rowText(row.created_at),
    updatedAt: rowText(row.updated_at),
  };
}

function mapParticipant(row: EventRow): EventParticipant {
  return {
    id: rowText(row.id),
    eventId: rowText(row.event_id),
    userId: rowText(row.user_id),
    displayName: rowText(row.display_name),
    status: rowText(row.status) as EventParticipant["status"],
    plusGuests: rowNumber(row.plus_guests),
    confirmedAt: rowText(row.confirmed_at),
  };
}

function throwEventsDatabaseError(error: { message: string; code?: string } | null): void {
  if (error) {
    const failure = new Error(error.message);
    Object.assign(failure, { code: error.code });
    throw failure;
  }
}

export class SupabaseEventsService implements EventsService {
  async list(): Promise<Event[]> {
    const supabase = await createSupabaseServerClient();
    const { error: recurrenceError } = await supabase.rpc("ensure_event_occurrences");
    throwEventsDatabaseError(recurrenceError);
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .order("date", { ascending: true })
      .order("time", { ascending: true });
    throwEventsDatabaseError(error);
    return (data ?? []).map((row) => mapEvent(row as EventRow));
  }

  async getBySlug(slug: string): Promise<Event | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("events").select("*").eq("slug", slug).maybeSingle();
    throwEventsDatabaseError(error);
    return data ? mapEvent(data as EventRow) : null;
  }

  async getById(id: string): Promise<Event | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
    throwEventsDatabaseError(error);
    return data ? mapEvent(data as EventRow) : null;
  }

  async create(input: EventInput, createdBy: string): Promise<Event> {
    const supabase = await createSupabaseServerClient();
    const baseSlug = slugify(input.title) || "event";
    let slug = await this.#nextSlug(supabase, baseSlug);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase
        .from("events")
        .insert({
          title: input.title.trim(),
          slug,
          category: input.category,
          date: input.date,
          time: input.time,
          end_time: input.endTime || null,
          location: input.location.trim(),
          address: input.address?.trim() || null,
          meeting_point: input.meetingPoint?.trim() || null,
          maps_url: input.mapsUrl?.trim() || null,
          registration_url: input.registrationUrl?.trim() || null,
          registration_label: input.registrationLabel?.trim() || null,
          cancelled: input.cancelled ?? false,
          description: input.description.trim(),
          capacity: input.capacity,
          featured: input.featured,
          published: input.published,
          status: input.published ? "published" : "draft",
          image_url: input.imageUrl ?? null,
          image_class: input.imageClass ?? "from-[#8a6f52] via-[#a5876a] to-[#6b5138]",
          created_by: createdBy,
          recurrence_frequency: input.recurrence?.frequency ?? null,
          recurrence_interval: input.recurrence?.interval ?? null,
          recurrence_unit: input.recurrence?.unit ?? null,
          recurrence_end_date: input.recurrence?.endDate ?? null,
          recurrence_forever: input.recurrence?.forever ?? false,
        })
        .select("*")
        .single();

      if (!error) return mapEvent(data as EventRow);
      if (error.code !== "23505" || attempt === 2) throwEventsDatabaseError(error);
      slug = await this.#nextSlug(supabase, baseSlug);
    }

    throw new Error("Could not create a unique event link.");
  }

  async update(id: string, patch: Partial<EventInput>): Promise<Event> {
    const supabase = await createSupabaseServerClient();
    const record: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.title !== undefined) record.title = patch.title.trim();
    if (patch.category !== undefined) record.category = patch.category;
    if (patch.date !== undefined) record.date = patch.date;
    if (patch.time !== undefined) record.time = patch.time;
    if (patch.endTime !== undefined) record.end_time = patch.endTime || null;
    if (patch.location !== undefined) record.location = patch.location.trim();
    if (patch.address !== undefined) record.address = patch.address?.trim() || null;
    if (patch.meetingPoint !== undefined) record.meeting_point = patch.meetingPoint?.trim() || null;
    if (patch.mapsUrl !== undefined) record.maps_url = patch.mapsUrl?.trim() || null;
    if (patch.registrationUrl !== undefined) record.registration_url = patch.registrationUrl?.trim() || null;
    if (patch.registrationLabel !== undefined) record.registration_label = patch.registrationLabel?.trim() || null;
    if (patch.cancelled !== undefined) record.cancelled = patch.cancelled;
    if (patch.description !== undefined) record.description = patch.description.trim();
    if (patch.capacity !== undefined) record.capacity = patch.capacity;
    if (patch.featured !== undefined) record.featured = patch.featured;
    if (patch.published !== undefined) {
      record.published = patch.published;
      record.status = patch.published ? "published" : "draft";
    }
    if (patch.imageUrl !== undefined) record.image_url = patch.imageUrl;
    if (patch.imageClass !== undefined) record.image_class = patch.imageClass;

    const { data, error } = await supabase
      .from("events")
      .update(record)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    throwEventsDatabaseError(error);
    if (!data) throw new Error("Event not found.");
    return mapEvent(data as EventRow);
  }

  async remove(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("events").delete().eq("id", id).select("id").maybeSingle();
    throwEventsDatabaseError(error);
    if (!data) throw new Error("Event not found.");
  }

  async setPublished(id: string, published: boolean): Promise<Event> {
    return this.update(id, { published });
  }

  async rsvp(eventId: string, input: RsvpInput): Promise<{ event: Event; participant: EventParticipant }> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("rsvp_to_event", {
      p_event_id: eventId,
      p_status: input.status,
      p_plus_guests: Math.max(0, Math.min(input.plusGuests ?? 0, 4)),
    });
    if (error?.message.includes("This event is full.")) throw new Error("This event is full.");
    if (error?.message.includes("Event not found.")) throw new Error("Event not found.");
    if (error?.message.includes("cancelled")) throw new Error("This event has been cancelled.");
    throwEventsDatabaseError(error);

    const [event, participant] = await Promise.all([
      this.getById(eventId),
      this.getRsvp(eventId, input.userId),
    ]);
    if (!event || !participant) throw new Error("The RSVP could not be loaded after saving.");
    return { event, participant };
  }

  async cancelRsvp(eventId: string, userId: string): Promise<Event> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("cancel_event_rsvp", { p_event_id: eventId, p_user_id: userId });
    if (error?.message.includes("Event not found.")) throw new Error("Event not found.");
    throwEventsDatabaseError(error);
    const event = await this.getById(eventId);
    if (!event) throw new Error("Event not found.");
    return event;
  }

  async getRsvp(eventId: string, userId: string): Promise<EventParticipant | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("event_participants")
      .select("*")
      .eq("event_id", eventId)
      .eq("user_id", userId)
      .maybeSingle();
    throwEventsDatabaseError(error);
    return data ? mapParticipant(data as EventRow) : null;
  }

  async listParticipants(eventId: string): Promise<EventParticipant[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("event_participants")
      .select("*")
      .eq("event_id", eventId)
      .order("confirmed_at", { ascending: true });
    throwEventsDatabaseError(error);
    return (data ?? []).map((row) => mapParticipant(row as EventRow));
  }

  async listRsvpsForUser(userId: string): Promise<EventParticipant[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("event_participants")
      .select("*")
      .eq("user_id", userId)
      .order("confirmed_at", { ascending: false });
    throwEventsDatabaseError(error);
    return (data ?? []).map((row) => mapParticipant(row as EventRow));
  }

  async getSummary(): Promise<{ total: number; published: number; draft: number; totalRsvps: number }> {
    const supabase = await createSupabaseServerClient();
    const [eventsResult, rsvpsResult] = await Promise.all([
      supabase.from("events").select("status"),
      supabase.from("event_participants").select("id", { count: "exact", head: true }),
    ]);
    throwEventsDatabaseError(eventsResult.error);
    throwEventsDatabaseError(rsvpsResult.error);
    const events = eventsResult.data ?? [];
    return {
      total: events.length,
      published: events.filter((event) => event.status === "published").length,
      draft: events.filter((event) => event.status === "draft").length,
      totalRsvps: rsvpsResult.count ?? 0,
    };
  }

  isFull(event: Event): boolean {
    return event.attending >= event.capacity;
  }

  async #nextSlug(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, base: string): Promise<string> {
    let candidate = base;
    let suffix = 2;
    while (true) {
      const { data, error } = await supabase.from("events").select("id").eq("slug", candidate).maybeSingle();
      throwEventsDatabaseError(error);
      if (!data) return candidate;
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
  }
}

export function slugify(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function uniqueSlug(title: string): string {
  const base = slugify(title) || "event";
  let candidate = base;
  let suffix = 2;
  while (mockEvents.some((event) => event.slug === candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}
