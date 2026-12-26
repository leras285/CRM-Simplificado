alter table public.tickets
  alter column status set default 'open';

update public.tickets t
set status = case
  when exists (
    select 1
    from public.ticket_actions a
    where a.ticket_id = t.id
      and a.first_submitted_at is not null
  ) then 'closed'::public.ticket_status
  when exists (
    select 1
    from public.ticket_actions a
    where a.ticket_id = t.id
      and (
        a.labor_minutes is not null
        or a.kilometers is not null
        or nullif(trim(a.work_performed), '') is not null
        or nullif(trim(a.parts_used), '') is not null
        or nullif(trim(a.signer_name), '') is not null
      )
  ) then 'in_progress'::public.ticket_status
  else 'open'::public.ticket_status
end;

alter table public.ticket_actions
  drop column if exists outcome,
  drop column if exists pending_reason,
  drop column if exists notes;

drop function if exists public.save_public_ticket_action(
  text, boolean, integer, integer, text, text, text, text, text, text, public.ticket_status
);

create function public.save_public_ticket_action(
  token_hash_input text,
  submit_input boolean,
  labor_minutes_input integer,
  kilometers_input integer,
  work_performed_input text,
  parts_used_input text,
  signer_name_input text
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  ticket_id_value uuid;
  first_submitted_value timestamptz;
  editable_until_value timestamptz;
begin
  if token_hash_input is null or token_hash_input !~ '^[a-f0-9]{64}$' then
    raise exception 'El enlace no es válido.';
  end if;

  select t.id, a.first_submitted_at, a.editable_until
    into ticket_id_value, first_submitted_value, editable_until_value
  from public.tickets t
  join public.ticket_actions a on a.ticket_id = t.id
  where t.access_token_hash = token_hash_input
    and t.access_revoked_at is null
  for update of t, a;

  if not found then
    raise exception 'El enlace no es válido o ha sido revocado.';
  end if;

  if labor_minutes_input is not null and labor_minutes_input < 0 then
    raise exception 'El tiempo no puede ser negativo.';
  end if;
  if kilometers_input is not null and kilometers_input < 0 then
    raise exception 'Los kilómetros no pueden ser negativos.';
  end if;

  if first_submitted_value is not null then
    if now() > editable_until_value then
      raise exception 'El plazo de edición de 48 horas ha terminado.';
    end if;

    update public.ticket_actions
    set work_performed = nullif(trim(work_performed_input), ''),
        parts_used = nullif(trim(parts_used_input), ''),
        signer_name = nullif(trim(signer_name_input), ''),
        updated_at = now()
    where ticket_id = ticket_id_value;
  else
    update public.ticket_actions
    set labor_minutes = labor_minutes_input,
        kilometers = kilometers_input,
        work_performed = nullif(trim(work_performed_input), ''),
        parts_used = nullif(trim(parts_used_input), ''),
        signer_name = nullif(trim(signer_name_input), ''),
        first_submitted_at = case
          when submit_input then now()
          else null
        end,
        editable_until = case
          when submit_input then now() + interval '48 hours'
          else null
        end,
        updated_at = now()
    where ticket_id = ticket_id_value;
  end if;

  if first_submitted_value is null then
    update public.tickets
    set status = case
      when submit_input then 'closed'::public.ticket_status
      else 'in_progress'::public.ticket_status
    end,
    updated_at = now()
    where id = ticket_id_value;
  end if;

  return coalesce(first_submitted_value, (
    select a.first_submitted_at
    from public.ticket_actions a
    where a.ticket_id = ticket_id_value
  ));
end;
$$;

revoke all on function public.save_public_ticket_action(
  text, boolean, integer, integer, text, text, text
) from public, anon, authenticated;
grant execute on function public.save_public_ticket_action(
  text, boolean, integer, integer, text, text, text
) to service_role;
