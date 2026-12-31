-- Preserve the existing room RPC, ownership and grants. Fail closed on a different draw implementation.
do $migration$
declare
 src text := pg_get_functiondef('public.gala27(text,uuid,uuid,jsonb)'::regprocedure);
 old_spin text := $old$ elsif op='spin' then
  if g.result in ('T','K','tie') and g.winner is null then
   select ticket into lucky from public.gala27_players where room=r and (g.result='tie' or house=g.result) and approved and student_name is not null order by random() limit 1;
   update public.gala27_rooms set winner=lucky where code=r returning * into g;
  end if;
$old$;
 marker text := $marker$ select * into me from public.gala27_players where room=r and token=p;$marker$;
 draw text := $draw$ -- The projector may be offline or unpaired. Finish on the first wall
 -- or moderator poll after 17s scoring + 7s scoreboard + 8s countdown.
 if g.result in ('T','K','tie') and g.winner is null and (
    (op='spin' and (data->>'round' is null or (data->>'round')::int=g.round_no))
    or (op in ('stage','display') and g.on_wall and t>=g.begins+interval '32 seconds')
 ) then
  -- Recheck after acquiring the lock. Replay and competing draws use it too.
  perform 1 from public.gala27_rooms
   where code=r and round_no=g.round_no and result=g.result and winner is null
     and (op='spin' or on_wall) for update;
  if found then
   select ticket into lucky from public.gala27_players where room=r and (g.result='tie' or house=g.result) and approved and student_name is not null order by random() limit 1;
   if lucky is not null then
    update public.gala27_rooms set winner=lucky where code=r returning * into g;
   end if;
  else
   select * into g from public.gala27_rooms where code=r;
  end if;
 end if;
$draw$;
begin
 if strpos(src,old_spin)=0 or strpos(src,marker)=0 then
  raise exception 'Unexpected gala27 function definition';
 end if;
 execute replace(replace(src,old_spin,''),marker,draw||marker);
end $migration$;
