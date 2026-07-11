/* FIX 2026-07-07: Importer varer til billager
   - Legger egen knapp ved Fyll bil.
   - Importerer alle varer fra prisliste/hovedlager (hovedklinikk ved underklinikk) til valgt bil.
   - Eksisterende billager-rader beholdes. Nye rader opprettes med 0 i antall, slik at varene kan fylles etterpå.
*/
(function(){
  function txt(id){ var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  function msg(t){ try { if (typeof vetMelding === 'function') vetMelding('billagerMelding', t); } catch(e) { var el=document.getElementById('billagerMelding'); if(el) el.textContent=t; } }
  function esc(v){ return String(v == null ? '' : v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'); }

  function aktivKlinikkId(){
    try { if (typeof vetAktuellLagringsKlinikkId === 'function') return String(vetAktuellLagringsKlinikkId() || '').trim(); } catch(e) {}
    try { if (typeof hentKlinikkIdForLager === 'function') return String(hentKlinikkIdForLager() || '').trim(); } catch(e) {}
    try { return String(window.vetValgtKlinikkId || window.vetAktivKlinikkId || (typeof vetAktivKlinikkId !== 'undefined' ? vetAktivKlinikkId : '') || '').trim(); } catch(e) {}
    return '';
  }

  function vareIderFraHovedlagerOgPrisliste(){
    var map = new Map();
    ((typeof vetHovedlager !== 'undefined' ? vetHovedlager : window.vetHovedlager) || []).forEach(function(r){
      var id = String(r.vare_id || (r.vet_varer && r.vet_varer.id) || '').trim();
      if (!id) return;
      var v = r.vet_varer || ((typeof vetVarer !== 'undefined' ? vetVarer : window.vetVarer) || []).find(function(x){ return String(x.id) === id; }) || {};
      map.set(id, { id:id, navn:v.navn || '', enhet:v.enhet || 'stk' });
    });
    ((typeof vetVarer !== 'undefined' ? vetVarer : window.vetVarer) || []).forEach(function(v){
      var id = String(v.id || '').trim();
      if (!id) return;
      if (!map.has(id)) map.set(id, { id:id, navn:v.navn || '', enhet:v.enhet || 'stk' });
    });
    return Array.from(map.values()).sort(function(a,b){ return String(a.navn || '').localeCompare(String(b.navn || ''), 'nb'); });
  }

  async function importerVarerTilBillager(){
    var bilId = txt('fyllBilValg');
    var klinikkId = aktivKlinikkId();
    if (!bilId) { msg('Velg bil før du importerer varer til billager.'); return false; }
    if (!klinikkId) { msg('Mangler aktiv klinikk. Velg klinikk og prøv igjen.'); return false; }
    if (!window.supabaseClient) { msg('Supabase er ikke klar. Last siden på nytt og prøv igjen.'); return false; }

    var knapp = document.getElementById('importerVarerTilBillagerKnapp');
    try {
      if (knapp) { knapp.disabled = true; knapp.dataset.originalText = knapp.dataset.originalText || knapp.textContent; knapp.textContent = 'Importerer ...'; }
      msg('Henter varer fra prisliste/hovedlager ...');

      if (typeof window.lastVetVarer === 'function') await window.lastVetVarer();
      if (typeof window.lastVetHovedlager === 'function') await window.lastVetHovedlager();
      if (typeof window.lastVetBilLager === 'function') await window.lastVetBilLager();

      var varer = vareIderFraHovedlagerOgPrisliste();
      if (!varer.length) { msg('Fant ingen varer i prisliste/hovedlager å importere.'); return false; }

      var eksisterende = new Set((((typeof vetBilLager !== 'undefined' ? vetBilLager : window.vetBilLager) || [])
        .filter(function(r){ return String(r.bil_id) === String(bilId); })
        .map(function(r){ return String(r.vare_id); })));

      var nye = varer
        .filter(function(v){ return !eksisterende.has(String(v.id)); })
        .map(function(v){ return { klinikk_id: klinikkId, bil_id: bilId, vare_id: v.id, antall: 0 }; });

      if (!nye.length) { msg('Alle varer ligger allerede i billager for valgt bil.'); return true; }

      var res = await supabaseClient.from('vet_bil_lager').insert(nye);
      if (res && res.error) throw res.error;

      msg('Importerte ' + nye.length + ' vare(r) til billager. Varene er lagt inn med 0 i antall og kan fylles fra hovedlager.');
      if (typeof window.lastVetLagerAlt === 'function') await window.lastVetLagerAlt();
      return true;
    } catch(e) {
      console.error('Import til billager feilet:', e);
      msg('Kunne ikke importere varer til billager: ' + (e && e.message ? e.message : e));
      return false;
    } finally {
      if (knapp) { knapp.disabled = false; knapp.textContent = knapp.dataset.originalText || 'Importer varer til billager'; }
    }
  }

  function settInnKnapp(){
    if (document.getElementById('importerVarerTilBillagerKnapp')) return;
    var flytt = document.getElementById('flyttTilBilKnapp');
    var melding = document.getElementById('billagerMelding');
    if (!flytt && !melding) return;
    var btn = document.createElement('button');
    btn.id = 'importerVarerTilBillagerKnapp';
    btn.type = 'button';
    btn.className = 'secondary';
    btn.textContent = 'Importer varer til billager';
    btn.title = 'Oppretter billager-rader for alle varer i prisliste/hovedlager på valgt bil';
    btn.addEventListener('click', function(ev){ ev.preventDefault(); importerVarerTilBillager(); });
    if (flytt && flytt.parentNode) flytt.parentNode.insertBefore(btn, flytt.nextSibling);
    else if (melding && melding.parentNode) melding.parentNode.insertBefore(btn, melding);
    try { btn.insertAdjacentHTML('afterend', '<p class="lite" id="importerVarerTilBillagerInfo">Bruk denne når en ny bil skal få hele varelisten fra hovedklinikken inn i billager. Antall blir 0 til du fyller bilen.</p>'); } catch(e) {}
  }

  window.importerVarerTilBillager = importerVarerTilBillager;
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(settInnKnapp, 100); setTimeout(settInnKnapp, 800); });
  document.addEventListener('click', function(){ setTimeout(settInnKnapp, 0); }, true);
})();
