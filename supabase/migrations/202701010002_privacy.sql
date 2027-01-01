create function public.cine_delete_self(confirmation text)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if confirmation is distinct from 'DELETE' or me is null or not exists(
   select 1 from auth.sessions s where s.user_id=me and s.id=(auth.jwt()->>'session_id')::uuid and s.created_at>now()-interval '5 minutes'
 ) then raise exception 'recent sign-in required'; end if;
 delete from auth.users where id=me;
end $$;

create function public.cine_inbox()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x),'[]'::jsonb) from (
 select m.id,p.handle from cine_match.messages m
 join public.cine_people p on p.id=m.sender
 join cine_match.choices a on a.owner=m.sender and a.other=m.recipient and a.interested
 join cine_match.choices b on b.owner=m.recipient and b.other=m.sender and b.interested
 where m.recipient=auth.uid() order by m.id desc limit 10
 ) x;
$$;
revoke all on function public.cine_delete_self(text),public.cine_inbox() from public,anon;
grant execute on function public.cine_delete_self(text),public.cine_inbox() to authenticated;
