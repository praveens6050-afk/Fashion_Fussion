BEGIN;
SELECT plan(8);
CREATE TEMP TABLE wa_test_ids (label text primary key, id bigint);
INSERT INTO wa_test_ids VALUES ('first',public.crm_ingest_inbound_message(
 'whatsapp','test-wa-'||gen_random_uuid(),'15550001000',null,'Test',null,'WhatsApp message','Hello','15550001000',
 jsonb_build_object('business_phone_number_id','111111111','route_department','sales','meta_timestamp',extract(epoch from now()-interval '2 hours')::bigint::text)));
SELECT is((select department from public.crm_inbox_conversations where id=(select id from wa_test_ids where label='first')),'sales','routes configured sales number');
INSERT INTO wa_test_ids VALUES ('other',public.crm_ingest_inbound_message(
 'whatsapp','test-wa-'||gen_random_uuid(),'15550001000',null,'Test',null,'WhatsApp message','Hello','15550001000',
 jsonb_build_object('business_phone_number_id','222222222','route_department','marketing','meta_timestamp',extract(epoch from now()-interval '1 hour')::bigint::text)));
SELECT isnt((select id from wa_test_ids where label='first'),(select id from wa_test_ids where label='other'),'separates business numbers');
SELECT is((select department from public.crm_inbox_conversations where id=(select id from wa_test_ids where label='other')),'marketing','routes marketing number');
INSERT INTO wa_test_ids VALUES ('continued',public.crm_ingest_inbound_message(
 'whatsapp','test-wa-'||gen_random_uuid(),'15550001000',null,'Test',null,'WhatsApp message','Later','15550001000',
 jsonb_build_object('business_phone_number_id','111111111','route_department','sales','meta_timestamp',extract(epoch from now()-interval '30 minutes')::bigint::text)));
SELECT is((select id from wa_test_ids where label='first'),(select id from wa_test_ids where label='continued'),'continues same business thread');
CREATE TEMP TABLE wa_before AS SELECT last_inbound_at FROM public.crm_inbox_conversations WHERE id=(select id from wa_test_ids where label='first');
DO $test$ BEGIN PERFORM public.crm_ingest_inbound_message('whatsapp','test-wa-'||gen_random_uuid(),'15550001000',null,'Test',null,'WhatsApp message','Older','15550001000',
 jsonb_build_object('business_phone_number_id','111111111','route_department','sales','meta_timestamp',extract(epoch from now()-interval '3 hours')::bigint::text)); END $test$;
SELECT is((select last_inbound_at from public.crm_inbox_conversations where id=(select id from wa_test_ids where label='first')),(select last_inbound_at from wa_before),'older events do not reopen service window');
SELECT ok((select last_inbound_at < now()-interval '20 minutes' from public.crm_inbox_conversations where id=(select id from wa_test_ids where label='first')),'uses provider event time');
SELECT throws_ok($$select public.crm_ingest_inbound_message('whatsapp','test-wa-'||gen_random_uuid(),'15550001000',null,'Test',null,'WhatsApp message','Invalid','15550001000', '{"meta_timestamp":"bad"}'::jsonb)$$,'22023','Invalid WhatsApp timestamp','rejects malformed timestamps');
SELECT ok(not has_function_privilege('authenticated','public.crm_ingest_inbound_message(text,text,text,text,text,text,text,text,text,jsonb)','execute'),'authenticated users cannot invoke ingestion');
SELECT * FROM finish();
ROLLBACK;
