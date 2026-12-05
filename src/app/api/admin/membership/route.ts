import { NextResponse } from "next/server";
import { dispatchProgrammeNotification } from "@/lib/membership-notifications";
import { getRequestUser } from "@/lib/route-auth";
import {
  SupabaseMembershipService,
  type ApplicationMode,
  type ApplicationQuestion,
} from "@/lib/services/membership";
import { editorialService } from "@/lib/services/editorial";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const membership = new SupabaseMembershipService();

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isReviewer(role: string): boolean {
  return role === "super_admin" || role === "event_manager";
}

function getErrorCode(error: unknown): string | null {
  return error && typeof error === "object" && "code" in error && typeof error.code === "string"
    ? error.code
    : null;
}

function errorResponse(error: unknown) {
  const code = getErrorCode(error);
  if (["42501", "22023", "23505", "23514", "P0002"].includes(code ?? "")) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The membership action could not be completed." },
      { status: code === "42501" ? 403 : code === "P0002" ? 404 : 422 },
    );
  }
  console.error("Admin membership request failed", error);
  return NextResponse.json({ error: "Could not complete the membership request." }, { status: 500 });
}

async function dispatchIfQueued(notificationId: string | null): Promise<string> {
  if (!notificationId) return "not_required";
  try {
    return await dispatchProgrammeNotification(notificationId);
  } catch (error) {
    console.error("Admin membership notification could not be dispatched", error);
    return "pending";
  }
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function exportParticipants(programmeId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: enrolments, error }, programmes, members] = await Promise.all([
    supabase
      .from("programme_enrolments")
      .select("member_id, granted_at")
      .eq("programme_id", programmeId)
      .eq("status", "active")
      .order("granted_at", { ascending: true }),
    editorialService.listProgrammes({ includeDrafts: true }),
    membership.listMembers(),
  ]);
  if (error) throw error;
  const programme = programmes.find((item) => item.id === programmeId);
  if (!programme) return NextResponse.json({ error: "Programme not found." }, { status: 404 });

  const memberById = new Map(members.map((member) => [member.id, member]));
  const rows = [
    ["Name", "Email", "Username", "Programme", "Access granted"],
    ...(enrolments ?? []).map((enrolment) => {
      const member = memberById.get(enrolment.member_id);
      return [
        member?.name ?? "",
        member?.email ?? "",
        member?.username ?? "",
        programme.title,
        enrolment.granted_at,
      ];
    }),
  ];
  const content = rows.map((record) => record.map((value) => csvCell(String(value))).join(",")).join("\r\n");
  const filename = `${programme.slug}-participants.csv`;
  return new Response(content, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage membership." }, { status: 401 });
  if (!isReviewer(user.role)) return NextResponse.json({ error: "You do not have permission to manage membership." }, { status: 403 });

  const searchParams = new URL(request.url).searchParams;
  const applicationId = searchParams.get("applicationId");
  if (applicationId) {
    try {
      const notes = await membership.listApplicationNotes(applicationId);
      return NextResponse.json({ notes });
    } catch (error) {
      return errorResponse(error);
    }
  }
  const exportProgrammeId = searchParams.get("exportProgrammeId");
  if (exportProgrammeId) {
    try {
      return await exportParticipants(exportProgrammeId);
    } catch (error) {
      return errorResponse(error);
    }
  }

  const search = searchParams.get("search")?.trim() || null;
  if (search && search.length > 100) return NextResponse.json({ error: "Search is limited to 100 characters." }, { status: 422 });

  try {
    const members = await membership.listMembers(search);
    const [applications, programmes, supabase] = await Promise.all([
      membership.listAdminApplications(),
      editorialService.listProgrammes({ includeDrafts: true }),
      createSupabaseServerClient(),
    ]);
    const [
      { data: settings, error: settingsError },
      { data: enrolments, error: enrolmentsError },
      { data: invitations, error: invitationsError },
      { data: notifications, error: notificationsError },
    ] = await Promise.all([
      supabase.from("programme_application_settings").select("programme_id, application_mode, questions"),
      supabase.from("programme_enrolments").select("id, programme_id, member_id, status, source, granted_at").order("granted_at", { ascending: false }),
      supabase.from("programme_invitations").select("id, programme_id, member_id, status, expires_at, invited_at").order("invited_at", { ascending: false }),
      supabase
        .from("programme_notification_outbox")
        .select("id, notification_type, delivery_status, attempts, last_error_code, created_at")
        .in("delivery_status", ["pending", "failed", "sending"])
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    if (settingsError) throw settingsError;
    if (enrolmentsError) throw enrolmentsError;
    if (invitationsError) throw invitationsError;
    if (notificationsError) throw notificationsError;

    const memberIds = new Set(members.map((member) => member.id));
    const filteredApplications = search
      ? applications.filter((application) => memberIds.has(application.memberId))
      : applications;
    return NextResponse.json({
      members,
      applications: filteredApplications,
      programmes,
      settings,
      enrolments,
      invitations: (invitations ?? []).filter((invitation) => memberIds.has(invitation.member_id)),
      notifications,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage membership." }, { status: 401 });
  if (!isReviewer(user.role)) return NextResponse.json({ error: "You do not have permission to manage membership." }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isObject(parsed)) return NextResponse.json({ error: "Membership action is invalid." }, { status: 400 });
    body = parsed;
  } catch {
    return NextResponse.json({ error: "Membership action is invalid." }, { status: 400 });
  }

  try {
    let notificationId: string | null = null;
    let notificationStatusOverride: string | null = null;
    let result: unknown;
    if (body.action === "review") {
      if (
        typeof body.applicationId !== "string" ||
        !["under_review", "approved", "rejected"].includes(String(body.status)) ||
        typeof body.feedback !== "string" ||
        typeof body.internalNote !== "string"
      ) {
        return NextResponse.json({ error: "Review details are invalid." }, { status: 422 });
      }
      notificationId = await membership.reviewApplication(
        body.applicationId,
        body.status as "under_review" | "approved" | "rejected",
        body.feedback,
        body.internalNote,
      );
      result = { applicationId: body.applicationId };
    } else if (body.action === "access") {
      if (
        typeof body.programmeId !== "string" ||
        typeof body.memberId !== "string" ||
        typeof body.granted !== "boolean" ||
        (body.reason !== undefined && typeof body.reason !== "string")
      ) {
        return NextResponse.json({ error: "Programme access details are invalid." }, { status: 422 });
      }
      result = await membership.setProgrammeAccess(
        body.programmeId,
        body.memberId,
        body.granted,
        typeof body.reason === "string" ? body.reason : "",
      );
      notificationId = (result as { notificationId: string | null }).notificationId;
    } else if (body.action === "invite") {
      if (
        typeof body.programmeId !== "string" ||
        typeof body.memberId !== "string" ||
        (body.expiresAt !== undefined && body.expiresAt !== null && typeof body.expiresAt !== "string")
      ) {
        return NextResponse.json({ error: "Invitation details are invalid." }, { status: 422 });
      }
      notificationId = await membership.createInvitation(
        body.programmeId,
        body.memberId,
        typeof body.expiresAt === "string" ? body.expiresAt : null,
      );
      result = { success: true };
    } else if (body.action === "revoke_invitation") {
      if (typeof body.invitationId !== "string") {
        return NextResponse.json({ error: "Invitation details are invalid." }, { status: 422 });
      }
      notificationId = await membership.revokeInvitation(body.invitationId);
      result = { success: true };
    } else if (body.action === "retry_notification") {
      if (typeof body.notificationId !== "string") {
        return NextResponse.json({ error: "Notification details are invalid." }, { status: 422 });
      }
      notificationStatusOverride = await dispatchProgrammeNotification(body.notificationId);
      result = { success: notificationStatusOverride === "sent" };
    } else if (body.action === "configure") {
      if (
        typeof body.programmeId !== "string" ||
        !["closed", "open", "invite_only"].includes(String(body.applicationMode)) ||
        !Array.isArray(body.questions)
      ) {
        return NextResponse.json({ error: "Application settings are invalid." }, { status: 422 });
      }
      await membership.configureApplications(
        body.programmeId,
        body.applicationMode as ApplicationMode,
        body.questions as ApplicationQuestion[],
      );
      result = { success: true };
    } else if (body.action === "note") {
      if (typeof body.applicationId !== "string" || typeof body.note !== "string") {
        return NextResponse.json({ error: "Application note is invalid." }, { status: 422 });
      }
      result = { noteId: await membership.addApplicationNote(body.applicationId, body.note) };
    } else {
      return NextResponse.json({ error: "Unknown membership action." }, { status: 400 });
    }

    const notificationStatus = notificationStatusOverride ?? await dispatchIfQueued(notificationId);
    return NextResponse.json({ result, notificationStatus });
  } catch (error) {
    return errorResponse(error);
  }
}
