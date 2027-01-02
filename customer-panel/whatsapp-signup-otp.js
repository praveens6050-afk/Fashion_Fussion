'use strict';
(()=>{
  const API='/api/whatsapp-otp';
  const form=document.getElementById('signupForm'),phone=document.getElementById('phone'),email=document.getElementById('email');
  const send=document.getElementById('sendWhatsappOtp'),verify=document.getElementById('verifyWhatsappOtp'),otp=document.getElementById('whatsappOtp'),status=document.getElementById('whatsappOtpStatus');
  if(!form||!phone||!email||!send||!verify||!otp||!status)return;
  let challengeId='',verifiedKey='',timer=null,remaining=0;
  function accountType(){return document.querySelector('input[name="accountType"]:checked')?.value==='retailer'?'retailer':'customer'}
  function digits(value){return Array.from(value).filter(ch=>ch>='0'&&ch<='9').join('')}
  function key(){return `${email.value.trim().toLowerCase()}|${digits(phone.value)}|${accountType()}`}
  function setStatus(text,type=''){status.textContent=text;status.className='hint whatsapp-otp-status '+type}
  function reset(){challengeId='';verifiedKey='';otp.value='';otp.disabled=false;verify.disabled=true;send.disabled=false;if(timer)clearInterval(timer);timer=null;remaining=0;send.textContent='Send OTP on WhatsApp';setStatus('Verify this mobile number before creating your account.')}
  function startTimer(seconds){remaining=seconds;send.disabled=true;send.textContent=`Resend in ${remaining}s`;if(timer)clearInterval(timer);timer=setInterval(()=>{remaining-=1;if(remaining<=0){clearInterval(timer);timer=null;send.disabled=Boolean(verifiedKey);send.textContent=verifiedKey?'Verified':'Resend OTP'}else send.textContent=`Resend in ${remaining}s`},1000)}
  async function call(body){
    let r;
    try{r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body)})}
    catch{throw new Error('WhatsApp OTP service could not be reached. Check your connection and try again.')}
    const text=await r.text();
    let d={};
    try{d=JSON.parse(text)}catch{}
    if(!r.ok){
      const errorObject=d&&typeof d.error==='object'?d.error:{};
      const providerMessage=typeof d.error==='string'?d.error:errorObject.error_user_msg||errorObject.message||errorObject.error_data?.details||d.detail||d.message||d.error_description||d.title;
      const providerCode=d.error_code||d.error_name||errorObject.code||errorObject.error_subcode||'';
      const contentType=r.headers.get('Content-Type')||'unknown response type';
      const fields=d&&typeof d==='object'&&!Array.isArray(d)?Object.keys(d).slice(0,8).join(', '):'';
      const details=providerMessage?String(providerMessage)+(providerCode?' ('+String(providerCode).slice(0,80)+')':''):('HTTP '+r.status+' ('+contentType+(fields?'; fields: '+fields:'')+'). The WhatsApp service did not return a readable error.');
      throw new Error(String(details).slice(0,500));
    }
    if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('WhatsApp OTP service returned an unexpected response. Please try again.');
    return d
  }
  send.addEventListener('click',async()=>{const mail=email.value.trim().toLowerCase(),mobile=phone.value.trim(),phoneDigits=digits(mobile),allowedPhoneChars=Array.from(mobile).every(ch=>(ch>='0'&&ch<='9')||['+',' ','(',')','-'].includes(ch));if(mail&&email.validity.typeMismatch){setStatus('Enter a valid email address.','error');email.focus();return}if(!allowedPhoneChars||phoneDigits.length<10||phoneDigits.length>15){setStatus('Enter a valid mobile number first.','error');phone.focus();return}send.disabled=true;setStatus('Sending verification code on WhatsApp…');try{const d=await call({action:'send',email:mail,phone:mobile,audience:accountType()});challengeId=d.challenge_id;verifiedKey='';verify.disabled=false;startTimer(d.resend_after||60);setStatus(`OTP sent to ${d.phone_hint||'your WhatsApp number'}. It expires in 5 minutes.`,'success');otp.focus()}catch(e){send.disabled=false;send.textContent='Send OTP on WhatsApp';setStatus(e.message,'error')}});
  verify.addEventListener('click',async()=>{if(!challengeId){setStatus('Send an OTP first.','error');return}const code=digits(otp.value);if(code.length!==6){setStatus('Enter the 6-digit OTP.','error');otp.focus();return}verify.disabled=true;setStatus('Verifying OTP…');try{await call({action:'verify',challenge_id:challengeId,otp:code});verifiedKey=key();setStatus('Mobile number verified on WhatsApp.','success');send.disabled=true;send.textContent='Verified';otp.disabled=true}catch(e){verify.disabled=false;setStatus(e.message,'error')}});
  [phone,email].forEach(el=>el.addEventListener('input',()=>{if(verifiedKey&&verifiedKey!==key()){otp.disabled=false;reset()}}));
  document.querySelectorAll('input[name="accountType"]').forEach(el=>el.addEventListener('change',()=>{if(verifiedKey&&verifiedKey!==key()){otp.disabled=false;reset()}}));
  form.addEventListener('submit',e=>{if(verifiedKey!==key()){e.preventDefault();e.stopImmediatePropagation();setStatus('Verify your mobile number on WhatsApp before creating your account.','error');send.focus()}},true);
  window.ffWhatsappOtp={isVerified:()=>Boolean(verifiedKey)&&verifiedKey===key(),getChallengeId:()=>verifiedKey===key()?challengeId:'',reset};
  reset();
})();
