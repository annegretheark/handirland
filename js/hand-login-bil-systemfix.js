/* RIL SYSTEMFIX 20260709
   Laster helt sist og overstyrer død login uten å kalle gammel login-kode.
   Retter også visning av valgt bil slik at ID/tall oversettes til navn/regnr.
*/
(function () {
  'use strict';
  if (window.__handLoginBilSystemfix20260709) return;
  window.__handLoginBilSystemfix20260709 = true;

  function $(id) { return document.getElementById(id); }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function norm(v) { return txt(v).toLowerCase(); }
  function msg(t, feil) {
    var m = $('loginMelding');
    if (m) {
      m.textContent = t || '';
      m.style.display = 'block';
      m.style.visibility = 'visible';
      m.style.color = feil ? '#fecaca' : '';
    }
    if (feil) console.error(t); else if (t) console.log(t);
  }
  function withTimeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' tok for lang tid.')); }, ms);
      })
    ]);
  }
  function show(el) {
    if (!el) return;
    el.hidden = false;
    el.classList.remove('skjult', 'hidden', 'modul-skjult');
    el.style.display = '';
    el.style.visibility = '';
    el.style.pointerEvents = '';
    el.removeAttribute('aria-hidden');
  }
  function hide(el) {
    if (!el) return;
    el.hidden = true;
    el.classList.add('skjult', 'hidden');
    el.style.display = 'none';
    el.setAttribute('aria-hidden', 'true');
  }
  function ensureLoginReady() {
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');
    var login = $('loginSide');
    var app = $('appSide');
    var btn = $('loginKnapp');
    if (login && (!app || app.style.display === 'none' || app.classList.contains('skjult'))) show(login);
    if (btn) {
      btn.type = 'button';
      btn.disabled = false;
      btn.hidden = false;
      btn.style.pointerEvents = 'auto';
      btn.style.visibility = 'visible';
      btn.removeAttribute('aria-hidden');
      btn.dataset.systemfixLogin = '1';
      btn.onclick = systemLogin;
    }
    ['loginEpost', 'loginPassord'].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.disabled = false;
        el.hidden = false;
        el.style.pointerEvents = 'auto';
        el.style.visibility = 'visible';
      }
    });
  }
  async function getClient() {
    if (window.supabaseClient && window.supabaseClient.auth) return window.supabaseClient;
    if (typeof window.handVentPaSupabaseKlient === 'function') {
      try { return await withTimeout(window.handVentPaSupabaseKlient(), 4000, 'Supabase-oppsett'); }
      catch (e) { console.warn('handVentPaSupabaseKlient feilet:', e); }
    }
    if ((!window.supabaseClient || !window.supabaseClient.auth) && window.supabase && typeof window.supabase.createClient === 'function') {
      var url = txt(window.SUPABASE_URL || (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_URL));
      var key = txt(window.SUPABASE_ANON_KEY || (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_ANON_KEY));
      if (url && key) {
        window.supabaseClient = window.supabase.createClient(url.replace(/\/$/, ''), key, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage }
        });
      }
    }
    if (!window.supabaseClient || !window.supabaseClient.auth) {
      throw new Error(window.handConfigFeil || 'Supabase-klienten mangler. Sjekk at js/core/config.js inneholder URL og anon key, og at Supabase-scriptet lastes.');
    }
    return window.supabaseClient;
  }
  function bilNavn(bil) {
    if (!bil) return '';
    var navn = txt(bil.navn || bil.bilnavn || bil.name || bil.merke || bil.modell || bil.type || 'Bil');
    var reg = txt(bil.regnr || bil.registreringsnummer || bil.reg_nr || bil.reg || bil.skilt || bil.nummer);
    return navn + (reg ? ' - ' + reg : '');
  }
  async function hentBilNavn(c, bilId) {
    if (!bilId) return '';
    try {
      var r = await withTimeout(c.from('hand_bil').select('*').eq('id', bilId).limit(1).maybeSingle(), 6000, 'Henting av bil');
      if (!r.error && r.data) return bilNavn(r.data) || String(bilId);
    } catch (e) { console.warn('Kunne ikke hente bilnavn:', e); }
    return String(bilId);
  }
  function setAktivBil(id, navn) {
    var bid = id ? String(id) : '';
    var bnavn = navn || '';
    window.aktivBilId = bid;
    window.aktivBilNavn = bnavn;
    try {
      if (bid) localStorage.setItem('aktivBilId', bid); else localStorage.removeItem('aktivBilId');
      if (bnavn) localStorage.setItem('aktivBilNavn', bnavn); else localStorage.removeItem('aktivBilNavn');
    } catch (_) {}
    if (typeof window.oppdaterAktivBilVisning === 'function') {
      try { window.oppdaterAktivBilVisning(); } catch (e) { console.warn(e); }
    }
  }
  async function finnBrukerdata(c, user, email) {
    var out = { ansatt: null, firmaBruker: null, rolle: '', firmaId: '', bilId: '' };
    var userId = txt(user && user.id);
    async function maybe(q) { try { var r = await withTimeout(q, 6000, 'Databaseoppslag'); return (!r.error && r.data) ? r.data : null; } catch (_) { return null; } }
    if (userId) out.firmaBruker = await maybe(c.from('hand_firma_bruker').select('*').eq('user_id', userId).limit(1).maybeSingle());
    if (!out.firmaBruker && email) out.firmaBruker = await maybe(c.from('hand_firma_bruker').select('*').ilike('epost', email).limit(1).maybeSingle());
    if (userId) out.ansatt = await maybe(c.from('hand_ansatt').select('*').eq('user_id', userId).neq('aktiv', false).limit(1).maybeSingle());
    if (!out.ansatt && email) out.ansatt = await maybe(c.from('hand_ansatt').select('*').ilike('epost', email).neq('aktiv', false).limit(1).maybeSingle());
    out.rolle = norm((out.firmaBruker && out.firmaBruker.rolle) || (out.ansatt && out.ansatt.rolle));
    out.firmaId = txt((out.firmaBruker && out.firmaBruker.firma_id) || (out.ansatt && out.ansatt.firma_id));
    out.bilId = txt((out.ansatt && (out.ansatt.standard_bil_id || out.ansatt.bil_id)) || localStorage.getItem('aktivBilId'));
    return out;
  }
  async function visAppEtterLogin() {
    if (typeof window.visApp === 'function') {
      await window.visApp();
    } else {
      hide($('loginSide'));
      hide($('nyttPassordSide'));
      show($('appSide'));
    }
  }
  async function systemLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    ensureLoginReady();
    var email = norm($('loginEpost') && $('loginEpost').value);
    var password = String(($('loginPassord') && $('loginPassord').value) || '');
    if (!email || !password) { msg('Skriv inn e-post og passord.', true); return false; }
    var btn = $('loginKnapp');
    try {
      if (btn) btn.disabled = true;
      msg('Logger inn ...');
      var c = await getClient();
      var res = await withTimeout(c.auth.signInWithPassword({ email: email, password: password }), 15000, 'Innlogging mot Supabase');
      if (res.error) { msg('Innlogging feilet: ' + res.error.message, true); return false; }
      var userRes = await withTimeout(c.auth.getUser(), 8000, 'Henting av bruker');
      var user = userRes && userRes.data && userRes.data.user;
      window.innloggetEpost = email;
      window.innloggetUserId = user && user.id || '';
      try {
        localStorage.setItem('handInnloggetEpost', email);
        localStorage.setItem('innloggetEpost', email);
        if (window.innloggetUserId) {
          localStorage.setItem('innloggetUserId', window.innloggetUserId);
          localStorage.setItem('authUserId', window.innloggetUserId);
        }
      } catch (_) {}
      msg('Innlogging ok. Laster brukerdata ...');
      var bd = await finnBrukerdata(c, user, email);
      window.innloggetAnsattId = bd.ansatt && bd.ansatt.id || '';
      window.aktivFirmaId = bd.firmaId || window.aktivFirmaId || '';
      window.innloggetRolle = bd.rolle || 'bruker';
      window.erSystemadmin = ['sysadm', 'sysadmin', 'systemadmin'].indexOf(window.innloggetRolle) !== -1;
      window.erAdmin = window.erSystemadmin || ['admin', 'administrator', 'eier', 'owner'].indexOf(window.innloggetRolle) !== -1;
      try {
        if (window.innloggetAnsattId) localStorage.setItem('innloggetAnsattId', window.innloggetAnsattId);
        if (window.aktivFirmaId) {
          localStorage.setItem('aktivFirmaId', window.aktivFirmaId);
          localStorage.setItem('firmaId', window.aktivFirmaId);
          localStorage.setItem('firma_id', window.aktivFirmaId);
        }
        localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
        localStorage.setItem('rilAdminModus', window.erAdmin ? 'ja' : 'nei');
      } catch (_) {}
      if (bd.bilId) setAktivBil(bd.bilId, await hentBilNavn(c, bd.bilId));
      document.documentElement.classList.remove('hand-role-locking');
      document.documentElement.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');
      document.documentElement.classList.toggle('ril-admin-ready', !!window.erAdmin);
      await visAppEtterLogin();
      setTimeout(function () {
        try { if (typeof window.oppdaterAktivBilVisning === 'function') window.oppdaterAktivBilVisning(); } catch (_) {}
        try { if (typeof window.fyllAlleBilvalg === 'function') window.fyllAlleBilvalg(); } catch (_) {}
        try { if (!window.erAdmin && typeof window.visTimerSide === 'function') window.visTimerSide(); } catch (_) {}
      }, 50);
      msg('');
      return false;
    } catch (err) {
      console.error('Systemfix login stoppet:', err);
      msg('Innlogging stoppet: ' + (err && err.message ? err.message : String(err)), true);
      return false;
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  function clickCapture(e) {
    var t = e.target && e.target.closest && e.target.closest('#loginKnapp');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    systemLogin(e);
  }
  function enterCapture(e) {
    if (e.key !== 'Enter') return;
    var a = document.activeElement;
    if (!a || (a.id !== 'loginEpost' && a.id !== 'loginPassord')) return;
    e.preventDefault();
    e.stopPropagation();
    systemLogin(e);
  }
  function patchBilVisning() {
    var id = txt(window.aktivBilId || localStorage.getItem('aktivBilId'));
    var navn = txt(window.aktivBilNavn || localStorage.getItem('aktivBilNavn'));
    if (!id) return;
    if (!navn || navn === id || /^\d+$/.test(navn)) navn = 'Bil ' + id;
    var kandidater = ['aktivBilNavn', 'aktivBilTekst', 'valgtBilNavn', 'valgtBilTekst', 'minBilNavn'];
    kandidater.forEach(function (eid) { var el = $(eid); if (el) el.textContent = navn; });
    document.querySelectorAll('[data-aktiv-bil],[data-valgt-bil],.aktiv-bil-navn,.valgt-bil-navn').forEach(function (el) { el.textContent = navn; });
  }
  window.handSystemLogin = systemLogin;
  window.handBilVisningsnavn = window.handBilVisningsnavn || bilNavn;
  window.settAktivBil = window.settAktivBil || setAktivBil;
  document.addEventListener('click', clickCapture, true);
  document.addEventListener('keydown', enterCapture, true);
  document.addEventListener('DOMContentLoaded', function () { ensureLoginReady(); patchBilVisning(); });
  document.addEventListener('handPartialerLastet', function () { ensureLoginReady(); patchBilVisning(); });
  window.addEventListener('load', function () { ensureLoginReady(); patchBilVisning(); setTimeout(ensureLoginReady, 500); });
  setTimeout(ensureLoginReady, 0);
  setTimeout(ensureLoginReady, 500);
  setInterval(patchBilVisning, 1500);
})();
