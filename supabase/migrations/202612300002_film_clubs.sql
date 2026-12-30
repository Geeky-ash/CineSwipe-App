begin;
set local lock_timeout='3s';
create unique index cine_club_name_key on public.cine_clubs(lower(trim(name)));
create index cine_members_club on public.cine_members(club);
create index cine_posts_activity on public.cine_posts(author,created_at desc);
create index cine_clubs_author on public.cine_clubs(author);

create function public.cine_create_club(title text,about text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare cid uuid;
begin
  insert into public.cine_clubs(name,description) values(trim(title),trim(about)) returning id into cid;
  insert into public.cine_members(club) values(cid);
  return cid;
end $$;
revoke all on function public.cine_create_club(text,text) from public,anon;
grant execute on function public.cine_create_club(text,text) to authenticated;

-- Only expose aggregate counts. The membership list stays private.
create function public.cine_club_sizes() returns table(club uuid,members bigint)
language sql stable security definer set search_path='' as $$
  select m.club,count(*) from public.cine_members m group by m.club;
$$;
revoke all on function public.cine_club_sizes() from public;
grant execute on function public.cine_club_sizes() to anon,authenticated;

create function public.cine_guard_content() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name),hashtext(new.author::text));
  if tg_table_name='cine_posts' then
    if new.body !~ '[^[:space:]]' then raise check_violation; end if;
    if tg_op='INSERT' then
      new.created_at:=now();
      if (select count(*) from public.cine_posts where author=new.author and created_at>now()-interval '1 minute')>=8
        then raise exception 'post_limit'; end if;
    end if;
  else
    if new.description !~ '[^[:space:]]' or length(trim(regexp_replace(new.name,'[[:space:]]+',' ','g')))<3
      then raise check_violation; end if;
    new.name:=trim(regexp_replace(new.name,'[[:space:]]+',' ','g'));
    if (select count(*) from public.cine_clubs where author=new.author)>=10 then raise exception 'club_limit'; end if;
  end if;
  return new;
end $$;
revoke all on function public.cine_guard_content() from public,anon,authenticated;
create trigger cine_post_guard before insert or update on public.cine_posts for each row execute function public.cine_guard_content();
create trigger cine_club_guard before insert on public.cine_clubs for each row execute function public.cine_guard_content();
grant update(body) on public.cine_posts to authenticated;
create policy edit_own_post on public.cine_posts for update to authenticated
  using(author=auth.uid() and exists(select 1 from public.cine_members m where m.club=cine_posts.club and m.member=auth.uid()))
  with check(author=auth.uid());
create policy club_moderator on public.cine_posts for delete to authenticated
  using(exists(select 1 from public.cine_clubs c where c.id=cine_posts.club and c.author=auth.uid()));

create table public.cine_reports(
  post uuid references public.cine_posts on delete cascade,
  reporter uuid default auth.uid() references auth.users on delete cascade,
  created_at timestamptz default now(),primary key(post,reporter)
);
alter table public.cine_reports enable row level security;
revoke all on public.cine_reports from public,anon,authenticated;
grant insert(post) on public.cine_reports to authenticated;
create policy report_visible on public.cine_reports for insert to authenticated
  with check(reporter=auth.uid() and exists(select 1 from public.cine_posts p where p.id=post and p.author<>auth.uid()));
commit;
