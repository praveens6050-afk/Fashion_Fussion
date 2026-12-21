(function(){'use strict';
var page=location.pathname.split('/').pop()||'index.html';
function addStyle(href,attribute){
  if(document.querySelector('link['+attribute+']'))return;
  var link=document.createElement('link');link.rel='stylesheet';link.href=href;link.setAttribute(attribute,'true');document.head.appendChild(link);
}
function addScript(src,attribute){
  if(document.querySelector('script['+attribute+']'))return;
  var script=document.createElement('script');script.src=src;script.async=false;script.setAttribute(attribute,'true');document.head.appendChild(script);
}
addStyle('support-chat.css?v=17','data-support-chat-style');
addStyle('support-widget.css?v=2','data-support-widget-style');
if(page==='index.html'&&!document.querySelector('link[data-homepage-desktop-premium]')){
  var premium=document.createElement('link');premium.rel='stylesheet';premium.href='homepage-desktop-premium.css?v=1';premium.setAttribute('data-homepage-desktop-premium','true');document.head.appendChild(premium);
}
if(['index.html','account.html','quote-checkout.html'].includes(page)&&!document.querySelector('script[data-registration-trust],script[data-business-registration-trust]')){
  addScript('business-registration-trust.js?v=3','data-registration-trust');
}
addScript('support-widget.js?v=2','data-support-widget');
addScript('support-chat-core.js?v=18','data-support-chat-core');
})();
