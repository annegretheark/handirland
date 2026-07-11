/* FIX 2026-07-07: Fyll bil-knappen
   - Kobler Fyll bil med delegert klikk direkte på #flyttTilBilKnapp.
   - Viser alltid melding når bil mangler eller lagring starter/feiler.
   - Flytter fra hovedklinikkens hovedlager til valgt bil på aktiv/valgt klinikk.
   - Tar med positive antall selv om avkryssing ikke er huket av.
*/
(function(){
  function s(v){ return String(v == null ? '' : v).trim(); }
  function n(v){ var x = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(x) ? x : 0; }
  function helt(v){ return Math.max(0, Math.floor(n(v))); }
  function msg(t){
    try { if (typeof vetMelding === 'function') vetMelding('billagerMelding', t); } catch(e) {}
    var el = document.getElementById('billagerMelding');
    if (el) { el.textContent = t || ''; el.style.display = ''; }
  }
  function arr(name){
    try { return window[name] || []; } catch(e) { return []; }
  }
  function activeClinicId(){
    try { if (typeof vetAktuellLagringsKlinikkId === 'function') { var a = s(vetAktuellLagringsKlinikkId()); if (a) return a; } } catch(e) {}
    try { if (typeof hentKlinikkIdForLager === 'function') { var h = s(hentKlinikkIdForLager()); if (h) return h; } } catch(e) {}
    try { return s(window.vetValgtKlinikkId || (typeof vetAktivKlinikkId !== 'undefined' ? vetAktivKlinikkId : window.vetAktivKlinikkId)); } catch(e) { return s(window.vetAktivKlinikkId); }
  }
  function clinicObj(id){
    id = s(id);
    var klinikker = arr('vetKlinikker');
    try { return klinikker.find(function(k){ return s(k.id) === id; }) || ((typeof vetAktivKlinikk !== 'undefined' && s(vetAktivKlinikk && vetAktivKlinikk.id) === id) ? vetAktivKlinikk : null) || null; } catch(e) { return null; }
  }
  function mainClinicId(){
    try { if (typeof window.vetHovedKlinikkIdForPrisliste === 'function') { var x = s(window.vetHovedKlinikkIdForPrisliste()); if (x) return x; } } catch(e) {}
    var a = activeClinicId();
    var k = clinicObj(a) || {};
    return s(k.parent_klinikk_id || k.overordnet_klinikk_id || k.hovedklinikk_id || a);
  }
  function selectedBilId(){ return s((document.getElementById('fyllBilValg') || {}).value); }
  function selectedBil(){
    var id = selectedBilId();
    return arr('vetBiler').find(function(b){ return s(b.id) === id; }) || null;
  }
  function carClinicId(){
    var b = selectedBil();
    return s((b && b.klinikk_id) || activeClinicId());
  }
  function vareObj(vareId){
    vareId = s(vareId);
    var varer = arr('vetVarer');
    var hoved = arr('vetHovedlager').find(function(r){ return s(r.vare_id) === vareId; });
    return (hoved && hoved.vet_varer) || varer.find(function(v){ return s(v.id) === vareId; }) || {};
  }
  function collectLines(){
    var inputs = Array.from(document.querySelectorAll('#fyllBilFlerListe .fyllbil-antall, #fyllBilFyllListe .fyllbil-antall, .fyllbil-antall'));
    var checked = new Set(Array.from(document.querySelectorAll('.fyllbil-velg:checked')).map(function(cb){ return s(cb.dataset.vareId); }));
    return inputs.map(function(inp){
      var vareId = s(inp.dataset.vareId);
      var antall = n(inp.value);
      var vare = vareObj(vareId);
      var hoved = arr('vetHovedlager').find(function(r){ return s(r.vare_id) === vareId; });
      return { vareId: vareId, antall: antall, varenavn: vare.navn || vareId || 'Vare', enhet: vare.enhet || 'stk', hovedAntall: helt(hoved && hoved.antall) };
    }).filter(function(l){ return l.vareId && (checked.has(l.vareId) || l.antall > 0); });
  }
  async function setAntall(tabell, filter, antall){
    var q = window.supabaseClient.from(tabell).select('id,antall').match(filter).maybeSingle();
    var res = await q;
    if (res && res.error) throw res.error;
    if (res && res.data && res.data.id) {
      var u = await window.supabaseClient.from(tabell).update({ antall: antall }).eq('id', res.data.id);
      if (u && u.error) throw u.error;
    } else {
      var row = Object.assign({}, filter, { antall: antall });
      var i = await window.supabaseClient.from(tabell).insert(row);
      if (i && i.error) throw i.error;
    }
  }
  async function logLine(klinikkId, bilId, vareId, antall, before, after, navn){
    try {
      await window.supabaseClient.from('vet_lager_logg').insert({
        klinikk_id: klinikkId,
        bil_id: bilId,
        vare_id: vareId,
        antall: antall,
        type: 'fyll_bil',
        retning: 'inn_bil',
        beholdning_for: before,
        beholdning_etter: after,
        opprettet_av_epost: window.vetInnloggetEpost || null,
        opprettet_av_navn: window.vetInnloggetBrukerNavn || null,
        kommentar: 'Fylte ' + antall + ' ' + navn + ' på bil'
      });
    } catch(e) { console.warn('Lagerlogg feilet:', e); }
  }
  async function hentHovedRad(vareId, sourceClinic){
    var local = arr('vetHovedlager').find(function(r){ return s(r.vare_id) === s(vareId); });
    if (local) return local;
    var res = await window.supabaseClient.from('vet_lager').select('*, vet_varer(*)').eq('klinikk_id', sourceClinic).eq('vare_id', vareId).maybeSingle();
    if (res && res.error) throw res.error;
    return res && res.data ? res.data : null;
  }
  async function robustFlyttTilBil(){
    var knapp = document.getElementById('flyttTilBilKnapp');
    var bilId = selectedBilId();
    var sourceClinic = mainClinicId();
    var targetClinic = carClinicId();
    if (!window.supabaseClient) { msg('Supabase er ikke klar. Last siden på nytt og prøv igjen.'); return false; }
    if (!bilId) { msg('Velg bil først.'); var sel = document.getElementById('fyllBilValg'); if (sel) sel.focus(); return false; }
    if (!sourceClinic || !targetClinic) { msg('Mangler klinikk-kobling for hovedlager/bil. Velg klinikk og prøv igjen.'); return false; }
    var lines = collectLines();
    if (!lines.length) { msg('Velg minst én vare fra listen og skriv antall.'); return false; }
    for (var i=0; i<lines.length; i++) {
      if (!(lines[i].antall > 0)) { msg('Skriv antall på alle varene du har valgt.'); return false; }
      if (!Number.isInteger(lines[i].antall)) { msg('Antall må være heltall.'); return false; }
    }
    try {
      if (knapp) { knapp.disabled = true; knapp.dataset.originalText = knapp.dataset.originalText || knapp.textContent || 'Fyll bil'; knapp.textContent = 'Fyller bil ...'; }
      msg('Fyller bil ...');
      var flyttet = 0;
      var mangler = [];
      for (var j=0; j<lines.length; j++) {
        var l = lines[j];
        var hoved = await hentHovedRad(l.vareId, sourceClinic);
        var hovedAntall = helt(hoved && hoved.antall);
        var antall = Math.min(helt(l.antall), hovedAntall);
        if (antall <= 0) { mangler.push(l.varenavn + ' mangler ' + helt(l.antall)); continue; }
        if (hovedAntall < helt(l.antall)) mangler.push(l.varenavn + ' mangler ' + (helt(l.antall) - hovedAntall));
        var bilRad = arr('vetBilLager').find(function(r){ return s(r.bil_id) === bilId && s(r.vare_id) === s(l.vareId); });
        var bilFor = helt(bilRad && bilRad.antall);
        var bilEtter = bilFor + antall;
        await setAntall('vet_lager', { klinikk_id: sourceClinic, vare_id: l.vareId }, hovedAntall - antall);
        await setAntall('vet_bil_lager', { klinikk_id: targetClinic, bil_id: bilId, vare_id: l.vareId }, bilEtter);
        await logLine(targetClinic, bilId, l.vareId, antall, bilFor, bilEtter, l.varenavn);
        flyttet++;
      }
      msg('Fyll bil lagret. ' + flyttet + ' varelinje(r) er flyttet til bilen.' + (mangler.length ? ' Mangler/delvis ikke fylt: ' + mangler.join(', ') + '.' : ''));
      try { if (typeof window.lastVetLagerAlt === 'function') await window.lastVetLagerAlt(); } catch(e) { console.warn('Oppfrisking feilet:', e); }
      try { if (typeof window.tegnFyllBilFyllListe === 'function') window.tegnFyllBilFyllListe(); } catch(e) {}
      try { if (typeof window.tegnLagerLogg === 'function') window.tegnLagerLogg(); } catch(e) {}
      return false;
    } catch(e) {
      console.error('Fyll bil feilet:', e);
      msg('Feil ved fylling av bil: ' + (e && e.message ? e.message : e));
      return false;
    } finally {
      if (knapp) { knapp.disabled = false; knapp.textContent = knapp.dataset.originalText || 'Fyll bil'; }
    }
  }
  window.flyttTilBil = robustFlyttTilBil;
  window.vetRobustFlyttTilBil = robustFlyttTilBil;

  function bind(){
    var b = document.getElementById('flyttTilBilKnapp');
    if (b) {
      b.textContent = 'Fyll bil';
      b.type = 'button';
      b.onclick = function(ev){ if (ev) { ev.preventDefault(); ev.stopPropagation(); } return robustFlyttTilBil(); };
    }
  }
  document.addEventListener('click', function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest('#flyttTilBilKnapp') : null;
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    try { ev.stopImmediatePropagation(); } catch(e) {}
    robustFlyttTilBil();
    return false;
  }, true);
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(bind, 50); setTimeout(bind, 500); setTimeout(bind, 1500); });
  window.addEventListener('load', function(){ setTimeout(bind, 100); setTimeout(bind, 1000); });
  try { new MutationObserver(function(){ bind(); }).observe(document.documentElement, { childList:true, subtree:true }); } catch(e) {}
})();
