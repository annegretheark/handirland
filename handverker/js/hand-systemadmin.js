// Rett i Lomma håndverker - strukturert SysAdm og bedriftadministrasjon
(function(){
  'use strict';
  if(window.__HAND_SYSTEMADMIN_STRUCTURED_V1) return;
  window.__HAND_SYSTEMADMIN_STRUCTURED_V1 = true;

  function $(id){ return document.getElementById(id); }
  function s(v){ return String(v == null ? '' : v); }
  function n(v){ return s(v).trim().toLowerCase(); }
  function val(id){ return s($(id) && $(id).value).trim(); }
  function setVal(id,v){ const e=$(id); if(e) e.value = v == null ? '' : String(v); }
  function esc(v){ return s(v).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
  function client(){ return window.supabaseClient || (window.supabase && window.supabase.from ? window.supabase : null); }
  function msg(t, feil){ const e=$('nyHandKundeMelding') || $('firmaMelding') || $('modulStatus'); if(e){ e.textContent=t||''; e.style.color=feil?'#fca5a5':'#86efac'; } else if(feil){ alert(t); } }
  function show(el){ if(!el) return; el.hidden=false; el.classList.remove('skjult','hidden','modul-skjult'); el.style.display=''; el.style.visibility='visible'; el.removeAttribute('aria-hidden'); }
  function hide(el){ if(!el) return; el.hidden=true; el.classList.add('skjult','hidden'); el.style.display='none'; el.setAttribute('aria-hidden','true'); }
  function slugify(v){ return s(v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''); }
  function appBase(){ const p=location.pathname.toLowerCase(); if(p.includes('/rettilomma/')) return location.origin + '/rettilomma/handverker/'; if(p.includes('/handverker/')) return location.origin + '/handverker/'; return location.origin + '/handverker/'; }
  function rootBase(){ return location.pathname.toLowerCase().includes('/rettilomma/') ? location.origin + '/rettilomma/' : location.origin + '/'; }
  function kundelink(slug){ return appBase() + '?firma=' + encodeURIComponent(slug || ''); }
  function firmaNavn(r){ return r && (r.navn || r.firmanavn || r.firma_navn || r.kundenavn || '') || ''; }
  function firmaEpost(r){ return r && (r.epost || r.email || '') || ''; }
  function firmaOrg(r){ return r && (r.orgnr || r.org_nr || r.organisasjonsnummer || '') || ''; }
  function firmaSlug(r){ return r && (r.linknavn || r.slug || slugify(firmaNavn(r) || firmaEpost(r) || r.id)) || ''; }

  async function erSysadm(){
    if(window.erSystemadmin === true || window.handErGlobalSysadm === true) return true;
    if(typeof window.handRefreshSysadmRolle === 'function') return await window.handRefreshSysadmRolle();
    return false;
  }

  function ensureEditField(){
    if(!$('redigerHandKundeId')){
      const i=document.createElement('input'); i.type='hidden'; i.id='redigerHandKundeId';
      const host=$('handSystemadminBlokk') || document.body; host.appendChild(i);
    }
  }

  function bindLinkFelter(){
    ensureEditField();
    const navn=$('nyHandKundeNavn'), slug=$('nyHandKundeLinknavn');
    function upd(){ const sl=slugify(val('nyHandKundeNavn')); setVal('nyHandKundeLinknavn', sl); setVal('nyHandKundeLink', kundelink(sl)); }
    if(navn && navn.dataset.handSysadmSlugBind !== '1'){ navn.dataset.handSysadmSlugBind='1'; navn.addEventListener('input', upd); }
    if(slug){ slug.readOnly=true; slug.title='Opprettes automatisk fra firmanavn'; }
  }

  function bindSystemadminKnapper(){
    bindLinkFelter();
    const sys=$('sysadminModeKnapp'); if(sys){ sys.textContent='SysAdm'; sys.type='button'; sys.onclick=window.handAapneSysadmPanel || window.visHandKundeAdminSide; }
    const ny=$('sysadminNyKundeKnapp'); if(ny){ ny.textContent='Ny bedrift'; ny.onclick=function(ev){ ev.preventDefault(); show($('handSystemadminBlokk')); $('nyHandKundeNavn')?.focus(); return false; }; }
    const liste=$('sysadminKundelisteKnapp'); if(liste){ liste.textContent='Hent/oppdater bedrifter'; liste.onclick=function(ev){ ev.preventDefault(); window.handLastKundeliste(); return false; }; }
    hide($('sysadminModulerKnapp')); hide($('visModulerKnapp')); hide($('velgModulKnapp'));
  }

  async function maybeSendPassordEpost(epost){
    try{ const r = await client()?.auth?.resetPasswordForEmail?.(epost, { redirectTo: rootBase() + 'reset.html' }); return !r?.error; }catch(e){ return false; }
  }

  async function adaptiveInsert(table, payload){
    let p=Object.assign({}, payload);
    for(let i=0;i<25;i++){
      Object.keys(p).forEach(k => { if(p[k] === undefined || p[k] === '') delete p[k]; });
      const r = await client().from(table).insert([p]).select('*').maybeSingle();
      if(!r.error) return r.data || p;
      const m=s(r.error.message || r.error);
      const col=(m.match(/Could not find the '([^']+)' column/i)||[])[1] || (m.match(/column "([^"]+)"/i)||[])[1] || (m.match(/'([^']+)' column/i)||[])[1];
      if(col && Object.prototype.hasOwnProperty.call(p,col)){ delete p[col]; continue; }
      throw r.error;
    }
    throw new Error('Kunne ikke lagre i '+table+'.');
  }

  async function adaptiveUpdate(table, id, payload){
    let p=Object.assign({}, payload);
    for(let i=0;i<25;i++){
      Object.keys(p).forEach(k => { if(p[k] === undefined || p[k] === '') delete p[k]; });
      const r = await client().from(table).update(p).eq('id', id).select('*').maybeSingle();
      if(!r.error) return r.data || p;
      const m=s(r.error.message || r.error);
      const col=(m.match(/Could not find the '([^']+)' column/i)||[])[1] || (m.match(/column "([^"]+)"/i)||[])[1] || (m.match(/'([^']+)' column/i)||[])[1];
      if(col && Object.prototype.hasOwnProperty.call(p,col)){ delete p[col]; continue; }
      throw r.error;
    }
    throw new Error('Kunne ikke oppdatere '+table+'.');
  }

  async function upsertFirmaBrukerAdmin(firma, navn, epost){
    if(!firma || !firma.id || !epost) return;
    const rad={ firma_id:firma.id, epost:epost, rolle:'admin' };
    try{
      const ex=await client().from('hand_firma_bruker').select('id').eq('firma_id', firma.id).ilike('epost', epost).limit(1);
      if(!ex.error && ex.data && ex.data.length) await client().from('hand_firma_bruker').update(rad).eq('id', ex.data[0].id);
      else await client().from('hand_firma_bruker').insert([rad]);
    }catch(e){ console.warn('Kunne ikke opprette admin i hand_firma_bruker:', e); }
    try{
      const ansatt={ firma_id:firma.id, navn:navn, epost:epost, rolle:'admin', er_admin:true, aktiv:true };
      const ex=await client().from('hand_ansatt').select('id').ilike('epost', epost).limit(1);
      if(!ex.error && ex.data && ex.data.length) await client().from('hand_ansatt').update(ansatt).eq('id', ex.data[0].id);
      else await adaptiveInsert('hand_ansatt', ansatt);
    }catch(e){ console.warn('Kunne ikke opprette admin i hand_ansatt:', e); }
  }

  function dedupe(rows){
    const out=[], seen=new Set();
    (rows||[]).forEach(r => {
      const key = r.id ? 'id:'+r.id : (firmaEpost(r) ? 'epost:'+n(firmaEpost(r)) : 'navn:'+n(firmaNavn(r)));
      if(!seen.has(key)){ seen.add(key); out.push(r); }
    });
    out.sort((a,b)=>s(firmaNavn(a)||firmaEpost(a)).localeCompare(s(firmaNavn(b)||firmaEpost(b)), 'nb'));
    return out;
  }

  function renderFirma(rows){
    const liste=$('handKundeAdminListe'); if(!liste) return;
    rows=dedupe(rows); window.handAdminKunder=rows; window.handFirmaRows=rows;
    if(!rows.length){ liste.innerHTML='<div class="info">Ingen bedrifter funnet i hand_firma.</div>'; return; }
    liste.innerHTML = '<div style="margin-bottom:10px"><b>Fant '+rows.length+' bedrifter fra hand_firma.</b></div>'+
      rows.map((r,idx)=>{
        const navn=firmaNavn(r), epost=firmaEpost(r), org=firmaOrg(r), slug=firmaSlug(r), link=r.kundelink || r.kunde_link || kundelink(slug);
        return '<div class="hand-bedriftkort" style="margin:10px 0;padding:14px 16px;border:1px solid #1f2937;border-radius:10px;background:#111827">'+
          '<div style="display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap">'+
          '<div><div style="font-weight:700">'+esc(navn || '(uten navn)')+'</div>'+
          (epost?'<div>'+esc(epost)+'</div>':'')+(org?'<div style="opacity:.8">Org.nr: '+esc(org)+'</div>':'')+
          '<div style="opacity:.6;font-size:12px">hand_firma</div></div>'+
          '<div style="white-space:nowrap"><button type="button" data-hand-edit-bedrift="'+idx+'">Rediger</button> <button type="button" data-hand-copy-link="'+esc(link)+'">Kopier link</button></div></div></div>';
      }).join('');
  }

  window.handLastKundeliste = async function(){
    bindSystemadminKnapper();
    const liste=$('handKundeAdminListe'); if(!liste || !client()) return;
    if(!(await erSysadm())){ liste.innerHTML='<div class="melding">Bare SysAdm kan hente bedrifter.</div>'; return; }
    try{
      liste.innerHTML='<div class="info">Henter bedrifter fra hand_firma...</div>';
      let r=await client().from('hand_firma').select('*').order('navn',{ascending:true}).limit(1000);
      if(r.error) r=await client().from('hand_firma').select('*').limit(1000);
      if(r.error) throw r.error;
      renderFirma(r.data || []);
    }catch(e){ liste.innerHTML='<div class="melding">Kunne ikke hente bedrifter: '+esc(e.message || e)+'</div>'; }
  };
  window.handLastBedriftsliste = window.handLastKundeliste;

  window.handRedigerKunde = function(idOrIndex){
    const rows=window.handAdminKunder || [];
    let r=rows.find(x => s(x.id) === s(idOrIndex));
    if(!r && rows[Number(idOrIndex)]) r=rows[Number(idOrIndex)];
    if(!r){ msg('Fant ikke valgt bedrift.', true); return; }
    const slug=firmaSlug(r);
    setVal('redigerHandKundeId', r.id || ''); setVal('nyHandKundeNavn', firmaNavn(r)); setVal('nyHandKundeEpost', firmaEpost(r));
    setVal('nyHandKundeTelefon', r.telefon || ''); setVal('nyHandKundeAdresse', r.adresse || ''); setVal('nyHandKundeOrgNr', firmaOrg(r));
    setVal('nyHandKundeLinknavn', slug); setVal('nyHandKundeLink', r.kundelink || r.kunde_link || kundelink(slug));
    msg('Redigerer: '+(firmaNavn(r)||firmaEpost(r)||r.id));
    const blokk=$('handSystemadminBlokk'); if(blokk) show(blokk);
    try{ if(typeof window.handVisModulerUnderRedigerFirma === 'function') window.handVisModulerUnderRedigerFirma(r.id); }catch(e){}
  };

  window.handKopierTekst = async function(t){ try{ await navigator.clipboard.writeText(t || ''); msg('Kopiert.'); }catch(e){ msg('Kopier manuelt: '+t); } };
  window.handKopierKundelinkDirekte = function(){ window.handKopierTekst(val('nyHandKundeLink')); };
  window.handNullstillKundeSkjema = function(){ ['redigerHandKundeId','nyHandKundeNavn','nyHandKundeEpost','nyHandKundeTelefon','nyHandKundeAdresse','nyHandKundeOrgNr','nyHandKundeLinknavn','nyHandKundePassord','nyHandKundeLink'].forEach(id=>setVal(id,'')); msg('Klar for ny bedrift.'); };

  window.handOpprettKundeDirekte = async function(){
    if(window.handOppretterKunde){ msg('Opprettelse pågår allerede. Vent litt.', true); return; }
    window.handOppretterKunde=true;
    try{
      if(!(await erSysadm())){ msg('Bare SysAdm kan opprette/endre bedrifter.', true); return; }
      const id=val('redigerHandKundeId');
      const navn=val('nyHandKundeNavn'); const epost=val('nyHandKundeEpost').toLowerCase(); const slug=slugify(navn);
      if(!navn){ msg('Skriv firmanavn.', true); return; }
      if(!epost){ msg('Skriv e-post.', true); return; }
      setVal('nyHandKundeLinknavn', slug); setVal('nyHandKundeLink', kundelink(slug));
      const payload={ navn:navn, epost:epost, telefon:val('nyHandKundeTelefon') || null, adresse:val('nyHandKundeAdresse') || null, orgnr:val('nyHandKundeOrgNr') || null, linknavn:slug, system_type:'handverker', moduler_konfigurert:false };
      let firma;
      if(id){ msg('Lagrer bedrift...'); firma=await adaptiveUpdate('hand_firma', id, payload); }
      else{
        msg('Sjekker om bedriften finnes fra før...');
        const ex=await client().from('hand_firma').select('*').or('epost.ilike.'+epost+',linknavn.eq.'+slug).limit(1);
        if(!ex.error && ex.data && ex.data.length){ firma=await adaptiveUpdate('hand_firma', ex.data[0].id, payload); }
        else { msg('Oppretter bedrift...'); firma=await adaptiveInsert('hand_firma', payload); }
      }
      await upsertFirmaBrukerAdmin(firma, navn, epost);
      const passordSendt = await maybeSendPassordEpost(epost);
      msg((id ? 'Bedrift oppdatert.' : 'Bedrift opprettet.') + (passordSendt ? ' Passord-e-post er sendt.' : ''), false);
      await window.handLastKundeliste();
    }catch(e){ console.error(e); msg('Feil: '+(e.message || e), true); }
    finally{ window.handOppretterKunde=false; }
  };
  window.handLagreRedigertKunde = window.handOpprettKundeDirekte;
  window.handSendPassordopprettingDirekte = async function(){ const epost=val('nyHandKundeEpost').toLowerCase(); if(!epost){ msg('Skriv e-post først.', true); return; } msg('Sender passord-e-post...'); msg(await maybeSendPassordEpost(epost) ? 'Passord-e-post sendt.' : 'Kunne ikke sende passord-e-post.', false); };

  document.addEventListener('click', function(ev){
    const edit=ev.target && ev.target.closest && ev.target.closest('[data-hand-edit-bedrift]');
    if(edit){ ev.preventDefault(); window.handRedigerKunde(edit.getAttribute('data-hand-edit-bedrift')); return false; }
    const copy=ev.target && ev.target.closest && ev.target.closest('[data-hand-copy-link]');
    if(copy){ ev.preventDefault(); window.handKopierTekst(copy.getAttribute('data-hand-copy-link')); return false; }
  }, true);

  function start(){ bindSystemadminKnapper(); if(typeof window.handOppdaterSysadmUI === 'function') window.handOppdaterSysadmUI(); }
  document.addEventListener('DOMContentLoaded', function(){ start(); setTimeout(start,300); });
  document.addEventListener('handPartialerLastet', function(){ start(); setTimeout(start,300); });
  window.addEventListener('load', function(){ start(); setTimeout(start,500); });
})();


// SysAdm: Rettilomma appfakturaoversikt for Håndverker
(function(){
  'use strict';
  window.__HAND_SYSADM_APPFAKTURA_OVERSIKT_V2 = true;

  function $(id){ return document.getElementById(id); }
  function txt(v){ return String(v == null ? '' : v); }
  function low(v){ return txt(v).trim().toLowerCase(); }
  function esc(v){ return txt(v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function num(v){ var n=Number(v || 0); return isFinite(n) ? n : 0; }
  function kr(v){ try{ return new Intl.NumberFormat('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(num(v))+' kr'; }catch(e){ return num(v).toFixed(2)+' kr'; } }
  function show(el){ if(!el) return; el.hidden=false; el.classList.remove('skjult','hidden','modul-skjult'); el.style.display=''; el.style.visibility='visible'; el.removeAttribute('aria-hidden'); }
  function hide(el){ if(!el) return; el.hidden=true; el.classList.add('skjult','hidden'); el.style.display='none'; el.setAttribute('aria-hidden','true'); }
  function setStatus(message, isError){ var e=$('handSysadmAppFakturaStatus'); if(e){ e.textContent=message||''; e.style.color=isError?'#fca5a5':'#86efac'; } }
  function isSysadm(){
    var r=low(window.handRolle || window.rolle || localStorage.getItem('handRolle') || localStorage.getItem('rolle'));
    return window.erSystemadmin === true || window.handErGlobalSysadm === true || r==='sysadm' || r==='sysadmin' || r==='systemadmin';
  }
  function apiUrl(){
    var base=txt(window.SUPABASE_URL || (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_URL)).replace(/\/$/, '');
    if(!base) base='https://fxnhkvbfjwrozauaireb.supabase.co';
    return base + '/functions/v1/daglig-hand-appfaktura';
  }
  async function callEdge(action, extra){
    var sb = window.supabaseClient || window.sb;
    if(!sb || !sb.auth) throw new Error('Supabase-klienten er ikke tilgjengelig.');

    // Auth-session gjenopprettes asynkront etter sideinnlasting. Vent litt i
    // stedet for å vise en feil mens brukeren faktisk er innlogget.
    var session = null;
    var sessionError = null;
    for(var i=0; i<40; i++){
      var sessionResult = await sb.auth.getSession();
      sessionError = sessionResult && sessionResult.error;
      session = sessionResult && sessionResult.data && sessionResult.data.session;
      if(session && session.access_token) break;
      await new Promise(function(resolve){ setTimeout(resolve, 150); });
    }
    if((!session || !session.access_token) && sb.auth.refreshSession){
      try{
        var refreshed = await sb.auth.refreshSession();
        session = refreshed && refreshed.data && refreshed.data.session;
        if(refreshed && refreshed.error) sessionError = refreshed.error;
      }catch(refreshError){ sessionError = refreshError; }
    }
    if(!session || !session.access_token){
      throw new Error(sessionError && sessionError.message ? sessionError.message : 'Innloggingen er ikke klar. Logg ut og inn igjen dersom feilen fortsetter.');
    }

    var headers = {
      'Content-Type':'application/json',
      'Authorization':'Bearer ' + session.access_token
    };
    if(window.SUPABASE_ANON_KEY) headers.apikey = window.SUPABASE_ANON_KEY;

    var res = await fetch(apiUrl(), {
      method:'POST',
      headers:headers,
      body: JSON.stringify(Object.assign({ action: action }, extra || {}))
    });

    var responseText = await res.text();
    var data = null;
    try{ data = responseText ? JSON.parse(responseText) : {}; }
    catch(e){ data = { ok:false, error:responseText || ('HTTP ' + res.status) }; }

    if(!res.ok || data.ok===false){
      throw new Error(data && data.error ? data.error : ('HTTP ' + res.status));
    }
    return data;
  }
  function firmaNavn(f){ return txt(f && (f.navn || f.firmanavn || f.firma_navn || f.kundenavn)); }
  function firmaEpost(f){ return txt(f && (f.epost || f.email)); }
  function firmaStatus(f){ return txt(f && (f.abonnement_status || f.status)); }
  function invoiceUrl(f){ return txt(f && (f.pdf_url || f.file_url)); }
  function invoiceDate(f){ return txt(f && (f.fakturadato || f.created_at || '')).slice(0,10); }
  function dateTxt(v){ return txt(v).slice(0,10); }
  function isGreknuts(f){
    var e=low(f && (f.epost || f.email));
    var n=low(f && f.navn);
    return e === 'greknuts@online.no' || e.indexOf('greknuts@online.no') === 0 || n.indexOf('rettilomma handverker app') >= 0 || n.indexOf('greknuts') >= 0;
  }
  function daysLeftFromFirma(f){
    if(!f) return '';
    if(f.gratis_dager_igjen !== undefined && f.gratis_dager_igjen !== null) return f.gratis_dager_igjen;
    var end=txt(f.trial_end).slice(0,10);
    if(!end) return '';
    var today=new Date(); today.setHours(0,0,0,0);
    var d=new Date(end+'T00:00:00');
    if(isNaN(d.getTime())) return '';
    return Math.max(0, Math.ceil((d.getTime()-today.getTime())/86400000));
  }
  function makeCard(label, value){ return '<div style="padding:10px;border:1px solid #334155;border-radius:10px;background:#0f172a"><div style="opacity:.75;font-size:12px">'+esc(label)+'</div><div style="font-size:20px;font-weight:700">'+esc(value)+'</div></div>'; }

  var state={ invoices:[], firmaById:{}, rows:[], brukerAntall:{}, beregnetPris:{}, prisregel:{ base_eks_mva:400, inkluderte_brukere:3, ekstra_bruker_pris:75, mva_sats:25 } };

  async function loadData(){
    if(!isSysadm()){ setStatus('Bare SysAdm kan se Rettilomma appfakturaoversikt.', true); return; }
    setStatus('Henter Rettilomma appfakturaer via Edge Function...', false);
    var list=$('handSysadmAppFakturaListe'); if(list) list.innerHTML='<div class="info">Henter data...</div>';
    try{
      var data = await callEdge('oversikt');
      state.firmaById = {};
      (data.firmaer || []).forEach(function(f){ if(f && f.id) state.firmaById[String(f.id)] = f; });
      state.invoices = data.fakturaer || [];
      state.brukerAntall = data.bruker_antall || {};
      state.beregnetPris = data.beregnet_pris_eks_mva || {};
      if(data.prisregel) state.prisregel=data.prisregel;
      buildRows(); render();
      setStatus('Fakturaoversikt oppdatert.', false);
    }catch(e){
      setStatus('Kunne ikke hente fakturaoversikt via Edge Function: '+(e && e.message ? e.message : e), true);
      if(list) list.innerHTML='<div class="melding">Kunne ikke hente fakturaoversikt. Kontroller at Edge Function er deployet, SQL-tabellen finnes, og at funksjonen har CORS.</div>';
    }
  }

  async function runBilling(){
    if(!confirm('Kjøre daglig fakturering nå? Greknuts/systemfirma faktureres ikke.')) return;
    setStatus('Kjører fakturering...', false);
    try{
      var data=await callEdge('daily');
      var feil=Number(data.error_count||0);
      var melding='Fakturering ferdig. Opprettet: '+(data.created_count||0)+', hoppet over: '+(data.skipped_count||0)+', feil: '+feil+'.';
      if(feil && Array.isArray(data.errors)){
        melding += ' ' + data.errors.slice(0,3).map(function(x){ return (x.epost||x.firma_id||'firma')+': '+(x.error||'ukjent feil'); }).join(' | ');
      }
      setStatus(melding, feil>0);
      await loadData();
    }catch(e){ setStatus('Kunne ikke kjøre fakturering: '+(e && e.message ? e.message : e), true); }
  }

  function buildRows(){
    state.rows = (state.invoices || []).map(function(inv){
      var firma = state.firmaById[String(inv.firma_id || '')] || {};
      var bc = inv.fakturerbare_brukere ?? inv.bruker_antall ?? state.brukerAntall[String(inv.firma_id || '')] ?? '';
      return {
        inv: inv,
        firma: firma,
        navn: firmaNavn(firma) || txt(inv.kunde_navn),
        epost: firmaEpost(firma) || txt(inv.kunde_epost),
        statusFirma: isGreknuts(firma) ? 'Faktureres ikke' : firmaStatus(firma),
        gratis: (inv.gratis_dager_igjen !== null && inv.gratis_dager_igjen !== undefined) ? inv.gratis_dager_igjen : daysLeftFromFirma(firma),
        trialEnd: dateTxt(inv.trial_end || firma.trial_end),
        brukere: bc,
        beregnetPris: state.beregnetPris[String(inv.firma_id || '')],
        url: invoiceUrl(inv)
      };
    });
  }

  function filteredRows(){
    var q=low($('handSysadmAppFakturaSok') && $('handSysadmAppFakturaSok').value);
    var st=low($('handSysadmAppFakturaStatusFilter') && $('handSysadmAppFakturaStatusFilter').value);
    return state.rows.filter(function(r){
      var inv=r.inv || {};
      if(st && low(inv.status) !== st) return false;
      if(!q) return true;
      var hay=[r.navn,r.epost,inv.fakturanr,inv.fakturaperiode,inv.status,r.statusFirma,inv.tekst,r.brukere].map(low).join(' ');
      return hay.indexOf(q) >= 0;
    });
  }

  function renderSummary(rows){
    var e=$('handSysadmAppFakturaSummary'); if(!e) return;
    var total=rows.reduce(function(sum,r){ return sum + num(r.inv && r.inv.total_inkl_mva); },0);
    var gratis=rows.filter(function(r){ return num(r.inv && r.inv.total_inkl_mva)===0; }).length;
    var betal=rows.filter(function(r){ return num(r.inv && r.inv.total_inkl_mva)>0; }).length;
    var firma={}; rows.forEach(function(r){ var id=txt(r.inv && r.inv.firma_id) || r.epost || r.navn; if(id) firma[id]=true; });
    var brukere=rows.reduce(function(sum,r){ return sum + num(r.brukere); },0);
    e.innerHTML = makeCard('Firma i oversikt', Object.keys(firma).length) + makeCard('Fakturaer', rows.length) + makeCard('Fakturerbare brukere', brukere) + makeCard('0 kr / prøveperiode', gratis) + makeCard('Betalbare fakturaer', betal) + makeCard('Sum inkl. mva', kr(total));
  }

  function render(){
    var list=$('handSysadmAppFakturaListe'); if(!list) return;
    var rows=filteredRows(); renderSummary(rows);
    if(!rows.length){ list.innerHTML='<div class="melding">Ingen appfakturaer funnet. Bruk knappen «Kjør fakturering nå» hvis fakturering ikke er kjørt.</div>'; return; }
    var pr=state.prisregel || {};
    var info='<div class="info" style="margin:8px 0;">Prisregel: '+kr(pr.base_eks_mva||400)+' eks. mva inkluderer '+esc(pr.inkluderte_brukere||3)+' brukere. '+kr(pr.ekstra_bruker_pris||75)+' eks. mva per ekstra fakturerbar bruker. Brukere som starter med <b>test-</b> telles ikke. Greknuts/systemfirma faktureres ikke.</div>';
    list.innerHTML = info+'<table style="width:100%; border-collapse:collapse; min-width:1180px;">'+
      '<thead><tr style="text-align:left; border-bottom:1px solid #334155;">'+
      '<th style="padding:8px;">Firma</th><th style="padding:8px;">E-post</th><th style="padding:8px;">Antall brukere</th><th style="padding:8px;">Abonnement</th><th style="padding:8px;">Gratis dager</th><th style="padding:8px;">Trial til</th><th style="padding:8px;">Fakturanr</th><th style="padding:8px;">Dato</th><th style="padding:8px;">Periode</th><th style="padding:8px;">Eks. mva</th><th style="padding:8px;">Beløp</th><th style="padding:8px;">Status</th><th style="padding:8px;">PDF</th></tr></thead><tbody>'+ rows.map(function(r,idx){
        var inv=r.inv || {}, url=r.url;
        var rowAttr = url ? ' data-hand-appfaktura-preview-row="'+idx+'" title="Klikk for å forhåndsvise faktura" style="border-bottom:1px solid #1f2937; cursor:pointer;"' : ' style="border-bottom:1px solid #1f2937;"';
        return '<tr'+rowAttr+'>'+ 
          '<td style="padding:8px; font-weight:700;">'+esc(r.navn || '(uten navn)')+'</td>'+ '<td style="padding:8px;">'+esc(r.epost)+'</td>'+ '<td style="padding:8px; font-weight:700;">'+esc(r.brukere === '' ? '-' : r.brukere)+'</td>'+ '<td style="padding:8px;">'+esc(r.statusFirma || '')+'</td>'+ '<td style="padding:8px;">'+esc(r.gratis === '' ? '-' : r.gratis)+'</td>'+ '<td style="padding:8px;">'+esc(r.trialEnd || '-')+'</td>'+ '<td style="padding:8px;">'+esc(inv.fakturanr || '')+'</td>'+ '<td style="padding:8px;">'+esc(invoiceDate(inv))+'</td>'+ '<td style="padding:8px;">'+esc(inv.fakturaperiode || '')+'</td>'+ '<td style="padding:8px;">'+esc(kr(inv.belop_eks_mva))+'</td>'+ '<td style="padding:8px;">'+esc(kr(inv.total_inkl_mva))+'</td>'+ '<td style="padding:8px;">'+esc(inv.status || '')+'</td>'+ '<td style="padding:8px;">'+(url ? '<button type="button" data-hand-appfaktura-preview="'+idx+'">Forhåndsvis</button>' : '<span style="opacity:.6">Ingen PDF</span>')+'</td>'+ '</tr>';
      }).join('')+'</tbody></table>';
  }

  function openPreview(index){
    var rows=filteredRows(); var r=rows[Number(index)];
    if(!r || !r.url){ setStatus('Fant ikke PDF for valgt faktura.', true); return; }
    var p=$('handSysadmAppFakturaPreview'), frame=$('handSysadmAppFakturaPreviewFrame'), title=$('handSysadmAppFakturaPreviewTittel'), link=$('handSysadmAppFakturaPreviewNyFane'), close=$('handSysadmAppFakturaLukkPreviewKnapp');
    if(title) title.textContent='Forhåndsvisning: '+txt((r.inv||{}).fakturanr || r.navn || 'Faktura');
    if(frame) frame.src=r.url; if(link) link.href=r.url; show(p); if(close) close.style.display='inline-block';
    if(p && p.scrollIntoView) p.scrollIntoView({behavior:'smooth', block:'start'});
  }

  function bind(){
    var btn=$('handSysadmAppFakturaOppdaterKnapp'); if(btn && btn.dataset.boundAppfakturaV2!=='1'){ btn.dataset.boundAppfakturaV2='1'; btn.addEventListener('click', function(e){ e.preventDefault(); loadData(); }, true); }
    var run=$('handSysadmAppFakturaKjorKnapp'); if(run && run.dataset.boundAppfakturaV2!=='1'){ run.dataset.boundAppfakturaV2='1'; run.addEventListener('click', function(e){ e.preventDefault(); runBilling(); }, true); }
    var close=$('handSysadmAppFakturaLukkPreviewKnapp'); if(close && close.dataset.boundAppfakturaV2!=='1'){ close.dataset.boundAppfakturaV2='1'; close.addEventListener('click', function(e){ e.preventDefault(); var frame=$('handSysadmAppFakturaPreviewFrame'); if(frame) frame.src='about:blank'; hide($('handSysadmAppFakturaPreview')); close.style.display='none'; }, true); }
    var sok=$('handSysadmAppFakturaSok'); if(sok && sok.dataset.boundAppfakturaV2!=='1'){ sok.dataset.boundAppfakturaV2='1'; sok.addEventListener('input', render); }
    var sf=$('handSysadmAppFakturaStatusFilter'); if(sf && sf.dataset.boundAppfakturaV2!=='1'){ sf.dataset.boundAppfakturaV2='1'; sf.addEventListener('change', render); }
    var sys=$('sysadminModeKnapp'); if(sys && sys.dataset.boundAppfakturaOpenV2!=='1'){ sys.dataset.boundAppfakturaOpenV2='1'; sys.addEventListener('click', function(){ setTimeout(function(){ if(isSysadm() && $('handSysadmAppFakturaPanel') && !state.invoices.length) loadData(); }, 400); }, true); }
    if(isSysadm() && $('handSysadmAppFakturaPanel') && !state.invoices.length) setTimeout(loadData, 500);
  }
  document.addEventListener('click', function(ev){
    var t=ev.target && ev.target.closest && ev.target.closest('[data-hand-appfaktura-preview]');
    if(t){ ev.preventDefault(); ev.stopPropagation(); openPreview(t.getAttribute('data-hand-appfaktura-preview')); return; }
    var row=ev.target && ev.target.closest && ev.target.closest('[data-hand-appfaktura-preview-row]');
    if(!row) return;
    ev.preventDefault(); ev.stopPropagation(); openPreview(row.getAttribute('data-hand-appfaktura-preview-row'));
  }, true);
  document.addEventListener('DOMContentLoaded', function(){ [100,600,1500].forEach(function(ms){ setTimeout(bind,ms); }); });
  document.addEventListener('handPartialerLastet', function(){ [100,600,1500].forEach(function(ms){ setTimeout(bind,ms); }); });
  window.addEventListener('load', function(){ [100,800,1800].forEach(function(ms){ setTimeout(bind,ms); }); });
  setTimeout(bind,300);
})();
