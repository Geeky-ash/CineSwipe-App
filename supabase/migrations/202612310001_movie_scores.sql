begin;
set local lock_timeout='3s';
alter table public.cine_reviews add column score10 smallint check(score10 between 1 and 10 and rating=(score10+1)/2);
create function public.cine_movie_score(film bigint)
returns table(average_score numeric,votes bigint)
language sql stable security invoker set search_path='' as $$
  select round(avg(coalesce(score10,rating*2)),1),count(*)
  from public.cine_reviews where movie_id=film;
$$;
revoke all on function public.cine_movie_score(bigint) from public;
grant execute on function public.cine_movie_score(bigint) to anon,authenticated;
commit;
