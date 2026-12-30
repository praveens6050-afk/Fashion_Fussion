'use strict';
(() => {
  const key = 'ff-analytics-consent-v1';
  const denied = {analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  gtag('consent','default',denied);
  let choice = null;
  try { choice = localStorage.getItem(key); } catch (_) {}
  let loaded = false;
  function loadAnalytics(){
    if (loaded) return;
    loaded = true;
    gtag('consent','update',{...denied,analytics_storage:'granted'});
    let referrer = '';
    try { if(document.referrer) referrer = new URL(document.referrer).origin; } catch (_) {}
    gtag('set',{page_location:location.origin+location.pathname,page_referrer:referrer});
    window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-NKCN72KJ';
    document.head.appendChild(script);
  }
  window.addEventListener('storage',event=>{ if(event.key===key || event.key===null) location.reload(); });
  if(choice === 'granted') loadAnalytics();
  function init(){
    const css = document.createElement('link');
    css.rel='stylesheet'; css.href='/analytics-consent.css?v=1'; document.head.appendChild(css);
    const dialog = document.createElement('dialog');
    dialog.className='ff-analytics-dialog';
    dialog.setAttribute('aria-labelledby','ff-analytics-title');
    dialog.innerHTML='<h2 id="ff-analytics-title">Analytics preferences</h2><p>With your permission, we use Google Analytics to understand how visitors use Fashion Fussion. You can change your choice any time.</p><p><a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a></p><div class="ff-analytics-actions"><button type="button" data-choice="denied">Decline</button><button type="button" data-choice="granted">Allow analytics</button></div>';
    document.body.appendChild(dialog);
    const settings = document.createElement('button');
    settings.type='button'; settings.className='ff-analytics-settings'; settings.textContent='Analytics preferences';
    (document.querySelector('footer') || document.body).appendChild(settings);
    settings.addEventListener('click',()=>dialog.showModal());
    dialog.addEventListener('click',event=>{
      const value=event.target instanceof Element && event.target.getAttribute('data-choice');
      if(value!=='granted' && value!=='denied') return;
      try { localStorage.setItem(key,value); } catch (_) {}
      dialog.close();
      if(value==='denied' && loaded){
        gtag('consent','update',denied);
        for(const cookie of document.cookie.split(';')){
          const name=cookie.split('=')[0].trim();
          if(/^_ga($|_)|^_gid$|^_gat($|_)/.test(name)){
            document.cookie=name+'=; Max-Age=0; path=/; SameSite=Lax';
            document.cookie=name+'=; Max-Age=0; path=/; domain=.fashionfussion.in; SameSite=Lax';
          }
        }
        location.reload(); return;
      }
      choice=value;
      if(value==='granted') loadAnalytics();
    });
    dialog.addEventListener('cancel',event=>{ if(!choice) event.preventDefault(); });
    if(choice!=='granted' && choice!=='denied' && !/^\/privacy(?:\.html)?\/?$/.test(location.pathname)) dialog.showModal();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
