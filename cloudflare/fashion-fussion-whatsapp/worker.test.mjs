import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCrmMessage} from './worker.mjs';
const item=(message)=>({message:{id:'test-id',from:'123456789',...message},value:{metadata:{phone_number_id:'sales-id'}},name:'Test'});
test('image without caption retains media reference',()=>{
 const r=buildCrmMessage({},item({type:'image',image:{id:'media-id',mime_type:'image/jpeg'}}));
 assert.equal(r.p_metadata.whatsapp_attachment.media_id,'media-id');
 assert.equal(r.p_metadata.whatsapp_attachment.supported,true);
 assert.ok(r.p_body.includes('image'));
});
test('caption and department routing reach CRM',()=>{
 const r=buildCrmMessage({WHATSAPP_SALES_PHONE_NUMBER_ID:'sales-id'},item({type:'image',image:{id:'media-id',mime_type:'image/png',caption:'Photo'}}));
 assert.equal(r.p_body,'Photo');assert.equal(r.p_metadata.route_department,'sales');
});
test('text and empty messages',()=>{
 assert.equal(buildCrmMessage({},item({type:'text',text:{body:'Hello'}})).p_body,'Hello');
 assert.equal(buildCrmMessage({},item({type:'unknown'})),null);
});
