(function () {
  'use strict';
  var navStyles = document.querySelector('link[data-ff-mobile-nav-style]');
  if (navStyles && !navStyles.sheet) {
    navStyles.addEventListener('load', start, {once:true});
  } else {
    start();
  }
  function start() {
  if (window.top !== window.self || document.querySelector('[data-ff-app-nav]')) return;
  if (/^\/(checkout|quote-checkout|order-confirmation)(\.html)?\/?$/.test(location.pathname)) return;
  var pages = [
    ['Home', '/index.html', 'home'], ['Browse', '/search.html', 'search'],
    ['Wishlist', '/wishlist.html', 'heart'], ['Cart', '/cart.html', 'cart'],
    ['Account', '/account.html#orders', 'user']
  ];
  var paths = {
    home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    heart: '<path d="M20 5c-3-3-6-1-8 2-2-3-5-5-8-2-5 5 2 11 8 16 6-5 13-11 8-16z"/>',
    cart: '<path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>'
  };
  var nav = document.createElement('nav');
  nav.dataset.ffAppNav = '';
  nav.setAttribute('aria-label', 'Mobile shopping navigation');
  var current = location.pathname.replace(/\/$/, '/index.html');
  if (/^\/(search|product|cart|wishlist|account|index)$/.test(current)) current += '.html';
  pages.forEach(function (page) {
    var link = document.createElement('a');
    link.href = page[1];
    if (current === page[1].split('#')[0] || (page[0] === 'Browse' && /\/(product|search)(\.html)?$/.test(current))) link.setAttribute('aria-current', 'page');
    link.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[page[2]] + '</svg><span>' + page[0] + '</span>';
    nav.appendChild(link);
  });
  document.body.appendChild(nav);
  var promptEvent;
  var install = document.createElement('button');
  install.type = 'button';
  install.className = 'ff-app-install';
  install.textContent = 'Install Fashion Fussion';
  install.hidden = true;
  document.body.appendChild(install);
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    promptEvent = event;
    install.hidden = false;
  });
  install.addEventListener('click', async function () {
    if (!promptEvent) return;
    var event = promptEvent;
    promptEvent = null;
    install.hidden = true;
    await event.prompt();
  });
  window.addEventListener('appinstalled', function () { promptEvent = null; install.hidden = true; });
  }
})();
