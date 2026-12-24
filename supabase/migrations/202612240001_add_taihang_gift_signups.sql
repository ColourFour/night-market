-- Taihang House 2026-2027 New Year's Gala Gift Exchange sign-ups.
-- Separate from classroom seats, game state, and scroll study results.
create table if not exists public.taihang_gift_signups (
  id uuid primary key,
  submitted_at timestamptz not null default statement_timestamp(),
  version smallint not null default 1 check (version = 1),
  student_name text not null check (char_length(student_name) between 1 and 40),
  grade text not null check (grade in ('G10', 'G11', 'G12')),
  budget_confirmed boolean not null check (budget_confirmed = true),
  gift_note text not null default '' check (char_length(gift_note) <= 120)
);

alter table public.taihang_gift_signups enable row level security;
revoke all on public.taihang_gift_signups from public, anon, authenticated, service_role;
grant insert, select on public.taihang_gift_signups to service_role;

comment on table public.taihang_gift_signups is 'Access via taihang-gift Edge Function only. No client policies by design. Teacher-only read.';
notify pgrst, 'reload schema';
