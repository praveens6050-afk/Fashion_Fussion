const UPSTREAM='https://seller.fashionfussion.in/api/whatsapp-otp';
const ALLOWED_ORIGINS=new Set(['https://fashionfussion.in','https://www.fashionfussion.in']);
function json(status,body){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
function providerError(payload,status){
  const preferred=['error_user_msg','message','error_description','detail','details','description','error_user_title','title'];
  const queue=[{value:payload,depth:0}],seen=new Set();
  let message='';
  while(queue.length&&!message){
    const{value,depth}=queue.shift();
    if(!value||typeof value!=='object'||seen.has(value)||depth>4)continue;
    seen.add(value);
    for(const key of preferred){
      const candidate=value[key];
      if(typeof candidate==='string'&&candidate.trim()){
        message=candidate.trim().slice(0,400);
        break;
      }
    }
    if(message)break;
    for(const key of ['error','errors','error_data','data','details','cause']){
      const child=value[key];
      if(Array.isArray(child))queue.push(...child.slice(0,5).map(item=>({value:item,depth:depth+1})));
      else if(child&&typeof child==='object')queue.push({value:child,depth:depth+1});
    }
  }
  const rootError=payload?.error&&typeof payload.error==='object'?payload.error:{};
  const code=rootError.code||rootError.error_subcode||payload?.code||'';
  const trace=rootError.fbtrace_id||payload?.fbtrace_id||'';
  const metadata=[code?'provider code '+String(code).slice(0,40):'',trace?'reference '+String(trace).slice(0,80):''].filter(Boolean).join(', ');
  return (message||'WhatsApp provider returned HTTP '+status+' without a readable error message.')+(metadata?' ('+metadata+')':'');
}
export async function onRequest({request}){
  if(request.method!=='POST')return json(405,{error:'Method not allowed'});
  const origin=request.headers.get('Origin');
  if(origin&&!ALLOWED_ORIGINS.has(origin))return json(403,{error:'Origin not allowed'});
  let body;
  try{body=await request.text()}catch{return json(400,{error:'Invalid request body'})}
  if(body.length>8192)return json(413,{error:'Request is too large'});
  try{
    const headers={'Content-Type':'application/json','Accept':'application/json'};
    if(origin)headers.Origin=origin;
    const clientIp=request.headers.get('CF-Connecting-IP');
    if(clientIp)headers['CF-Connecting-IP']=clientIp;
    const userAgent=request.headers.get('User-Agent');
    if(userAgent)headers['User-Agent']=userAgent;
    const upstream=await fetch(UPSTREAM,{method:'POST',headers,body});
    const contentType=upstream.headers.get('Content-Type')||'';
    const text=await upstream.text();
    let payload;
    try{payload=JSON.parse(text)}catch{payload=null}
    if(!payload||typeof payload!=='object'||Array.isArray(payload)){
      return json(502,{error:'WhatsApp OTP service returned an unexpected response (HTTP '+upstream.status+', '+(contentType||'unknown content type')+'). Please try again.'});
    }
    if(!upstream.ok){
      payload.error=typeof payload.error==='string'&&payload.error?payload.error:providerError(payload,upstream.status);
    }
    return json(upstream.status,payload);
  }catch{
    return json(502,{error:'WhatsApp OTP service is temporarily unavailable. Please try again.'});
  }
}
