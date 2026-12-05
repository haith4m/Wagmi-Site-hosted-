import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "withdrawn";

export type ApplicationMode = "closed" | "open" | "invite_only";

export interface ApplicationQuestion {
  key: string;
  label: string;
  type: "select" | "textarea";
  options?: string[];
  required: boolean;
}

export interface MemberApplication {
  id: string;
  programmeId: string;
  status: ApplicationStatus;
  answers: Record<string, string>;
  memberFeedback: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  programme: { id: string; slug: string; title: string; raceDate: string } | null;
}

export interface ProgrammeEnrolment {
  id: string;
  programmeId: string;
  status: "active" | "revoked";
  grantedAt: string;
  programme: { id: string; slug: string; title: string; raceDate: string } | null;
}

export interface AdminMember {
  id: string;
  name: string;
  email: string;
  username: string;
  role: string;
  joinedAt: string;
  firstName: string;
  lastName: string;
  bio: string;
  location: string;
  avatarPath: string | null;
  runningExperience: string | null;
  runningReasons: string[];
  runningGoals: string[];
}

export interface AdminApplication extends MemberApplication {
  memberId: string;
  member: AdminMember | null;
}

export interface ProgrammeApplicationSettings {
  programmeId: string;
  applicationMode: ApplicationMode;
  questions: ApplicationQuestion[];
}

type Row = Record<string, unknown>;

