begin;
create schema cine_match;
revoke all on schema cine_match from public, anon, authenticated;
create table cine_match.members (id uuid primary key references public.cine_people on delete cascade);
create table cine_match.votes (
  owner uuid references cine_match.members on delete cascade, film bigint check(film>0),
  liked boolean not null, token uuid not null default gen_random_uuid(), previous boolean,
  primary key(owner,film));
create index taste_film on cine_match.votes(film,owner) include(liked);
create table cine_match.choices (
  owner uuid references cine_match.members on delete cascade, other uuid references cine_match.members on delete cascade,
  interested boolean not null, primary key(owner,other), check(owner<>other));
create index taste_other on cine_match.choices(other);
alter table cine_match.members enable row level security;
alter table cine_match.votes enable row level security;
alter table cine_match.choices enable row level security;
revoke all on all tables in schema cine_match from public, anon, authenticated;

create function public.cine_taste(action text, account uuid, movie bigint default null, positive boolean default null, receipt uuid default null, person uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); ticket uuid; prior boolean; output jsonb;
begin
  if me is null or me is distinct from account then raise exception 'unauthorized'; end if;
  if action='join' then
    insert into cine_match.members values(me) on conflict do nothing;
    if found and positive is true then
      insert into cine_match.votes(owner,film,liked) select me,movie_id,true from public."Watchlist" where user_id=me and movie_id>0 on conflict do nothing;
    end if;
    return 'true';
  elsif action='leave' then
    delete from cine_match.members where id=me;
    return 'true';
  end if;
  perform 1 from cine_match.members where id=me for update;
  if not found then return jsonb_build_object('enabled',false); end if;
  if action='vote' then
    insert into cine_match.votes as v(owner,film,liked) values(me,movie,positive)
    on conflict(owner,film) do update set previous=v.liked,liked=excluded.liked,token=excluded.token returning token into ticket;
    return jsonb_build_object('receipt',ticket);
  elsif action='undo' then
    select previous into prior from cine_match.votes where owner=me and film=movie and token=receipt;
    if found then
      if prior is null then delete from cine_match.votes where owner=me and film=movie;
      else update cine_match.votes set liked=prior,previous=null,token=gen_random_uuid() where owner=me and film=movie; end if;
    end if;
    return 'true';
  elsif action='reset_passes' then
    delete from cine_match.choices where owner=me and not interested;
    return 'true';
  elsif action='choose' then
    if positive and not exists (
      select 1 from cine_match.votes a join cine_match.votes b using(film)
      where a.owner=me and b.owner=person
      having count(*)>=3 and count(*) filter(where a.liked and b.liked)>=2 and count(*) filter(where a.liked=b.liked)>=count(*)*0.6
    ) then raise exception 'no longer eligible'; end if;
    insert into cine_match.choices values(me,person,positive) on conflict(owner,other) do update set interested=excluded.interested;
    return 'true';
  elsif action='list' then
    with overlap as (
      select b.owner as peer,count(*) as total,count(*) filter(where a.liked=b.liked) as agree,
        count(*) filter(where a.liked and b.liked) as shared
      from cine_match.votes a join cine_match.votes b using(film) where a.owner=me and b.owner<>me group by b.owner
    ), cards as (
      select p.id,p.handle,p.bio,round(100.0*o.agree/o.total) as score,o.shared,o.total,
        case when mine.interested and theirs.interested then 'matched' when mine.interested then 'sent' else 'suggested' end as stage
      from overlap o join public.cine_people p on p.id=o.peer
      left join cine_match.choices mine on mine.owner=me and mine.other=o.peer
      left join cine_match.choices theirs on theirs.owner=o.peer and theirs.other=me
      where mine.interested is not false and theirs.interested is not false and
        ((mine.interested and theirs.interested) or (o.total>=3 and o.shared>=2 and o.agree>=o.total*0.6))
    ) select jsonb_build_object('enabled',true,'count',(select count(*) from cine_match.votes where owner=me),
      'likes',(select count(*) from cine_match.votes where owner=me and liked),
      'cards',coalesce(jsonb_agg(cards order by score desc,total desc,id),'[]'::jsonb)) into output from cards;
    return output;
  end if;
  raise exception 'unknown action';
end $$;
revoke all on function public.cine_taste(text,uuid,bigint,boolean,uuid,uuid) from public,anon;
grant execute on function public.cine_taste(text,uuid,bigint,boolean,uuid,uuid) to authenticated;
commit;
