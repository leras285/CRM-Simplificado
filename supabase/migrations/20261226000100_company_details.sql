alter table public.companies
  add column if not exists tax_id text,
  add column if not exists address text,
  add column if not exists contact_name text,
  add column if not exists phone text;
