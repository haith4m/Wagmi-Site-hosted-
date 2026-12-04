alter table public.events
  add column recurrence_frequency text,
  add column recurrence_interval integer,
  add column recurrence_unit text,
  add column recurrence_end_date date,
  add column recurrence_forever boolean not null default false,
  add column series_id uuid;

alter table public.events
  add constraint events_series_id_fkey
    foreign key (series_id) references public.events(id) on delete cascade,
  add constraint events_recurrence_config_check
    check (
      (
        series_id is null
        and recurrence_frequency is null
        and recurrence_interval is null
        and recurrence_unit is null
        and recurrence_end_date is null
        and recurrence_forever = false
      )
      or
      (
        series_id is not null
        and recurrence_frequency is not null
        and recurrence_frequency in ('weekly', 'custom')
        and recurrence_interval is not null
        and recurrence_interval between 1 and 52
        and recurrence_unit is not null
        and recurrence_unit in ('days', 'weeks', 'months')
        and (
          (recurrence_frequency = 'weekly' and recurrence_interval = 1 and recurrence_unit = 'weeks')
          or recurrence_frequency = 'custom'
        )
        and (
          (recurrence_forever and recurrence_end_date is null)
          or (
            not recurrence_forever
            and recurrence_end_date is not null
            and recurrence_end_date > date
            and recurrence_end_date <= (date + interval '5 years')::date
          )
        )
      )
    );

create unique index events_series_date_unique
  on public.events (series_id, date)
  where series_id is not null;

create or replace function public.set_event_series_root()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.recurrence_frequency is not null and new.series_id is null then
    new.series_id := new.id;
  end if;
  return new;
end;
$$;

create trigger events_set_series_root
  before insert on public.events
  for each row execute function public.set_event_series_root();

create or replace function public.materialize_event_occurrences(p_series_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_series public.events%rowtype;
  v_through_date date;
  v_first_index integer := 1;
  v_month_difference integer;
  v_days_difference integer;
  v_index integer;
  v_occurrence_date date;
begin
  select * into v_series
  from public.events
  where id = p_series_id
    and series_id = id
    and recurrence_frequency in ('weekly', 'custom')
    and published
    and status = 'published'
    and not cancelled;

  if not found then
    return;
  end if;

  v_through_date := case
    when v_series.recurrence_forever
      then greatest(current_date, v_series.date) + 365
    else v_series.recurrence_end_date
  end;

  if v_through_date is null or v_through_date <= current_date then
    return;
  end if;

  v_days_difference := greatest(current_date - v_series.date, 0);
  if v_series.recurrence_unit = 'days' then
    v_first_index := greatest(1, ceil(v_days_difference::numeric / v_series.recurrence_interval)::integer);
  elsif v_series.recurrence_unit = 'weeks' then
    v_first_index := greatest(1, ceil(v_days_difference::numeric / (v_series.recurrence_interval * 7))::integer);
  else
    v_month_difference :=
      (extract(year from current_date)::integer - extract(year from v_series.date)::integer) * 12
      + extract(month from current_date)::integer - extract(month from v_series.date)::integer;
    v_first_index := greatest(1, ceil(greatest(v_month_difference, 0)::numeric / v_series.recurrence_interval)::integer);
  end if;

  for v_index in v_first_index..v_first_index + 2000 loop
    if v_series.recurrence_unit = 'days' then
      v_occurrence_date := v_series.date + (v_index * v_series.recurrence_interval);
    elsif v_series.recurrence_unit = 'weeks' then
      v_occurrence_date := v_series.date + (v_index * v_series.recurrence_interval * 7);
    else
      v_occurrence_date :=
        (v_series.date + make_interval(months => v_index * v_series.recurrence_interval))::date;
    end if;

    exit when v_occurrence_date > v_through_date;
    if v_occurrence_date < current_date then
      continue;
    end if;

    insert into public.events (
      title, slug, category, date, time, end_time, location, address,
      meeting_point, maps_url, registration_url, registration_label,
      cancelled, description, capacity, attending, featured, published,
      status, image_url, image_class, created_by, series_id,
      recurrence_frequency, recurrence_interval, recurrence_unit,
      recurrence_end_date, recurrence_forever
    )
    values (
      v_series.title,
      v_series.slug || '-' || to_char(v_occurrence_date, 'YYYY-MM-DD') || '-' || left(v_series.id::text, 8),
      v_series.category,
      v_occurrence_date,
      v_series.time,
      v_series.end_time,
      v_series.location,
      v_series.address,
      v_series.meeting_point,
      v_series.maps_url,
      v_series.registration_url,
      v_series.registration_label,
      false,
      v_series.description,
      v_series.capacity,
      0,
      false,
      v_series.published,
      v_series.status,
      v_series.image_url,
      v_series.image_class,
      v_series.created_by,
      v_series.id,
      v_series.recurrence_frequency,
      v_series.recurrence_interval,
      v_series.recurrence_unit,
      v_series.recurrence_end_date,
      v_series.recurrence_forever
    )
    on conflict do nothing;
  end loop;
end;
$$;

revoke all on function public.materialize_event_occurrences(uuid) from public, anon, authenticated;

create or replace function public.ensure_event_occurrences()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_series_id uuid;
begin
  for v_series_id in
    select id
    from public.events
    where id = series_id
      and recurrence_frequency in ('weekly', 'custom')
      and published
      and status = 'published'
      and not cancelled
  loop
    perform public.materialize_event_occurrences(v_series_id);
  end loop;
end;
$$;

revoke all on function public.ensure_event_occurrences() from public;
grant execute on function public.ensure_event_occurrences() to anon, authenticated;

create or replace function public.handle_event_series_changes()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.series_id is distinct from new.id then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.published is distinct from new.published then
    update public.events
    set published = new.published,
        status = case when new.published then 'published' else 'draft' end,
        updated_at = now()
    where series_id = new.id and id <> new.id;
  end if;

  if tg_op = 'UPDATE' and old.cancelled is distinct from new.cancelled then
    update public.events
    set cancelled = new.cancelled,
        updated_at = now()
    where series_id = new.id and id <> new.id;
  end if;

  if new.published and new.status = 'published' and not new.cancelled then
    perform public.materialize_event_occurrences(new.id);
  end if;

  return new;
end;
$$;

create trigger events_materialize_series_on_insert
  after insert on public.events
  for each row execute function public.handle_event_series_changes();

create trigger events_sync_series_on_update
  after update of published, cancelled on public.events
  for each row execute function public.handle_event_series_changes();
