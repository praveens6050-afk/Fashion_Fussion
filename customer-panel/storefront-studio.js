'use strict';
(function(){
  const byId=id=>document.getElementById(id);
  const db=()=>window.supabaseClient;
  async function ready(){if(window.ffSupabaseReady)await window.ffSupabaseReady;if(!db())throw new Error('Store service unavailable');return db()}
  function safeImage(value){try{const u=new URL(value,location.href);return u.protocol==='https:'||u.origin===location.origin?u.href:''}catch{return ''}}
  function safeTarget(value){return /^(product|search|business-buying)\.html(?:\?[^#\s]*)?$/.test(value||'')?value:''}
  function spotlight(){
    const host=byId('ffEditorialImage'),grid=byId('productsGrid');if(!host||!grid)return;
    const photo=grid.querySelector('img[data-home-image]');if(!photo)return;
    const src=safeImage(photo.currentSrc||photo.src);if(!src||host.dataset.src===src)return;
    const img=document.createElement('img');img.alt=photo.alt||'Featured product';img.src=src;
    img.addEventListener('load',()=>{host.replaceChildren(img);host.dataset.src=src},{once:true});
  }
  function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el}
  async function ads(){
    const host=byId('ffAdPlacement');if(!host)return;
    try{
      const client=await ready();
      const {data,error}=await client.from('storefront_advertisements').select('title,description,image_url,target_path').order('created_at',{ascending:false}).limit(3);
      if(error)throw error;
      const cards=[];
      for(const ad of data||[]){
        const target=safeTarget(ad.target_path);if(!target)continue;
        const card=element('article','ff-ad-card'),src=ad.image_url&&safeImage(ad.image_url);
        if(src){const img=element('img');img.src=src;img.alt='';img.loading='lazy';img.addEventListener('error',()=>img.remove(),{once:true});card.append(img)}
        const copy=element('div','ff-ad-copy');copy.append(element('small','','Advertisement'),element('h2','',ad.title));
        if(ad.description)copy.append(element('p','',ad.description));
        const link=element('a','','Explore offer →');link.href=target;copy.append(link);card.append(copy);cards.push(card);
      }
      if(cards.length){host.replaceChildren(...cards);host.hidden=false}
    }catch(error){console.warn('Advertisements unavailable',error.message)}
  }
  function feedback(){
    const dialog=byId('ffFeedbackDialog'),form=byId('ffFeedbackForm'),fields=byId('ffFeedbackFields'),sign=byId('ffFeedbackSignIn'),status=byId('ffFeedbackStatus'),submit=byId('ffFeedbackSubmit');
    if(!dialog||!form)return;
    document.querySelectorAll('.ff-feedback-trigger').forEach(b=>b.addEventListener('click',async()=>{
      status.textContent='';fields.hidden=true;sign.hidden=true;dialog.showModal();status.textContent='Checking your account…';
      try{const client=await ready();const {data:{user},error}=await client.auth.getUser();if(error&&error.name!=='AuthSessionMissingError')throw error;
        if(!dialog.open)return;
        fields.hidden=!(user&&!user.is_anonymous);sign.hidden=Boolean(user&&!user.is_anonymous);status.textContent='';
      }catch{if(dialog.open)status.textContent='Unable to check your account. Please try again.'}
    }));
    byId('ffFeedbackClose').addEventListener('click',()=>dialog.close());
    form.addEventListener('submit',async e=>{
      e.preventDefault();const rating=Number(byId('ffFeedbackRating').value),message=byId('ffFeedbackMessage').value.trim();
      if(!Number.isInteger(rating)||rating<1||rating>5)return;
      submit.disabled=true;status.textContent='Sending feedback…';
      try{const client=await ready();const {error}=await client.from('storefront_feedback').insert({rating,message});
        if(error){if(error.code==='23505'){status.textContent='You have already shared feedback today.';return}throw error}
        form.reset();status.textContent='Thank you. Your feedback has been received.';
      }catch{status.textContent='Feedback could not be sent. Please try again.'}finally{submit.disabled=false}
    });
  }
  function init(){feedback();ads();spotlight();const grid=byId('productsGrid');if(grid)new MutationObserver(spotlight).observe(grid,{childList:true,subtree:true})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
