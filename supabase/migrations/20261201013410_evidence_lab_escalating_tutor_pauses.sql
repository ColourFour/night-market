create or replace function public.evidence_lab_flag_tutor(p_student uuid,p_request uuid,p_lease uuid,p_route text,p_activity text,p_question text,p_message text,p_reason text)
returns timestamptz language plpgsql security invoker set search_path='' as $$
declare ts timestamptz; until_time timestamptz; guard public.evidence_lab_tutor_access;
begin
  select * into strict guard from public.evidence_lab_tutor_access where student=p_student for update;
  ts := clock_timestamp();
  if guard.paused_until>ts then return guard.paused_until; end if;
  if guard.lease is distinct from p_lease or guard.lease_until<=ts then raise exception 'Tutor request expired'; end if;
  -- The per-student row lock serializes this count with the incident insert.
  select ts + interval '5 minutes' * power(5::double precision, count(*)::double precision)
    into until_time from public.evidence_lab_tutor_flags where student=p_student;
  insert into public.evidence_lab_tutor_flags values(p_student,p_request,ts,until_time,p_route,left(p_activity,100),left(p_question,2400),left(p_message,2200),p_reason);
  update public.evidence_lab_tutor_access set paused_until=until_time,lease=null,lease_until=null where student=p_student;
  return until_time;
end; $$;
