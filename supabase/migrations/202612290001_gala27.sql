create table public.gala27_rooms (
 code uuid primary key default gen_random_uuid(), created timestamptz default now(),
 begins timestamptz, winner int, result text, round_no int default 1
);
create table public.gala27_players (
 ticket int generated always as identity primary key, room uuid references public.gala27_rooms on delete cascade,
 token uuid not null, house text check(house in ('T','K')) not null,
 wish text, approved boolean, taps int not null default 0, unique(room,token)
);
alter table public.gala27_rooms enable row level security;
alter table public.gala27_players enable row level security;
revoke all on public.gala27_rooms,public.gala27_players from public,anon,authenticated;
grant all on public.gala27_rooms,public.gala27_players to service_role;
create function public.gala27(op text, r uuid, p uuid, data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 g public.gala27_rooms; me public.gala27_players; a int; b int; t timestamptz; elapsed numeric; side text; lucky int;
begin
 if op='new' then
  delete from public.gala27_rooms where created<now()-interval '1 day';
  insert into public.gala27_rooms default values returning * into g;
  return jsonb_build_object('code',g.code);
 end if;
 select * into g from public.gala27_rooms where code=r and created>now()-interval '1 day';
 if not found then raise exception 'Scan the current QR code · 请重新扫码';end if;
 if op in ('join','wish','review','start','retry') or (g.result is null and clock_timestamp()>=g.begins+interval '15 seconds') then
  select * into g from public.gala27_rooms where code=r for update;
 end if;
 t:=clock_timestamp();
 if op='retry' and g.result='tie' then
  update public.gala27_players set taps=0 where room=r;
  update public.gala27_rooms set begins=null,result=null,round_no=round_no+1 where code=r returning * into g;
 end if;
 if op in ('join','wish','review','start') and g.begins is not null then raise exception 'Frozen · 已封盘';end if;
 if op='join' then
  insert into public.gala27_players(room,token,house) values(r,p,data->>'house') on conflict(room,token) do nothing;
 elsif op='wish' then
  update public.gala27_players set wish=data->>'wish',approved=null where room=r and token=p and wish is null;
 elsif op='review' then
  update public.gala27_players set approved=(data->>'ok')::boolean where room=r and ticket=(data->>'id')::int and wish is not null;
 elsif op='start' then
  if (select count(distinct house) from public.gala27_players where room=r and approved)<>2 then raise exception 'Approve a wish from each house · 每院至少通过一条心愿';end if;
  update public.gala27_rooms set begins=t+interval '6 seconds' where code=r returning * into g;
 end if;
 elapsed:=extract(epoch from t-g.begins);
 if op='tap' and elapsed>=0 and elapsed<15 and g.result is null and g.round_no=(data->>'round')::int then
  update public.gala27_players set taps=greatest(taps,least((data->>'count')::int,150,1+floor(elapsed*10)::int)) where room=r and token=p;
 end if;
 if elapsed>=15 and g.result is null then
  select * into g from public.gala27_rooms where code=r for update;
  if g.result is null and g.begins is not null and t>=g.begins+interval '15 seconds' then
  perform 1 from public.gala27_players where room=r for update;
  select coalesce(sum(taps) filter(where house='T'),0),coalesce(sum(taps) filter(where house='K'),0) into a,b from public.gala27_players where room=r;
  side:=case when a=b then 'tie' when a>b then 'T' else 'K' end;
  select ticket into lucky from public.gala27_players where room=r and house=side and approved order by random() limit 1;
  update public.gala27_rooms set result=side,winner=lucky where code=r returning * into g;
  end if;
 end if;
 select * into me from public.gala27_players where room=r and token=p;
 return jsonb_build_object('now',extract(epoch from clock_timestamp())*1000,'start',extract(epoch from g.begins)*1000,'round',g.round_no,'result',g.result,'winner',g.winner,
 'me',jsonb_build_object('id',me.ticket,'house',me.house,'sent',me.wish is not null,'ok',me.approved,'taps',me.taps),
 'prize',(select wish from public.gala27_players where ticket=g.winner),
 'board',case when op in ('stage','review','start','retry') then
 (select jsonb_build_object('T',count(*) filter(where house='T'),'K',count(*) filter(where house='K'),
 'ts',coalesce(sum(taps) filter(where house='T'),0),'ks',coalesce(sum(taps) filter(where house='K'),0),
 'wishes',coalesce(jsonb_agg(jsonb_build_object('id',ticket,'h',house,'msg',wish,'ok',approved) order by ticket desc) filter(where wish is not null and approved is distinct from false),'[]'::jsonb))
 from public.gala27_players where room=r) end);
end $$;
revoke execute on function public.gala27(text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.gala27(text,uuid,uuid,jsonb) to service_role;
