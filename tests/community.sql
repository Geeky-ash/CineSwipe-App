-- Only run against the disposable PostgreSQL service in CI.
\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select current_setting('request.jwt.claim.sub',true)::uuid;
$$;
grant usage on schema auth to authenticated,anon;
\ir ../supabase_schema.sql
\ir ../supabase/migrations/202612300001_community.sql

\ir ../supabase/migrations/202612300002_film_clubs.sql
\ir ../supabase/migrations/202612310001_movie_scores.sql
begin;
insert into auth.users values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into public."Watchlist"(user_id,movie_id,title) values(auth.uid(),1,'Private') on conflict(user_id,movie_id) do nothing;
insert into cine_people(handle) values('player_one');
do $$
begin
  assert (select votes=0 and average_score is null from cine_movie_score(123));
  insert into cine_reviews(movie_id,title,rating,score10,body) values(123,'Test',5,9,'First');
  update cine_reviews set rating=4,score10=7 where movie_id=123;
  assert (select votes=1 and average_score=7 from cine_movie_score(123));
  begin
    update cine_reviews set score10=11 where movie_id=123;
    raise exception 'Invalid vote accepted';
  exception when check_violation then null;
  end;
end $$;
select cine_create_club('Weekend Cinema','Weekend picks') as new_club \gset
do $$ begin
  assert (select count(*) from cine_members)=1;
  begin
    perform cine_create_club('  weekend   cinema ', 'duplicate');
    raise exception 'duplicate accepted';
  exception when unique_violation then null;
  end;
end $$;
insert into cine_picks(movie_id,title) values(2,'Public');
insert into cine_members(club) select id from cine_clubs where name='Desi Cinema';
insert into cine_posts(club,body) select club,'Members only' from cine_members where club=:'new_club';
insert into cine_rooms(films) values(array[1,2]) returning id as room \gset
insert into cine_votes(room,film,liked) values(:'room',1,true),(:'room',2,false);

set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
  assert (select count(*) from "Watchlist")=0;
  assert (select count(*) from cine_picks)=1;
  assert (select count(*) from cine_posts)=0;
  assert (select count(*) from cine_rooms)=0;
end $$;
insert into cine_people(handle) values('player_two');
insert into cine_reviews(movie_id,title,rating) values(123,'Test',5);
do $$ begin
  assert (select votes=2 and average_score=8.5 from cine_movie_score(123));
end $$;
insert into cine_members(club) values(:'new_club');
do $$ begin
  assert (select count(*) from cine_posts)=1;
  assert exists(select 1 from cine_club_sizes() where members=2);
  update cine_posts set body='Unauthorized';
  assert not found;
  insert into cine_reports(post) select id from cine_posts;
  delete from cine_members where member=auth.uid();
  assert (select count(*) from cine_posts)=0;
end $$;
select cine_join(:'room');
insert into cine_votes(room,film,liked) values(:'room',1,true),(:'room',2,true);
do $$ begin
  assert (select count(*) from cine_votes)=2;
  assert (select array_agg(f) from cine_matches((select id from cine_rooms)) f)=array[1]::bigint[];
end $$;

set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select cine_join(:'room');
do $$ begin
  assert (select count(*) from cine_rooms)=0;
  assert (select count(*) from cine_votes)=0;
  assert not has_table_privilege('anon','public."Watchlist"','select');
  assert not has_table_privilege('anon','public.cine_posts','select');
end $$;
rollback;
\ir social.sql
