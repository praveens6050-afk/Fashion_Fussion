const UPSTREAM='https://seller.fashionfussion.in/api/whatsapp-otp';
const ALLOWED_ORIGINS=new Set(['https://fashionfussion.in','https://www.fashionfussion.in']);
function json(status,body){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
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
    if(!upstream.ok&&!payload.error)payload.error='WhatsApp OTP service returned HTTP '+upstream.status+'. Please try again.';
    return json(upstream.status,payload);
  }catch{
    return json(502,{error:'WhatsApp OTP service is temporarily unavailable. Please try again.'});
  }
}
