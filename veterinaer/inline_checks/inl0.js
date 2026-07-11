
/* Emergency startup: appen skal aldri bli sort skjerm. */
(function(){
  function show(){
    try{document.body && document.body.classList.remove('vet-loading');}catch(e){}
    try{
      var app=document.getElementById('appSide');
      if(app){ app.style.visibility='visible'; app.style.opacity='1'; if(app.style.display==='none') app.style.display=''; }
    }catch(e){}
    try{
      var visible=document.querySelector('#appSide > section:not(.skjult)');
      if(!visible){ var j=document.getElementById('journalSide')||document.getElementById('eierSide')||document.getElementById('klinikkSide'); if(j){ j.classList.remove('skjult'); j.style.display=''; } }
    }catch(e){}
  }
  window.vetEmergencyShowApp=show;
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(show, 500); setTimeout(show, 2500); }, {once:true});
  else { setTimeout(show, 0); setTimeout(show, 2500); }
  window.addEventListener('error', function(){ setTimeout(show,0); });
  window.addEventListener('unhandledrejection', function(){ setTimeout(show,0); });
})();
