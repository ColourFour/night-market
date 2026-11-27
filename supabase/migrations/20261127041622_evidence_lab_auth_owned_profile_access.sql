-- No profile has been provisioned. Credentials are exclusively managed by Supabase Auth.
do $$ begin
 if exists(select from public.evidence_lab_members) then
   raise exception 'Stop: existing Evidence Lab members need a reviewed migration';
 end if;
end $$;
alter table public.evidence_lab_members
  drop column login_email, drop column code_digest, alter column user_id set not null;
grant select (seat,display_name,user_id,active) on public.evidence_lab_members to authenticated;
grant insert (user_id),update (state,version,updated_at) on public.evidence_lab_progress to authenticated;
grant insert on public.evidence_lab_members to service_role;
create policy evidence_lab_member_read on public.evidence_lab_members for select to authenticated
 using (active and user_id=(select auth.uid()));
alter policy evidence_lab_read_own_progress on public.evidence_lab_progress
 using (user_id=(select auth.uid()) and exists(select 1 from public.evidence_lab_members m where m.user_id=(select auth.uid()) and m.active));
create policy evidence_lab_init_own_progress on public.evidence_lab_progress for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.evidence_lab_members m where m.user_id=(select auth.uid()) and m.active));
create policy evidence_lab_save_own_progress on public.evidence_lab_progress for update to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.evidence_lab_members m where m.user_id=(select auth.uid()) and m.active))
 with check (user_id=(select auth.uid()) and exists(select 1 from public.evidence_lab_members m where m.user_id=(select auth.uid()) and m.active));
