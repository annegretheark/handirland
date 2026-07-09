/* HAND LOGIN SAFE FINAL 20260709
   Loaded last. Owns login click so older handlers cannot make the button look dead.
   Uses js/core/config.js -> window.supabaseClient, then loads user, role and assigned car.
*/
(function(){
  'use strict';
  if (window.__HAND_LOGIN_SAFE_FINAL__) return;
  window.__HAND_LOGIN_SAFE_FINAL__ = true;

  var busy = false;
  function byId(id){ return document.getElementById(id); }
  function txt(v){ return String(v == null ? '' : v).trim(); }
  function low(v){ return txt(v).toLowerCase(); }
  function msg(t, bad){
    var el = byId('loginMelding');
    if (el) { el.textContent = t || ''; el.style.color = bad ? '#fca5a5' : '#86efac'; }
    if (bad) console.error(t); else if (t) console.log(t);
  }
  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function timeout(p, ms, label){
    return Promise.race([
      p,
      new Promise(function(_, reject){ setTimeout(function(){ reject(new Error((label || 'Operasjon') + ' tok for lang tid.')); }, ms); })
    ]);
  }
  async function client(){
    for (var i=0; i<60; i++) {
      if (window.supabaseClient && window.supabaseClient.auth) return window.supabaseClient;
      if (window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        try {
          window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
          return window.supabaseClient;
        } catch(e) { console.warn('Kunne ikke opprette Supabase-klient:', e); }
      }
      await sleep(50);
    }
    throw new Error(window.handConfigFeil || 'Supabase-klienten mangler. Sjekk at js/core/config.js finnes og lastes.');
  }
  function bilTekst(bil){
    if (!bil) return '';
    var navn = txt(bil.navn || bil.fullt_navn || bil.name || bil.bilnavn || bil.merke || bil.modell || bil.type || 'Bil');
    var reg = txt(bil.regnr || bil.registreringsnummer || bil.reg_nr || bil.reg || bil.skilt || bil.kjennemerke || '');
    if (navn && reg && navn.indexOf(reg) === -1) return navn + ' - ' + reg;
    return navn || reg || txt(bil.id || 'Bil');
  }
  async function maybe(q){
    try { var r = await timeout(q, 8000, 'Databaseoppslag'); return (!r.error && r.data) ? r.data : null; }
    catch(e){ console.warn('Databaseoppslag feilet:', e); return null; }
  }
  async function oneByUserOrEmail(sb, table, email, uid){
    var r = null;
    if (uid) r = await maybe(sb.from(table).select('*').eq('user_id', uid).limit(1).maybeSingle());
    if (!r && email) r = await maybe(sb.from(table).select('*').ilike('epost', email).limit(1).maybeSingle());
    if (!r && email) r = await maybe(sb.from(table).select('*').ilike('email', email).limit(1).maybeSingle());
    return r || null;
  }
  async function setActiveCar(sb, ansatt){
    var bilId = txt(ansatt && (ansatt.standard_bil_id || ansatt.bil_id));
    if (!bilId) bilId = txt(localStorage.getItem('aktivBilId') || window.aktivBilId || '');
    var navn = '';
    if (bilId) {
      var bil = await maybe(sb.from('hand_bil').select('*').eq('id', bilId).limit(1).maybeSingle());
      navn = bilTekst(bil) || txt(localStorage.getItem('aktivBilNavn')) || ('Bil ' + bilId);
    }
    window.aktivBilId = bilId;
    window.aktivBilNavn = navn;
    try {
      if (bilId) localStorage.setItem('aktivBilId', bilId); else localStorage.removeItem('aktivBilId');
      if (navn) localStorage.setItem('aktivBilNavn', navn); else localStorage.removeItem('aktivBilNavn');
    } catch(_) {}
    ['bilValg','lagerBilValg','bilLagerBilValg','ansattStandardBil'].forEach(function(id){
      var sel = byId(id);
      if (!sel) return;
      if (bilId && Array.from(sel.options || []).some(function(o){return String(o.value) === String(bilId);})) sel.value = bilId;
      Array.from(sel.options || []).forEach(function(o){
        if (String(o.value) === String(bilId) && navn && (/^\d+$/.test(txt(o.textContent)) || txt(o.textContent) === bilId)) o.textContent = navn;
      });
    });
    var info = byId('aktivBilInfo');
    if (info) info.textContent = bilId ? ('Aktiv bil: ' + (navn || bilId)) : 'Aktiv bil: Velg bil';
  }
  function showApp(){
    var login = byId('loginSide'), nytt = byId('nyttPassordSide'), app = byId('appSide');
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-auth-ready','ril-role-ready','hand-role-ready');
    if (login) { login.classList.add('skjult'); login.hidden = true; login.style.display = 'none'; }
    if (nytt) { nytt.classList.add('skjult'); nytt.hidden = true; nytt.style.display = 'none'; }
    if (app) { app.classList.remove('skjult','hidden','ril-starter'); app.hidden = false; app.style.display = ''; app.style.visibility = 'visible'; }
  }
  async function afterLogin(sb, email, user){
    var uid = txt(user && user.id);
    var ansatt = await oneByUserOrEmail(sb, 'hand_ansatt', email, uid);
    var firmaBruker = await oneByUserOrEmail(sb, 'hand_firma_bruker', email, uid);
    var sys = false;
    try {
      var sr = await timeout(sb.from('hand_sysadm').select('id').ilike('epost', email).eq('aktiv', true).limit(1), 8000, 'Systemadmin-sjekk');
      sys = !sr.error && Array.isArray(sr.data) && sr.data.length > 0;
    } catch(_) {}
    var rolle = low((firmaBruker && firmaBruker.rolle) || (ansatt && ansatt.rolle) || '');
    if (sys) rolle = 'sysadm';
    var adminRole = ['admin','administrator','eier','owner','sysadm','sysadmin','systemadmin'].indexOf(rolle) >= 0;
    var vilAdmin = !!(byId('loginSomAdmin') && byId('loginSomAdmin').checked);
    window.innloggetEpost = email;
    window.innloggetUserId = uid;
    window.innloggetAnsattId = txt(ansatt && ansatt.id);
    window.innloggetRolle = rolle || (adminRole ? 'admin' : 'bruker');
    window.erSystemadmin = sys || ['sysadm','sysadmin','systemadmin'].indexOf(rolle) >= 0;
    window.erAdmin = window.erSystemadmin || (adminRole && (vilAdmin || adminRole));
    window.aktivFirmaId = txt((firmaBruker && firmaBruker.firma_id) || (ansatt && ansatt.firma_id) || window.aktivFirmaId || '');
    try {
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
      localStorage.setItem('innloggetUserId', uid);
      localStorage.setItem('authUserId', uid);
      localStorage.setItem('innloggetAnsattId', window.innloggetAnsattId || '');
      localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
      localStorage.setItem('rilAdminModus', window.erAdmin ? 'ja' : 'nei');
      if (window.erSystemadmin) localStorage.setItem('rilSysadminModus','ja'); else localStorage.removeItem('rilSysadminModus');
      if (window.aktivFirmaId) {
        localStorage.setItem('aktivFirmaId', window.aktivFirmaId);
        localStorage.setItem('firmaId', window.aktivFirmaId);
        localStorage.setItem('firma_id', window.aktivFirmaId);
      }
    } catch(_) {}
    document.documentElement.classList.toggle('ril-admin-ready', !!window.erAdmin);
    msg('Innlogging ok. Laster app ...');
    try { if (typeof window.settInnloggetBrukerVisning === 'function') window.settInnloggetBrukerVisning(); } catch(_) {}
    try { if (typeof window.visApp === 'function') await window.visApp(); else showApp(); } catch(e) { console.warn('visApp feilet, viser app direkte:', e); showApp(); }
    await setActiveCar(sb, ansatt);
    setTimeout(function(){
      try { if (typeof window.lastBiler === 'function') window.lastBiler(); } catch(_) {}
      try { if (typeof window.fyllAlleBilvalg === 'function') window.fyllAlleBilvalg(); } catch(_) {}
      try { if (typeof window.oppdaterAktivBilVisning === 'function') window.oppdaterAktivBilVisning(); } catch(_) {}
      try { if (!window.erAdmin && typeof window.visTimerSide === 'function') window.visTimerSide(); } catch(_) {}
    }, 200);
  }
  async function doLogin(e){
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (busy) return false;
    busy = true;
    var btn = byId('loginKnapp');
    if (btn) { btn.disabled = true; btn.textContent = 'Logger inn ...'; }
    try {
      msg('Logger inn ...');
      var email = low(byId('loginEpost') && byId('loginEpost').value);
      var password = String((byId('loginPassord') && byId('loginPassord').value) || '');
      if (!email || !password) { msg('Skriv inn e-post og passord.', true); return false; }
      var sb = await client();
      msg('Kontrollerer bruker ...');
      var res = await timeout(sb.auth.signInWithPassword({ email: email, password: password }), 15000, 'Innlogging mot Supabase');
      if (res && res.error) { msg('Innlogging feilet: ' + (res.error.message || 'ukjent feil'), true); return false; }
      var u = await timeout(sb.auth.getUser(), 8000, 'Henting av bruker');
      await afterLogin(sb, email, u && u.data && u.data.user);
      msg('');
      return false;
    } catch(err) {
      console.error('Login safe final feilet:', err);
      msg('Innlogging stoppet: ' + (err && err.message ? err.message : String(err)), true);
      return false;
    } finally {
      busy = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Logg inn'; }
    }
  }
  function bind(){
    var btn = byId('loginKnapp');
    if (!btn) return;
    btn.type = 'button'; btn.disabled = false; btn.hidden = false;
    btn.style.pointerEvents = 'auto'; btn.style.visibility = 'visible';
    btn.onclick = doLogin;
  }
  document.addEventListener('click', function(e){
    var t = e.target && e.target.closest && e.target.closest('#loginKnapp');
    if (!t) return;
    return doLogin(e);
  }, true);
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Enter') return;
    var a = document.activeElement;
    if (!a || (a.id !== 'loginEpost' && a.id !== 'loginPassord')) return;
    return doLogin(e);
  }, true);
  window.handSafeLogin = doLogin;
  window.loggInn = doLogin;
  document.addEventListener('DOMContentLoaded', bind);
  document.addEventListener('handPartialerLastet', bind);
  window.addEventListener('load', function(){ bind(); setTimeout(bind, 300); });
  setTimeout(bind, 0); setTimeout(bind, 500); setTimeout(bind, 1500);
})();
