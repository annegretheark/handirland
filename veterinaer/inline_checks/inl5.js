
/* FIX 2026-07-07: Oppsett-undermeny skal åpne valgt side, ikke bare stå og veksle. */
(function(){
  function sideFraKnapp(btn){
    if(!btn) return '';
    var ds = btn.getAttribute('data-vet-side');
    if(ds) return ds;
    var oc = String(btn.getAttribute('onclick') || '');
    var m = oc.match(/visVetSide\(['"]([^'"]+)['"]\)/);
    return m ? m[1] : '';
  }
  function lukkOppsett(){
    var meny = document.getElementById('vetOppsettMeny');
    if(!meny) return;
    delete meny.dataset.vetOpen;
    meny.classList.add('skjult');
    meny.style.display = 'none';
  }
  document.addEventListener('click', function(ev){
    var btn = ev.target && ev.target.closest ? ev.target.closest('#vetOppsettMeny button') : null;
    if(!btn) return;

    var side = sideFraKnapp(btn);
    if(!side) return;

    ev.preventDefault();
    ev.stopPropagation();
    if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();

    lukkOppsett();
    if(typeof window.visVetSide === 'function') window.visVetSide(side);
    return false;
  }, true);
})();
