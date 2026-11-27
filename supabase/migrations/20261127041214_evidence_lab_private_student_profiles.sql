create table public.evidence_lab_members (
  seat smallint primary key check(seat between 1 and 13),
  display_name text not null check (length(display_name) between 1 and 90),
  login_email text not null unique,
  code_digest text not null unique check(length(code_digest)=64),
  user_id uuid unique references auth.users(id),
  active boolean not null default true
);
create table public.evidence_lab_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 0,
  state jsonb not null default '{}'::jsonb check(jsonb_typeof(state)='object' and octet_length(state::text)<=65536),
  updated_at timestamptz not null default now()
);
alter table public.evidence_lab_members enable row level security;
alter table public.evidence_lab_progress enable row level security;
revoke all on public.evidence_lab_members, public.evidence_lab_progress from public, anon, authenticated;
grant select,update on public.evidence_lab_members to service_role;
grant select,insert,update on public.evidence_lab_progress to service_role;
grant select on public.evidence_lab_progress to authenticated;
create policy evidence_lab_read_own_progress on public.evidence_lab_progress
  for select to authenticated using (user_id = (select auth.uid()));
