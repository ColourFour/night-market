-- Separate from student seats, game state, and classroom archives.
create table public.scroll_study_results (
  id uuid primary key,
  submitted_at timestamptz not null default statement_timestamp(),
  version smallint not null default 1 check(version=1),
  nickname text not null check(char_length(nickname) between 1 and 32),
  cohort text not null check(cohort in ('unspecified','student','teacher','other')),
  language text not null check(language in ('en','zh')),
  mode text not null check(mode in ('quick','deep')),
  variant smallint not null check(variant between 0 and 3),
  answers jsonb not null check(jsonb_typeof(answers)='array' and jsonb_array_length(answers)=case when mode='quick' then 12 else 60 end),
  score smallint not null check(score between 0 and 100),
  metrics jsonb not null check(jsonb_typeof(metrics)='object')
);
alter table public.scroll_study_results enable row level security;
revoke all on public.scroll_study_results from public, anon, authenticated, service_role;
grant insert,select on public.scroll_study_results to service_role;
comment on table public.scroll_study_results is 'Access via scroll-study only. No client policies by design. Teacher-only read.';
notify pgrst, 'reload schema';
