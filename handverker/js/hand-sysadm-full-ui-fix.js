/* Rett i Lomma - SysAdm full UI + redigerbar firmaepost
   2026-07-06
   - Tvinger frem hele SysAdm-panelet (ikke bare backup) naar SysAdm aapnes.
   - Henter alle bedrifter fra hand_firma, ogsaa Greknuts/systemfirma.
   - Rediger e-post i GUI og lagrer tilbake til hand_firma.
   - Ved e-postendring oppdateres ogsaa hand_firma_bruker og hand_ansatt for samme firma/gammel e-post.
*/
(function(){
  'use strict';
  if (window.__HAND_SYSADM_FULL_UI_FIX_20260706__) return;
  window.__HAND_SYSADM_FULL_UI_FIX_20260706__ = true;

  function $(id){ return document.getElementById(id); }
  function s(v){ return String(v == null ? '' : v); }
  function n(v){ return s(v).trim().toLowerCase(); }
  function esc(v){ return s(v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function val(id){ var e=$(id); return e && 'value' in e ? s(e.value).trim() : ''; }
  function setVal(id,v){ var e=$(id); if(e && 'value' in e) e.value = v == null ? '' : s(v); }
  function client(){ return window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null); }
  function msg(t, feil){ var e=$('nyHandKundeMelding') || $('sysadmBackupMelding'); if(e){ e.textContent=t||''; e.style.color=feil?'#fca5a5':'#86efac'; } else if(feil && t) alert(t); }
  function slugify(v){ return s(v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''); }
  function appBase(){ return location.pathname.toLowerCase().indexOf('/rettilomma/')>=0 ? location.origin + '/rettilomma/handverker/' : location.origin + '/handverker/'; }
  function kundelink(slug){ return appBase() + '?firma=' + encodeURIComponent(slug || ''); }
  function show(el){ if(!el) return; el.hidden=false; el.classList.remove('skjult','hidden','modul-skjult'); el.style.removeProperty('display'); el.style.removeProperty('visibility'); el.style.display=''; el.style.visibility='visible'; el.removeAttribute('aria-hidden'); }
  function hide(el){ if(!el) return; el.hidden=true; el.classList.add('skjult','hidden'); el.style.display='none'; el.style.visibility='hidden'; el.setAttribute('aria-hidden','true'); }
  function isSys(){ var r=n(window.innloggetRolle || window.handInnloggetRolle || localStorage.getItem('handInnloggetRolle') || localStorage.getItem('innloggetRolle')); var e=n(window.innloggetEpost || window.handInnloggetEpost || localStorage.getItem('handInnloggetEpost') || localStorage.getItem('innloggetEpost')); return window.erSystemadmin===true || window.handErGlobalSysadm===true || ['sysadm','sysadmin','systemadmin'].indexOf(r)>=0 || e==='greknuts@online.no' || localStorage.getItem('rilSysadminModus')==='ja'; }
  function firmaNavn(r){ return r.navn || r.firmanavn || r.firma_navn || r.name || r.kundenavn || ''; }
  function firmaEpost(r){ return r.epost || r.email || ''; }
  function firmaAdresse(r){ return r.adresse || r.adresselinje || ''; }
  function firmaOrg(r){ return r.orgnr || r.org_nr || r.organisasjonsnummer || r.mva_nr || ''; }
  function firmaSlug(r){ return r.linknavn || r.slug || slugify(firmaNavn(r) || firmaEpost(r) || r.id); }

  function ensureCss(){
    if($('handSysadmFullUiCss')) return;
    var st=document.createElement('style');
    st.id='handSysadmFullUiCss';
    st.textContent='html.ril-sysadm-full-ui #sysadminPanelSide{display:block!important;visibility:visible!important} html.ril-sysadm-full-ui #handSystemadminBlokk{display:block!important;visibility:visible!important} #handKundeAdminListe .hand-bedriftkort input{width:100%}';
    document.head.appendChild(st);
  }

  function enterSysadmUi(){
    ensureCss();
    document.documentElement.classList.remove('ril-topmenu-only','ril-greknuts-admin-blank','hand-role-locking');
    document.documentElement.classList.add('ril-side-selected','ril-auth-ready','ril-role-ready','ril-verified-sysadm','ril-sysadm-full-ui','hand-is-sysadm');
    localStorage.setItem('rilSysadminModus','ja');
    window.erSystemadmin=true;
    var app=$('appSide'), panel=$('sysadminPanelSide'), block=$('handSystemadminBlokk');
    show(app); show(panel); show(block);
    var h=$('handSideOverskrift'); if(h) h.textContent='SysAdm';
  }

  function payload(){
    var navn=val('nyHandKundeNavn');
    var epost=n(val('nyHandKundeEpost'));
    var slug=slugify(val('nyHandKundeLinknavn') || navn || epost);
    return { navn:navn, epost:epost, telefon:val('nyHandKundeTelefon') || null, adresse:val('nyHandKundeAdresse') || null, orgnr:val('nyHandKundeOrgNr') || null, linknavn:slug, system_type:'handverker', aktiv:true };
  }
  function missingCol(err){ var m=s(err && err.message || err); return ((m.match(/Could not find the '([^']+)' column/i)||[])[1] || (m.match(/column "([^"]+)"/i)||[])[1] || ''); }
  function clean(p){ var o={}; Object.keys(p||{}).forEach(function(k){ if(p[k]!==undefined && p[k]!==null && p[k]!=='' ) o[k]=p[k]; }); return o; }
  async function adaptiveUpdate(table,id,payload){
    var c=client(), p=clean(payload), last=null;
    for(var i=0;i<20;i++){
      var r=await c.from(table).update(p).eq('id',id).select('*').maybeSingle();
      if(!r.error) return r.data || p;
      last=r.error; var col=missingCol(r.error); if(col && Object.prototype.hasOwnProperty.call(p,col)){ delete p[col]; continue; }
      throw r.error;
    }
    throw last || new Error('Kunne ikke oppdatere '+table);
  }
  async function adaptiveInsert(table,payload){
    var c=client(), p=clean(payload), last=null;
    for(var i=0;i<20;i++){
      var r=await c.from(table).insert([p]).select('*').maybeSingle();
      if(!r.error) return r.data || p;
      last=r.error; var col=missingCol(r.error); if(col && Object.prototype.hasOwnProperty.call(p,col)){ delete p[col]; continue; }
      throw r.error;
    }
    throw last || new Error('Kunne ikke opprette '+table);
  }

  async function hentFriskAuthSession(c){
    if(!c || !c.auth) throw new Error('Supabase Auth-klient er ikke tilgjengelig.');
    var sr=await c.auth.getSession();
    var session=sr && sr.data && sr.data.session;
    if(sr && sr.error) throw sr.error;

    // Oppdater token før Edge-kallet. Dette retter 401 etter lang lokal økt
    // eller etter bytte mellom Supabase-prosjekter.
    try{
      var now=Math.floor(Date.now()/1000);
      if(!session || !session.access_token || !session.expires_at || Number(session.expires_at) < now + 120){
        var rr=await c.auth.refreshSession();
        if(rr && rr.error) throw rr.error;
        session=rr && rr.data && rr.data.session;
      }
    }catch(refreshError){
      throw new Error('Innloggingen kunne ikke fornyes. Logg ut og inn igjen. '+(refreshError && refreshError.message || refreshError));
    }
    if(!session || !session.access_token) throw new Error('Ingen gyldig innlogging. Logg ut og inn igjen.');
    return session;
  }

  async function syncFirmaAuthEpost(firmaId, gammelEpost, nyEpost){
    gammelEpost=n(gammelEpost); nyEpost=n(nyEpost);
    if(!firmaId || !nyEpost || gammelEpost===nyEpost) return { skipped:true };
    var c=client();
    if(!c) throw new Error('Supabase-klienten er ikke tilgjengelig.');
    msg('Fornyer innlogging og oppdaterer e-post i Supabase Auth...');

    var session=await hentFriskAuthSession(c);
    var payload={ firma_id:firmaId, old_email:gammelEpost, new_email:nyEpost };
    var base=s((c && c.supabaseUrl) || window.SUPABASE_URL || (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_URL)).replace(/\/$/,'');
    if(!base) throw new Error('Fant ikke SUPABASE_URL i appen.');

    // Direkte kall med eksplisitt, ny access token. Dette unngår at functions.invoke
    // bruker en gammel Authorization-header fra en tidligere lokal sesjon.
    var response=await fetch(base+'/functions/v1/endrehandepost', {
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':'Bearer '+session.access_token
      },
      body:JSON.stringify(payload)
    });
    var data=null;
    try{ data=await response.json(); }catch(_){ data=null; }

    if(response.status===401){
      throw new Error('Edge Function avviste innloggingen (401). Logg helt ut, last siden på nytt og logg inn i samme Supabase-prosjekt som Edge Function. '+(data && (data.details || data.error) || ''));
    }
    if(!response.ok){
      throw new Error('Edge Function endrehandepost feilet (HTTP '+response.status+'): '+(data && (data.error || data.details || data.message) || 'ukjent feil'));
    }
    if(!data || data.ok!==true || data.authUpdated!==true){
      throw new Error('Auth ble ikke oppdatert: '+(data && (data.error || data.details || data.message) || 'ukjent svar fra Edge Function'));
    }
    return data;
  }

  async function syncAdminEpost(firmaId, navn, gammelEpost, nyEpost){
    var c=client(); if(!c || !firmaId || !nyEpost) return;
    var baseAnsatt={ firma_id:firmaId, navn:navn || nyEpost, epost:nyEpost, rolle:'admin', aktiv:true, er_admin:true };
    var baseBruker={ firma_id:firmaId, epost:nyEpost, rolle:'admin' };
    try{
      var q=c.from('hand_ansatt').select('id,epost').eq('firma_id',firmaId).limit(20);
      if(gammelEpost) q=q.ilike('epost',gammelEpost);
      var r=await q;
      if(!r.error && r.data && r.data.length){ for(var i=0;i<r.data.length;i++) await adaptiveUpdate('hand_ansatt', r.data[i].id, baseAnsatt); }
      else await adaptiveInsert('hand_ansatt', baseAnsatt);
    }catch(e){ console.warn('Kunne ikke synke hand_ansatt e-post:', e); }
    try{
      var qb=c.from('hand_firma_bruker').select('id,epost').eq('firma_id',firmaId).limit(20);
      if(gammelEpost) qb=qb.ilike('epost',gammelEpost);
      var rb=await qb;
      if(!rb.error && rb.data && rb.data.length){ for(var j=0;j<rb.data.length;j++) await c.from('hand_firma_bruker').update(baseBruker).eq('id',rb.data[j].id); }
      else await c.from('hand_firma_bruker').insert([baseBruker]);
    }catch(e){ console.warn('Kunne ikke synke hand_firma_bruker e-post:', e); }
  }

  function renderFirma(rows){
    var liste=$('handKundeAdminListe'); if(!liste) return;
    rows=(rows||[]).slice().sort(function(a,b){ return s(firmaNavn(a)||firmaEpost(a)).localeCompare(s(firmaNavn(b)||firmaEpost(b)),'nb'); });
    window.handFirmaRowsV10=rows; window.handAdminKunder=rows;
    if(!rows.length){ liste.innerHTML='<div class="melding">Ingen bedrifter funnet i hand_firma.</div>'; return; }
    liste.innerHTML='<div style="margin-bottom:10px"><b>Fant '+rows.length+' bedrifter fra hand_firma.</b></div>'+rows.map(function(r,idx){
      var navn=firmaNavn(r), epost=firmaEpost(r), adr=firmaAdresse(r), org=firmaOrg(r), slug=firmaSlug(r), link=r.kundelink || r.kunde_link || kundelink(slug);
      return '<div class="hand-bedriftkort" style="margin:10px 0;padding:14px 16px;border:1px solid #1f2937;border-radius:10px;background:#111827">'+
        '<div style="display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap">'+
        '<div><div style="font-weight:700">'+esc(navn||'(uten navn)')+'</div>'+
        (epost?'<div>'+esc(epost)+'</div>':'')+(adr?'<div>'+esc(adr)+'</div>':'')+(org?'<div style="opacity:.8">Org.nr: '+esc(org)+'</div>':'')+
        '<div style="opacity:.6;font-size:12px">hand_firma</div></div>'+
        '<div style="white-space:nowrap"><button type="button" data-hand-edit-fullui="'+idx+'">Rediger</button> <button type="button" data-hand-copy-fullui="'+esc(link)+'">Kopier link</button></div></div></div>';
    }).join('');
  }

  window.handLastKundeliste = async function(){
    enterSysadmUi();
    var c=client(), liste=$('handKundeAdminListe'); if(!liste || !c) return;
    if(!isSys()){ liste.innerHTML='<div class="melding">Bare SysAdm kan hente bedrifter.</div>'; return; }
    try{
      liste.innerHTML='<div class="info">Henter bedrifter fra hand_firma...</div>';
      var r=await c.from('hand_firma').select('*').limit(1000);
      if(r.error) throw r.error;
      renderFirma(r.data || []);
    }catch(e){ liste.innerHTML='<div class="melding">Kunne ikke hente bedrifter: '+esc(e.message||e)+'</div>'; }
  };
  window.handLastBedriftsliste = window.handLastKundeliste;

  window.handRedigerKunde = function(idx){
    enterSysadmUi();
    var rows=window.handFirmaRowsV10 || window.handAdminKunder || [];
    var r=rows[Number(idx)] || rows.find(function(x){ return s(x.id)===s(idx); });
    if(!r){ msg('Fant ikke valgt bedrift. Hent listen pa nytt.', true); return; }
    setVal('redigerHandKundeId', r.id || '');
    setVal('nyHandKundeNavn', firmaNavn(r));
    setVal('nyHandKundeEpost', firmaEpost(r));
    setVal('nyHandKundeTelefon', r.telefon || '');
    setVal('nyHandKundeAdresse', firmaAdresse(r));
    setVal('nyHandKundeOrgNr', firmaOrg(r));
    setVal('nyHandKundeLinknavn', firmaSlug(r));
    setVal('nyHandKundeLink', r.kundelink || r.kunde_link || kundelink(firmaSlug(r)));
    var e=$('nyHandKundeEpost'); if(e) e.dataset.gammelEpost = firmaEpost(r);
    msg('Redigerer: '+(firmaNavn(r)||firmaEpost(r)||r.id));
    var block=$('handSystemadminBlokk'); show(block); if(block && block.scrollIntoView) block.scrollIntoView({behavior:'smooth', block:'start'});
    try{ if(typeof window.handVisModulerUnderRedigerFirma==='function') window.handVisModulerUnderRedigerFirma(r.id); }catch(e2){}
  };

  window.handLagreRedigertKunde = async function(){
    try{
      enterSysadmUi();
      var id=val('redigerHandKundeId'); if(!id) throw new Error('Velg en bedrift fra listen først.');
      var p=payload(); if(!p.navn) throw new Error('Skriv firmanavn.'); if(!p.epost) throw new Error('Skriv e-post.');
      setVal('nyHandKundeLinknavn',p.linknavn); setVal('nyHandKundeLink',kundelink(p.linknavn));
      var old=($('nyHandKundeEpost') && $('nyHandKundeEpost').dataset.gammelEpost) || '';
      if(n(old)!==n(p.epost)) await syncFirmaAuthEpost(id, old, p.epost);
      await adaptiveUpdate('hand_firma', id, p);
      await syncAdminEpost(id, p.navn, old, p.epost);
      if($('nyHandKundeEpost')) $('nyHandKundeEpost').dataset.gammelEpost = p.epost;
      msg(n(old)!==n(p.epost) ? 'Bedrift, adminrader og Supabase Auth er oppdatert.' : 'Bedrift oppdatert.');
      await window.handLastKundeliste();
    }catch(e){ msg('Feil: '+(e.message||e), true); }
  };

  window.handOpprettKundeDirekte = async function(){
    try{
      enterSysadmUi();
      var p=payload(); if(!p.navn) throw new Error('Skriv firmanavn.'); if(!p.epost) throw new Error('Skriv e-post.');
      setVal('nyHandKundeLinknavn',p.linknavn); setVal('nyHandKundeLink',kundelink(p.linknavn));
      var firma=await adaptiveInsert('hand_firma', p);
      await syncAdminEpost(firma.id, p.navn, '', p.epost);
      setVal('redigerHandKundeId', firma.id || '');
      if($('nyHandKundeEpost')) $('nyHandKundeEpost').dataset.gammelEpost = p.epost;
      msg('Bedrift opprettet.');
      await window.handLastKundeliste();
    }catch(e){ msg('Feil: '+(e.message||e), true); }
  };

  window.handNullstillKundeSkjema=function(){
    ['redigerHandKundeId','nyHandKundeNavn','nyHandKundeEpost','nyHandKundeTelefon','nyHandKundeAdresse','nyHandKundeOrgNr','nyHandKundeLinknavn','nyHandKundePassord','nyHandKundeLink'].forEach(function(id){ setVal(id,''); });
    var e=$('nyHandKundeEpost'); if(e) delete e.dataset.gammelEpost;
    enterSysadmUi(); msg('Klar for ny bedrift.'); var n1=$('nyHandKundeNavn'); if(n1) n1.focus();
  };
  window.handKopierTekst=async function(t){ try{ await navigator.clipboard.writeText(t||''); msg('Kopiert.'); }catch(e){ msg('Kopier manuelt: '+t); } };
  window.handKopierKundelinkDirekte=function(){ var link=val('nyHandKundeLink') || kundelink(slugify(val('nyHandKundeLinknavn')||val('nyHandKundeNavn')||val('nyHandKundeEpost'))); setVal('nyHandKundeLink',link); window.handKopierTekst(link); };

  function bind(){
    ensureCss();
    var sys=$('sysadminModeKnapp'); if(sys){ sys.onclick=function(e){ if(e){e.preventDefault(); e.stopPropagation();} enterSysadmUi(); setTimeout(window.handLastKundeliste,80); return false; }; }
    var liste=$('sysadminKundelisteKnapp'); if(liste){ liste.onclick=function(e){ if(e)e.preventDefault(); window.handLastKundeliste(); return false; }; }
    var ny=$('sysadminNyKundeKnapp'); if(ny){ ny.onclick=function(e){ if(e)e.preventDefault(); window.handNullstillKundeSkjema(); return false; }; }
    var n1=$('nyHandKundeNavn'); if(n1 && n1.dataset.fullUiSlug!=='1'){ n1.dataset.fullUiSlug='1'; n1.addEventListener('input',function(){ var slug=slugify(val('nyHandKundeNavn')); setVal('nyHandKundeLinknavn',slug); setVal('nyHandKundeLink',kundelink(slug)); }); }
    if(localStorage.getItem('rilSysadminModus')==='ja' && isSys()) setTimeout(function(){ enterSysadmUi(); window.handLastKundeliste(); }, 100);
  }
  document.addEventListener('click',function(ev){
    var t=ev.target && ev.target.closest && ev.target.closest('[data-hand-edit-fullui],[data-hand-copy-fullui],button[onclick*="handOpprettKundeDirekte"],button[onclick*="handLagreRedigertKunde"],button[onclick*="handKopierKundelinkDirekte"]');
    if(!t) return;
    if(t.getAttribute('data-hand-edit-fullui')){ ev.preventDefault(); ev.stopImmediatePropagation(); window.handRedigerKunde(t.getAttribute('data-hand-edit-fullui')); return false; }
    if(t.getAttribute('data-hand-copy-fullui')){ ev.preventDefault(); ev.stopImmediatePropagation(); window.handKopierTekst(t.getAttribute('data-hand-copy-fullui')); return false; }
    var oc=s(t.getAttribute('onclick'));
    if(oc.indexOf('handOpprettKundeDirekte')>=0){ ev.preventDefault(); ev.stopImmediatePropagation(); window.handOpprettKundeDirekte(); return false; }
    if(oc.indexOf('handLagreRedigertKunde')>=0){ ev.preventDefault(); ev.stopImmediatePropagation(); window.handLagreRedigertKunde(); return false; }
    if(oc.indexOf('handKopierKundelinkDirekte')>=0){ ev.preventDefault(); ev.stopImmediatePropagation(); window.handKopierKundelinkDirekte(); return false; }
  }, true);
  document.addEventListener('handPartialerLastet',function(){ [50,300,1000].forEach(function(ms){ setTimeout(bind,ms); }); });
  document.addEventListener('DOMContentLoaded',function(){ [50,300,1000].forEach(function(ms){ setTimeout(bind,ms); }); });
  window.addEventListener('load',function(){ [100,500,1500].forEach(function(ms){ setTimeout(bind,ms); }); });
  setTimeout(bind,100);
})();
