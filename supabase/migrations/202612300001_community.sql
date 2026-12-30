-- Additive migration. No changes to Watchlist, SavedActors or auth metadata.
begin;

create table public.cine_people (
  id uuid primary key references auth.users on delete cascade default auth.uid(),
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  bio text not null default '' check (length(bio) <= 180)
);
create table public.cine_picks (
  author uuid default auth.uid() references public.cine_people on delete cascade,
  movie_id bigint check(movie_id > 0),
  title text not null check(length(title) between 1 and 300),
  created_at timestamptz not null default now(),
  primary key(author,movie_id)
);
create table public.cine_reviews (
  author uuid default auth.uid() references public.cine_people on delete cascade,
  movie_id bigint check(movie_id > 0),
  title text not null check(length(title) between 1 and 300),
  rating smallint not null check(rating between 1 and 5),
  body text not null default '' check(length(body)<=1200),
  created_at timestamptz not null default now(),
  primary key(author,movie_id)
);
create index cine_reviews_movie on public.cine_reviews(movie_id,created_at desc);

do $$
declare t text;
begin
  foreach t in array array['cine_people','cine_picks','cine_reviews'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to anon, authenticated',t);
    execute format('grant insert,update,delete on public.%I to authenticated',t);
    execute format('create policy published on public.%I for select using (true)',t);
    execute format('create policy personal on public.%I for all to authenticated using (auth.uid()=%I) with check (auth.uid()=%I)',t,case when t='cine_people' then 'id' else 'author' end,case when t='cine_people' then 'id' else 'author' end);
  end loop;
end $$;

create table public.cine_follows (
  follower uuid default auth.uid() references auth.users on delete cascade,
  target uuid references public.cine_people on delete cascade,
  primary key(follower,target), check(follower<>target)
);
create table public.cine_clubs (
  id uuid primary key default gen_random_uuid(),
  name text unique not null check(length(trim(name)) between 3 and 50),
  description text not null check(length(description)<=240),
  author uuid default auth.uid() references public.cine_people on delete set null
);
insert into public.cine_clubs(name,description,author) values
 ('Sci-Fi Seekers','Space operas, time loops and imagined futures.',null),
 ('Desi Cinema','From Marathi indies to Hindi blockbusters.',null),
 ('Horror Hounds','Trade late-night recommendations. Mark spoilers.',null),
 ('Comfort Films','What do you put on after a long day?',null);
create table public.cine_members (
  member uuid default auth.uid() references public.cine_people on delete cascade,
  club uuid references public.cine_clubs on delete cascade,
  primary key(member,club)
);
create table public.cine_posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.cine_people on delete cascade,
  club uuid not null references public.cine_clubs on delete cascade,
  body text not null check(length(trim(body)) between 1 and 800),
  created_at timestamptz not null default now()
);
create index cine_discussion on public.cine_posts(club,created_at desc);
alter table public.cine_follows enable row level security;
alter table public.cine_clubs enable row level security;
alter table public.cine_members enable row level security;
alter table public.cine_posts enable row level security;
revoke all on public.cine_follows, public.cine_clubs, public.cine_members, public.cine_posts from public,anon,authenticated;
grant select,insert,delete on public.cine_follows, public.cine_members, public.cine_posts to authenticated;
grant select on public.cine_clubs to authenticated,anon;
grant insert on public.cine_clubs to authenticated;
create policy follows_private on public.cine_follows for all to authenticated using(follower=auth.uid()) with check(follower=auth.uid());
create policy browse_clubs on public.cine_clubs for select using(true);
create policy create_club on public.cine_clubs for insert to authenticated with check(author=auth.uid());
create policy membership on public.cine_members for all to authenticated using(member=auth.uid()) with check(member=auth.uid());
create policy read_discussion on public.cine_posts for select to authenticated using(exists(select 1 from public.cine_members m where m.club=cine_posts.club and m.member=auth.uid()));
create policy write_discussion on public.cine_posts for insert to authenticated with check(author=auth.uid() and exists(select 1 from public.cine_members m where m.club=cine_posts.club and m.member=auth.uid()));
create policy delete_own on public.cine_posts for delete to authenticated using(author=auth.uid());

-- A room URL is an invitation for one other account. Each person can read only their own votes.
create table public.cine_rooms (
  id uuid primary key default gen_random_uuid(),
  host uuid not null default auth.uid() references auth.users on delete cascade,
  guest uuid references auth.users on delete cascade,
  films bigint[] not null check(cardinality(films) between 1 and 20 and array_ndims(films)=1 and array_position(films,null) is null),
  expires_at timestamptz not null default now()+interval '24 hours'
);
create table public.cine_votes (
  room uuid references public.cine_rooms on delete cascade,
  voter uuid default auth.uid() references auth.users on delete cascade,
  film bigint, liked boolean not null, primary key(room,voter,film)
);
alter table public.cine_rooms enable row level security;
alter table public.cine_votes enable row level security;
revoke all on public.cine_rooms, public.cine_votes from public,anon,authenticated;
grant select, insert(films), delete on public.cine_rooms to authenticated;
grant select, insert(room,film,liked) on public.cine_votes to authenticated;
create policy make_room on public.cine_rooms for insert to authenticated with check(host=auth.uid() and guest is null);
create policy see_room on public.cine_rooms for select to authenticated using(auth.uid() in (host,guest) and expires_at>now());
create policy end_room on public.cine_rooms for delete to authenticated using(auth.uid() in (host,guest));
create policy own_votes on public.cine_votes for select to authenticated using(voter=auth.uid() and exists(select 1 from public.cine_rooms r where r.id=room));
create policy cast_vote on public.cine_votes for insert to authenticated with check(voter=auth.uid() and exists(select 1 from public.cine_rooms r where r.id=room and film=any(r.films)));

create function public.cine_join(invite uuid) returns void language sql security definer set search_path='' as $$
  update public.cine_rooms set guest=auth.uid() where id=invite and guest is null and host<>auth.uid() and expires_at>now();
$$;
create function public.cine_matches(invite uuid) returns setof bigint language sql stable security definer set search_path='' as $$
  select v.film from public.cine_votes v join public.cine_rooms r on r.id=v.room
  where r.id=invite and auth.uid() in (r.host,r.guest) and r.expires_at>now() and v.liked
  group by v.film having count(*)=2;
$$;
revoke all on function public.cine_join(uuid),public.cine_matches(uuid) from public,anon;
grant execute on function public.cine_join(uuid),public.cine_matches(uuid) to authenticated;

-- Only coarse, opt-in daily counters. No identifiers, URLs, movie titles or error text.
create table public.cine_metrics (
  day date default current_date, event text, total bigint not null default 1, primary key(day,event)
);
alter table public.cine_metrics enable row level security;
revoke all on public.cine_metrics from public,anon,authenticated;
create function public.cine_count(kind text) returns void language sql security definer set search_path='' as $$
  insert into public.cine_metrics(event) select kind where kind in
  ('visit','like','skip','match','catalogue_error','render_error','runtime_error','community_error')
  on conflict(day,event) do update set total=public.cine_metrics.total+1;
$$;
revoke all on function public.cine_count(text) from public;
grant execute on function public.cine_count(text) to anon,authenticated;
commit;
