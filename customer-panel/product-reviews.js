'use strict';
(function(){
  const id=Number(new URLSearchParams(location.search).get('id'));
  if(!Number.isSafeInteger(id)||id<=0)return;
  const section=document.getElementById('product-reviews');if(!section)return;
  const summary=document.getElementById('ffReviewSummary'),list=document.getElementById('ffReviewList'),form=document.getElementById('ffReviewForm'),login=document.getElementById('ffReviewLogin'),status=document.getElementById('ffReviewStatus'),more=document.getElementById('ffReviewMore'),submit=document.getElementById('ffReviewSubmit');
  let client,user=null,offset=0;const pageSize=20;
  function el(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
  function item(row){const n=el('article','');n.className='ff-review-item';n.append(el('strong',row.rating+' / 5 · Customer'),el('p',row.review_text),el('small',new Date(row.created_at).toLocaleDateString()));return n}
  async function loadSummary(){
    const {data,error}=await client.from('product_review_summary').select('review_count,average_rating').eq('product_id',id).maybeSingle();
    if(error)throw error;
    summary.textContent=data?Number(data.average_rating).toFixed(1)+' / 5 · '+data.review_count+' approved review'+(data.review_count===1?'':'s'):'No approved reviews yet.';
  }
  async function loadPage(reset){
    if(reset){offset=0;list.replaceChildren()}
    more.disabled=true;
    try{
      const {data,error}=await client.from('product_reviews').select('id,rating,review_text,created_at').eq('product_id',id).eq('status','approved').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+pageSize-1);
      if(error)throw error;
      for(const row of data||[])list.append(item(row));
      offset+=(data||[]).length;more.hidden=(data||[]).length<pageSize;
    }finally{more.disabled=false}
  }
  async function init(){
    try{
      client=window.ffSupabaseReady?await window.ffSupabaseReady:window.supabaseClient;
      if(!client)throw new Error('Store unavailable');
      const {data:product,error}=await client.from('products').select('id').eq('id',id).eq('is_active',true).maybeSingle();
      if(error||!product)return;
      section.hidden=false;
      await Promise.all([loadSummary(),loadPage(true)]);
      const {data:{user:account},error:authError}=await client.auth.getUser();
      if(authError&&authError.name!=='AuthSessionMissingError')throw authError;
      user=account&&!account.is_anonymous?account:null;
      if(user){form.hidden=false;login.hidden=true}
      else{login.href='login.html?redirect='+encodeURIComponent('product.html?id='+id+'#product-reviews');login.hidden=false}
    }catch{status.textContent='Reviews could not be loaded. Please refresh and try again.'}
  }
  more.addEventListener('click',()=>loadPage(false).catch(()=>{status.textContent='Could not load more reviews.'}));
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!user||!client)return;
    const rating=Number(document.getElementById('ffReviewRating').value),review_text=document.getElementById('ffReviewText').value.trim();
    if(!Number.isInteger(rating)||rating<1||rating>5||review_text.length<10||review_text.length>1500){status.textContent='Choose a rating and write at least 10 characters.';return}
    submit.disabled=true;status.textContent='Submitting review…';
    try{
      const {error}=await client.from('product_reviews').insert({product_id:id,rating,review_text});
      if(error){if(error.code==='23505'){status.textContent='You have already reviewed this product.';form.hidden=true;return}throw error}
      form.reset();form.hidden=true;status.textContent='Thank you. Your review was submitted for approval.';
    }catch{status.textContent='Your review could not be submitted. Please try again.'}finally{submit.disabled=false}
  });
  init();
})();
