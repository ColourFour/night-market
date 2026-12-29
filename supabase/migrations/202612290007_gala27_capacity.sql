alter table public.gala27_rooms add column final_t integer, add column final_k integer;
create or replace function public.gala27(op text, r uuid, p uuid, data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 g public.gala27_rooms; me public.gala27_players; a int; b int; t timestamptz; elapsed numeric; side text; lucky int;
begin
 if op='display' then
  r:=(public.gala27_wall(false)->>'code')::uuid;
 end if;
 if op='new' then
  delete from public.gala27_rooms where created<now()-interval '1 day';
  insert into public.gala27_rooms default values returning * into g;
  return jsonb_build_object('code',g.code);
 end if;
 select * into g from public.gala27_rooms where code=r and created>now()-interval '1 day';
 if not found then raise exception 'Scan the current QR code · 请重新扫码';end if;
 if op in ('join','wish','review','start','retry','spin') or (g.result is null and clock_timestamp()>=g.begins+interval '17 seconds') then
  select * into g from public.gala27_rooms where code=r for update;
 end if;
 t:=clock_timestamp();
 if op='retry' and g.result is not null and (data->>'round')::int=g.round_no then
  update public.gala27_players set taps=0 where room=r;
  update public.gala27_rooms set begins=clock_timestamp()+interval '25 seconds',result=null,winner=null,final_t=null,final_k=null,round_no=round_no+1 where code=r returning * into g;
 end if;
 if op in ('join','wish','review','start') and g.begins is not null then raise exception 'Frozen · 已封盘';end if;
 -- All admission paths hold the same room row lock. Count completed, eligible students only.
 if op in ('join','wish','review') and
    (op<>'review' or (data->>'ok')::boolean) and
    not exists(select 1 from public.gala27_players where room=r and approved and
      case when op='review' then ticket=(data->>'id')::int else token=p end) and
    (select count(*) from public.gala27_players where room=r and approved)>=200 then
   raise exception '报名已满 · All 200 spots are taken';
 end if;
 if op='join' then
  insert into public.gala27_players(room,token,house) values(r,p,data->>'house') on conflict(room,token) do nothing;
 elsif op='wish' then
  -- Current clients submit the house and wish in a single atomic transaction.
  if data->>'house' in ('K','T') then
   insert into public.gala27_players(room,token,house) values(r,p,data->>'house') on conflict(room,token) do nothing;
  end if;
  if nullif(trim(data->>'name'),'') is null or nullif(trim(data->>'home'),'') is null or not exists(select 1 from public.gala27_players where room=r and token=p and ((house='T' and (data->>'wish') in ('借松风送好梦','越千峰见知己','愿心中有青山','让山谷记住你','翻过山就是春','愿脚下有新路','听松涛忘烦恼','愿来年敢登高','把笑声种满山','太行松立初心','山脊载福前行','丹花岁岁安康','太行晨光引路','青松伴你长青','太行云开见晴','峡谷回响欢笑','太行石坚志远','山泉送来清欢','红崖映照新程','太行春风送暖','山高一路有伴')) or (house='K' and (data->>'wish') in ('摘颗星送给你','愿风雪皆成诗','等雪融看花开','借月光照归途','愿心愿越雪线','乘长风追日出','愿新雪覆旧愁','踏雪去见春天','向云端许个愿','昆仑雪润前程','玉脉长风送吉','雪峰福伴朝夕','昆仑朝阳照梦','雪山守你平安','昆仑星照归途','冰雪映出勇气','昆仑春到花开','雪岭清风解忧','玉峰见证成长','昆仑步步登高','雪融万事如愿')))) then raise exception 'Choose a house wish · 请重新选择';end if;
  begin
  update public.gala27_players set student_name=data->>'name',homeroom=data->>'home',wish=data->>'wish',approved=true where room=r and token=p and student_name is null;
  exception when unique_violation then raise exception 'Already registered · 姓名和班级已登记';end;
 elsif op='spin' then
  if g.result in ('T','K') and g.winner is null then
   select ticket into lucky from public.gala27_players where room=r and house=g.result and approved and student_name is not null order by random() limit 1;
   update public.gala27_rooms set winner=lucky where code=r returning * into g;
  end if;
 elsif op='review' then
  update public.gala27_players set approved=(data->>'ok')::boolean where room=r and ticket=(data->>'id')::int and wish is not null;
 elsif op='start' then
  if (select count(distinct house) from public.gala27_players where room=r and approved and student_name is not null)<>2 then raise exception 'One entry per house required · 每院至少一人';end if;
  update public.gala27_rooms set begins=t+interval '25 seconds' where code=r returning * into g;
 end if;
 elapsed:=extract(epoch from t-g.begins);
 if op='tap' and elapsed>=0 and (elapsed<15 or (elapsed<17 and data->>'final'='true')) and g.result is null and g.round_no=(data->>'round')::int then
  -- Share the round lock with other players but exclude finalization/replay.
  perform 1 from public.gala27_rooms where code=r and result is null and round_no=g.round_no for share;
  if found then
  update public.gala27_players set taps=greatest(taps,least((data->>'count')::int,150,1+floor(elapsed*10)::int)) where room=r and token=p and approved and student_name is not null and taps<least((data->>'count')::int,150,1+floor(elapsed*10)::int);
  end if;
 end if;
 if elapsed>=17 and g.result is null then
  select * into g from public.gala27_rooms where code=r for update;
  if g.result is null and g.begins is not null and t>=g.begins+interval '17 seconds' then

  select coalesce(sum(taps) filter(where house='T'),0),coalesce(sum(taps) filter(where house='K'),0) into a,b from public.gala27_players where room=r;
  side:=case when a=b then 'tie' when a>b then 'T' else 'K' end;
  update public.gala27_rooms set result=side,winner=null,final_t=a,final_k=b where code=r returning * into g;
  end if;
 end if;
 select * into me from public.gala27_players where room=r and token=p;
 return jsonb_build_object('code',r,
 'full',case when g.begins is null and op='state' and me.student_name is null then (select count(*)>=200 from public.gala27_players where room=r and approved) else false end,
 'totals',case when g.result is not null then jsonb_build_object('ts',g.final_t,'ks',g.final_k) end,
 'now',extract(epoch from clock_timestamp())*1000,'start',extract(epoch from g.begins)*1000,'round',g.round_no,'result',g.result,'winner',g.winner,
 'me',jsonb_build_object('id',me.ticket,'house',me.house,'sent',me.student_name is not null,'ok',me.approved,'taps',me.taps),
 'prize',(select wish from public.gala27_players where ticket=g.winner),
 'entries',case when (g.begins is null or g.result is not null) and op in ('stage','review','start','retry','spin') then (select coalesce(jsonb_agg(jsonb_build_object('id',ticket,'name',student_name,'home',homeroom,'h',house,'ok',approved,'msg',wish) order by ticket),'[]'::jsonb) from public.gala27_players where room=r and student_name is not null) end,'board',case when op in ('stage','display','start','retry') and g.begins is not null and g.result is null then (select jsonb_build_object('ts',coalesce(sum(taps) filter(where house='T'),0),'ks',coalesce(sum(taps) filter(where house='K'),0),'active',count(*) filter(where taps>0),'wishes','[]'::jsonb) from public.gala27_players where room=r) when op in ('display','stage','review','start','retry','spin') then
 (select jsonb_build_object('T',count(*) filter(where house='T'),'K',count(*) filter(where house='K'),
 'ts',coalesce(sum(taps) filter(where house='T'),0),'ks',coalesce(sum(taps) filter(where house='K'),0),
 'active',count(*) filter(where taps>0),'wishes',coalesce(jsonb_agg(jsonb_build_object('id',ticket,'h',house,'msg',wish,'ok',approved) order by ticket desc) filter(where student_name is not null and approved is distinct from false),'[]'::jsonb))
 from public.gala27_players where room=r) end);
end $$;
