begin;

alter table public.profiles
  add column first_name text not null default '',
  add column last_name text not null default '',
  add column bio text not null default '',
  add column location text not null default '',
  add column running_interests text[] not null default '{}',
  add column running_experience text,
  add column running_reasons text[] not null default '{}',
  add column running_goals text[] not null default '{}',
  add column onboarding_completed_at timestamptz,
  add constraint profiles_first_name_length check (length(first_name) <= 80),
  add constraint profiles_last_name_length check (length(last_name) <= 80),
  add constraint profiles_bio_length check (length(bio) <= 240),
  add constraint profiles_location_length check (length(location) <= 100),
  add constraint profiles_running_interests_count check (cardinality(running_interests) <= 8),
  add constraint profiles_running_experience_check
    check (
      running_experience is null
      or running_experience in ('starting', 'occasional', 'regular', 'race_training')
    ),
  add constraint profiles_running_reasons_check
    check (
      running_reasons <@ array[
        'meet_people', 'get_into_running', 'improve_fitness', 'train_for_event', 'community'
      ]::text[]
      and cardinality(running_reasons) <= 5
    ),
  add constraint profiles_running_goals_check
    check (
      running_goals <@ array[
        'first_5k', '10k', 'half_marathon', 'marathon', 'consistency', 'enjoy_running'
      ]::text[]
      and cardinality(running_goals) <= 6
    ),
  add constraint profiles_onboarding_name_check
    check (
      onboarding_completed_at is null
      or (length(trim(first_name)) > 0 and length(trim(last_name)) > 0)
    );

update public.profiles
set first_name = left(split_part(trim(display_name), ' ', 1), 80),
    last_name = left(trim(regexp_replace(trim(display_name), '^\S+\s*', '')), 80)
where first_name = '' and trim(display_name) <> '';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_display_name text := left(
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    160
  );
begin
  insert into public.profiles (
    id, display_name, username, first_name, last_name
  )
  values (
    new.id,
    v_display_name,
    lower(regexp_replace(v_display_name, '[^a-zA-Z0-9]+', '_', 'g')) || '_' || substr(new.id::text, 1, 6),
    left(split_part(trim(v_display_name), ' ', 1), 80),
    left(trim(regexp_replace(trim(v_display_name), '^\S+\s*', '')), 80)
  );
  return new;
end;
$$;

create or replace function public.is_membership_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('super_admin', 'event_manager')
  );
$$;

revoke all on function public.is_membership_admin() from public;
grant execute on function public.is_membership_admin() to anon, authenticated;

drop policy if exists "Profiles are visible to authenticated users" on public.profiles;
drop policy if exists "Members and programme admins can read profiles" on public.profiles;
create policy "Members and programme admins can read profiles"
  on public.profiles for select to authenticated
  using (auth.uid() = id or public.is_membership_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'member-avatars',
  'member-avatars',
  false,
  6291456,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Members and admins can read member avatars" on storage.objects;
create policy "Members and admins can read member avatars"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'member-avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_membership_admin()
    )
  );

drop policy if exists "Members can upload their own avatar" on storage.objects;
create policy "Members can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'member-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Members can update their own avatar" on storage.objects;
create policy "Members can update their own avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'member-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'member-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Members can delete their own avatar" on storage.objects;
create policy "Members can delete their own avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'member-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

commit;
