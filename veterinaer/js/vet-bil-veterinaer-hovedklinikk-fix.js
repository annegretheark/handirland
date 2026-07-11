/* FIX 2026-07-07: Bilopprettelse
   - Veterinær på bil velges fra rulleliste med aktive klinikkbrukere på valgt/aktiv klinikk.
   - Varer/prisliste/hovedlager ved bilfylling hentes fra hovedklinikken når aktiv klinikk er underklinikk.
*/
(function(){
  function esc(v){ return String(v == null ? '' : v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'); }
  function norm(v){ return String(v || '').trim().toLowerCase(); }
  function aktivKlinikkId(){
    try {
      if (typeof vetAktuellLagringsKlinikkId === 'function') return String(vetAktuellLagringsKlinikkId() || '').trim();
      return String(window.vetValgtKlinikkId || (typeof vetAktivKlinikkId !== 'undefined' ? vetAktivKlinikkId : window.vetAktivKlinikkId) || '').trim();
    } catch(e){
      return String((typeof vetAktivKlinikkId !== 'undefined' ? vetAktivKlinikkId : window.vetAktivKlinikkId) || '').trim();
    }
  }
  function klinikkObj(id){
    id = String(id || '').trim();
    const klinikker = (typeof vetKlinikker !== 'undefined' ? vetKlinikker : window.vetKlinikker) || [];
    const aktivId = (typeof vetAktivKlinikkId !== 'undefined' ? vetAktivKlinikkId : window.vetAktivKlinikkId) || '';
    const aktivObj = (typeof vetAktivKlinikk !== 'undefined' ? vetAktivKlinikk : window.vetAktivKlinikk) || null;
    return klinikker.find(k => String(k.id) === id) || (String(aktivId) === id ? aktivObj : null) || null;
  }
  function parentId(k){
    return String((k && (k.parent_klinikk_id || k.overordnet_klinikk_id || k.hovedklinikk_id)) || '').trim();
  }
  function hovedKlinikkIdForPrisliste(){
    const aktiv = aktivKlinikkId();
    const k = klinikkObj(aktiv);
    return parentId(k) || aktiv;
  }
  window.vetHovedKlinikkIdForPrisliste = hovedKlinikkIdForPrisliste;

  function queryEqKlinikk(query, klinikkId, kolonne){
    if (!klinikkId) return query.eq(kolonne || 'klinikk_id', '__ingen_klinikk__');
    return query.eq(kolonne || 'klinikk_id', klinikkId);
  }

  window.lastVetVarer = async function lastVetVarerHovedklinikkFix(){
    let query = supabaseClient.from('vet_varer').select('*').eq('aktiv', true).order('navn', { ascending: true });
    query = queryEqKlinikk(query, hovedKlinikkIdForPrisliste());
    const { data, error } = await query;
    if (error) { vetMelding('vetVareMelding', 'Feil ved henting av prisliste/varer fra hovedklinikk: ' + error.message); return; }
    vetVarer = data || [];
  };

  window.lastVetHovedlager = async function lastVetHovedlagerHovedklinikkFix(){
    let query = supabaseClient.from('vet_lager').select('*, vet_varer(*)').order('created_at', { ascending: true });
    query = queryEqKlinikk(query, hovedKlinikkIdForPrisliste());
    const { data, error } = await query;
    if (error) { vetMelding('hovedlagerMelding', 'Feil ved henting av hovedlager fra hovedklinikk: ' + error.message); return; }
    vetHovedlager = data || [];
  };

  async function hentVeterinaererForBil(){
    const klinikkId = aktivKlinikkId();
    if (!klinikkId || !window.supabaseClient) return [];
    try {
      const { data, error } = await supabaseClient
        .from('vet_klinikk_brukere')
        .select('id,navn,epost,rolle,aktiv,klinikk_id')
        .eq('klinikk_id', klinikkId)
        .eq('aktiv', true)
        .order('navn', { ascending: true });
      if (!error && Array.isArray(data)) return data;
      if (error) console.warn('Kunne ikke hente veterinærer til bil:', error.message);
    } catch(e) { console.warn('Kunne ikke hente veterinærer til bil:', e); }
    return ((typeof vetAlleKlinikkBrukere !== 'undefined' ? vetAlleKlinikkBrukere : window.vetAlleKlinikkBrukere) || []).filter(b => String(b.klinikk_id) === String(klinikkId) && b.aktiv !== false);
  }

  window.fyllVetBilVeterinaerValg = async function fyllVetBilVeterinaerValg(){
    let el = document.getElementById('vetBilVeterinaer');
    if (!el) return;
    const gammel = String(el.value || '').trim();
    if (el.tagName !== 'SELECT') {
      const select = document.createElement('select');
      select.id = el.id;
      select.name = el.name || el.id;
      select.className = el.className || '';
      select.dataset.gammelVerdi = gammel;
      el.parentNode.replaceChild(select, el);
      el = select;
    }
    const brukere = await hentVeterinaererForBil();
    const filtrert = brukere.filter(b => {
      const r = norm(b.rolle);
      // System-/kjedeadmin er ikke bilveterinær. Klinikkadmin kan fortsatt velges hvis de også kjører bil.
      return !['systemadmin','systemadministrator','kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator','chainadmin'].includes(r);
    });
    const opts = ['<option value="">Velg veterinær på klinikken</option>'].concat(filtrert.map(b => {
      const label = [b.navn, b.epost].filter(Boolean).join(' | ');
      const value = b.navn || b.epost || '';
      return '<option value="' + esc(value) + '">' + esc(label || value) + '</option>';
    }));
    // Behold gammel verdi også dersom bilen var lagret med fritekstnavn som ikke finnes som bruker lenger.
    if (gammel && !filtrert.some(b => String(b.navn || b.epost || '') === gammel)) {
      opts.push('<option value="' + esc(gammel) + '">' + esc(gammel) + ' (lagret tidligere)</option>');
    }
    el.innerHTML = opts.join('');
    if (gammel) el.value = gammel;
  };

  const origFyllLagerValg = window.fyllLagerValg;
  window.fyllLagerValg = function fyllLagerValgBilVeterinaerFix(){
    if (typeof origFyllLagerValg === 'function') origFyllLagerValg();
    setTimeout(function(){ if (typeof window.fyllVetBilVeterinaerValg === 'function') window.fyllVetBilVeterinaerValg(); }, 0);
  };

  const origNullstill = window.nullstillVetBil;
  window.nullstillVetBil = function nullstillVetBilDropdownFix(){
    if (typeof origNullstill === 'function') origNullstill();
    const el = document.getElementById('vetBilVeterinaer');
    if (el) el.value = '';
    setTimeout(function(){ if (typeof window.fyllVetBilVeterinaerValg === 'function') window.fyllVetBilVeterinaerValg(); }, 0);
  };

  const origRediger = window.redigerVetBil;
  window.redigerVetBil = function redigerVetBilDropdownFix(id){
    const b = ((typeof vetBiler !== 'undefined' ? vetBiler : window.vetBiler) || []).find(x => String(x.id) === String(id));
    if (typeof origRediger === 'function') origRediger(id);
    setTimeout(async function(){
      await window.fyllVetBilVeterinaerValg();
      const el = document.getElementById('vetBilVeterinaer');
      if (el && b) el.value = b.veterinaer_navn || '';
    }, 0);
  };

  const origLastAlt = window.lastVetLagerAlt;
  window.lastVetLagerAlt = async function lastVetLagerAltHovedklinikkBilFix(){
    if (typeof origLastAlt === 'function') {
      await origLastAlt();
    } else {
      await Promise.all([lastVetVarer(), lastVetBiler(), lastVetHovedlager(), lastVetBilLager()]);
      if (typeof fyllLagerValg === 'function') fyllLagerValg();
      if (typeof fyllJournalBilValg === 'function') fyllJournalBilValg();
      if (typeof fyllJournalBilVareValg === 'function') fyllJournalBilVareValg();
      if (typeof tegnAltLager === 'function') tegnAltLager();
    }
    await window.fyllVetBilVeterinaerValg();
    const info = document.getElementById('hovedlagerMelding');
    const hovedId = hovedKlinikkIdForPrisliste();
    const aktivId = aktivKlinikkId();
    if (info && hovedId && aktivId && hovedId !== aktivId && !info.textContent) {
      info.textContent = 'Prisliste og hovedlager hentes fra hovedklinikken.';
    }
  };

  document.addEventListener('DOMContentLoaded', function(){
    setTimeout(function(){ if (typeof window.fyllVetBilVeterinaerValg === 'function') window.fyllVetBilVeterinaerValg(); }, 300);
  });
})();
