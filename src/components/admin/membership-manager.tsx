"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import type { Programme } from "@/types";
import type {
  AdminApplication,
  AdminMember,
  ApplicationMode,
  ApplicationQuestion,
} from "@/lib/services/membership";

type SettingsRow = {
  programme_id: string;
  application_mode: ApplicationMode;
  questions: ApplicationQuestion[];
};

type EnrolmentRow = {
  id: string;
  programme_id: string;
  member_id: string;
  status: "active" | "revoked";
  source: "application" | "admin";
  granted_at: string;
};

type InvitationRow = {
  id: string;
  programme_id: string;
  member_id: string;
  status: string;
  expires_at: string | null;
};

type NotificationRow = {
  id: string;
  notification_type: string;
  delivery_status: "pending" | "failed" | "sending";
  attempts: number;
  last_error_code: string | null;
  created_at: string;
};

type MembershipData = {
  members: AdminMember[];
  applications: AdminApplication[];
  programmes: Programme[];
  settings: SettingsRow[];
  enrolments: EnrolmentRow[];
  invitations: InvitationRow[];
  notifications: NotificationRow[];
};

type ConfigDraft = { mode: ApplicationMode; questions: ApplicationQuestion[] };

const APPLICATION_STATUSES = {
  submitted: "Submitted",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Not approved",
  withdrawn: "Withdrawn",
} as const;

