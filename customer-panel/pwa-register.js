(function () {
  'use strict';
  if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
  function registerOfflineShell() {
    // Offline support is optional. Some browser and rendering environments reject registration.
    try {
      navigator.serviceWorker.register('/service-worker.js', {scope:'/'}).catch(function () {});
    } catch (_) {}
  }
  if (document.readyState === 'complete') registerOfflineShell();
  else window.addEventListener('load', registerOfflineShell, {once:true});
})();
