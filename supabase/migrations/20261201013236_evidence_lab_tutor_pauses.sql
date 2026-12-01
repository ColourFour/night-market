-- Only the authenticated Edge Function and project administrators access these records.
create table public.evidence_lab_tutor_access (
  student uuid primary key references auth.users(id) on delete cascade,
  lease uuid,
  lease_until timestamptz,
  paused_until timestamptz
);
create table public.evidence_lab_tutor_flags (
  student uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  flagged_at timestamptz not null,
  paused_until timestamptz not null,
  route text not null check (route in ('discuss','coach','quiz')),
  activity text not null,
  tutor_question text not null,
  student_message text not null,
  reason text not null check (reason in ('unrelated_request','deliberate_spam','instruction_override')),
  primary key (student, request_id)
);
alter table public.evidence_lab_tutor_access enable row level security;
alter table public.evidence_lab_tutor_flags enable row level security;
revoke all on public.evidence_lab_tutor_access, public.evidence_lab_tutor_flags from public, anon, authenticated;
grant select, insert, update on public.evidence_lab_tutor_access to service_role;
grant select, insert on public.evidence_lab_tutor_flags to service_role;

create function public.evidence_lab_begin_tutor(p_student uuid, p_request uuid, p_lease uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare guard public.evidence_lab_tutor_access; ts timestamptz;
begin
  if not exists (select from public.evidence_lab_members where user_id=p_student and active) then
    return jsonb_build_object('status','forbidden');
  end if;
  insert into public.evidence_lab_tutor_access(student) values(p_student) on conflict do nothing;
  select * into strict guard from public.evidence_lab_tutor_access where student=p_student for update;
  ts := clock_timestamp();
  if guard.paused_until>ts then return jsonb_build_object('status','paused','until',guard.paused_until); end if;
  if exists(select from public.evidence_lab_tutor_flags where student=p_student and request_id=p_request) then
    return jsonb_build_object('status','reviewed');
  end if;
  if guard.lease_until>ts then return jsonb_build_object('status','busy'); end if;
  update public.evidence_lab_tutor_access set lease=p_lease,lease_until=ts+interval '3 minutes' where student=p_student;
  return jsonb_build_object('status','ok');
end; $$;

create function public.evidence_lab_flag_tutor(p_student uuid,p_request uuid,p_lease uuid,p_route text,p_activity text,p_question text,p_message text,p_reason text)
returns timestamptz language plpgsql security invoker set search_path='' as $$
declare ts timestamptz; until_time timestamptz; guard public.evidence_lab_tutor_access;
begin
  select * into strict guard from public.evidence_lab_tutor_access where student=p_student for update;
  ts := clock_timestamp();
  if guard.paused_until>ts then return guard.paused_until; end if;
  if guard.lease is distinct from p_lease or guard.lease_until<=ts then raise exception 'Tutor request expired'; end if;
  until_time := ts + interval '5 minutes';
  insert into public.evidence_lab_tutor_flags values(p_student,p_request,ts,until_time,p_route,left(p_activity,100),left(p_question,2400),left(p_message,2200),p_reason);
  update public.evidence_lab_tutor_access set paused_until=until_time,lease=null,lease_until=null where student=p_student;
  return until_time;
end; $$;
revoke all on function public.evidence_lab_begin_tutor(uuid,uuid,uuid), public.evidence_lab_flag_tutor(uuid,uuid,uuid,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.evidence_lab_begin_tutor(uuid,uuid,uuid), public.evidence_lab_flag_tutor(uuid,uuid,uuid,text,text,text,text,text) to service_role;
