/* Disabled legacy delegated login capture.
   Login is handled by js/hand-login-safe-final.js, loaded last in index.html.
   This file is kept only because index.html references it. */
(function(){
  function bind(){
    var btn=document.getElementById('loginKnapp');
    if(btn){ btn.type='button'; btn.disabled=false; btn.style.pointerEvents='auto'; }
  }
  document.addEventListener('DOMContentLoaded', bind);
  document.addEventListener('handPartialerLastet', bind);
  setTimeout(bind,0); setTimeout(bind,500);
})();
