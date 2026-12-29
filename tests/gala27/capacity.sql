-- Isolated synthetic room. No changes to the projected room.
do $$
declare
 r uuid:=gen_random_uuid(); players uuid[]:='{}'; x jsonb; i integer; h text; denied boolean; first_ticket int;
begin
 insert into public.gala27_rooms(code) values(r);
 for i in 1..201 loop
  players[i]:=gen_random_uuid();
  h:=case when i%2=1 then 'T' else 'K' end;
  denied:=false;
  begin
   x:=public.gala27('wish',r,players[i],jsonb_build_object('name','Test'||i,'home','G11','house',h,'wish',case h when 'T' then '太行松立初心' else '昆仑雪润前程' end));
  exception when raise_exception then
   if sqlerrm not like '%200%' then raise;end if;
   denied:=true;
  end;
  if denied<>(i=201) then raise exception 'capacity failure %',i;end if;
  if i=1 then first_ticket:=(x#>>'{me,id}')::int; end if;
 end loop;
 x:=public.gala27('state',r,players[201],'{}');
 if x->>'full' is distinct from 'true' then raise exception 'no full warning';end if;
 x:=public.gala27('wish',r,players[1],'{"house":"T","name":"Test1","home":"G11","wish":"太行松立初心"}');
 if x#>>'{me,id}' is distinct from first_ticket::text then raise exception 'duplicate';end if;
 perform public.gala27('review',r,null,jsonb_build_object('id',first_ticket,'ok',false));
 perform public.gala27('wish',r,players[201],'{"house":"T","name":"Test201","home":"G11","wish":"太行松立初心"}');
 begin
  perform public.gala27('review',r,null,jsonb_build_object('id',first_ticket,'ok',true));
  raise exception 'over capacity';
 exception when raise_exception then if sqlerrm not like '%200%' then raise;end if;end;
 perform public.gala27('start',r,null,'{}');
 update public.gala27_rooms set begins=clock_timestamp()-interval '10s' where code=r;
 for i in 1..201 loop
  perform public.gala27('tap',r,players[i],'{"count":91,"round":1}');
  perform public.gala27('tap',r,players[i],'{"count":76,"round":1}');
 end loop;
 x:=public.gala27('stage',r,null,'{}');
 if x#>>'{board,active}' is distinct from '200' or x#>>'{board,ts}' is distinct from '9100' or x->>'entries' is not null then raise exception 'bad batching %',x;end if;
 update public.gala27_rooms set begins=clock_timestamp()-interval '15.2s' where code=r;
 perform public.gala27('tap',r,players[3],'{"count":175,"round":1,"final":true}');
 perform public.gala27('tap',r,players[2],'{"count":150,"round":1}');
 update public.gala27_rooms set begins=clock_timestamp()-interval '18s' where code=r;
 x:=public.gala27('state',r,players[3],'{}');
 if x#>>'{totals,ts}' is distinct from '9159' or x#>>'{totals,ks}' is distinct from '9100' or x->>'result' is distinct from 'T' or x->>'entries' is not null or x->>'winner' is not null then raise exception 'results %',x;end if;
 x:=public.gala27('spin',r,null,'{}');
 if x->>'winner' is null or jsonb_array_length(x#>'{board,wishes}')<>200 then raise exception 'wheel failure';end if;
 x:=public.gala27('retry',r,null,'{"round":1}');
 if x->>'round' is distinct from '2' or x#>>'{board,ts}' is distinct from '0' then raise exception 'replay failure';end if;
 if (select count(*) from public.gala27_players where room=r and approved)<>200 then raise exception 'roster lost';end if;
 delete from public.gala27_rooms where code=r;
end $$;
select '200/201, scoring, wheel and replay passed' as status;