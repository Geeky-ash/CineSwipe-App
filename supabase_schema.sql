-- Apply in the Supabase SQL editor. Existing guest rows remain private.
begin;

create table if not exists public."Watchlist" (
  id uuid primary key default gen_random_uuid(),
  movie_id bigint not null,
  title text not null,
  poster_path text,
  created_at timestamptz default now()
);
alter table public."Watchlist" add column if not exists user_id uuid references auth.users(id) on delete cascade;

create table if not exists public."SavedActors" (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id bigint not null,
  name text not null,
  profile_path text,
  created_at timestamptz default now()
);

-- Full unique indexes allow PostgREST to infer the upsert conflict target.
create unique index if not exists watchlist_owner_movie_idx
  on public."Watchlist" (user_id, movie_id);
alter table public."Watchlist" enable row level security;
revoke all on public."Watchlist" from anon, public;
grant select, insert, update, delete on public."Watchlist" to authenticated;
drop policy if exists owner_access on public."Watchlist";
create policy owner_access on public."Watchlist" for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists owner_boundary on public."Watchlist";
create policy owner_boundary on public."Watchlist" as restrictive for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Full unique indexes allow PostgREST to infer the upsert conflict target.
create unique index if not exists savedactors_owner_actor_idx
  on public."SavedActors" (user_id, actor_id);
alter table public."SavedActors" enable row level security;
revoke all on public."SavedActors" from anon, public;
grant select, insert, update, delete on public."SavedActors" to authenticated;
drop policy if exists owner_access on public."SavedActors";
create policy owner_access on public."SavedActors" for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists owner_boundary on public."SavedActors";
create policy owner_boundary on public."SavedActors" as restrictive for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
