import { NextResponse } from "next/server";
import { services } from "@/lib/services";
import { getRequestUser } from "@/lib/route-auth";
import type { EventCategory } from "@/types";

export const runtime = "nodejs";

const CATEGORIES: EventCategory[] = [
  "Community Run",
  "Training Session",
  "Race",
  "Social",
  "Community Event",
  "Special Event",
  "Run",
  "Trail",
  "Strength",
  "Community",
  "Recovery",
];

function isEventAdmin(role: string | undefined) {
  return role === "super_admin" || role === "event_manager";
}

function validTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function optionalHttpUrl(body: Record<string, unknown>, key: string, errors: Record<string, string>): string | null {
  const value = body[key];
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    errors[key] = "Enter a valid http or https URL.";
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Unsupported protocol.");
    return url.toString();
  } catch {
    errors[key] = "Enter a valid http or https URL.";
    return null;
  }
}

function parseEventInput(body: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const date = typeof body.date === "string" ? body.date.trim() : "";
  const time = typeof body.time === "string" ? body.time.trim() : "";
  const location = typeof body.location === "string" ? body.location.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const capacity = typeof body.capacity === "number" ? body.capacity : Number(body.capacity);

  if (title.length < 3 || title.length > 90) errors.title = "Title must be between 3 and 90 characters.";
  if (!validDate(date)) errors.date = "Please pick a valid date.";
  if (!validTime(time)) errors.time = "Please pick a valid time.";
  if (location.length < 3) errors.location = "Location is required.";
  if (description.length < 10 || description.length > 10000) errors.description = "Description must be between 10 and 10,000 characters.";
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000) errors.capacity = "Capacity must be between 1 and 1,000.";

  const category = body.category;
  if (!CATEGORIES.includes(category as EventCategory)) errors.category = "Please choose a category.";
  const endTime = typeof body.endTime === "string" ? body.endTime.trim() : "";
  if (endTime && !validTime(endTime)) errors.endTime = "Please choose a valid end time.";
  const mapsUrl = optionalHttpUrl(body, "mapsUrl", errors);
  const registrationUrl = optionalHttpUrl(body, "registrationUrl", errors);
  const imageUrl = optionalHttpUrl(body, "imageUrl", errors);
  for (const key of ["featured", "published", "cancelled"]) {
    if (body[key] !== undefined && typeof body[key] !== "boolean") {
      errors[key] = "Choose a valid option.";
    }
  }

  return {
    errors,
    input: {
      title,
      date,
      time,
      location,
      description,
      capacity,
      category: category as EventCategory,
      featured: body.featured === true,
      published: body.published === true,
      imageUrl,
      imageClass: typeof body.imageClass === "string" ? body.imageClass : undefined,
      endTime: endTime || null,
      address: typeof body.address === "string" ? body.address : null,
      meetingPoint: typeof body.meetingPoint === "string" ? body.meetingPoint : null,
      mapsUrl,
      registrationUrl,
      registrationLabel: typeof body.registrationLabel === "string" ? body.registrationLabel : null,
      cancelled: body.cancelled === true,
    },
  };
}

export async function GET() {
  const events = await services.events.list();
  // Public listing only shows published, upcoming-first events.
  const published = events
    .filter((e) => e.published && e.status === "published")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return NextResponse.json({ events: published });
}

export async function POST(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to create events." }, { status: 401 });
  if (!isEventAdmin(user.role)) return NextResponse.json({ error: "You do not have permission to manage events." }, { status: 403 });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const { errors, input } = parseEventInput(body);
    if (Object.keys(errors).length > 0) {
      return NextResponse.json({ error: "Please fix the highlighted fields.", fields: errors }, { status: 422 });
    }
    const event = await services.events.create(input, user.id);
    return NextResponse.json({ event }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
