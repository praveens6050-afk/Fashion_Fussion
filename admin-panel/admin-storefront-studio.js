'use strict';
(function(){
  const el=id=>document.getElementById(id);
  function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
  function button(label,fn){const b=node('button',label);b.type='button';b.addEventListener('click',fn);return b}
  function localDate(value){if(!value)return '';const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
  function toDate(value){return value?new Date(value).toISOString():null}
  function mount(){
    const dash=el('dashboard');if(!dash||dash.dataset.adminReady!=='true'||el('ffStudioAdmin'))return;
    const section=node('section',null,'ff-studio-admin');section.id='ffStudioAdmin';
    section.innerHTML=`<h2>Storefront studio</h2><p>Manage sponsored placements and review customer feedback.</p>
      <p id="ffStudioStatus" role="status" aria-live="polite"></p>
      <h3>Advertisements</h3><form id="ffAdForm">
      <label class="wide">Advertisement title<input name="title" required maxlength="100"></label>
      <label class="wide">Description<textarea name="description" maxlength="300" rows="3"></textarea></label>
      <label class="wide">Image URL (HTTPS, optional)<input name="image_url" type="url" maxlength="2000" placeholder="https://"></label>
      <label class="wide">Store link<input name="target_path" required maxlength="500" value="search.html" placeholder="product.html?id=123"></label>
      <label>Starts (optional)<input name="starts_at" type="datetime-local"></label>
      <label>Ends (optional)<input name="ends_at" type="datetime-local"></label>
      <label><span>Published</span><input name="is_active" type="checkbox"></label>
      <div class="studio-actions wide"><button type="submit" id="ffAdSave">Save advertisement</button><button type="button" id="ffAdCancel" hidden>Cancel edit</button></div></form>
      <div id="ffAdList"></div><h3>Customer feedback</h3><div id="ffFeedbackList"></div>`;
    (dash.querySelector('.container')||dash).append(section);
    const form=el('ffAdForm'),status=el('ffStudioStatus');let editing=null;
    function reset(){editing=null;form.reset();el('ffAdSave').textContent='Save advertisement';el('ffAdCancel').hidden=true}
    el('ffAdCancel').addEventListener('click',reset);
    function edit(a){editing=a.id;for(const key of ['title','description','image_url','target_path'])form.elements[key].value=a[key]||'';for(const key of ['starts_at','ends_at'])form.elements[key].value=localDate(a[key]);form.elements.is_active.checked=a.is_active;el('ffAdSave').textContent='Update advertisement';el('ffAdCancel').hidden=false;form.scrollIntoView({block:'nearest'});form.elements.title.focus()}
    async function listAds(){
      const box=el('ffAdList');box.textContent='Loading advertisements…';
      const {data,error}=await window.supabaseClient.from('storefront_advertisements').select('*').order('created_at',{ascending:false}).limit(100);
      if(error){box.textContent='Could not load advertisements.';return}
      box.replaceChildren();if(!data?.length){box.append(node('p','No advertisements yet.'));return}
      for(const a of data){const row=node('div',null,'studio-row'),copy=node('div'),actions=node('div',null,'studio-actions');copy.append(node('strong',a.title),node('p',(a.is_active?'Published':'Draft')+' · '+a.target_path));actions.append(button('Edit',()=>edit(a)),button(a.is_active?'Unpublish':'Publish',async()=>{
        status.textContent='Saving…';const {error}=await window.supabaseClient.from('storefront_advertisements').update({is_active:!a.is_active}).eq('id',a.id);
        status.textContent=error?'Could not update advertisement.':'Advertisement updated.';if(!error)await listAds();
      }));row.append(copy,actions);box.append(row)}
    }
    form.addEventListener('submit',async e=>{
      e.preventDefault();const f=form.elements,title=f.title.value.trim(),description=f.description.value.trim(),image_url=f.image_url.value.trim(),target_path=f.target_path.value.trim();
      if(!title||!/^(product|search|business-buying)\.html(?:\?[^#\s]*)?$/.test(target_path)){status.textContent='Enter a title and a valid store link.';return}
      if(image_url&&!/^https:\/\//i.test(image_url)){status.textContent='Use an HTTPS image URL.';return}
      if(f.starts_at.value&&f.ends_at.value&&f.ends_at.value<=f.starts_at.value){status.textContent='End must be after start.';return}
      const payload={title,description,image_url:image_url||null,target_path,starts_at:toDate(f.starts_at.value),ends_at:toDate(f.ends_at.value),is_active:f.is_active.checked};
      el('ffAdSave').disabled=true;status.textContent='Saving…';
      try{const q=window.supabaseClient.from('storefront_advertisements');const {error}=editing?await q.update(payload).eq('id',editing):await q.insert(payload);
        if(error)throw error;reset();status.textContent='Advertisement saved.';await listAds();
      }catch{status.textContent='Could not save advertisement. Check the details and try again.'}finally{el('ffAdSave').disabled=false}
    });
    async function listFeedback(){
      const box=el('ffFeedbackList');box.textContent='Loading feedback…';
      const {data,error}=await window.supabaseClient.from('storefront_feedback').select('id,rating,message,status,created_at').order('created_at',{ascending:false}).limit(100);
      if(error){box.textContent='Could not load feedback.';return}
      box.replaceChildren();if(!data?.length){box.append(node('p','No feedback yet.'));return}
      for(const item of data){const row=node('div',null,'studio-row'),copy=node('div');copy.append(node('strong',item.rating+'/5 · '+item.status),node('p',item.message||'No comment'),node('small',new Date(item.created_at).toLocaleString()));
        const b=button(item.status==='reviewed'?'Mark new':'Mark reviewed',async()=>{b.disabled=true;const {error}=await window.supabaseClient.from('storefront_feedback').update({status:item.status==='reviewed'?'new':'reviewed'}).eq('id',item.id);status.textContent=error?'Could not update feedback.':'Feedback updated.';if(!error)await listFeedback();else b.disabled=false});row.append(copy,b);box.append(row)}
    }
    listAds().catch(()=>{el('ffAdList').textContent='Could not load advertisements.'});listFeedback().catch(()=>{el('ffFeedbackList').textContent='Could not load feedback.'});
  }
  function start(){const dash=el('dashboard');if(!dash)return;mount();const observer=new MutationObserver(mount);observer.observe(dash,{attributes:true,attributeFilter:['data-admin-ready']})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
