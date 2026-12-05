begin;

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
  v_seen text[] := array[]::text[];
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

commit;
