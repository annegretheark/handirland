
/* Stabiliser kun synlighet for Admin-knappen. Fjerner ingenting. */
(function(){
  function rolleErAdmin(){
    try { if (window.erAdmin === true || window.vetErSystemAdmin === true) return true; } catch(e) {}
    var r = '';
    try { r = String(window.vetKlinikkRolle || ''); } catch(e) {}
    var t = String((document.getElementById('vetToppRolle')||{}).textContent || '');
    return /admin|administrator/i.test(r + ' ' + t);
  }
  function visAdminHvisRolle(){
    if (!rolleErAdmin()) return;
    var b = document.getElementById('vetOppsettKnapp');
    if (b) { b.classList.remove('skjult'); b.style.display='inline-block'; b.disabled=false; }
    var v = document.getElementById('vetVisSomVeterinaerKnapp');
    if (v) { v.classList.remove('skjult'); v.style.display='inline-block'; }
  }
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(visAdminHvisRolle, 300); setTimeout(visAdminHvisRolle, 1200); });
  window.vetBeholdAdminKnappSynlig = visAdminHvisRolle;
})();
