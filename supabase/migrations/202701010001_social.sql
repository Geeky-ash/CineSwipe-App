create table cine_match.blocks (
 actor uuid references auth.users on delete cascade, target uuid references auth.users on delete cascade,
 reason text check(length(reason)<=500), evidence jsonb, created timestamptz not null default now(), primary key(actor,target));
create index blocks_target on cine_match.blocks(target);
create table cine_match.messages (
 id bigint generated always as identity primary key,
 sender uuid not null references cine_match.members on delete cascade,
 recipient uuid not null references cine_match.members on delete cascade,
 message text not null check(length(trim(message)) between 1 and 500),
 created timestamptz not null default now(), check(sender<>recipient));
create index messages_pair on cine_match.messages(sender,recipient,id desc);
create index messages_inbox on cine_match.messages(recipient,id desc);
create index messages_rate on cine_match.messages(sender,created desc);
create table cine_match.nights (
 id uuid primary key default gen_random_uuid(), host uuid not null references auth.users on delete cascade,
 options bigint[] not null, expires timestamptz not null default now()+interval '24 hours');
create index night_host on cine_match.nights(host);
create index night_expiry on cine_match.nights(expires);
create table cine_match.ballots (
 night uuid references cine_match.nights on delete cascade, player uuid references auth.users on delete cascade,
 film bigint, primary key(night,player));
create index ballot_player on cine_match.ballots(player);
alter table cine_match.blocks enable row level security;
alter table cine_match.messages enable row level security;
alter table cine_match.nights enable row level security;
alter table cine_match.ballots enable row level security;
revoke all on all tables in schema cine_match from public,anon,authenticated;

alter function public.cine_taste(text,uuid,bigint,boolean,uuid,uuid) set schema cine_match;
revoke all on function cine_match.cine_taste(text,uuid,bigint,boolean,uuid,uuid) from public,anon,authenticated;
create function public.cine_taste(action text,account uuid,movie bigint default null,positive boolean default null,receipt uuid default null,person uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare output jsonb; cards jsonb;
begin
 if auth.uid() is null or auth.uid() is distinct from account then raise exception 'unauthorized'; end if;
 if action='choose' and exists(select from cine_match.blocks where (actor,target) in ((account,person),(person,account))) then raise exception 'mutual'; end if;
 output:=cine_match.cine_taste(action,account,movie,positive,receipt,person);
 if action='list' and output ? 'cards' then
   select coalesce(jsonb_agg(c order by ord),'[]') into cards from jsonb_array_elements(output->'cards') with ordinality as x(c,ord)
   where not exists(select from cine_match.blocks where (actor,target) in ((account,(c->>'id')::uuid),((c->>'id')::uuid,account)));
   output:=jsonb_set(output,'{cards}',cards);
 end if;
 return output;
end $$;

create function public.cine_chat(action text,person uuid,body text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); recent jsonb;
begin
 if me is null or person is null or me=person then raise exception 'mutual'; end if;
 if action<>'read' then perform pg_advisory_xact_lock(hashtextextended(me::text,0)); end if;
 perform 1 from cine_match.choices where (owner,other) in ((me,person),(person,me)) order by owner for share;
 if (select count(*) from cine_match.choices where interested and (owner,other) in ((me,person),(person,me)))<>2
 or exists(select from cine_match.blocks where (actor,target) in ((me,person),(person,me))) then raise exception 'mutual'; end if;
 if action='send' then
   if (select count(*) from cine_match.messages where sender=me and created>now()-interval '1 minute')>=15 then raise exception 'limit'; end if;
   insert into cine_match.messages(sender,recipient,message) values(me,person,trim(body));
   return 'true';
 end if;
 select coalesce(jsonb_agg(m order by id),'[]') into recent from (
   select id,sender=me as mine,message,created from cine_match.messages
   where (sender,recipient) in ((me,person),(person,me)) order by id desc limit 50
 ) m;
 if action='read' then return recent; end if;
 if action in ('block','report') then
   insert into cine_match.blocks(actor,target,reason,evidence) values(me,person,case when action='report' then body end,case when action='report' then recent end);
   delete from cine_match.choices where (owner,other) in ((me,person),(person,me));
   return 'true';
 end if;
 raise exception 'unknown action';
end $$;

create function public.cine_night(action text,room uuid default null,films bigint[] default null,choice bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r cine_match.nights%rowtype; tally jsonb; n integer;
begin
 if me is null then raise exception 'unauthorized'; end if;
 if action='create' then
   if films is null or cardinality(films) not between 2 and 6 or (select count(distinct f) from unnest(films) f where f between 1 and 2147483647)<>cardinality(films) then raise exception 'invalid films'; end if;
   perform pg_advisory_xact_lock(hashtextextended(me::text,1));
   delete from cine_match.nights where expires<=now();
   if (select count(*) from cine_match.nights where host=me)>=5 then raise exception 'limit'; end if;
   insert into cine_match.nights(host,options) values(me,films) returning * into r;
   insert into cine_match.ballots(night,player) values(r.id,me);
   return to_jsonb(r.id);
 end if;
 select * into r from cine_match.nights where id=room and expires>now() for update;
 if not found then raise exception 'expired'; end if;
 if action='end' and r.host=me then delete from cine_match.nights where id=room; return 'true'; end if;
 select count(*) into n from cine_match.ballots where night=room;
 if not exists(select from cine_match.ballots where night=room and player=me) then
   if action='read' then return '{}'; end if;
   if action<>'join' or n>=20 then raise exception 'limit'; end if;
   insert into cine_match.ballots(night,player) values(room,me);
   return 'true';
 end if;
 if action='vote' then
   if choice is null or not(choice=any(r.options)) then raise exception 'invalid film'; end if;
   update cine_match.ballots set film=choice where night=room and player=me;
   return 'true';
 end if;
 select jsonb_agg(t order by total desc,film) into tally from (
   select f as film,count(b.player) as total,coalesce(bool_or(b.player=me),false) as mine
   from unnest(r.options) f left join cine_match.ballots b on b.night=room and b.film=f group by f
 ) t;
 return jsonb_build_object('host',r.host=me,'members',n,'options',tally);
end $$;

create or replace function public.cine_count(kind text) returns void language sql security definer set search_path='' as $$
 insert into public.cine_metrics(event) select kind where kind in
 ('visit','like','skip','match','catalogue_error','render_error','runtime_error','community_error','slow_start','fast_start')
 on conflict(day,event) do update set total=public.cine_metrics.total+1;
$$;
revoke all on function public.cine_chat(text,uuid,text),public.cine_night(text,uuid,bigint[],bigint),public.cine_taste(text,uuid,bigint,boolean,uuid,uuid) from public,anon;
grant execute on function public.cine_chat(text,uuid,text),public.cine_night(text,uuid,bigint[],bigint),public.cine_taste(text,uuid,bigint,boolean,uuid,uuid) to authenticated;
