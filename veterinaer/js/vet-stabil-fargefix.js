/* Stabil fargefix 2026-07-07
   Holder farger stabile uten aa fjerne vet-loading for tidlig.
   Tidligere fjernet dette scriptet loading paa DOMContentLoaded/load og gav synlig blinking.
*/
(function(){
  function qs(id){ return document.getElementById(id); }
  function esc(v){ return String(v ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
  function fjernMonokrom(){
    try {
      document.documentElement.style.filter = 'none';
      if (document.body) document.body.style.filter = 'none';
      const app = qs('appSide');
      if (app) app.style.filter = 'none';
      document.querySelectorAll('img,.journal-bilde-preview,.journal-bilde-thumb').forEach(el => { el.style.filter = 'none'; });
    } catch(e) {}
  }
  function settFarger(){
    try {
      document.querySelectorAll('button:not(.secondary):not(.danger)').forEach(b => { b.style.backgroundColor = '#1f6feb'; b.style.color = '#fff'; });
      document.querySelectorAll('button.secondary').forEach(b => { b.style.backgroundColor = '#555'; b.style.color = '#fff'; });
      document.querySelectorAll('button.danger').forEach(b => { b.style.backgroundColor = '#b42318'; b.style.color = '#fff'; });
    } catch(e) {}
  }
  function stabiliser(){
    fjernMonokrom();
    settFarger();
    // Ikke fjern vet-loading her. Det gjøres bare i vet-app.js etter at rolle/data/startside er klar.
    if (window.vetAppReady === true) {
      try {
        const app = qs('appSide');
        if (app) { app.style.visibility = 'visible'; app.style.opacity = '1'; }
      } catch(e) {}
    }
  }
  // Ryddet: ikke kjør ny farge-repaint på window.load etter at appen er synlig.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stabiliser, {once:true});
  else stabiliser();

  window.vetVisBehandlingLagret = function(behandling, journalId){
    const liste = qs('journalBehandlingListe');
    if (!liste || !behandling) return;
    const ant = Number(behandling.antall || 0);
    const pris = Number(behandling.pris || 0);
    const sum = ant * pris;
    const kr = (typeof formaterKr === 'function') ? formaterKr : (n => String(Number(n || 0).toFixed(2)).replace('.', ','));
    liste.innerHTML = `<div class="listekort vet-behandling-lagret"><strong>Behandling lagret</strong><br><span class="lite">${esc(behandling.navn || 'Behandling')} - ${kr(ant)} x ${kr(pris)} kr = ${kr(sum)} kr eks. mva</span>${journalId ? '<br><span class="lite">Lagret i journalen.</span>' : ''}</div>`;
  };
})();
