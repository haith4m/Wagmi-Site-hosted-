import { NextResponse } from "next/server";
import { dispatchProgrammeNotification } from "@/lib/membership-notifications";
import { getRequestUser } from "@/lib/route-auth";
import { SupabaseMembershipService } from "@/lib/services/membership";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const membership = new SupabaseMembershipService();

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function databaseErrorCode(error: unknown): string | null {
  return error && typeof error === "object" && "code" in error && typeof error.code === "string"
    ? error.code
    : null;
}

function rpcErrorResponse(error: unknown) {
  const code = databaseErrorCode(error);
  if (["42501", "22023", "23505", "23514", "P0002"].includes(code ?? "")) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The application could not be saved." },
      { status: code === "42501" ? 403 : code === "P0002" ? 404 : 422 },
    );
  }
  console.error("Programme application request failed", error);
  return NextResponse.json({ error: "Could not complete the application request." }, { status: 500 });
}

async function dispatchIfQueued(notificationId: string | null): Promise<string> {
  if (!notificationId) return "not_required";
  try {
    return await dispatchProgrammeNotification(notificationId);
  } catch (error) {
    console.error("Programme email notification could not be dispatched", error);
    return "pending";
  }
}

export async function GET(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your applications." }, { status: 401 });
  const programmeId = new URL(request.url).searchParams.get("programmeId");
  try {
    if (!programmeId) {
      const applications = await membership.getMemberApplications(user.id);
      return NextResponse.json({ applications });
    }

    const [settings, application, invitation] = await Promise.all([
      membership.getApplicationSettings(programmeId),
      membership.getMemberApplication(user.id, programmeId),
      membership.getMemberInvitation(user.id, programmeId),
    ]);
    return NextResponse.json({ settings, application, invitation });
  } catch (error) {
    return rpcErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to apply for a programme." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isObject(parsed)) return NextResponse.json({ error: "Application details are invalid." }, { status: 400 });
    body = parsed;
  } catch {
    return NextResponse.json({ error: "Application details are invalid." }, { status: 400 });
  }

  if (
    typeof body.programmeId !== "string" ||
    (body.applicationId !== undefined && typeof body.applicationId !== "string") ||
    typeof body.submit !== "boolean" ||
    !isObject(body.answers) ||
    Object.entries(body.answers).some(([key, value]) => key.length > 40 || typeof value !== "string" || value.length > 4000) ||
    new TextEncoder().encode(JSON.stringify(body.answers)).length > 20000
  ) {
    return NextResponse.json({ error: "Application details are invalid." }, { status: 422 });
  }

  try {
    const result = await membership.saveApplication(
      body.programmeId,
      body.answers as Record<string, string>,
      body.submit,
      typeof body.applicationId === "string" ? body.applicationId : null,
    );
    const notificationStatus = await dispatchIfQueued(result.notificationId);
    return NextResponse.json({ ...result, notificationStatus }, { status: body.submit ? 201 : 200 });
  } catch (error) {
    return rpcErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to withdraw an application." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Application details are invalid." }, { status: 400 });
  }
  if (!isObject(body) || typeof body.applicationId !== "string") {
    return NextResponse.json({ error: "Choose an application to withdraw." }, { status: 422 });
  }

  try {
    const notificationId = await membership.withdrawApplication(body.applicationId);
    const notificationStatus = await dispatchIfQueued(notificationId);
    return NextResponse.json({ success: true, notificationStatus });
  } catch (error) {
    return rpcErrorResponse(error);
  }
}
