'use strict';
(function(){
  const el=id=>document.getElementById(id);
  function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
  function mount(){
    const dash=el('dashboard');if(!dash||dash.dataset.adminReady!=='true'||el('ffAdminProductReviews'))return;
    const section=document.createElement('section');section.id='ffAdminProductReviews';section.className='ff-studio-admin';
    section.innerHTML='<h2>Product reviews</h2><p>Approve or reject customer reviews before they appear on product pages.</p><label>Review status <select id="ffReviewFilter"><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label><p id="ffAdminReviewStatus" role="status" aria-live="polite"></p><div id="ffAdminReviewList"></div><button type="button" id="ffAdminReviewMore" hidden>Load more</button>';
    (dash.querySelector('.container')||dash).append(section);
    const filter=el('ffReviewFilter'),box=el('ffAdminReviewList'),status=el('ffAdminReviewStatus'),more=el('ffAdminReviewMore');let offset=0;
    async function load(reset){
      if(reset){offset=0;box.replaceChildren()}
      const state=filter.value;status.textContent='Loading reviews…';more.disabled=true;
      try{
        const {data,error}=await window.supabaseClient.from('product_reviews').select('id,product_id,rating,review_text,status,created_at,products(name)').eq('status',state).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+19);
        if(error)throw error;
        if(state!==filter.value)return;
        for(const r of data||[]){
          const row=document.createElement('div');row.className='studio-row';const copy=document.createElement('div');
          copy.append(node('strong',(r.products?.name||'Product #'+r.product_id)+' · '+r.rating+'/5'),node('p',r.review_text),node('small',new Date(r.created_at).toLocaleString()));
          const actions=document.createElement('div');actions.className='studio-actions';
          for(const [label,next] of [['Approve','approved'],['Reject','rejected']]){
            if(state===next)continue;
            const b=node('button',label);b.type='button';b.addEventListener('click',async()=>{
              b.disabled=true;const {error}=await window.supabaseClient.from('product_reviews').update({status:next}).eq('id',r.id);
              if(error){status.textContent='Could not update review.';b.disabled=false;return}
              await load(true);status.textContent='Review updated.';
            });actions.append(b)
          }
          row.append(copy,actions);box.append(row);
        }
        offset+=(data||[]).length;more.hidden=(data||[]).length<20;status.textContent=offset?'':'No reviews with this status.';
      }catch{status.textContent='Could not load reviews.'}finally{more.disabled=false}
    }
    filter.addEventListener('change',()=>load(true));more.addEventListener('click',()=>load(false));load(true);
  }
  function start(){const dash=el('dashboard');if(!dash)return;mount();new MutationObserver(mount).observe(dash,{attributes:true,attributeFilter:['data-admin-ready']})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
