/* Startup-sikkerhet ryddet 2026-07-09.
   Appen vises kun av autoritativ init i vet-app.js for aa unngaa blinking. */
(function(){
  window.vetVisAppTrygt = function(){
    try { if (window.vetAppReady === true && document.body) document.body.classList.remove('vet-loading'); } catch(e) {}
  };
})();


/* Automatisk utlogging ved inaktivitet.
   Reduserer risiko hvis en innlogget journalmaskin blir staaende aapen. */
(function(){
  if (window.__vetAutoLogout20260709) return;
  window.__vetAutoLogout20260709 = true;
  const MINUTTER = 30;
  const GRENSE_MS = MINUTTER * 60 * 1000;
  let timer = null;
  function resetTimer(){
    try {
      if (timer) clearTimeout(timer);
      timer = setTimeout(async function(){
        try {
          const c = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
          if (c && c.auth && c.auth.signOut) await c.auth.signOut();
        } catch(e) {}
        try { localStorage.removeItem('vetInnloggetEpost'); } catch(e) {}
        window.location.href = 'veterinaer-login.html?timeout=1';
      }, GRENSE_MS);
    } catch(e) {}
  }
  ['click','keydown','mousemove','touchstart','scroll'].forEach(function(evt){
    document.addEventListener(evt, resetTimer, { passive:true });
  });
  resetTimer();
})();
