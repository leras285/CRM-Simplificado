create type public.ticket_status as enum (
  'open',
  'in_progress',
  'closed',
  'invoiced',
  'paid'
);

create table public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  tax_id text,
  address text,
  contact_name text,
  phone text,
  email text not null check (length(trim(email)) between 3 and 254),
  created_at timestamptz not null default now()
);

create unique index companies_name_lower_unique
  on public.companies (lower(name));

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  title text not null,
  description text not null,
  address text not null,
  machine_brand text,
  machine_model text,
  machine_serial text,
  customer_name text not null,
  customer_contact text,
  customer_phone text,
  customer_email text,
  company_id uuid not null references public.companies(id),
  status public.ticket_status not null default 'open',
  access_token_hash text not null unique,
  access_revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tickets_created_at_idx on public.tickets(created_at desc);
create index tickets_company_id_idx on public.tickets(company_id);

create table public.ticket_actions (
  ticket_id uuid primary key references public.tickets(id) on delete cascade,
  labor_minutes integer check (labor_minutes between 0 and 59999),
  kilometers integer check (kilometers between 0 and 1000000),
  work_performed text,
  parts_used text,
  signer_name text,
  first_submitted_at timestamptz,
  editable_until timestamptz,
  updated_at timestamptz not null default now(),
  check ((first_submitted_at is null) = (editable_until is null))
);

create table public.ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  kind text not null check (kind in ('photo', 'signature')),
  created_at timestamptz not null default now()
);

create or replace function public.create_ticket_action()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ticket_actions (ticket_id) values (new.id);
  return new;
end;
$$;

create trigger tickets_create_action
  after insert on public.tickets
  for each row execute function public.create_ticket_action();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.admin_users enable row level security;
alter table public.companies enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_actions enable row level security;
alter table public.ticket_attachments enable row level security;

create policy "Admins can read their own admin record"
  on public.admin_users for select to authenticated
  using (id = (select auth.uid()));

create policy "Admins can manage companies"
  on public.companies for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can manage tickets"
  on public.tickets for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can manage ticket actions"
  on public.ticket_actions for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can manage ticket attachments"
  on public.ticket_attachments for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ticket-action-evidence',
  'ticket-action-evidence',
  false,
  10000000,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

grant select, insert, update, delete on public.ticket_attachments to authenticated;
grant usage on schema public to authenticated, service_role;
grant select on public.admin_users to authenticated;
grant select, insert, update, delete on public.companies to authenticated;
grant select, insert, update, delete on public.tickets to authenticated;
grant select, insert, update, delete on public.ticket_actions to authenticated;
grant select, insert, update, delete on public.admin_users to service_role;
grant select, insert, update, delete on public.companies to service_role;
grant select, insert, update, delete on public.tickets to service_role;
grant select, insert, update, delete on public.ticket_actions to service_role;
grant select, insert, update, delete on public.ticket_attachments to service_role;

create or replace function public.save_public_ticket_action(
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