function row(value: unknown): Row {
  return value && typeof value === "object" ? (value as Row) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function throwDatabaseError(error: { message: string; code?: string } | null): void {
  if (!error) return;
  const failure = new Error(error.message);
  Object.assign(failure, { code: error.code });
  throw failure;
}

function mapApplication(value: unknown): MemberApplication {
  const valueRow = row(value);
  const programmeRow = row(valueRow.programme);
  const rawAnswers = row(valueRow.answers);
  return {
    id: text(valueRow.id),
    programmeId: text(valueRow.programme_id),
    status: text(valueRow.status) as ApplicationStatus,
    answers: Object.fromEntries(
      Object.entries(rawAnswers).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    ),
    memberFeedback: nullableText(valueRow.member_feedback),
    submittedAt: nullableText(valueRow.submitted_at),
    createdAt: text(valueRow.created_at),
    updatedAt: text(valueRow.updated_at),
    programme: programmeRow.id
      ? {
          id: text(programmeRow.id),
          slug: text(programmeRow.slug),
          title: text(programmeRow.title),
          raceDate: text(programmeRow.race_date),
        }
      : null,
  };
}

function mapQuestion(value: unknown): ApplicationQuestion {
  const question = row(value);
  return {
    key: text(question.key),
    label: text(question.label),
    type: question.type === "select" ? "select" : "textarea",
    options: strings(question.options),
    required: question.required === true,
  };
}

export class SupabaseMembershipService {
  async getMemberApplications(userId: string): Promise<MemberApplication[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_applications")
      .select("id, programme_id, status, answers, member_feedback, submitted_at, created_at, updated_at, programme:programmes(id, slug, title, race_date)")
      .eq("member_id", userId)
      .order("created_at", { ascending: false });
    throwDatabaseError(error);
    return (data ?? []).map(mapApplication);
  }

  async getMemberEnrolments(userId: string): Promise<ProgrammeEnrolment[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_enrolments")
      .select("id, programme_id, status, granted_at, programme:programmes(id, slug, title, race_date)")
      .eq("member_id", userId)
      .order("granted_at", { ascending: false });
    throwDatabaseError(error);
    return (data ?? []).map((value: unknown) => {
      const enrolment = row(value);
      const programme = row(enrolment.programme);
      return {
        id: text(enrolment.id),
        programmeId: text(enrolment.programme_id),
        status: text(enrolment.status) === "active" ? "active" : "revoked",
        grantedAt: text(enrolment.granted_at),
        programme: programme.id
          ? {
              id: text(programme.id),
              slug: text(programme.slug),
              title: text(programme.title),
              raceDate: text(programme.race_date),
            }
          : null,
      };
    });
  }

  async getApplicationSettings(programmeId: string): Promise<ProgrammeApplicationSettings | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_application_settings")
      .select("programme_id, application_mode, questions")
      .eq("programme_id", programmeId)
      .maybeSingle();
    throwDatabaseError(error);
    if (!data) return null;
    const settings = row(data);
    return {
      programmeId: text(settings.programme_id),
      applicationMode: text(settings.application_mode) as ApplicationMode,
      questions: Array.isArray(settings.questions) ? settings.questions.map(mapQuestion) : [],
    };
  }

  async listApplicationSettings(): Promise<ProgrammeApplicationSettings[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_application_settings")
      .select("programme_id, application_mode, questions");
    throwDatabaseError(error);
    return (data ?? []).map((value: unknown) => {
      const settings = row(value);
      return {
        programmeId: text(settings.programme_id),
        applicationMode: text(settings.application_mode) as ApplicationMode,
        questions: Array.isArray(settings.questions) ? settings.questions.map(mapQuestion) : [],
      };
    });
  }

  async getMemberApplication(userId: string, programmeId: string): Promise<MemberApplication | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_applications")
      .select("id, programme_id, status, answers, member_feedback, submitted_at, created_at, updated_at, programme:programmes(id, slug, title, race_date)")
      .eq("member_id", userId)
      .eq("programme_id", programmeId)
      .in("status", ["draft", "submitted", "under_review", "approved"])
      .maybeSingle();
    throwDatabaseError(error);
    return data ? mapApplication(data) : null;
  }

  async getMemberInvitation(userId: string, programmeId: string): Promise<"pending" | "accepted" | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_invitations")
      .select("status, expires_at")
      .eq("member_id", userId)
      .eq("programme_id", programmeId)
      .in("status", ["pending", "accepted"])
      .order("invited_at", { ascending: false });
    throwDatabaseError(error);
    if (data?.some((invitation) => invitation.status === "accepted")) return "accepted";
    if (data?.some((invitation) => invitation.status === "pending" && (!invitation.expires_at || new Date(invitation.expires_at).getTime() > Date.now()))) {
      return "pending";
    }
    return null;
  }

  async saveApplication(
    programmeId: string,
    answers: Record<string, string>,
    submit: boolean,
    applicationId: string | null,
  ): Promise<{ applicationId: string; notificationId: string | null }> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("save_programme_application", {
      p_programme_id: programmeId,
      p_answers: answers,
      p_submit: submit,
      p_application_id: applicationId,
    });
    throwDatabaseError(error);
    const result = row(data);
    return {
      applicationId: text(result.application_id),
      notificationId: nullableText(result.notification_id),
    };
  }

  async withdrawApplication(applicationId: string): Promise<string | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("withdraw_programme_application", {
      p_application_id: applicationId,
    });
    throwDatabaseError(error);
    return nullableText(row(data).notification_id);
  }

  async listMembers(
    search: string | null = null,
    memberIds: string[] | null = null,
    limit = 250,
    offset = 0,
  ): Promise<AdminMember[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("list_members", {
      p_query: search,
      p_member_ids: memberIds,
      p_limit: limit,
      p_offset: offset,
    });
    throwDatabaseError(error);
    return (data ?? []).map((value: unknown) => {
      const member = row(value);
      const firstName = text(member.first_name);
      const lastName = text(member.last_name);
      return {
        id: text(member.member_id),
        name: text(member.display_name),
        email: text(member.email),
        username: text(member.username),
        role: text(member.role),
        joinedAt: text(member.joined_at),
        firstName,
        lastName,
        bio: text(member.bio),
        location: text(member.location),
        avatarPath: nullableText(member.avatar_path),
        runningExperience: nullableText(member.running_experience),
        runningReasons: strings(member.running_reasons),
        runningGoals: strings(member.running_goals),
      };
    });
  }

  async listAdminApplications(): Promise<AdminApplication[]> {
    const supabase = await createSupabaseServerClient();
    const applicationQuery = supabase
        .from("programme_applications")
        .select("id, programme_id, member_id, status, answers, member_feedback, submitted_at, created_at, updated_at, programme:programmes(id, slug, title, race_date)")
        .order("created_at", { ascending: false })
        .limit(500);
    const applicationResult = await applicationQuery;
    const { data: applications, error: applicationError } = applicationResult;
    throwDatabaseError(applicationError);
    const memberIds = [...new Set((applications ?? []).map((value) => text(row(value).member_id)))];
    const memberList = memberIds.length ? await this.listMembers(null, memberIds, 500) : [];
    const memberById = new Map(memberList.map((member) => [member.id, member]));
    return (applications ?? []).map((value) => {
      const application = mapApplication(value);
      const memberId = text(row(value).member_id);
      return {
        ...application,
        memberId,
        member: memberById.get(memberId) ?? null,
      };
    });
  }

  async reviewApplication(
    applicationId: string,
    status: "under_review" | "approved" | "rejected",
    feedback: string,
    internalNote: string,
  ): Promise<string | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("review_programme_application", {
      p_application_id: applicationId,
      p_status: status,
      p_member_feedback: feedback,
      p_internal_note: internalNote,
    });
    throwDatabaseError(error);
    return nullableText(row(data).notification_id);
  }

  async setProgrammeAccess(
    programmeId: string,
    memberId: string,
    granted: boolean,
    reason: string,
  ): Promise<{ enrolmentId: string; notificationId: string | null }> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("set_programme_access", {
      p_programme_id: programmeId,
      p_member_id: memberId,
      p_granted: granted,
      p_reason: reason,
    });
    throwDatabaseError(error);
    return {
      enrolmentId: text(row(data).enrolment_id),
      notificationId: nullableText(row(data).notification_id),
    };
  }

  async createInvitation(programmeId: string, memberId: string, expiresAt: string | null): Promise<string | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("create_programme_invitation", {
      p_programme_id: programmeId,
      p_member_id: memberId,
      p_expires_at: expiresAt,
    });
    throwDatabaseError(error);
    return nullableText(row(data).notification_id);
  }

  async revokeInvitation(invitationId: string): Promise<string> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("revoke_programme_invitation", {
      p_invitation_id: invitationId,
    });
    throwDatabaseError(error);
    return text(data);
  }

  async configureApplications(
    programmeId: string,
    mode: ApplicationMode,
    questions: ApplicationQuestion[],
  ): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("configure_programme_application", {
      p_programme_id: programmeId,
      p_application_mode: mode,
      p_questions: questions,
    });
    throwDatabaseError(error);
  }

  async listApplicationNotes(applicationId: string): Promise<Array<{ note: string; createdAt: string; author: string }>> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("programme_application_notes")
      .select("note, created_at, author:profiles(display_name)")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false });
    throwDatabaseError(error);
    return (data ?? []).map((value) => {
      const note = row(value);
      return {
        note: text(note.note),
        createdAt: text(note.created_at),
        author: text(row(note.author).display_name),
      };
    });
  }

  async addApplicationNote(applicationId: string, note: string): Promise<string> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("add_programme_application_note", {
      p_application_id: applicationId,
      p_note: note,
    });
    throwDatabaseError(error);
    return text(data);
  }
}
