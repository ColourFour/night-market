alter table public.gala27_rooms add column on_wall boolean not null default false;
create unique index gala27_one_wall on public.gala27_rooms(on_wall) where on_wall;
create function public.gala27_wall(fresh boolean default false) returns jsonb language plpgsql set search_path='' as $$
declare current_room uuid;
begin
 select code into current_room from public.gala27_rooms where on_wall and created>now()-interval '1 day';
 if fresh or current_room is null then
  perform pg_advisory_xact_lock(20271227);
  select code into current_room from public.gala27_rooms where on_wall and created>now()-interval '1 day';
  if fresh or current_room is null then
   update public.gala27_rooms set on_wall=false where on_wall;
   insert into public.gala27_rooms(on_wall) values(true) returning code into current_room;
  end if;
 end if;
 return jsonb_build_object('code',current_room);
end $$;
revoke execute on function public.gala27_wall(boolean) from public,anon,authenticated;
grant execute on function public.gala27_wall(boolean) to service_role;