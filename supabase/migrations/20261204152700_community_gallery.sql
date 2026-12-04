begin;

create table if not exists public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  event_id text,
  event_title text,
  event_category text,
  event_date date,
  race_programme text,
  year integer not null check (year between 1900 and 2200),
  photographer_credit text not null default '',
  cover_photo_id uuid,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gallery_albums_public_filters_idx
  on public.gallery_albums (status, year, event_category, event_id);

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.gallery_albums(id) on delete cascade,
  storage_path text not null unique,
  thumbnail_path text not null unique,
  display_path text not null unique,
  original_name text not null,
  alt_text text not null,
  caption text not null default '',
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  file_size bigint not null check (file_size > 0),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  position integer not null check (position >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (album_id, position)
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'gallery_albums_cover_photo_id_fkey'
  ) then
    alter table public.gallery_albums
      add constraint gallery_albums_cover_photo_id_fkey
      foreign key (cover_photo_id) references public.gallery_photos(id) on delete set null;
  end if;
end;
$$;

create index if not exists gallery_photos_album_position_idx
  on public.gallery_photos (album_id, position);

create table if not exists public.gallery_album_permissions (
  album_id uuid primary key references public.gallery_albums(id) on delete cascade,
  permission_note text not null check (length(trim(permission_note)) >= 10),
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null references public.profiles(id) on delete restrict
);

create or replace function public.ensure_gallery_album_permission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and not exists (
    select 1 from public.gallery_album_permissions where album_id = new.id
  ) then
    raise exception 'A recorded photo permission is required before album publication.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists gallery_album_permission_required on public.gallery_albums;
create trigger gallery_album_permission_required
  before insert or update of status on public.gallery_albums
  for each row execute function public.ensure_gallery_album_permission();

alter table public.gallery_albums enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.gallery_album_permissions enable row level security;

grant select on public.gallery_albums, public.gallery_photos to anon, authenticated;
grant insert, update, delete on public.gallery_albums, public.gallery_photos to authenticated;
grant select, insert, update, delete on public.gallery_album_permissions to authenticated;

drop policy if exists "Published albums and editors can read gallery albums" on public.gallery_albums;
create policy "Published albums and editors can read gallery albums"
  on public.gallery_albums for select to anon, authenticated
  using (status = 'published' or public.is_editorial_admin());
drop policy if exists "Editors can manage gallery albums" on public.gallery_albums;
create policy "Editors can manage gallery albums"
  on public.gallery_albums for all to authenticated
  using (public.is_editorial_admin())
  with check (public.is_editorial_admin());

drop policy if exists "Published albums and editors can read gallery photos" on public.gallery_photos;
create policy "Published albums and editors can read gallery photos"
  on public.gallery_photos for select to anon, authenticated
  using (
    exists (
      select 1 from public.gallery_albums
      where gallery_albums.id = gallery_photos.album_id
        and (gallery_albums.status = 'published' or public.is_editorial_admin())
    )
  );
drop policy if exists "Editors can manage gallery photos" on public.gallery_photos;
create policy "Editors can manage gallery photos"
  on public.gallery_photos for all to authenticated
  using (public.is_editorial_admin())
  with check (public.is_editorial_admin());

drop policy if exists "Editors can manage gallery permission records" on public.gallery_album_permissions;
create policy "Editors can manage gallery permission records"
  on public.gallery_album_permissions for all to authenticated
  using (public.is_editorial_admin())
  with check (public.is_editorial_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-gallery',
  'community-gallery',
  false,
  26214400,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Published gallery images are readable" on storage.objects;
create policy "Published gallery images are readable"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'community-gallery'
    and (
      public.is_editorial_admin()
      or exists (
        select 1
        from public.gallery_photos
        join public.gallery_albums on gallery_albums.id = gallery_photos.album_id
        where gallery_albums.status = 'published'
          and storage.objects.name in (
            gallery_photos.storage_path,
            gallery_photos.thumbnail_path,
            gallery_photos.display_path
          )
      )
    )
  );
drop policy if exists "Editors can upload gallery images" on storage.objects;
create policy "Editors can upload gallery images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'community-gallery' and public.is_editorial_admin());
drop policy if exists "Editors can update gallery images" on storage.objects;
create policy "Editors can update gallery images"
  on storage.objects for update to authenticated
  using (bucket_id = 'community-gallery' and public.is_editorial_admin())
  with check (bucket_id = 'community-gallery' and public.is_editorial_admin());
drop policy if exists "Editors can delete gallery images" on storage.objects;
create policy "Editors can delete gallery images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'community-gallery' and public.is_editorial_admin());

commit;
