begin;

create table public.programme_application_settings (
  programme_id uuid primary key references public.programmes(id) on delete restrict,
  application_mode text not null default 'closed'
    check (application_mode in ('closed', 'open', 'invite_only')),
  questions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 0 and 12),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.programme_applications (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes(id) on delete restrict,
  member_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
  answers jsonb not null default '{}'::jsonb
    check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 20000),
  member_feedback text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index programme_applications_one_active
  on public.programme_applications (programme_id, member_id)
  where status in ('draft', 'submitted', 'under_review', 'approved');
create index programme_applications_review_queue
  on public.programme_applications (status, submitted_at desc);
create index programme_applications_member_idx
  on public.programme_applications (member_id, created_at desc);

create table public.programme_enrolments (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes(id) on delete restrict,
  member_id uuid not null references public.profiles(id) on delete cascade,
  application_id uuid unique references public.programme_applications(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  source text not null check (source in ('application', 'admin')),
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_by uuid references public.profiles(id) on delete set null,
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (programme_id, member_id)
);
create index programme_enrolments_active_by_programme
  on public.programme_enrolments (programme_id, status, granted_at);
create index programme_enrolments_member_idx
  on public.programme_enrolments (member_id, status);

create table public.programme_invitations (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes(id) on delete restrict,
  member_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid references public.profiles(id) on delete set null,
  invited_at timestamptz not null default now(),
  expires_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index programme_invitations_one_pending
  on public.programme_invitations (programme_id, member_id)
  where status = 'pending';
create index programme_invitations_member_idx
  on public.programme_invitations (member_id, status, invited_at desc);

create table public.programme_application_status_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.programme_applications(id) on delete cascade,
  from_status text check (from_status in ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
  to_status text not null check (to_status in ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
  member_feedback text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index programme_application_history_application_idx
  on public.programme_application_status_history (application_id, created_at desc);

create table public.programme_application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.programme_applications(id) on delete cascade,
  note text not null check (length(trim(note)) between 1 and 4000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index programme_application_notes_application_idx
  on public.programme_application_notes (application_id, created_at desc);

create table public.programme_enrolment_history (
  id uuid primary key default gen_random_uuid(),
  enrolment_id uuid not null references public.programme_enrolments(id) on delete cascade,
  from_status text check (from_status in ('active', 'revoked')),
  to_status text not null check (to_status in ('active', 'revoked')),
  reason text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index programme_enrolment_history_enrolment_idx
  on public.programme_enrolment_history (enrolment_id, created_at desc);

create table public.programme_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references public.programme_applications(id) on delete cascade,
  invitation_id uuid references public.programme_invitations(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null check (notification_type in ('application_submitted', 'application_status', 'programme_invitation', 'programme_access')),
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 12000),
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error_code text,
  created_at timestamptz not null default now(),
  sending_at timestamptz,
  sent_at timestamptz,
  constraint programme_notification_owner_check
    check (
      application_id is not null
      or invitation_id is not null
      or notification_type = 'programme_access'
    )
);
create index programme_notification_pending_idx
  on public.programme_notification_outbox (delivery_status, created_at)
  where delivery_status in ('pending', 'failed');

alter table public.programme_application_settings enable row level security;
alter table public.programme_applications enable row level security;
alter table public.programme_enrolments enable row level security;
alter table public.programme_invitations enable row level security;
alter table public.programme_application_status_history enable row level security;
alter table public.programme_application_notes enable row level security;
alter table public.programme_enrolment_history enable row level security;
alter table public.programme_notification_outbox enable row level security;

grant select on public.programme_application_settings to anon, authenticated;
grant select on public.programme_applications, public.programme_enrolments,
  public.programme_invitations, public.programme_application_status_history
  to authenticated;
grant select on public.programme_application_notes, public.programme_enrolment_history,
  public.programme_notification_outbox to authenticated;

create policy "Published programme application settings are public"
  on public.programme_application_settings for select to anon, authenticated
  using (
    public.is_membership_admin()
    or exists (
      select 1 from public.programmes
      where id = programme_id and status = 'published'
    )
  );

create policy "Members and programme admins can read applications"
  on public.programme_applications for select to authenticated
  using (member_id = auth.uid() or public.is_membership_admin());

create policy "Members and programme admins can read enrolments"
  on public.programme_enrolments for select to authenticated
  using (member_id = auth.uid() or public.is_membership_admin());

create policy "Members and programme admins can read invitations"
  on public.programme_invitations for select to authenticated
  using (member_id = auth.uid() or public.is_membership_admin());

create policy "Members and programme admins can read application status history"
  on public.programme_application_status_history for select to authenticated
  using (
    public.is_membership_admin()
    or exists (
      select 1 from public.programme_applications
      where id = application_id and member_id = auth.uid()
    )
  );

create policy "Programme admins can read application notes"
  on public.programme_application_notes for select to authenticated
  using (public.is_membership_admin());

create policy "Programme admins can read enrolment history"
  on public.programme_enrolment_history for select to authenticated
  using (public.is_membership_admin());

create policy "Programme admins can read notification delivery state"
  on public.programme_notification_outbox for select to authenticated
  using (public.is_membership_admin());

revoke all on public.programme_application_settings, public.programme_applications,
  public.programme_enrolments, public.programme_invitations,
  public.programme_application_status_history, public.programme_application_notes,
  public.programme_enrolment_history, public.programme_notification_outbox
  from anon, authenticated;
grant select on public.programme_application_settings to anon, authenticated;
grant select on public.programme_applications, public.programme_enrolments,
  public.programme_invitations, public.programme_application_status_history,
  public.programme_application_notes, public.programme_enrolment_history,
  public.programme_notification_outbox to authenticated;

insert into public.programme_application_settings (programme_id, application_mode, questions)
select
  p.id,
  case
    when p.slug = 'the-big-half-2027' then 'closed'
    when p.slug = 'tcs-london-marathon-2027' then 'invite_only'
    else 'closed'
  end,
  jsonb_build_array(
    jsonb_build_object(
      'key', 'experience',
      'label', 'How would you describe your running experience?',
      'type', 'select',
      'options', jsonb_build_array(
        'I''m just getting started',
        'I run occasionally',
        'I run regularly',
        'I''m training for a race'
      ),
      'required', true
    ),
    jsonb_build_object('key', 'motivation', 'label', 'What motivates you to join this programme?', 'type', 'textarea', 'required', true),
    jsonb_build_object('key', 'goals', 'label', 'What are your personal running goals?', 'type', 'textarea', 'required', true),
    jsonb_build_object('key', 'previous_races', 'label', 'What races have you completed before?', 'type', 'textarea', 'required', false),
    jsonb_build_object('key', 'availability', 'label', 'What availability and commitment can you offer to training?', 'type', 'textarea', 'required', true),
    jsonb_build_object('key', 'additional_information', 'label', 'Is there anything else you would like us to know?', 'type', 'textarea', 'required', false)
  )
from public.programmes p
where p.slug in ('the-big-half-2027', 'tcs-london-marathon-2027')
on conflict (programme_id) do nothing;

create or replace function public.configure_programme_application(
  p_programme_id uuid,
  p_application_mode text,
  p_questions jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_question jsonb;
  v_option jsonb;
  v_key text;
  v_seen text[] := '{}';
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to manage programme applications.' using errcode = '42501';
  end if;
  if p_application_mode is null or p_application_mode not in ('closed', 'open', 'invite_only') then
    raise exception 'Choose a valid application mode.' using errcode = '22023';
  end if;
  if coalesce(jsonb_typeof(p_questions), '') <> 'array' then
    raise exception 'Application questions must be an array.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_questions) < 1
    or jsonb_array_length(p_questions) > 12
    or octet_length(p_questions::text) > 12000 then
    raise exception 'Application questions must contain between 1 and 12 entries.' using errcode = '22023';
  end if;

  for v_question in select value from jsonb_array_elements(p_questions)
  loop
    v_key := v_question ->> 'key';
    if coalesce(v_key, '') !~ '^[a-z][a-z0-9_]{1,39}$'
      or v_key = any(v_seen)
      or length(trim(coalesce(v_question ->> 'label', ''))) not between 3 and 200
      or coalesce(v_question ->> 'type', '') not in ('select', 'textarea')
      or coalesce(jsonb_typeof(v_question -> 'required'), '') <> 'boolean' then
      raise exception 'One or more application questions are invalid.' using errcode = '22023';
    end if;
    if v_question ->> 'type' = 'select' then
      if coalesce(jsonb_typeof(v_question -> 'options'), '') <> 'array' then
        raise exception 'Select questions need an array of options.' using errcode = '22023';
      end if;
      if jsonb_array_length(v_question -> 'options') not between 2 and 12 then
        raise exception 'Select questions need between 2 and 12 options.' using errcode = '22023';
      end if;
      for v_option in select value from jsonb_array_elements(v_question -> 'options')
      loop
        if jsonb_typeof(v_option) <> 'string'
          or length(trim(v_option #>> '{}')) not between 1 and 100 then
          raise exception 'Select options must be short, non-empty text.' using errcode = '22023';
        end if;
      end loop;
    end if;
    v_seen := array_append(v_seen, v_key);
  end loop;

  insert into public.programme_application_settings (programme_id, application_mode, questions, updated_by, updated_at)
  values (p_programme_id, p_application_mode, p_questions, auth.uid(), now())
  on conflict (programme_id) do update
  set application_mode = excluded.application_mode,
      questions = excluded.questions,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at;
end;
$$;

create or replace function public.enqueue_programme_notification(
  p_application_id uuid,
  p_invitation_id uuid,
  p_recipient_id uuid,
  p_notification_type text,
  p_payload jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_notification_id uuid;
begin
  insert into public.programme_notification_outbox (
    application_id, invitation_id, recipient_id, notification_type, payload
  ) values (
    p_application_id, p_invitation_id, p_recipient_id, p_notification_type, p_payload
  )
  returning id into v_notification_id;
  return v_notification_id;
end;
$$;

create or replace function public.create_programme_invitation(
  p_programme_id uuid,
  p_member_id uuid,
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_programme public.programmes%rowtype;
  v_mode text;
  v_invitation public.programme_invitations%rowtype;
  v_notification_id uuid;
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to invite programme applicants.' using errcode = '42501';
  end if;
  select * into v_programme
  from public.programmes where id = p_programme_id and status = 'published'
  for update;
  if not found then
    raise exception 'Programme not found.' using errcode = 'P0002';
  end if;
  select application_mode into v_mode
  from public.programme_application_settings where programme_id = p_programme_id;
  if v_mode is distinct from 'invite_only' then
    raise exception 'Invitations are only used when the programme is invite-only.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_member_id) then
    raise exception 'Member not found.' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.programme_applications
    where programme_id = p_programme_id and member_id = p_member_id
      and status in ('draft', 'submitted', 'under_review', 'approved')
  ) then
    raise exception 'This member already has an active application for the programme.' using errcode = '23505';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'Invitation expiry must be in the future.' using errcode = '22023';
  end if;

  insert into public.programme_invitations (
    programme_id, member_id, status, invited_by, expires_at, invited_at, updated_at
  ) values (
    p_programme_id, p_member_id, 'pending', auth.uid(), p_expires_at, now(), now()
  )
  on conflict (programme_id, member_id) where status = 'pending'
  do update set invited_by = excluded.invited_by,
                invited_at = excluded.invited_at,
                expires_at = excluded.expires_at,
                updated_at = excluded.updated_at
  returning * into v_invitation;

  v_notification_id := public.enqueue_programme_notification(
    null,
    v_invitation.id,
    p_member_id,
    'programme_invitation',
    jsonb_build_object('programme_title', v_programme.title, 'programme_slug', v_programme.slug)
  );
  return jsonb_build_object('invitation_id', v_invitation.id, 'notification_id', v_notification_id);
end;
$$;

create or replace function public.revoke_programme_invitation(p_invitation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_invitation public.programme_invitations%rowtype;
  v_programme public.programmes%rowtype;
  v_notification_id uuid;
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to revoke programme invitations.' using errcode = '42501';
  end if;
  select * into v_invitation
  from public.programme_invitations
  where id = p_invitation_id and status = 'pending'
  for update;
  if not found then
    raise exception 'Pending invitation not found.' using errcode = 'P0002';
  end if;
  update public.programme_invitations
  set status = 'revoked', updated_at = now()
  where id = p_invitation_id
  returning * into v_invitation;
  select * into v_programme from public.programmes where id = v_invitation.programme_id;
  v_notification_id := public.enqueue_programme_notification(
    null,
    v_invitation.id,
    v_invitation.member_id,
    'programme_invitation',
    jsonb_build_object(
      'programme_title', v_programme.title,
      'programme_slug', v_programme.slug,
      'status', 'revoked'
    )
  );
  return v_notification_id;
end;
$$;

create or replace function public.save_programme_application(
  p_programme_id uuid,
  p_answers jsonb,
  p_submit boolean,
  p_application_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_member_id uuid := auth.uid();
  v_programme public.programmes%rowtype;
  v_mode text;
  v_questions jsonb;
  v_application public.programme_applications%rowtype;
  v_question jsonb;
  v_key text;
  v_answer text;
  v_required boolean;
  v_invitation public.programme_invitations%rowtype;
  v_notification_id uuid;
  v_existing boolean := false;
begin
  if v_member_id is null then
    raise exception 'Sign in to apply for a programme.' using errcode = '42501';
  end if;
  if p_submit is null
    or coalesce(jsonb_typeof(p_answers), '') <> 'object'
    or octet_length(p_answers::text) > 20000 then
    raise exception 'Application answers must be valid and under 20 KB.' using errcode = '22023';
  end if;

  select * into v_programme
  from public.programmes where id = p_programme_id and status = 'published'
  for share;
  if not found then
    raise exception 'Programme not found.' using errcode = 'P0002';
  end if;
  select application_mode, questions into v_mode, v_questions
  from public.programme_application_settings where programme_id = p_programme_id
  for share;
  if not found then
    raise exception 'Applications are not configured for this programme.' using errcode = '22023';
  end if;

  if p_application_id is not null then
    select * into v_application
    from public.programme_applications
    where id = p_application_id and member_id = v_member_id and programme_id = p_programme_id
    for update;
    if not found or v_application.status <> 'draft' then
      raise exception 'Only your draft application can be changed.' using errcode = '42501';
    end if;
    v_existing := true;
  else
    select * into v_application
    from public.programme_applications
    where member_id = v_member_id and programme_id = p_programme_id
      and status in ('draft', 'submitted', 'under_review', 'approved')
    order by created_at desc
    limit 1
    for update;
    if found then
      if v_application.status <> 'draft' then
        raise exception 'You already have an active application for this programme.' using errcode = '23505';
      end if;
      v_existing := true;
    else
      if v_mode = 'closed' then
        raise exception 'Applications for this programme are currently closed.' using errcode = '42501';
      end if;
      if v_mode = 'invite_only' then
        select * into v_invitation
        from public.programme_invitations
        where programme_id = p_programme_id
          and member_id = v_member_id
          and status = 'pending'
          and (expires_at is null or expires_at > now())
        for update;
        if not found then
          raise exception 'An invitation is required to apply for this programme.' using errcode = '42501';
        end if;
      end if;
    end if;
  end if;

  if p_submit and v_mode = 'closed' then
    raise exception 'Applications for this programme are currently closed.' using errcode = '42501';
  end if;
  if p_submit and v_mode = 'invite_only' then
    select * into v_invitation
    from public.programme_invitations
    where programme_id = p_programme_id
      and member_id = v_member_id
      and (
        status = 'accepted'
        or (status = 'pending' and (expires_at is null or expires_at > now()))
      )
    order by case when status = 'accepted' then 0 else 1 end, invited_at desc
    limit 1
    for update;
    if not found then
      raise exception 'An active invitation is required to apply for this programme.' using errcode = '42501';
    end if;
  end if;

  for v_question in select value from jsonb_array_elements(v_questions)
  loop
    v_key := v_question ->> 'key';
    v_answer := p_answers ->> v_key;
    v_required := coalesce((v_question ->> 'required')::boolean, false);
    if p_submit and v_required and length(trim(coalesce(v_answer, ''))) = 0 then
      raise exception 'Please answer all required application questions.' using errcode = '22023';
    end if;
    if v_answer is not null and (
      jsonb_typeof(p_answers -> v_key) <> 'string'
      or length(v_answer) > 4000
    ) then
      raise exception 'One or more application answers are invalid.' using errcode = '22023';
    end if;
    if v_answer is not null and v_question ->> 'type' = 'select'
      and not (v_question -> 'options' ? v_answer) then
      raise exception 'Choose a valid option for each selection question.' using errcode = '22023';
    end if;
  end loop;

  if exists (
    select 1
    from jsonb_object_keys(p_answers) as answer_key
    where not exists (
      select 1 from jsonb_array_elements(v_questions) as q(value)
      where q.value ->> 'key' = answer_key
    )
  ) then
    raise exception 'Application contains an unknown answer field.' using errcode = '22023';
  end if;

  if v_existing then
    update public.programme_applications
    set answers = p_answers,
        status = case when p_submit then 'submitted' else 'draft' end,
        submitted_at = case when p_submit then coalesce(submitted_at, now()) else submitted_at end,
        updated_at = now()
    where id = v_application.id
    returning * into v_application;
    if p_submit then
      insert into public.programme_application_status_history (
        application_id, from_status, to_status, changed_by
      ) values (v_application.id, 'draft', 'submitted', v_member_id);
    end if;
  else
    insert into public.programme_applications (
      programme_id, member_id, status, answers, submitted_at, updated_at
    ) values (
      p_programme_id,
      v_member_id,
      case when p_submit then 'submitted' else 'draft' end,
      p_answers,
      case when p_submit then now() else null end,
      now()
    )
    returning * into v_application;
    insert into public.programme_application_status_history (
      application_id, from_status, to_status, changed_by
    ) values (v_application.id, null, v_application.status, v_member_id);
  end if;

  if p_submit and v_mode = 'invite_only' and v_invitation.id is not null then
    update public.programme_invitations
    set status = 'accepted', accepted_at = now(), updated_at = now()
    where id = v_invitation.id;
  end if;

  if p_submit then
    v_notification_id := public.enqueue_programme_notification(
      v_application.id,
      null,
      v_member_id,
      'application_submitted',
      jsonb_build_object('programme_title', v_programme.title, 'programme_slug', v_programme.slug, 'status', 'submitted')
    );
  end if;
  return jsonb_build_object('application_id', v_application.id, 'notification_id', v_notification_id);
end;
$$;

create or replace function public.withdraw_programme_application(p_application_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_member_id uuid := auth.uid();
  v_application public.programme_applications%rowtype;
  v_programme public.programmes%rowtype;
  v_previous_status text;
  v_notification_id uuid;
begin
  if v_member_id is null then
    raise exception 'Sign in to withdraw an application.' using errcode = '42501';
  end if;
  select * into v_application
  from public.programme_applications
  where id = p_application_id and member_id = v_member_id
  for update;
  if not found then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  if v_application.status not in ('draft', 'submitted', 'under_review', 'approved') then
    raise exception 'This application can no longer be withdrawn.' using errcode = '22023';
  end if;
  v_previous_status := v_application.status;
  select * into v_programme
  from public.programmes
  where id = v_application.programme_id;

  update public.programme_applications
  set status = 'withdrawn', updated_at = now()
  where id = p_application_id
  returning * into v_application;

  update public.programme_enrolments
  set status = 'revoked',
      revoked_by = v_member_id,
      revoked_at = now(),
      revocation_reason = 'Member withdrew application.',
      updated_at = now()
  where application_id = p_application_id and status = 'active';

  if found then
    insert into public.programme_enrolment_history (
      enrolment_id, from_status, to_status, reason, changed_by
    )
    select id, 'active', 'revoked', 'Member withdrew application.', v_member_id
    from public.programme_enrolments
    where application_id = p_application_id;
  end if;

  insert into public.programme_application_status_history (
    application_id, from_status, to_status, changed_by
  ) values (p_application_id, v_previous_status, 'withdrawn', v_member_id);

  v_notification_id := public.enqueue_programme_notification(
    p_application_id,
    null,
    v_member_id,
    'application_status',
    jsonb_build_object('programme_title', v_programme.title, 'programme_slug', v_programme.slug, 'status', 'withdrawn')
  );
  return jsonb_build_object('application_id', p_application_id, 'notification_id', v_notification_id);
end;
$$;

create or replace function public.review_programme_application(
  p_application_id uuid,
  p_status text,
  p_member_feedback text default null,
  p_internal_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_application public.programme_applications%rowtype;
  v_programme public.programmes%rowtype;
  v_current_enrolment public.programme_enrolments%rowtype;
  v_previous_application_status text;
  v_previous_enrolment_status text;
  v_feedback text := nullif(trim(p_member_feedback), '');
  v_notification_id uuid;
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to review programme applications.' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('under_review', 'approved', 'rejected')
    or length(coalesce(p_member_feedback, '')) > 1200
    or length(coalesce(p_internal_note, '')) > 4000 then
    raise exception 'Review details are invalid.' using errcode = '22023';
  end if;

  select * into v_application
  from public.programme_applications
  where id = p_application_id
  for update;
  if not found then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  if v_application.status not in ('submitted', 'under_review') then
    raise exception 'Only submitted applications can be reviewed.' using errcode = '22023';
  end if;

  select * into v_programme
  from public.programmes
  where id = v_application.programme_id
  for update;
  if not found then
    raise exception 'Programme not found.' using errcode = 'P0002';
  end if;

  if p_status = 'approved' then
    select * into v_current_enrolment
    from public.programme_enrolments
    where programme_id = v_programme.id and member_id = v_application.member_id
    for update;
    v_previous_enrolment_status := case when found then v_current_enrolment.status else null end;
    if not found or v_current_enrolment.status <> 'active' then
      if (
        select count(*) from public.programme_enrolments
        where programme_id = v_programme.id and status = 'active'
      ) >= v_programme.community_places then
        raise exception 'All community places for this programme are allocated.' using errcode = '23514';
      end if;
    end if;
    insert into public.programme_enrolments (
      programme_id, member_id, application_id, status, source,
      granted_by, granted_at, revoked_by, revoked_at, revocation_reason, updated_at
    ) values (
      v_programme.id, v_application.member_id, v_application.id, 'active', 'application',
      auth.uid(), now(), null, null, null, now()
    )
    on conflict (programme_id, member_id) do update
    set application_id = excluded.application_id,
        status = 'active',
        source = 'application',
        granted_by = auth.uid(),
        granted_at = now(),
        revoked_by = null,
        revoked_at = null,
        revocation_reason = null,
        updated_at = now()
    returning * into v_current_enrolment;
    insert into public.programme_enrolment_history (
      enrolment_id, from_status, to_status, reason, changed_by
    ) values (
      v_current_enrolment.id,
      v_previous_enrolment_status,
      'active',
      'Application approved.',
      auth.uid()
    );
  end if;

  v_previous_application_status := v_application.status;
  update public.programme_applications
  set status = p_status,
      member_feedback = v_feedback,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      updated_at = now()
  where id = p_application_id
  returning * into v_application;

  insert into public.programme_application_status_history (
    application_id, from_status, to_status, member_feedback, changed_by
  ) values (
    p_application_id, v_previous_application_status, p_status, v_feedback, auth.uid()
  );

  if length(trim(coalesce(p_internal_note, ''))) > 0 then
    insert into public.programme_application_notes (application_id, note, created_by)
    values (p_application_id, trim(p_internal_note), auth.uid());
  end if;

  v_notification_id := public.enqueue_programme_notification(
    p_application_id,
    null,
    v_application.member_id,
    'application_status',
    jsonb_build_object(
      'programme_title', v_programme.title,
      'programme_slug', v_programme.slug,
      'status', p_status,
      'feedback', v_feedback
    )
  );
  return jsonb_build_object('application_id', p_application_id, 'notification_id', v_notification_id);
end;
$$;

create or replace function public.set_programme_access(
  p_programme_id uuid,
  p_member_id uuid,
  p_granted boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_programme public.programmes%rowtype;
  v_enrolment public.programme_enrolments%rowtype;
  v_previous_status text;
  v_notification_id uuid;
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to manage programme access.' using errcode = '42501';
  end if;
  if length(coalesce(p_reason, '')) > 1000 then
    raise exception 'Access note is too long.' using errcode = '22023';
  end if;
  if p_granted is null then
    raise exception 'Choose whether programme access should be granted or removed.' using errcode = '22023';
  end if;
  select * into v_programme from public.programmes where id = p_programme_id for update;
  if not found then
    raise exception 'Programme not found.' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.profiles where id = p_member_id) then
    raise exception 'Member not found.' using errcode = 'P0002';
  end if;

  select * into v_enrolment
  from public.programme_enrolments
  where programme_id = p_programme_id and member_id = p_member_id
  for update;
  v_previous_status := case when found then v_enrolment.status else null end;

  if p_granted then
    if v_previous_status = 'active' then
      return jsonb_build_object('enrolment_id', v_enrolment.id, 'notification_id', null);
    end if;
    if v_previous_status is distinct from 'active'
      and (
        select count(*) from public.programme_enrolments
        where programme_id = p_programme_id and status = 'active'
      ) >= v_programme.community_places then
      raise exception 'All community places for this programme are allocated.' using errcode = '23514';
    end if;
    insert into public.programme_enrolments (
      programme_id, member_id, status, source, granted_by, granted_at, updated_at
    ) values (
      p_programme_id, p_member_id, 'active', 'admin', auth.uid(), now(), now()
    )
    on conflict (programme_id, member_id) do update
    set status = 'active',
        source = 'admin',
        application_id = null,
        granted_by = auth.uid(),
        granted_at = now(),
        revoked_by = null,
        revoked_at = null,
        revocation_reason = null,
        updated_at = now()
    returning * into v_enrolment;
  elsif v_previous_status = 'active' then
    update public.programme_enrolments
    set status = 'revoked',
        revoked_by = auth.uid(),
        revoked_at = now(),
        revocation_reason = nullif(trim(p_reason), ''),
        updated_at = now()
    where id = v_enrolment.id
    returning * into v_enrolment;
  else
    raise exception 'No programme access is assigned to this member.' using errcode = 'P0002';
  end if;

  insert into public.programme_enrolment_history (
    enrolment_id, from_status, to_status, reason, changed_by
  ) values (
    v_enrolment.id,
    v_previous_status,
    v_enrolment.status,
    nullif(trim(p_reason), ''),
    auth.uid()
  );

  v_notification_id := public.enqueue_programme_notification(
    null,
    null,
    p_member_id,
    'programme_access',
    jsonb_build_object(
      'programme_title', v_programme.title,
      'programme_slug', v_programme.slug,
      'status', v_enrolment.status,
      'reason', nullif(trim(p_reason), '')
    )
  );
  return jsonb_build_object('enrolment_id', v_enrolment.id, 'notification_id', v_notification_id);
end;
$$;

create or replace function public.add_programme_application_note(
  p_application_id uuid,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_note_id uuid;
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to add application notes.' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_note, ''))) not between 1 and 4000 then
    raise exception 'Application notes must contain between 1 and 4000 characters.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.programme_applications where id = p_application_id) then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  insert into public.programme_application_notes (application_id, note, created_by)
  values (p_application_id, trim(p_note), auth.uid())
  returning id into v_note_id;
  return v_note_id;
end;
$$;

create or replace function public.list_members(
  p_query text default null,
  p_member_ids uuid[] default null,
  p_limit integer default 250,
  p_offset integer default 0
)
returns table (
  member_id uuid,
  email text,
  display_name text,
  first_name text,
  last_name text,
  username text,
  role public.app_role,
  avatar_path text,
  bio text,
  location text,
  running_experience text,
  running_reasons text[],
  running_goals text[],
  joined_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_membership_admin() then
    raise exception 'You do not have permission to view members.' using errcode = '42501';
  end if;
  if length(coalesce(p_query, '')) > 100 then
    raise exception 'Search query is too long.' using errcode = '22023';
  end if;
  if p_member_ids is not null and cardinality(p_member_ids) > 500 then
    raise exception 'Member lookup is limited to 500 records.' using errcode = '22023';
  end if;
  if p_limit is null or p_limit not between 1 and 500 or p_offset is null or p_offset < 0 then
    raise exception 'Member list pagination is invalid.' using errcode = '22023';
  end if;
  return query
  select p.id, u.email::text, p.display_name, p.first_name, p.last_name,
         p.username, p.role, p.avatar_url, p.bio, p.location, p.running_experience,
         p.running_reasons, p.running_goals, p.created_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  where (p_member_ids is null or p.id = any(p_member_ids))
    and (
      p_query is null
      or lower(concat_ws(' ', p.first_name, p.last_name, p.display_name, p.username, u.email))
         like '%' || lower(trim(p_query)) || '%'
    )
  order by p.created_at desc
  limit p_limit
  offset p_offset;
end;
$$;

create or replace function public.get_programme_notification(p_notification_id uuid)
returns table (
  notification_id uuid,
  recipient_email text,
  notification_type text,
  payload jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_notification public.programme_notification_outbox%rowtype;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to send programme notifications.' using errcode = '42501';
  end if;
  update public.programme_notification_outbox
  set delivery_status = 'sending',
      attempts = attempts + 1,
      last_error_code = null,
      sending_at = now()
  where id = p_notification_id
    and (recipient_id = auth.uid() or public.is_membership_admin())
    and attempts < 5
    and (
      delivery_status in ('pending', 'failed')
      or (delivery_status = 'sending' and sending_at < now() - interval '10 minutes')
    )
  returning * into v_notification;
  if not found then
    return;
  end if;
  select email::text into v_email from auth.users where id = v_notification.recipient_id;
  if v_email is null then
    update public.programme_notification_outbox
    set delivery_status = 'failed', last_error_code = 'recipient_unavailable', sending_at = null
    where id = v_notification.id;
    return;
  end if;
  return query select v_notification.id, v_email, v_notification.notification_type, v_notification.payload;
end;
$$;

create or replace function public.complete_programme_notification(
  p_notification_id uuid,
  p_sent boolean,
  p_error_code text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to update notification status.' using errcode = '42501';
  end if;
  if p_error_code is not null and p_error_code not in (
    'smtp_not_configured', 'smtp_delivery_failed', 'recipient_unavailable'
  ) then
    raise exception 'Invalid notification error code.' using errcode = '22023';
  end if;
  update public.programme_notification_outbox
  set delivery_status = case when p_sent then 'sent' else 'failed' end,
      sent_at = case when p_sent then now() else null end,
      sending_at = null,
      last_error_code = case when p_sent then null else coalesce(p_error_code, 'smtp_delivery_failed') end
  where id = p_notification_id
    and delivery_status = 'sending'
    and (recipient_id = auth.uid() or public.is_membership_admin());
  if not found then
    raise exception 'Notification not found or access denied.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.configure_programme_application(uuid, text, jsonb) from public;
revoke all on function public.enqueue_programme_notification(uuid, uuid, uuid, text, jsonb) from public;
revoke all on function public.create_programme_invitation(uuid, uuid, timestamptz) from public;
revoke all on function public.revoke_programme_invitation(uuid) from public;
revoke all on function public.save_programme_application(uuid, jsonb, boolean, uuid) from public;
revoke all on function public.withdraw_programme_application(uuid) from public;
revoke all on function public.review_programme_application(uuid, text, text, text) from public;
revoke all on function public.set_programme_access(uuid, uuid, boolean, text) from public;
revoke all on function public.add_programme_application_note(uuid, text) from public;
revoke all on function public.list_members(text, uuid[], integer, integer) from public;
revoke all on function public.get_programme_notification(uuid) from public;
revoke all on function public.complete_programme_notification(uuid, boolean, text) from public;

grant execute on function public.configure_programme_application(uuid, text, jsonb) to authenticated;
grant execute on function public.create_programme_invitation(uuid, uuid, timestamptz) to authenticated;
grant execute on function public.revoke_programme_invitation(uuid) to authenticated;
grant execute on function public.save_programme_application(uuid, jsonb, boolean, uuid) to authenticated;
grant execute on function public.withdraw_programme_application(uuid) to authenticated;
grant execute on function public.review_programme_application(uuid, text, text, text) to authenticated;
grant execute on function public.set_programme_access(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.add_programme_application_note(uuid, text) to authenticated;
grant execute on function public.list_members(text, uuid[], integer, integer) to authenticated;
grant execute on function public.get_programme_notification(uuid) to authenticated;
grant execute on function public.complete_programme_notification(uuid, boolean, text) to authenticated;

commit;
