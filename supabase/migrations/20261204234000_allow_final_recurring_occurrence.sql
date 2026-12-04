alter table public.events
  drop constraint events_recurrence_config_check,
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
            and recurrence_end_date >= date
            and (series_id <> id or recurrence_end_date > date)
            and recurrence_end_date <= (date + interval '5 years')::date
          )
        )
      )
    );
