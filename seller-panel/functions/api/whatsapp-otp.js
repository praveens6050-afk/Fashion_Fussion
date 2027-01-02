function json(status,body,origin){
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  if(origin){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Credentials']='true';headers['Access-Control-Allow-Headers']='Content-Type, Authorization';headers['Access-Control-Allow-Methods']='POST, OPTIONS'}
  return new Response(JSON.stringify(body),{status,headers});
}
function clean(v){return String(v||'').trim()}
function allowedOrigin(origin){return ['https://fashionfussion.in','https://www.fashionfussion.in','https://seller.fashionfussion.in'].includes(clean(origin))?clean(origin):''}
function normalizePhone(value){const raw=clean(value);if(!raw)return'';const digits=raw.replace(/\D/g,'');if(/^\d{10}$/.test(digits))return'+91'+digits;if(/^91\d{10}$/.test(digits))return'+'+digits;if(raw.startsWith('+')&&/^\d{8,15}$/.test(digits))return'+'+digits;return''}
function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)}
function validAudience(v){return ['customer','retailer','seller','customer_recovery'].includes(v)}
function phoneAuthEmail(phone){return 'wa.'+String(phone||'').replace(/\D/g,'')+'@accounts.fashionfussion.invalid'}
function hex(bytes){return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
async function sha256(value){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))}
async function hmac(secret,value){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)))}
function serverKey(env){return clean(env.SUPABASE_SERVICE_ROLE_KEY||env.SUPABASE_SECRET_KEY)}
function requireConfig(env){const missing=[];for(const k of ['SUPABASE_URL','WHATSAPP_ACCESS_TOKEN','WHATSAPP_PHONE_NUMBER_ID','WHATSAPP_OTP_SECRET'])if(!clean(env[k]))missing.push(k);if(missing.length)throw Object.assign(new Error('WhatsApp OTP server configuration is incomplete'),{status:503,details:missing});if(!/^[0-9]{13,25}$/.test(clean(env.WHATSAPP_PHONE_NUMBER_ID)))throw Object.assign(new Error('WHATSAPP_PHONE_NUMBER_ID must be the numeric Phone Number ID from Meta WhatsApp Manager, not a WhatsApp mobile number.'),{status:503})}
async function rest(env,path,options={}){const key=serverKey(env);if(!key||!clean(env.SUPABASE_URL))throw Object.assign(new Error('Database configuration is missing'),{status:503});const r=await fetch(clean(env.SUPABASE_URL).replace(/\/$/,'')+'/rest/v1/'+path,{...options,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',...(options.headers||{})}});const text=await r.text();let data=null;try{data=text?JSON.parse(text):null}catch{data=text}if(!r.ok)throw Object.assign(new Error(data?.message||data?.error||'Database request failed'),{status:r.status});return data}
function ipFrom(request){return clean(request.headers.get('CF-Connecting-IP')||request.headers.get('X-Forwarded-For')?.split(',')[0])}
async function authUser(request,env){const auth=clean(request.headers.get('Authorization'));if(!auth.startsWith('Bearer '))throw Object.assign(new Error('Authentication required'),{status:401});const key=serverKey(env);const r=await fetch(clean(env.SUPABASE_URL).replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:key,Authorization:auth}});const d=await r.json().catch(()=>({}));if(!r.ok||!d?.id)throw Object.assign(new Error('Session expired'),{status:401});return d}
async function sendTemplate(env,phone,otp){const version=clean(env.WHATSAPP_API_VERSION||'v26.0');const template=clean(env.WHATSAPP_OTP_TEMPLATE||'fashion_fussion_otp');const language=clean(env.WHATSAPP_OTP_LANGUAGE||'en');const body={messaging_product:'whatsapp',to:phone.replace(/^\+/,''),type:'template',template:{name:template,language:{code:language},components:[{type:'body',parameters:[{type:'text',text:otp}]},{type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:otp}]}]}};const r=await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(clean(env.WHATSAPP_PHONE_NUMBER_ID))}/messages`,{method:'POST',headers:{Authorization:'Bearer '+clean(env.WHATSAPP_ACCESS_TOKEN),'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d?.error?.message||'WhatsApp could not send the OTP'),{status:502});return d}
async function enforceRateLimit(env,phone,email,ipHash){const since=new Date(Date.now()-15*60*1000).toISOString();const encodedPhone=encodeURIComponent(phone),encodedEmail=encodeURIComponent(email);const phoneRows=await rest(env,`phone_otp_challenges?phone_e164=eq.${encodedPhone}&created_at=gte.${encodeURIComponent(since)}&select=id,last_sent_at&order=created_at.desc&limit=6`);if(phoneRows?.[0]){const last=new Date(phoneRows[0].last_sent_at).getTime();if(Number.isFinite(last)&&Date.now()-last<60000)throw Object.assign(new Error('Please wait 60 seconds before requesting another code.'),{status:429})}if((phoneRows||[]).length>=5)throw Object.assign(new Error('Too many OTP requests for this mobile number. Try again later.'),{status:429});if(email){const emailRows=await rest(env,`phone_otp_challenges?email=eq.${encodedEmail}&created_at=gte.${encodeURIComponent(since)}&select=id&limit=6`);if((emailRows||[]).length>=5)throw Object.assign(new Error('Too many OTP requests for this email. Try again later.'),{status:429});}if(ipHash){const ipRows=await rest(env,`phone_otp_challenges?request_ip_hash=eq.${encodeURIComponent(ipHash)}&created_at=gte.${encodeURIComponent(since)}&select=id&limit=11`);if((ipRows||[]).length>=10)throw Object.assign(new Error('Too many OTP requests. Try again later.'),{status:429})}}
async function sendOtp(request,env,body){requireConfig(env);const phone=normalizePhone(body.phone),email=clean(body.email).toLowerCase(),audience=clean(body.audience).toLowerCase();if(!phone)throw Object.assign(new Error('Enter a valid mobile number.'),{status:400});if(!validAudience(audience))throw Object.assign(new Error('Invalid account type.'),{status:400});if(email&&!validEmail(email))throw Object.assign(new Error('Enter a valid email address.'),{status:400});if(!email&&audience==='seller')throw Object.assign(new Error('Email is required for seller signup.'),{status:400});const ip=ipFrom(request),ipHash=ip?await sha256(ip):null;await enforceRateLimit(env,phone,email,ipHash);let accountUserId=null;if(audience==='customer_recovery'){const phoneSuffix=phone.replace(/\D/g,'').slice(-10);const matches=await rest(env,`profiles?phone=like.*${encodeURIComponent(phoneSuffix)}&phone_verified_at=not.is.null&select=id&limit=1`);accountUserId=matches?.[0]?.id||null}const otp=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');const otpHash=await hmac(clean(env.WHATSAPP_OTP_SECRET),otp);const expiresAt=new Date(Date.now()+5*60*1000).toISOString();const rows=await rest(env,'phone_otp_challenges',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({phone_e164:phone,email:email||null,audience,account_user_id:accountUserId,otp_hash:otpHash,request_ip_hash:ipHash,expires_at:expiresAt,last_sent_at:new Date().toISOString()})});const challenge=rows?.[0];if(!challenge?.id)throw Object.assign(new Error('Could not create OTP challenge'),{status:500});try{await sendTemplate(env,phone,otp)}catch(error){await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(challenge.id)}`,{method:'DELETE'}).catch(()=>{});throw error}return{ok:true,challenge_id:challenge.id,expires_in:300,resend_after:60,phone_hint:'••••••'+phone.slice(-4)}}
async function createPhoneAccount(env,body){
  requireConfig(env);
  const challengeId=clean(body.challenge_id),password=String(body.password||''),fullName=clean(body.full_name),email=clean(body.email).toLowerCase();
  if(!/^[0-9a-f-]{36}$/i.test(challengeId))throw Object.assign(new Error('Verify your mobile number first.'),{status:400});
  if(password.length<10||password.length>128)throw Object.assign(new Error('Password must be at least 10 characters.'),{status:400});
  if(fullName.length<2||fullName.length>100)throw Object.assign(new Error('Enter your full name.'),{status:400});
  if(email&&!validEmail(email))throw Object.assign(new Error('Enter a valid email address or leave it blank.'),{status:400});
  const rows=await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(challengeId)}&audience=eq.customer&select=id,phone_e164,email,verified_at,consumed_at,created_at&limit=1`);
  const challenge=rows?.[0];
  if(!challenge||challenge.consumed_at||!challenge.verified_at||Date.now()-new Date(challenge.verified_at).getTime()>24*60*60*1000)
    throw Object.assign(new Error('Your WhatsApp verification expired. Request and verify a new code.'),{status:409});
  if(challenge.email&&email!==String(challenge.email).toLowerCase())
    throw Object.assign(new Error('Email changed after mobile verification. Verify the mobile again or use the same email.'),{status:409});
  const phoneSuffix=challenge.phone_e164.replace(/\D/g,'').slice(-10);
  const existingProfiles=await rest(env,`profiles?phone=like.*${encodeURIComponent(phoneSuffix)}&select=id&limit=1`);
  if(existingProfiles?.length)throw Object.assign(new Error('An account with this verified mobile number already exists. Sign in or reset its password.'),{status:409});
  const key=serverKey(env),userMetadata={account_type:'customer',full_name:fullName,phone:challenge.phone_e164,contact_email:email||null,whatsapp_signup_challenge_id:challengeId};
  if(body.whatsapp_order_updates_opt_in===true){userMetadata.whatsapp_order_updates_opt_in=true;userMetadata.whatsapp_order_updates_consent_version='signup_order_updates_v1'}
  const payload={email:phoneAuthEmail(challenge.phone_e164),email_confirm:true,password,user_metadata:userMetadata};
  const response=await fetch(clean(env.SUPABASE_URL).replace(/\/$/,'')+'/auth/v1/admin/users',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const created=await response.json().catch(()=>({}));
  if(!response.ok){const raw=clean(created.msg||created.message||created.error_description||created.error?.message);if(response.status===422&&/already|registered|exists/i.test(raw))throw Object.assign(new Error('An account with this mobile number or email already exists. Sign in instead.'),{status:409});throw Object.assign(new Error(response.status>=500?'Account creation is temporarily unavailable. Please try again.':'Account could not be created. Check your details and try again.'),{status:response.status||500})}
  const user=created.user||created;
  if(!user.id)throw Object.assign(new Error('Account could not be created.'),{status:502});
  const finalized=await rest(env,'rpc/finalize_whatsapp_signup_order_updates',{method:'POST',body:JSON.stringify({p_user_id:user.id,p_challenge_id:challengeId,p_audience:'customer'})});
  if(finalized?.ok!==true||finalized?.verified!==true)throw Object.assign(new Error('Account created, but mobile verification could not be linked. Sign in with your mobile number and password to finish.'),{status:502});
  return{ok:true,phone_hint:'••••••'+challenge.phone_e164.slice(-4)};
}
async function resetPassword(env,body){requireConfig(env);const challengeId=clean(body.challenge_id),password=String(body.password||'');if(!/^[0-9a-f-]{36}$/i.test(challengeId)||password.length<10||password.length>128)throw Object.assign(new Error('Enter a valid verification and a password of at least 10 characters.'),{status:400});const rows=await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(challengeId)}&audience=eq.customer_recovery&select=id,phone_e164,account_user_id,verified_at,consumed_at&limit=1`);const challenge=rows?.[0];if(!challenge||challenge.consumed_at||!challenge.verified_at||Date.now()-new Date(challenge.verified_at).getTime()>15*60*1000||!challenge.account_user_id)throw Object.assign(new Error('This WhatsApp verification is invalid or expired. Request a new code.'),{status:409});const key=serverKey(env),base=clean(env.SUPABASE_URL).replace(/\/$/,'');const lookup=await fetch(base+'/auth/v1/admin/users/'+encodeURIComponent(challenge.account_user_id),{headers:{apikey:key,Authorization:'Bearer '+key}});const account=await lookup.json().catch(()=>({}));const user=account.user||account,meta=user.user_metadata||user.raw_user_meta_data||{};if(!lookup.ok||meta.account_type!=='customer'||normalizePhone(meta.phone)!==challenge.phone_e164)throw Object.assign(new Error('This WhatsApp verification is invalid or expired. Request a new code.'),{status:409});const claimed=await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(challengeId)}&consumed_at=is.null&verified_at=not.is.null`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({consumed_at:new Date().toISOString()})});if(!claimed?.[0])throw Object.assign(new Error('This WhatsApp verification was already used. Request a new code.'),{status:409});const updated=await fetch(base+'/auth/v1/admin/users/'+encodeURIComponent(user.id),{method:'PUT',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({password})});if(!updated.ok)throw Object.assign(new Error('Password could not be updated. Request a new WhatsApp code and try again.'),{status:502});return{ok:true}}
async function verifyOtp(env,body){requireConfig(env);const id=clean(body.challenge_id),otp=clean(body.otp).replace(/\D/g,'');if(!id||!/^[0-9]{6}$/.test(otp))throw Object.assign(new Error('Enter the 6-digit OTP.'),{status:400});const rows=await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(id)}&select=id,phone_e164,email,audience,otp_hash,attempt_count,expires_at,verified_at,consumed_at&limit=1`);const row=rows?.[0];if(!row)throw Object.assign(new Error('OTP request was not found.'),{status:404});if(row.consumed_at)throw Object.assign(new Error('This OTP has already been used.'),{status:409});if(row.verified_at)return{ok:true,verified:true,phone_hint:'••••••'+String(row.phone_e164).slice(-4)};if(new Date(row.expires_at).getTime()<Date.now())throw Object.assign(new Error('OTP expired. Request a new code.'),{status:410});if(Number(row.attempt_count)>=5)throw Object.assign(new Error('Too many incorrect attempts. Request a new code.'),{status:429});const candidate=await hmac(clean(env.WHATSAPP_OTP_SECRET),otp);if(candidate!==row.otp_hash){await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({attempt_count:Number(row.attempt_count||0)+1})});throw Object.assign(new Error('Incorrect OTP.'),{status:400})}await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({verified_at:new Date().toISOString()})});return{ok:true,verified:true,phone_hint:'••••••'+String(row.phone_e164).slice(-4)}}
async function finalize(request,env,body){
  requireConfig(env);
  const user=await authUser(request,env);
  const email=clean(user.email).toLowerCase();
  const audience=clean(body.audience).toLowerCase();
  if(!email||!validAudience(audience))throw Object.assign(new Error('Verified account email and account type are required.'),{status:400});
  const isCustomerOrRetailer=audience==='customer'||audience==='retailer';
  // Prefer the explicit request value, but recover from signup metadata when older clients omit it.
  // The DB RPC still validates ownership, email, audience, verification and one-time consumption.
  const requestedChallenge=clean(body.challenge_id||user.user_metadata?.whatsapp_signup_challenge_id);
  // A verified WhatsApp challenge must belong to THIS signup's authenticated user.
  // Email alone is insufficient: another person could verify their own phone using someone else's email.
  if(isCustomerOrRetailer){
    const signupChallenge=clean(user.user_metadata?.whatsapp_signup_challenge_id);
    const rawSignupAudience=clean(user.user_metadata?.account_type).toLowerCase();
    // Older signup builds stored business/seller while the current API contract uses retailer.
    const signupAudience=['retailer','business','seller'].includes(rawSignupAudience)?'retailer':rawSignupAudience;
    if(!/^[0-9a-f-]{36}$/i.test(requestedChallenge)||!signupChallenge||signupChallenge!==requestedChallenge||signupAudience!==audience){
      throw Object.assign(new Error('Account-linked WhatsApp verification is missing. Complete verification during signup.'),{status:409});
    }
  }
  // Only the authenticated, owner-bound signup challenge can finalize
  // customer/retailer phone verification and optional future-order opt-in.
  // This DB RPC consumes the challenge and saves verified consent atomically.
  if(isCustomerOrRetailer){
    if(!/^[0-9a-f-]{36}$/i.test(requestedChallenge)){
      throw Object.assign(new Error('Signup WhatsApp challenge is required'),{status:409});
    }
    const finalized=await rest(env,'rpc/finalize_whatsapp_signup_order_updates',{
      method:'POST',
      body:JSON.stringify({
        p_user_id:user.id,p_challenge_id:requestedChallenge,p_audience:audience
      })
    });
    if(finalized?.ok!==true || finalized?.verified!==true)
      throw Object.assign(new Error('Signup phone verification was not completed'),{status:409});
    return finalized;
  }
  const since=new Date(Date.now()-24*60*60*1000).toISOString();
  const filter=`phone_otp_challenges?email=eq.${encodeURIComponent(email)}&audience=eq.${encodeURIComponent(audience)}&verified_at=not.is.null&consumed_at=is.null&verified_at=gte.${encodeURIComponent(since)}&select=id,phone_e164,verified_at&order=verified_at.desc&limit=1`;
  const scopedFilter=isCustomerOrRetailer
    ? `phone_otp_challenges?id=eq.${encodeURIComponent(requestedChallenge)}&email=eq.${encodeURIComponent(email)}&audience=eq.${encodeURIComponent(audience)}&verified_at=not.is.null&consumed_at=is.null&verified_at=gte.${encodeURIComponent(since)}&select=id,phone_e164,verified_at&limit=1`
    : filter;
  const rows=await rest(env,scopedFilter);
  const row=rows?.[0];
  if(!row)throw Object.assign(new Error('No recent WhatsApp verification was found for this account. Verify your mobile number again.'),{status:409});
  const now=new Date().toISOString();
  if(audience==='seller'){
    await rest(env,`seller_profiles?user_id=eq.${encodeURIComponent(user.id)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({phone:String(row.phone_e164).replace(/^\+91/,''),phone_verified_at:now,phone_verification_method:'whatsapp',updated_at:now})});
  }else{
    await rest(env,`profiles?id=eq.${encodeURIComponent(user.id)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({phone:String(row.phone_e164).replace(/^\+91/,''),phone_verified_at:now,phone_verification_method:'whatsapp',updated_at:now})});
  }
  await rest(env,`phone_otp_challenges?id=eq.${encodeURIComponent(row.id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({consumed_at:now})});
  return{ok:true,verified:true,phone:String(row.phone_e164)};
}
export async function onRequest(context){const{request,env}=context;const origin=allowedOrigin(request.headers.get('Origin'));if(request.headers.get('Origin')&&!origin)return json(403,{error:'Origin not allowed'});if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin||'https://fashionfussion.in','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'86400','Vary':'Origin'}});if(request.method!=='POST')return json(405,{error:'Method not allowed'},origin);try{const body=await request.json().catch(()=>({}));const action=clean(body.action).toLowerCase();let result;if(action==='send')result=await sendOtp(request,env,body);else if(action==='verify')result=await verifyOtp(env,body);else if(action==='signup')result=await createPhoneAccount(env,body);else if(action==='reset-password')result=await resetPassword(env,body);else if(action==='finalize')result=await finalize(request,env,body);else throw Object.assign(new Error('Unsupported action'),{status:400});return json(200,result,origin)}catch(error){console.error('[WhatsApp OTP]',error);return json(error.status||500,{error:error.message||'WhatsApp OTP request failed'},origin)}}
