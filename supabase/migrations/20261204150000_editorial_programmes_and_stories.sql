begin;

create or replace function public.is_editorial_admin()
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
      and role in ('super_admin', 'event_manager', 'content_moderator')
  );
$$;
grant execute on function public.is_editorial_admin() to anon, authenticated;

create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  race_name text not null,
  race_date date not null,
  community_places integer not null check (community_places > 0),
  introduction text not null default '',
  purpose text not null default '',
  objectives text[] not null default '{}',
  race_information text not null default '',
  training_journey text not null default '',
  updates text not null default '',
  hero_photo_url text,
  additional_photo_urls text[] not null default '{}',
  video_embeds text[] not null default '{}',
  featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists programmes_status_race_date_idx
  on public.programmes (status, race_date);

create table if not exists public.runner_stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  runner_name text not null,
  category text not null check (category in (
    'First Race',
    'Personal Milestones',
    'Why I Run',
    'Overcoming Setbacks',
    'Community Stories',
    'Race Diaries'
  )),
  profile_photo_url text,
  content text not null default '',
  additional_photo_urls text[] not null default '{}',
  video_embeds text[] not null default '{}',
  programme_id uuid references public.programmes(id) on delete set null,
  publication_date date,
  tags text[] not null default '{}',
  consent_confirmed boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_story_requires_consent check (
    status <> 'published'
    or (consent_confirmed and publication_date is not null)
  )
);

create table if not exists public.runner_story_permissions (
  story_id uuid primary key references public.runner_stories(id) on delete cascade,
  permission_note text not null check (length(trim(permission_note)) >= 10),
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null references public.profiles(id) on delete restrict
);

create index if not exists runner_stories_status_publication_date_idx
  on public.runner_stories (status, publication_date desc);
create index if not exists runner_stories_programme_id_idx
  on public.runner_stories (programme_id);

create or replace function public.ensure_runner_story_permission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and not exists (
    select 1
    from public.runner_story_permissions
    where story_id = new.id
  ) then
    raise exception 'A recorded runner permission is required before publication.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists runner_story_permission_required on public.runner_stories;
create trigger runner_story_permission_required
  before insert or update of status, consent_confirmed on public.runner_stories
  for each row execute function public.ensure_runner_story_permission();

alter table public.programmes enable row level security;
alter table public.runner_stories enable row level security;
alter table public.runner_story_permissions enable row level security;

grant select on public.programmes, public.runner_stories to anon, authenticated;
grant insert, update, delete on public.programmes, public.runner_stories to authenticated;
grant select, insert, update, delete on public.runner_story_permissions to authenticated;

drop policy if exists "Published programmes and editors can read programmes" on public.programmes;
create policy "Published programmes and editors can read programmes"
  on public.programmes for select to anon, authenticated
  using (status = 'published' or public.is_editorial_admin());
drop policy if exists "Editors can manage programmes" on public.programmes;
create policy "Editors can manage programmes"
  on public.programmes for all to authenticated
  using (public.is_editorial_admin())
  with check (public.is_editorial_admin());

drop policy if exists "Published stories and editors can read stories" on public.runner_stories;
create policy "Published stories and editors can read stories"
  on public.runner_stories for select to anon, authenticated
  using (status = 'published' or public.is_editorial_admin());
drop policy if exists "Editors can manage stories" on public.runner_stories;
create policy "Editors can manage stories"
  on public.runner_stories for all to authenticated
  using (public.is_editorial_admin())
  with check (public.is_editorial_admin());
drop policy if exists "Editors can manage runner story permission records" on public.runner_story_permissions;
create policy "Editors can manage runner story permission records"
  on public.runner_story_permissions for all to authenticated
  using (public.is_editorial_admin())
  with check (public.is_editorial_admin());

insert into public.programmes (
  slug, title, race_name, race_date, community_places, introduction,
  purpose, objectives, race_information, training_journey, updates,
  featured, status
) values
  (
    'the-big-half-2027',
    'The Big Half 2027',
    'The Big Half',
    '2027-09-05',
    25,
    'WAGMI has 25 community places for The Big Half on 5 September 2027. Further programme details will be shared as they are confirmed.',
    'Programme purpose will be published when confirmed with the participants.',
    array['Objectives will be agreed with the runners and published here.'],
    'Race date: 5 September 2027. Community places: 25.',
    'The training journey will be shared here once the programme plan is confirmed.',
    'Programme updates will appear here as details are confirmed.',
    true,
    'published'
  ),
  (
    'tcs-london-marathon-2027',
    'TCS London Marathon 2027',
    'TCS London Marathon',
    '2027-04-24',
    7,
    'WAGMI has 7 community places for the TCS London Marathon on 24 April 2027. Further programme details will be shared as they are confirmed.',
    'Programme purpose will be published when confirmed with the participants.',
    array['Objectives will be agreed with the runners and published here.'],
    'Race date: 24 April 2027. Community places: 7.',
    'The training journey will be shared here once the programme plan is confirmed.',
    'Programme updates will appear here as details are confirmed.',
    true,
    'published'
  )
on conflict (slug) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'editorial-media',
  'editorial-media',
  true,
  12582912,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Editorial media is publicly readable" on storage.objects;
create policy "Editorial media is publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'editorial-media');
drop policy if exists "Editors can upload editorial media" on storage.objects;
create policy "Editors can upload editorial media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'editorial-media' and public.is_editorial_admin());
drop policy if exists "Editors can update editorial media" on storage.objects;
create policy "Editors can update editorial media"
  on storage.objects for update to authenticated
  using (bucket_id = 'editorial-media' and public.is_editorial_admin())
  with check (bucket_id = 'editorial-media' and public.is_editorial_admin());
drop policy if exists "Editors can delete editorial media" on storage.objects;
create policy "Editors can delete editorial media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'editorial-media' and public.is_editorial_admin());

commit;
