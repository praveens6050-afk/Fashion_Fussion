-- Storefront studio access and publication contracts.
begin;
select plan(12);
select ok((select relrowsecurity from pg_class where oid='public.storefront_advertisements'::regclass), 'Advertisement RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.storefront_feedback'::regclass), 'Feedback RLS enabled');
select ok(has_table_privilege('anon','public.storefront_advertisements','SELECT'), 'Guests can read published advertisements');
select ok(not has_table_privilege('anon','public.storefront_advertisements','INSERT'), 'Guests cannot create advertisements');
select ok(not has_table_privilege('anon','public.storefront_feedback','SELECT'), 'Guests cannot read feedback');
select ok(not has_column_privilege('authenticated','public.storefront_feedback','user_id','INSERT'), 'Customers cannot choose feedback owner');
select ok(not has_column_privilege('authenticated','public.storefront_feedback','status','INSERT'), 'Customers cannot set initial review status');
select ok(has_column_privilege('authenticated','public.storefront_feedback','rating','INSERT'), 'Signed-in customers can submit ratings');
insert into public.storefront_advertisements(title,target_path,is_active,starts_at,ends_at) values
 ('Studio test published','search.html',true,null,null),
 ('Studio test draft','search.html',false,null,null),
 ('Studio test scheduled','search.html',true,now()+interval '1 day',null),
 ('Studio test expired','search.html',true,null,now()-interval '1 day');
set local role anon;
do $$ begin
  perform set_config('studio.test_count',(select count(*)::text from public.storefront_advertisements where title like 'Studio test %'),true);
  perform set_config('studio.test_published',(select count(*)::text from public.storefront_advertisements where title='Studio test published'),true);
end $$;
reset role;
select is(current_setting('studio.test_count')::bigint,1::bigint,'Guests see only currently published advertisements');
select is(current_setting('studio.test_published')::bigint,1::bigint,'Published advertisement is visible');
select throws_ok($$insert into public.storefront_advertisements(title,target_path) values ('Invalid link','javascript:alert(1)')$$,'23514',null,'Unsafe destinations are rejected');
select throws_ok($$insert into public.storefront_advertisements(title,target_path,starts_at,ends_at) values ('Invalid schedule','search.html',now(),now()-interval '1 day')$$,'23514',null,'Invalid schedules are rejected');
select * from finish();
rollback;
