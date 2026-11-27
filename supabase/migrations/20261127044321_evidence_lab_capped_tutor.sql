-- One funded trial for the whole class. Amounts are millionths of a US dollar.
create table public.evidence_lab_trial (
  id boolean primary key default true check (id),
  cap_microusd bigint not null check (cap_microusd between 0 and 8000000),
  used_microusd bigint not null default 0 check (used_microusd >= 0),
  started_at timestamptz,
  enabled boolean not null default true
);
insert into public.evidence_lab_trial(cap_microusd) values (8000000);

create table public.evidence_lab_calls (
  id uuid primary key default gen_random_uuid(),
  student uuid not null references auth.users(id) on delete cascade,
  reserved integer not null check (reserved>0),
  settled integer check (settled>=0),
  created_at timestamptz not null default now()
);
create index evidence_lab_calls_student_idx on public.evidence_lab_calls(student);
create table public.evidence_lab_questions (
  id uuid primary key,
  student uuid not null references auth.users(id) on delete cascade,
  item jsonb not null
);
create index evidence_lab_questions_student_idx on public.evidence_lab_questions(student);
alter table public.evidence_lab_calls enable row level security;
alter table public.evidence_lab_questions enable row level security;
alter table public.evidence_lab_trial enable row level security;
revoke all on public.evidence_lab_trial,public.evidence_lab_calls,public.evidence_lab_questions from public,anon,authenticated;
grant select,update on public.evidence_lab_trial to service_role;
grant select,insert,update on public.evidence_lab_calls to service_role;
grant select,insert on public.evidence_lab_questions to service_role;

create function public.evidence_lab_reserve(p_student uuid, p_hold integer) returns uuid
language plpgsql security invoker set search_path='' as $$
declare ticket uuid;
begin
  if p_hold is null or p_hold not between 1 and 1000000 then return null; end if;
  if not exists(select from public.evidence_lab_members where user_id=p_student and active) then return null; end if;
  update public.evidence_lab_trial
  set used_microusd=used_microusd+p_hold,started_at=coalesce(started_at,statement_timestamp())
  where id and enabled and (started_at is null or statement_timestamp()<started_at+interval '168 hours')
    and used_microusd+p_hold<=cap_microusd;
  if not found then return null; end if;
  insert into public.evidence_lab_calls(student,reserved) values(p_student,p_hold) returning id into ticket;
  return ticket;
end; $$;

create function public.evidence_lab_settle(p_ticket uuid, p_cost integer) returns void
language plpgsql security invoker set search_path='' as $$
declare held integer;
begin
  if p_cost is null or p_cost<0 then raise exception 'Invalid accounting amount'; end if;
  update public.evidence_lab_calls set settled=p_cost where id=p_ticket and settled is null returning reserved into held;
  if not found then return; end if;
  update public.evidence_lab_trial set used_microusd=used_microusd-held+p_cost,
    enabled=enabled and p_cost<=held where id;
end; $$;
revoke all on function public.evidence_lab_reserve(uuid,integer), public.evidence_lab_settle(uuid,integer) from public,anon,authenticated;
grant execute on function public.evidence_lab_reserve(uuid,integer), public.evidence_lab_settle(uuid,integer) to service_role;
