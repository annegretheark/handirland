/* Rett i Lomma Håndverker - SysAdm full firmaredigering
   Fikser at SysAdm bare viser backup, og gjør alle hand_firma-rader redigerbare fra GUI.
   Endrer kun hand_firma. Supabase Auth/e-post for innlogging endres ikke her. */
(function(){
  'use strict';
  if (window.__HAND_SYSADM_EGET_FIRMA_FIX_20260707__) return;
  window.__HAND_SYSADM_EGET_FIRMA_FIX_20260707__ = true;

  function $(id){ return document.getElementById(id); }
  function txt(v){ return String(v == null ? '' : v); }
  function low(v){ return txt(v).trim().toLowerCase(); }
  function esc(v){ return txt(v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function val(id){ var e=$(id); return e && 'value' in e ? txt(e.value).trim() : ''; }
  function setVal(id,v){ var e=$(id); if(e && 'value' in e) e.value = v == null ? '' : txt(v); }
  function sb(){ return window.supabaseClient || (window.supabase && window.supabase.from ? window.supabase : null); }
  function show(el){ if(!el) return; el.hidden=false; el.classList.remove('skjult','hidden','modul-skjult'); el.style.display=''; el.style.visibility='visible'; el.removeAttribute('aria-hidden'); }
  function hide(el){ if(!el) return; el.hidden=true; el.classList.add('skjult','hidden'); el.style.display='none'; }
  function message(t,bad){ var e=$('nyHandKundeMelding') || $('sysadmBackupMelding'); if(e){ e.textContent=t||''; e.style.color=bad?'#fca5a5':'#86efac'; } else if(bad && t) alert(t); }
  function slugify(v){ return txt(v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''); }
  function appBase(){ return location.pathname.toLowerCase().indexOf('/rettilomma/') >= 0 ? location.origin + '/rettilomma/handverker/' : location.origin + '/handverker/'; }
  function link(slug){ return appBase() + '?firma=' + encodeURIComponent(slug || ''); }
  function firmaNavn(r){ return r && (r.navn || r.firmanavn || r.firma_navn || r.kundenavn || r.name || '') || ''; }
  function firmaEpost(r){ return r && (r.epost || r.email || '') || ''; }
  function firmaOrg(r){ return r && (r.orgnr || r.org_nr || r.organisasjonsnummer || r.mva_nr || '') || ''; }
  function firmaSlug(r){ return r && (r.linknavn || r.slug || slugify(firmaNavn(r) || firmaEpost(r) || r.id)) || ''; }
  function erSysadm(){
    var rolle = low(window.innloggetRolle || window.handInnloggetRolle || localStorage.getItem('innloggetRolle') || localStorage.getItem('handInnloggetRolle'));
    var epost = low(window.innloggetEpost || window.handInnloggetEpost || localStorage.getItem('innloggetEpost') || localStorage.getItem('handInnloggetEpost'));
    return window.erSystemadmin === true || window.handErGlobalSysadm === true || rolle === 'sysadm' || rolle === 'sysadmin' || rolle === 'systemadmin' || epost === 'greknuts@online.no' || localStorage.getItem('rilSysadminModus') === 'ja';
  }
  function ensureCss(){
    if($('handSysadmEgetFirmaCss')) return;
    var st=document.createElement('style'); st.id='handSysadmEgetFirmaCss';
    st.textContent = 'html.hand-sysadm-full #sysadminPanelSide,html.hand-sysadm-full #handSystemadminBlokk{display:block!important;visibility:visible!important} html.hand-sysadm-full #sysadminPanelSide.systemadmin-only{display:block!important} #handKundeAdminListe .hand-bedriftkort{display:block!important}';
    document.head.appendChild(st);
  }
  function visSysadmPanel(){
    ensureCss();
    localStorage.setItem('rilSysadminModus','ja');
    window.erSystemadmin = true;
    document.documentElement.classList.add('hand-sysadm-full','hand-is-sysadm','ril-verified-sysadm');
    var ids=['timerSide','jobberSide','fravaerSide','tilbudSide','backupSide','fakturaSide','varerSide','bilerSide','kundeSide','kunderSide','ansattSide','ansatteSide','firmaSide','testSide','testpanelSide','lonnPanel','lonnSide','modulerSide','adminSide','adminKonsollSide'];
    ids.forEach(function(id){ hide($(id)); });
    show($('appSide')); show($('sysadminPanelSide')); show($('handSystemadminBlokk'));
    var h=$('handSideOverskrift'); if(h) h.textContent='SysAdm';
    setTimeout(function(){ if(typeof window.handLastKundeliste === 'function') window.handLastKundeliste(); }, 50);
    return false;
  }
  function render(rows){
    var liste=$('handKundeAdminListe'); if(!liste) return;
    rows=(rows||[]).slice().sort(function(a,b){ return txt(firmaNavn(a)||firmaEpost(a)).localeCompare(txt(firmaNavn(b)||firmaEpost(b)),'nb'); });
    window.handAdminKunder = rows;
    window.handFirmaRows = rows;
    if(!rows.length){ liste.innerHTML='<div class="info">Ingen bedrifter funnet i hand_firma.</div>'; return; }
    liste.innerHTML = '<div style="margin-bottom:10px"><b>Fant '+rows.length+' bedrifter fra hand_firma.</b></div>' + rows.map(function(r,idx){
      var navn=firmaNavn(r), epost=firmaEpost(r), org=firmaOrg(r), slug=firmaSlug(r), lnk=r.kundelink || r.kunde_link || link(slug);
      return '<div class="hand-bedriftkort" style="margin:10px 0;padding:14px 16px;border:1px solid #334155;border-radius:10px;background:#111827">' +
        '<div style="display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap">' +
        '<div><div style="font-weight:700">'+esc(navn || '(uten navn)')+'</div>' +
        '<div>'+esc(epost || '(ingen e-post)')+'</div>' +
        (org ? '<div style="opacity:.85">Org.nr: '+esc(org)+'</div>' : '') +
        '<div style="opacity:.65;font-size:12px">ID: '+esc(r.id || '')+'</div></div>' +
        '<div style="white-space:nowrap"><button type="button" data-hand-sysadm-edit="'+idx+'">Rediger</button> <button type="button" class="secondary" data-hand-sysadm-copy="'+esc(lnk)+'">Kopier link</button></div>' +
        '</div></div>';
    }).join('');
  }
  async function lastKundeliste(){
    visBarePanel();
    var c=sb(), liste=$('handKundeAdminListe'); if(!liste || !c) return;
    if(!erSysadm()){ liste.innerHTML='<div class="melding">Bare SysAdm kan hente bedrifter.</div>'; return; }
    try{
      liste.innerHTML='<div class="info">Henter bedrifter fra hand_firma...</div>';
      var r=await c.from('hand_firma').select('*').limit(1000);
      if(r.error) throw r.error;
      render(r.data || []);
    }catch(e){ liste.innerHTML='<div class="melding">Kunne ikke hente bedrifter: '+esc(e.message || e)+'</div>'; }
  }
  function visBarePanel(){ ensureCss(); document.documentElement.classList.add('hand-sysadm-full'); show($('appSide')); show($('sysadminPanelSide')); show($('handSystemadminBlokk')); }
  function rediger(idx){
    visBarePanel();
    var rows=window.handAdminKunder || window.handFirmaRows || [];
    var r=rows[Number(idx)] || rows.find(function(x){ return txt(x.id) === txt(idx); });
    if(!r){ message('Fant ikke valgt bedrift. Trykk Oppdater bedriftsliste.', true); return; }
    var slug=firmaSlug(r);
    setVal('redigerHandKundeId', r.id || '');
    setVal('nyHandKundeNavn', firmaNavn(r));
    setVal('nyHandKundeEpost', firmaEpost(r));
    setVal('nyHandKundeTelefon', r.telefon || '');
    setVal('nyHandKundeAdresse', r.adresse || '');
    setVal('nyHandKundeOrgNr', firmaOrg(r));
    setVal('nyHandKundeLinknavn', slug);
    setVal('nyHandKundeLink', r.kundelink || r.kunde_link || link(slug));
    message('Redigerer: ' + (firmaNavn(r) || firmaEpost(r) || r.id));
    $('nyHandKundeEpost') && $('nyHandKundeEpost').focus();
  }
  function payload(){
    var navn=val('nyHandKundeNavn'); var epost=low(val('nyHandKundeEpost')); var slug=slugify(val('nyHandKundeLinknavn') || navn || epost);
    return { navn:navn, epost:epost, telefon:val('nyHandKundeTelefon') || null, adresse:val('nyHandKundeAdresse') || null, orgnr:val('nyHandKundeOrgNr') || null, linknavn:slug, system_type:'handverker' };
  }
  function missingCol(err){ var m=txt(err && err.message || err); return ((m.match(/Could not find the '([^']+)' column/i)||[])[1] || (m.match(/column "([^"]+)"/i)||[])[1] || ''); }
  function clean(p){ var o={}; Object.keys(p).forEach(function(k){ if(p[k] !== undefined && p[k] !== '') o[k]=p[k]; }); return o; }
  async function adaptiveSave(id,p){
    var c=sb(), data=clean(p), last=null;
    for(var i=0;i<20;i++){
      var r = id ? await c.from('hand_firma').update(data).eq('id',id).select('*').maybeSingle() : await c.from('hand_firma').insert([data]).select('*').maybeSingle();
      if(!r.error) return r.data || data;
      last=r.error; var col=missingCol(r.error); if(col && Object.prototype.hasOwnProperty.call(data,col)){ delete data[col]; continue; }
      throw r.error;
    }
    throw last || new Error('Kunne ikke lagre hand_firma');
  }
  async function lagre(){
    if(!erSysadm()){ message('Bare SysAdm kan lagre bedrift.', true); return; }
    var p=payload(), id=val('redigerHandKundeId');
    if(!p.navn){ message('Skriv firmanavn.', true); return; }
    if(!p.epost){ message('Skriv e-post.', true); return; }
    setVal('nyHandKundeLinknavn', p.linknavn); setVal('nyHandKundeLink', link(p.linknavn));
    try{
      message(id ? 'Lagrer bedrift...' : 'Oppretter bedrift...');
      var saved=await adaptiveSave(id,p);
      setVal('redigerHandKundeId', saved.id || id || '');
      message('Bedrift lagret i hand_firma. Innlogging/Auth er ikke endret.');
      await lastKundeliste();
    }catch(e){ console.error(e); message('Feil ved lagring: '+(e.message || e), true); }
  }
  function tom(){ ['redigerHandKundeId','nyHandKundeNavn','nyHandKundeEpost','nyHandKundeTelefon','nyHandKundeAdresse','nyHandKundeOrgNr','nyHandKundeLinknavn','nyHandKundePassord','nyHandKundeLink'].forEach(function(id){ setVal(id,''); }); message('Klar for ny bedrift.'); }
  function bind(){
    var sys=$('sysadminModeKnapp'); if(sys){ sys.textContent='SysAdm'; sys.type='button'; sys.onclick=function(e){ if(e) e.preventDefault(); return visSysadmPanel(); }; }
    var list=$('sysadminKundelisteKnapp'); if(list){ list.onclick=function(e){ if(e) e.preventDefault(); lastKundeliste(); return false; }; }
    var ny=$('sysadminNyKundeKnapp'); if(ny){ ny.onclick=function(e){ if(e) e.preventDefault(); tom(); visBarePanel(); $('nyHandKundeNavn') && $('nyHandKundeNavn').focus(); return false; }; }
    window.handVisSysadminPanel = visSysadmPanel;
    window.handAapneSysadmPanel = visSysadmPanel;
    window.visHandKundeAdminSide = visSysadmPanel;
    window.handLastKundeliste = lastKundeliste;
    window.handLastBedriftsliste = lastKundeliste;
    window.handRedigerKunde = rediger;
    window.handOpprettKundeDirekte = lagre;
    window.handLagreRedigertKunde = lagre;
    window.handNullstillKundeSkjema = tom;
  }
  document.addEventListener('click', function(e){
    var edit=e.target && e.target.closest && e.target.closest('[data-hand-sysadm-edit]');
    if(edit){ e.preventDefault(); rediger(edit.getAttribute('data-hand-sysadm-edit')); return false; }
    var copy=e.target && e.target.closest && e.target.closest('[data-hand-sysadm-copy]');
    if(copy){ e.preventDefault(); var t=copy.getAttribute('data-hand-sysadm-copy') || ''; navigator.clipboard && navigator.clipboard.writeText(t); message('Link kopiert.'); return false; }
  }, true);
  document.addEventListener('DOMContentLoaded', function(){ bind(); setTimeout(bind,300); });
  document.addEventListener('handPartialerLastet', function(){ bind(); setTimeout(bind,300); });
  window.addEventListener('load', function(){ bind(); setTimeout(bind,500); });
  bind();
})();
