\ir ../supabase/migrations/202612310001_taste_matching.sql
\ir ../supabase/migrations/202701010001_social.sql
begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); rid uuid; f integer; j jsonb;
begin
 insert into auth.users(id) values(a),(b),(c);
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into public.cine_people(id,handle) values(a,'a'||left(replace(a::text,'-',''),12)),(b,'b'||left(replace(b::text,'-',''),12));
 perform public.cine_taste('join',a);
 rid:=(public.cine_night('create',films=>array[12,34]::bigint[])#>>'{}')::uuid;
 perform public.cine_night('vote',rid,choice=>12);
 for f in 1..3 loop perform public.cine_taste('vote',a,f,true); end loop;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.cine_taste('join',b);
 for f in 1..3 loop perform public.cine_taste('vote',b,f,true); end loop;
 perform public.cine_taste('choose',b,positive=>true,person=>a);
 begin perform public.cine_chat('read',a); raise exception 'unexpected access'; exception when others then if sqlerrm<>'mutual' then raise; end if; end;
 assert public.cine_night('read',rid)='{}'::jsonb;
 perform public.cine_night('join',rid);
 perform public.cine_night('vote',rid,choice=>34);
 perform public.cine_night('vote',rid,choice=>12);
 assert public.cine_night('read',rid)#>>'{options,0,total}'='2';
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.cine_taste('choose',a,positive=>true,person=>b);
 perform public.cine_chat('send',b,'test');
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.cine_chat('read',a)#>>'{0,message}'='test';
 perform public.cine_chat('report',a,'test');
 perform public.cine_taste('reset_passes',b);
 j:=public.cine_taste('list',b);
 assert not exists(select from jsonb_array_elements(j->'cards') card where card->>'id'=a::text);
 begin perform public.cine_chat('read',a); raise exception 'unexpected access'; exception when others then if sqlerrm<>'mutual' then raise; end if; end;
 assert not has_function_privilege('anon','public.cine_chat(text,uuid,text)','execute');
 assert not has_table_privilege('authenticated','cine_match.messages','select');
end $$;
rollback;
