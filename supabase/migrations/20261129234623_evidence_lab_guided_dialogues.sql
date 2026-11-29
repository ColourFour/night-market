create table public.evidence_lab_dialogues (
  student uuid not null references auth.users(id) on delete cascade,
  lesson text not null check (lesson in ('start','null','distribution','simulate','tails','decide','proportions','standarderror','ztest','meaning')),
  revision integer not null default 0 check (revision>=0),
  state jsonb not null default '{}' check (jsonb_typeof(state)='object'),
  claim_id uuid,
  lease_until timestamptz,
  last_request uuid,
  primary key(student,lesson)
);
alter table public.evidence_lab_dialogues enable row level security;
revoke all on public.evidence_lab_dialogues from public,anon,authenticated;
grant select(student,lesson,revision,state) on public.evidence_lab_dialogues to authenticated;
grant select,insert,update on public.evidence_lab_dialogues to service_role;
create policy evidence_lab_own_dialogues on public.evidence_lab_dialogues for select to authenticated
  using (student=(select auth.uid()) and exists (select 1 from public.evidence_lab_members
    where user_id=(select auth.uid()) and active));

-- Take a short lease before making a paid call. A duplicate or stale tab pays nothing.
create function public.evidence_lab_claim_turn(p_student uuid,p_lesson text,p_revision integer,p_request uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.evidence_lab_dialogues%rowtype; token uuid;
begin
  if p_revision<0 or p_request is null or not exists(select from public.evidence_lab_members where user_id=p_student and active)
  then return jsonb_build_object('status','forbidden'); end if;
  insert into public.evidence_lab_dialogues(student,lesson) values(p_student,p_lesson) on conflict do nothing;
  select * into strict r from public.evidence_lab_dialogues where student=p_student and lesson=p_lesson for update;
  if r.last_request=p_request and r.revision=p_revision+1 then
    return jsonb_build_object('status','cached','revision',r.revision,'state',r.state);
  end if;
  if r.revision<>p_revision or r.state->>'stage'='done' then return jsonb_build_object('status','stale'); end if;
  if r.lease_until>clock_timestamp() then return jsonb_build_object('status','busy'); end if;
  token:=gen_random_uuid();
  update public.evidence_lab_dialogues set claim_id=token, lease_until=clock_timestamp()+interval '120 seconds'
    where student=p_student and lesson=p_lesson;
  return jsonb_build_object('status','claimed','token',token,'state',r.state);
end; $$;
revoke all on function public.evidence_lab_claim_turn(uuid,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.evidence_lab_claim_turn(uuid,text,integer,uuid) to service_role;
