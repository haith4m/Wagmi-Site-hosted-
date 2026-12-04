create or replace function public.is_event_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('super_admin', 'event_manager')
  );
$$;

revoke all on function public.is_event_admin() from public;
grant execute on function public.is_event_admin() to anon, authenticated;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 90),
  slug text not null unique,
  category text not null,
  date date not null,
  time time not null,
  end_time time,
  location text not null,
  address text,
  meeting_point text,
  maps_url text,
  registration_url text,
  registration_label text,
  cancelled boolean not null default false,
  description text not null,
  capacity integer not null check (capacity between 1 and 1000),
  attending integer not null default 0 check (attending >= 0),
  featured boolean not null default false,
  published boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  image_url text,
  image_class text not null default 'from-[#8a6f52] via-[#a5876a] to-[#6b5138]',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_publish_state_consistent check (published = (status = 'published'))
);

create index if not exists events_public_schedule_idx
  on public.events (date, time)
  where published = true and status = 'published';

alter table public.events enable row level security;

drop policy if exists "Published events are public and admins can view all" on public.events;
create policy "Published events are public and admins can view all"
  on public.events for select to anon, authenticated
  using ((published and status = 'published') or public.is_event_admin());

drop policy if exists "Event admins can create events" on public.events;
create policy "Event admins can create events"
  on public.events for insert to authenticated
  with check (public.is_event_admin());

drop policy if exists "Event admins can update events" on public.events;
create policy "Event admins can update events"
  on public.events for update to authenticated
  using (public.is_event_admin())
  with check (public.is_event_admin());

drop policy if exists "Event admins can delete events" on public.events;
create policy "Event admins can delete events"
  on public.events for delete to authenticated
  using (public.is_event_admin());

grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;

create table if not exists public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  status text not null check (status in ('going', 'interested')),
  plus_guests integer not null default 0 check (plus_guests between 0 and 4),
  confirmed_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists event_participants_user_idx
  on public.event_participants (user_id, confirmed_at desc);

alter table public.event_participants enable row level security;

drop policy if exists "Members and event admins can view RSVP details" on public.event_participants;
create policy "Members and event admins can view RSVP details"
  on public.event_participants for select to authenticated
  using (auth.uid() = user_id or public.is_event_admin());

grant select on public.event_participants to authenticated;

create or replace function public.update_event_attending_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'going' then
      update public.events set attending = attending + 1 where id = new.event_id;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.status = 'going' then
      update public.events set attending = greatest(attending - 1, 0) where id = old.event_id;
    end if;
    return old;
  elsif old.status is distinct from new.status then
    if old.status = 'going' and new.status <> 'going' then
      update public.events set attending = greatest(attending - 1, 0) where id = new.event_id;
    elsif old.status <> 'going' and new.status = 'going' then
      update public.events set attending = attending + 1 where id = new.event_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists event_participants_attending_count on public.event_participants;
create trigger event_participants_attending_count
  after insert or update of status or delete on public.event_participants
  for each row execute function public.update_event_attending_count();

create or replace function public.rsvp_to_event(
  p_event_id uuid,
  p_status text,
  p_plus_guests integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_existing_status text;
  v_user_id uuid := auth.uid();
  v_display_name text;
  v_participant_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in to RSVP.' using errcode = '42501';
  end if;
  if p_status not in ('going', 'interested') then
    raise exception 'Invalid RSVP status.' using errcode = '22023';
  end if;
  if p_plus_guests < 0 or p_plus_guests > 4 then
    raise exception 'Guest count must be between zero and four.' using errcode = '22023';
  end if;

  select * into v_event
  from public.events
  where id = p_event_id
  for update;
  if not found or not v_event.published or v_event.status <> 'published' then
    raise exception 'Event not found.' using errcode = 'P0002';
  end if;
  if v_event.cancelled then
    raise exception 'This event has been cancelled.' using errcode = 'P0001';
  end if;

  select status into v_existing_status
  from public.event_participants
  where event_id = p_event_id and user_id = v_user_id
  for update;
  if p_status = 'going'
     and v_existing_status is distinct from 'going'
     and v_event.attending >= v_event.capacity then
    raise exception 'This event is full.' using errcode = 'P0001';
  end if;

  select display_name into v_display_name
  from public.profiles
  where id = v_user_id;

  insert into public.event_participants (event_id, user_id, display_name, status, plus_guests)
  values (
    p_event_id,
    v_user_id,
    coalesce(v_display_name, auth.jwt() ->> 'email', 'WAGMI member'),
    p_status,
    p_plus_guests
  )
  on conflict (event_id, user_id)
  do update set
    display_name = excluded.display_name,
    status = excluded.status,
    plus_guests = excluded.plus_guests,
    confirmed_at = now()
  returning id into v_participant_id;

  return v_participant_id;
end;
$$;

create or replace function public.cancel_event_rsvp(p_event_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sign in to cancel your RSVP.' using errcode = '42501';
  end if;
  if p_user_id is distinct from v_user_id then
    raise exception 'You can only cancel your own RSVP.' using errcode = '42501';
  end if;
  perform 1 from public.events where id = p_event_id for update;
  if not found then
    raise exception 'Event not found.' using errcode = 'P0002';
  end if;
  delete from public.event_participants
  where event_id = p_event_id and user_id = v_user_id;
end;
$$;

revoke all on function public.rsvp_to_event(uuid, text, integer) from public, anon;
revoke all on function public.cancel_event_rsvp(uuid, uuid) from public, anon;
grant execute on function public.rsvp_to_event(uuid, text, integer) to authenticated;
grant execute on function public.cancel_event_rsvp(uuid, uuid) to authenticated;