export function MembershipManager() {
  const [data, setData] = useState<MembershipData | null>(null);
  const [configDrafts, setConfigDrafts] = useState<Record<string, ConfigDraft>>({});
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [selectedProgrammeId, setSelectedProgrammeId] = useState("");
  const [accessReason, setAccessReason] = useState("");
  const [inviteExpiry, setInviteExpiry] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState("all");
  const [applicationStatusFilter, setApplicationStatusFilter] = useState("open");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
        const response = await fetch(`/api/admin/membership${query}`, { signal: controller.signal });
        const result = (await response.json()) as MembershipData & { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Could not load membership.");
        setData(result);
        setSelectedMemberId((current) => result.members.some((member) => member.id === current) ? current : result.members[0]?.id ?? "");
        setSelectedProgrammeId((current) => result.programmes.some((programme) => programme.id === current) ? current : result.programmes[0]?.id ?? "");
        setConfigDrafts((current) => {
          const next = { ...current };
          for (const setting of result.settings) {
            if (!next[setting.programme_id]) {
              next[setting.programme_id] = { mode: setting.application_mode, questions: setting.questions };
            }
          }
          for (const programme of result.programmes) {
            if (!next[programme.id]) next[programme.id] = { mode: "closed", questions: [] };
          }
          return next;
        });
      } catch (caught) {
        if (caught instanceof Error && caught.name === "AbortError") return;
        setError(caught instanceof Error ? caught.message : "Could not load membership.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, refreshKey]);

  const selectedMember = data?.members.find((member) => member.id === selectedMemberId) ?? null;
  const selectedProgramme = data?.programmes.find((programme) => programme.id === selectedProgrammeId) ?? null;
  const selectedAccess = data?.enrolments.find(
    (enrolment) => enrolment.member_id === selectedMemberId && enrolment.programme_id === selectedProgrammeId,
  );
  const selectedMode = data?.settings.find((setting) => setting.programme_id === selectedProgrammeId)?.application_mode ?? "closed";
  const selectedInvitation = data?.invitations.find(
    (invitation) => invitation.member_id === selectedMemberId && invitation.programme_id === selectedProgrammeId && invitation.status === "pending",
  );
  const visibleApplications = useMemo(
    () => (data?.applications ?? []).filter((application) => {
      if (application.status === "draft" || application.status === "withdrawn") return false;
      if (applicationStatusFilter === "open") return application.status === "submitted" || application.status === "under_review";
      return applicationStatusFilter === "all" || application.status === applicationStatusFilter;
    }),
    [applicationStatusFilter, data?.applications],
  );
  const visibleMembers = (data?.members ?? []).filter((member) => (
    memberRoleFilter === "all" ||
    (memberRoleFilter === "members" ? member.role === "member" : member.role !== "member")
  ));

  async function mutate(payload: Record<string, unknown>, successMessage: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/membership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string; notificationStatus?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not save membership changes.");
      setNotice(
        result.notificationStatus === "not_claimed"
          ? "This notification could not be retried. It may already be sending or have reached its retry limit."
          : result.notificationStatus === "failed"
          ? `${successMessage} Email delivery needs attention; configure SMTP or retry the notification.`
          : result.notificationStatus === "pending"
            ? `${successMessage} Email delivery is pending.`
            : successMessage,
      );
      setRefreshKey((value) => value + 1);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save membership changes.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function updateConfig(programmeId: string, update: Partial<ConfigDraft>) {
    setConfigDrafts((current) => ({
      ...current,
      [programmeId]: { ...current[programmeId], ...update },
    }));
  }

  return (
    <div className="space-y-12">
      <header className="flex flex-col gap-3 border-b border-foreground/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="kicker kicker--beige">WAGMI / Member access</p>
          <h2 className="mt-3 font-display text-4xl sm:text-5xl">Membership & applications</h2>
        </div>
        {data ? <p className="text-sm text-muted">{data.members.length} members in this view</p> : null}
      </header>

      {error ? <p role="alert" className="border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p role="status" className="border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-foreground">{notice}</p> : null}
      {loading && !data ? <p className="py-8 text-sm text-muted">Loading membership records…</p> : null}

      {data ? (
        <>
          <section aria-labelledby="member-directory">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="kicker kicker--muted">01 / Directory</p>
                <h3 id="member-directory" className="mt-2 font-display text-3xl">Members</h3>
              </div>
              <div className="grid gap-3 sm:w-[32rem] sm:grid-cols-[1fr_0.7fr]">
                <Field label="Search members" htmlFor="membership-search" hint="Search name, username, or email.">
                  <Input id="membership-search" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} />
                </Field>
                <Field label="Member type" htmlFor="membership-role-filter">
                  <Select id="membership-role-filter" value={memberRoleFilter} onChange={(event) => setMemberRoleFilter(event.target.value)}>
                    <option value="all">Everyone</option>
                    <option value="members">General members</option>
                    <option value="admins">Administrators</option>
                  </Select>
                </Field>
              </div>
            </div>
            <div className="mt-5 divide-y divide-foreground/10 border-y border-foreground/10">
              {visibleMembers.map((member) => (
                <button
                  type="button"
                  key={member.id}
                  onClick={() => setSelectedMemberId(member.id)}
                  aria-pressed={selectedMemberId === member.id}
                  className={`grid w-full gap-2 py-4 text-left sm:grid-cols-[1fr_1.2fr_auto] sm:items-center ${
                    selectedMemberId === member.id ? "bg-accent/5" : "hover:bg-foreground/[0.025]"
                  }`}
                >
                  <span>
                    <span className="block font-semibold">{member.name || `${member.firstName} ${member.lastName}`}</span>
                    <span className="mt-1 block text-xs text-muted">@{member.username} · joined {formatDate(member.joinedAt)}</span>
                  </span>
                  <span className="break-all text-sm text-muted">{member.email}</span>
                  <Badge tone={member.role === "member" ? "neutral" : "accent"}>{member.role.replaceAll("_", " ")}</Badge>
                </button>
              ))}
              {visibleMembers.length === 0 ? <p className="py-8 text-sm text-muted">No members match those filters.</p> : null}
            </div>
          </section>

          <section aria-labelledby="access-management" className="border-y border-foreground/10 py-8">
            <p className="kicker kicker--muted">02 / Programme access</p>
            <h3 id="access-management" className="mt-2 font-display text-3xl">Access & invitations</h3>
            {selectedMember && selectedProgramme ? (
              <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
                <div className="space-y-5">
                  <Field label="Member" htmlFor="access-member">
                    <Select id="access-member" value={selectedMemberId} onChange={(event) => setSelectedMemberId(event.target.value)}>
                      {data.members.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.email}</option>)}
                    </Select>
                  </Field>
                  <Field label="Programme" htmlFor="access-programme">
                    <Select id="access-programme" value={selectedProgrammeId} onChange={(event) => setSelectedProgrammeId(event.target.value)}>
                      {data.programmes.map((programme) => <option key={programme.id} value={programme.id}>{programme.title}</option>)}
                    </Select>
                  </Field>
                  <p className="text-sm text-muted">
                    Current access: <strong className="text-foreground">{selectedAccess?.status === "active" ? "Approved participant" : "No active access"}</strong>
                  </p>
                  <div className="border-y border-foreground/10 py-4">
                    <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Member profile</p>
                    <p className="mt-2 text-sm"><strong>Location:</strong> {selectedMember.location || "Not set"}</p>
                    <p className="mt-2 text-sm"><strong>Running experience:</strong> {selectedMember.runningExperience?.replace("_", " ") || "Not set"}</p>
                    {selectedMember.bio ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted">{selectedMember.bio}</p> : null}
                    {selectedMember.runningReasons.length || selectedMember.runningGoals.length ? (
                      <p className="mt-2 text-sm leading-6 text-muted">
                        {[...selectedMember.runningReasons, ...selectedMember.runningGoals].map((value) => value.replaceAll("_", " ")).join(" · ")}
                      </p>
                    ) : null}
                  </div>
                  <Field label="Internal reason (optional)" htmlFor="access-reason">
                    <Input id="access-reason" value={accessReason} onChange={(event) => setAccessReason(event.target.value)} maxLength={1000} />
                  </Field>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => mutate(
                        { action: "access", programmeId: selectedProgrammeId, memberId: selectedMemberId, granted: selectedAccess?.status !== "active", reason: accessReason },
                        selectedAccess?.status === "active" ? "Programme access removed." : "Programme access granted.",
                      )}
                      disabled={busy}
                    >
                      {selectedAccess?.status === "active" ? "Remove access" : "Grant access"}
                    </Button>
                    {selectedMode === "invite_only" ? (
                      <Button
                        variant="secondary"
                        onClick={() => mutate({
                          action: "invite",
                          programmeId: selectedProgrammeId,
                          memberId: selectedMemberId,
                          expiresAt: inviteExpiry ? new Date(inviteExpiry).toISOString() : null,
                        }, "Invitation sent.")}
                        disabled={busy}
                      >
                        Send invitation
                      </Button>
                    ) : null}
                    {selectedInvitation ? (
                      <Button
                        variant="ghost"
                        onClick={() => mutate(
                          { action: "revoke_invitation", invitationId: selectedInvitation.id },
                          "Invitation revoked.",
                        )}
                        disabled={busy}
                      >
                        Revoke invitation
                      </Button>
                    ) : null}
                  </div>
                  {selectedMode === "invite_only" ? (
                    <Field label="Invitation expiry (optional)" htmlFor="invite-expiry">
                      <Input id="invite-expiry" type="datetime-local" value={inviteExpiry} onChange={(event) => setInviteExpiry(event.target.value)} />
                    </Field>
                  ) : null}
                </div>
                <div className="flex flex-col justify-between border-l border-foreground/10 pl-0 lg:pl-6">
                  <div>
                    <p className="font-display text-2xl">{selectedProgramme.title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      {selectedProgramme.communityPlaces} community places · {data.enrolments.filter((enrolment) => enrolment.programme_id === selectedProgrammeId && enrolment.status === "active").length} active participants
                    </p>
                    <div className="mt-5 space-y-3">
                      {data.enrolments
                        .filter((enrolment) => enrolment.programme_id === selectedProgrammeId && enrolment.status === "active")
                        .map((enrolment) => {
                          const participant = data.members.find((member) => member.id === enrolment.member_id);
                          return (
                            <div key={enrolment.id} className="border-t border-foreground/10 pt-3">
                              <p className="font-semibold">{participant?.name ?? "Member"}</p>
                              <p className="mt-1 break-all text-xs text-muted">{participant?.email ?? ""}</p>
                            </div>
                          );
                        })}
                      {!data.enrolments.some((enrolment) => enrolment.programme_id === selectedProgrammeId && enrolment.status === "active") ? (
                        <p className="text-sm text-muted">No participants have been assigned yet.</p>
                      ) : null}
                    </div>
                  </div>
                  <a
                    href={`/api/admin/membership?exportProgrammeId=${encodeURIComponent(selectedProgrammeId)}`}
                    className="mt-8 inline-flex w-fit border-b border-accent pb-1 text-sm font-semibold"
                  >
                    Export participant list (CSV) <span className="ml-2" aria-hidden>↓</span>
                  </a>
                </div>
              </div>
            ) : <p className="mt-5 text-sm text-muted">Select a member and programme to manage access.</p>}
          </section>

          <section aria-labelledby="review-queue">
            <p className="kicker kicker--muted">03 / Review</p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <h3 id="review-queue" className="mt-2 font-display text-3xl">Programme applications</h3>
              <div className="w-full sm:max-w-xs">
                <Field label="Application status" htmlFor="application-status-filter">
                  <Select id="application-status-filter" value={applicationStatusFilter} onChange={(event) => setApplicationStatusFilter(event.target.value)}>
                    <option value="open">Needs review</option>
                    <option value="all">All submitted</option>
                    <option value="submitted">Submitted</option>
                    <option value="under_review">Under review</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Not approved</option>
                  </Select>
                </Field>
              </div>
            </div>
            <div className="mt-6 space-y-5">
              {visibleApplications.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  questions={data.settings.find((setting) => setting.programme_id === application.programmeId)?.questions ?? []}
                  busy={busy}
                  onReview={(status, feedback, internalNote) => mutate(
                    { action: "review", applicationId: application.id, status, feedback, internalNote },
                    `Application marked ${APPLICATION_STATUSES[status].toLowerCase()}.`,
                  )}
                  onAddNote={(note) => mutate({ action: "note", applicationId: application.id, note }, "Internal note added.")}
                />
              ))}
              {!visibleApplications.length ? (
                <p className="border-y border-foreground/10 py-8 text-sm text-muted">No submitted applications in this view.</p>
              ) : null}
            </div>
          </section>

          {data.notifications.length ? (
            <section aria-labelledby="email-delivery" className="border-t border-foreground/10 pt-8">
              <p className="kicker kicker--muted">Email outbox</p>
              <h3 id="email-delivery" className="mt-2 font-display text-3xl">Delivery needing attention</h3>
              <div className="mt-5 divide-y divide-foreground/10 border-y border-foreground/10">
                {data.notifications.map((notification) => (
                  <div key={notification.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-semibold">{notification.notification_type.replaceAll("_", " ")}</p>
                      <p className="mt-1 text-xs text-muted">
                        {notification.delivery_status} · attempt {notification.attempts} · {notification.last_error_code ?? "waiting"}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      disabled={busy || notification.attempts >= 5}
                      onClick={() => mutate(
                        { action: "retry_notification", notificationId: notification.id },
                        "Notification delivery updated.",
                      )}
                    >
                      Retry email
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="application-settings" className="border-t border-foreground/10 pt-8">
            <p className="kicker kicker--muted">04 / Intake settings</p>
            <h3 id="application-settings" className="mt-2 font-display text-3xl">Application access & questions</h3>
            <div className="mt-6 divide-y divide-foreground/10">
              {data.programmes.map((programme) => {
                const config = configDrafts[programme.id];
                if (!config) return null;
                return (
                  <div key={programme.id} className="py-7">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="font-display text-2xl">{programme.title}</p>
                        <p className="mt-1 text-sm text-muted">{programme.communityPlaces} community places</p>
                      </div>
                      <a
                        href={`/api/admin/membership?exportProgrammeId=${encodeURIComponent(programme.id)}`}
                        className="text-sm underline decoration-accent underline-offset-4"
                      >
                        Export participants
                      </a>
                    </div>
                    <div className="mt-5 max-w-2xl">
                      <Field label="Application mode" htmlFor={`application-mode-${programme.id}`}>
                        <Select
                          id={`application-mode-${programme.id}`}
                          value={config.mode}
                          onChange={(event) => updateConfig(programme.id, { mode: event.target.value as ApplicationMode })}
                        >
                          <option value="closed">Closed</option>
                          <option value="open">Open applications</option>
                          <option value="invite_only">Invite-only</option>
                        </Select>
                      </Field>
                      <QuestionEditor
                        questions={config.questions}
                        onChange={(questions) => updateConfig(programme.id, { questions })}
                      />
                      <Button
                        className="mt-5"
                        disabled={busy}
                        onClick={() => mutate(
                          { action: "configure", programmeId: programme.id, applicationMode: config.mode, questions: config.questions },
                          `Application settings saved for ${programme.title}.`,
                        )}
                      >
                        Save application settings
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function ApplicationCard({
  application,
  questions,
  busy,
  onReview,
  onAddNote,
}: {
  application: AdminApplication;
  questions: ApplicationQuestion[];
  busy: boolean;
  onReview: (status: "under_review" | "approved" | "rejected", feedback: string, internalNote: string) => void;
  onAddNote: (note: string) => Promise<boolean>;
}) {
  const [feedback, setFeedback] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<Array<{ note: string; createdAt: string; author: string }> | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);
  const labelByKey = new Map(questions.map((question) => [question.key, question.label]));
  const canReview = application.status === "submitted" || application.status === "under_review";

  async function loadNotes() {
    setNotesError(null);
    try {
      const response = await fetch(`/api/admin/membership?applicationId=${encodeURIComponent(application.id)}`);
      const result = (await response.json()) as { notes?: Array<{ note: string; createdAt: string; author: string }>; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load internal notes.");
      setNotes(result.notes ?? []);
    } catch (caught) {
      setNotesError(caught instanceof Error ? caught.message : "Could not load internal notes.");
    }
  }

  async function toggleNotes() {
    const open = !notesOpen;
    setNotesOpen(open);
    if (open && !notes) await loadNotes();
  }

  return (
    <article className="border border-foreground/10 bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-accent">{application.programme?.title ?? "Programme"}</p>
          <h4 className="mt-2 font-display text-2xl">{application.member?.name ?? "Member"}</h4>
          <p className="mt-1 break-all text-sm text-muted">{application.member?.email ?? ""}</p>
        </div>
        <Badge tone={application.status === "approved" ? "success" : application.status === "rejected" ? "danger" : "warning"}>
          {APPLICATION_STATUSES[application.status as keyof typeof APPLICATION_STATUSES] ?? application.status}
        </Badge>
      </div>

      <dl className="mt-6 grid gap-5 border-t border-foreground/10 pt-5">
        {Object.entries(application.answers).map(([key, answer]) => (
          <div key={key}>
            <dt className="font-kicker text-[10px] uppercase tracking-[0.14em] text-muted">{labelByKey.get(key) ?? key.replaceAll("_", " ")}</dt>
            <dd className="mt-1 whitespace-pre-line text-sm leading-6">{answer}</dd>
          </div>
        ))}
      </dl>

      {application.memberFeedback ? (
        <p className="mt-5 border-l-2 border-accent pl-4 text-sm leading-6 text-muted">
          Previously shared with member: {application.memberFeedback}
        </p>
      ) : null}

      <div className="mt-6 border-t border-foreground/10 pt-5">
        <button type="button" className="text-sm font-semibold underline decoration-accent underline-offset-4" onClick={toggleNotes}>
          {notesOpen ? "Hide internal notes" : "View internal notes"}
        </button>
        {notesOpen ? (
          <div className="mt-4 space-y-4">
            {notesError ? <p role="alert" className="text-sm text-danger">{notesError}</p> : null}
            {(notes ?? []).map((item, index) => (
              <div key={`${item.createdAt}-${index}`} className="border-l border-foreground/20 pl-3">
                <p className="whitespace-pre-line text-sm leading-6">{item.note}</p>
                <p className="mt-1 text-xs text-muted">{item.author} · {formatDate(item.createdAt)}</p>
              </div>
            ))}
            {!notesError && notes?.length === 0 ? <p className="text-sm text-muted">No internal notes yet.</p> : null}
            <div className="flex flex-col gap-3 sm:flex-row">
              <Textarea aria-label="New internal note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={4000} rows={2} placeholder="Add a private note for the review team" />
              <Button
                variant="secondary"
                disabled={busy || !note.trim()}
                onClick={async () => {
                  if (await onAddNote(note)) {
                    setNote("");
                    setNotes(null);
                    await loadNotes();
                  }
                }}
              >
                Add note
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {canReview ? (
        <div className="mt-6 grid gap-4 border-t border-foreground/10 pt-5">
          <Field label="Feedback for the applicant" htmlFor={`feedback-${application.id}`}>
            <Textarea id={`feedback-${application.id}`} value={feedback} onChange={(event) => setFeedback(event.target.value)} maxLength={1200} rows={3} />
          </Field>
          <Field label="Internal note (private)" htmlFor={`internal-note-${application.id}`}>
            <Textarea id={`internal-note-${application.id}`} value={internalNote} onChange={(event) => setInternalNote(event.target.value)} maxLength={4000} rows={2} />
          </Field>
          <div className="flex flex-wrap gap-3">
            {application.status === "submitted" ? (
              <Button variant="secondary" disabled={busy} onClick={() => onReview("under_review", feedback, internalNote)}>Mark under review</Button>
            ) : null}
            <Button disabled={busy} onClick={() => onReview("approved", feedback, internalNote)}>Approve</Button>
            <Button variant="secondary" disabled={busy} onClick={() => onReview("rejected", feedback, internalNote)}>Reject</Button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function QuestionEditor({
  questions,
  onChange,
}: {
  questions: ApplicationQuestion[];
  onChange: (questions: ApplicationQuestion[]) => void;
}) {
  function updateQuestion(index: number, patch: Partial<ApplicationQuestion>) {
    onChange(questions.map((question, currentIndex) => currentIndex === index ? { ...question, ...patch } : question));
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-kicker text-[10px] uppercase tracking-[0.16em] text-muted">Application questions</p>
        <button
          type="button"
          className="text-sm underline decoration-accent underline-offset-4"
          disabled={questions.length >= 12}
          onClick={() => onChange([
            ...questions,
            { key: `custom_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`, label: "", type: "textarea", required: false },
          ])}
        >
          Add question
        </button>
      </div>
      {questions.map((question, index) => (
        <div key={`${question.key}-${index}`} className="border border-foreground/10 p-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
            <Field label="Question key" htmlFor={`question-key-${index}`}>
              <Input id={`question-key-${index}`} value={question.key} maxLength={40} onChange={(event) => updateQuestion(index, { key: event.target.value })} />
            </Field>
            <Field label="Question type" htmlFor={`question-type-${index}`}>
              <Select
                id={`question-type-${index}`}
                value={question.type}
                onChange={(event) => updateQuestion(index, { type: event.target.value as ApplicationQuestion["type"] })}
              >
                <option value="textarea">Written answer</option>
                <option value="select">Choose an option</option>
              </Select>
            </Field>
          </div>
          <Field label="Question shown to the applicant" htmlFor={`question-label-${index}`}>
            <Input id={`question-label-${index}`} value={question.label} maxLength={200} onChange={(event) => updateQuestion(index, { label: event.target.value })} />
          </Field>
          {question.type === "select" ? (
            <Field label="Options (comma separated)" htmlFor={`question-options-${index}`}>
              <Input
                id={`question-options-${index}`}
                value={(question.options ?? []).join(", ")}
                onChange={(event) => updateQuestion(index, { options: event.target.value.split(",").map((option) => option.trim()).filter(Boolean) })}
              />
            </Field>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={question.required} onChange={(event) => updateQuestion(index, { required: event.target.checked })} />
              Required before submission
            </label>
            <button type="button" className="text-sm text-danger underline underline-offset-4" onClick={() => onChange(questions.filter((_, currentIndex) => currentIndex !== index))}>
              Remove question
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function formatDate(value: string): string {
  if (!value) return "date unavailable";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}
