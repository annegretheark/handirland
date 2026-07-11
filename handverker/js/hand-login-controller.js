/* RIL HAND LOGIN CONTROLLER 20260709
   En samlet, siste-lastet innloggingskontroller.
   Formål:
   - login-knappen skal aldri være "død"
   - bruker eksisterende js/core/config.js / window.supabaseClient
   - viser alltid status/feil i #loginMelding
   - setter bruker/rolle og aktiv bil med bilnavn/regnr, ikke bare id/tall
*/
(function () {
  'use strict';
  if (window.__handLoginController20260709) return;
  window.__handLoginController20260709 = true;

  function $(id) { return document.getElementById(id); }
  function tekst(v) { return String(v == null ? '' : v).trim(); }
  function norm(v) { return tekst(v).toLowerCase(); }
  function msg(t) {
    var el = $('loginMelding');
    if (el) {
      el.style.display = 'block';
      el.style.visibility = 'visible';
      el.style.color = t && /feil|mangler|stoppet|ikke|kunne/i.test(String(t)) ? '#ffdddd' : '';
      el.textContent = t || '';
    }
  }
  function withTimeout(promise, ms, label) {
    var timer;
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        timer = setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' tok for lang tid.')); }, ms);
      })
    ]).finally(function () { clearTimeout(timer); });
  }
  async function client() {
    if (window.supabaseClient && window.supabaseClient.auth) return window.supabaseClient;
    if (typeof window.handVentPaSupabaseKlient === 'function') {
      return await withTimeout(window.handVentPaSupabaseKlient(), 6000, 'Supabase-klargjøring');
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      var url = tekst(window.SUPABASE_URL || (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_URL));
      var key = tekst(window.SUPABASE_ANON_KEY || (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_ANON_KEY));
      if (!url || !key) throw new Error('Mangler Supabase URL eller anon key i js/core/config.js.');
      window.supabaseClient = window.supabase.createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage }
      });
      return window.supabaseClient;
    }
    throw new Error(window.handConfigFeil || 'Supabase er ikke lastet. Sjekk js/core/config.js og Supabase-scriptet i index.html.');
  }

  function bilNavn(bil) {
    if (!bil) return '';
    var navn = tekst(bil.navn || bil.bilnavn || bil.fullt_navn || bil.name || bil.merke || bil.modell || 'Bil');
    var reg = tekst(bil.regnr || bil.registreringsnummer || bil.reg_nr || bil.reg || bil.skilt || '');
    return navn + (reg ? ' - ' + reg : '');
  }
  function setBil(id, navn) {
    id = tekst(id); navn = tekst(navn);
    window.aktivBilId = id;
    window.aktivBilNavn = navn;
    try {
      if (id) localStorage.setItem('aktivBilId', id); else localStorage.removeItem('aktivBilId');
      if (navn) localStorage.setItem('aktivBilNavn', navn); else localStorage.removeItem('aktivBilNavn');
    } catch (_) {}
    var valg = $('bilValg');
    if (valg && id) {
      var found = Array.from(valg.options || []).some(function (o) { return String(o.value) === String(id); });
      if (found) valg.value = id;
    }
    if (typeof window.oppdaterAktivBilVisning === 'function') {
      try { window.oppdaterAktivBilVisning(); } catch (_) {}
    }
  }
  async function hentAnsatt(sb, email, userId) {
    var forsok = [];
    if (userId) forsok.push(function () { return sb.from('hand_ansatt').select('*').eq('user_id', userId).limit(5); });
    if (email) {
      forsok.push(function () { return sb.from('hand_ansatt').select('*').ilike('epost', email).limit(5); });
      forsok.push(function () { return sb.from('hand_ansatt').select('*').ilike('email', email).limit(5); });
    }
    for (var i = 0; i < forsok.length; i++) {
      try {
        var r = await forsok[i]();
        if (!r.error && Array.isArray(r.data) && r.data.length) {
          return r.data.find(function (a) { return a.aktiv !== false; }) || r.data[0];
        }
      } catch (_) {}
    }
    return null;
  }
  async function hentFirmaBruker(sb, email, userId) {
    var forsok = [];
    if (userId) forsok.push(function () { return sb.from('hand_firma_bruker').select('*').eq('user_id', userId).limit(1).maybeSingle(); });
    if (email) {
      forsok.push(function () { return sb.from('hand_firma_bruker').select('*').ilike('epost', email).limit(1).maybeSingle(); });
      forsok.push(function () { return sb.from('hand_firma_bruker').select('*').ilike('email', email).limit(1).maybeSingle(); });
    }
    for (var i = 0; i < forsok.length; i++) {
      try { var r = await forsok[i](); if (!r.error && r.data) return r.data; } catch (_) {}
    }
    return null;
  }
  async function erSysadm(sb, email) {
    if (email === 'greknuts@online.no') return true;
    try {
      var r = await sb.from('hand_sysadm').select('id').ilike('epost', email).eq('aktiv', true).limit(1);
      return !r.error && r.data && r.data.length > 0;
    } catch (_) { return false; }
  }
  async function settAktivBilFraBruker(sb, ansatt) {
    try {
      var id = tekst(ansatt && (ansatt.standard_bil_id || ansatt.bil_id)) || tekst(localStorage.getItem('aktivBilId'));
      if (!id) { setBil('', ''); return; }
      var r = await sb.from('hand_bil').select('*').eq('id', id).limit(1).maybeSingle();
      if (!r.error && r.data) { setBil(r.data.id, bilNavn(r.data)); return; }
      setBil(id, tekst(localStorage.getItem('aktivBilNavn')) || 'Bil ' + id);
    } catch (e) {
      console.warn('Kunne ikke sette aktiv bil:', e);
    }
  }

  async function login(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    msg('Logger inn ...');
    var btn = $('loginKnapp');
    if (btn) { btn.disabled = true; btn.textContent = 'Logger inn ...'; }
    try {
      var email = norm($('loginEpost') && $('loginEpost').value);
      var pass = String(($('loginPassord') && $('loginPassord').value) || '');
      if (!email || !pass) { msg('Skriv inn e-post og passord.'); return; }
      var sb = await client();
      if (!sb || !sb.auth) throw new Error('Supabase-klient mangler.');
      var inn = await withTimeout(sb.auth.signInWithPassword({ email: email, password: pass }), 15000, 'Innlogging');
      if (inn.error) { msg('Innlogging feilet: ' + inn.error.message); return; }

      msg('Innlogging ok. Henter bruker ...');
      var u = await withTimeout(sb.auth.getUser(), 8000, 'Henting av bruker');
      var userId = tekst(u && u.data && u.data.user && u.data.user.id);
      var ansatt = await hentAnsatt(sb, email, userId);
      var firmaBruker = await hentFirmaBruker(sb, email, userId);
      var sys = await erSysadm(sb, email);
      var rolle = norm((firmaBruker && firmaBruker.rolle) || (ansatt && ansatt.rolle) || '');
      var admin = sys || ['admin','administrator','eier','owner','sysadm','systemadmin','sysadmin'].indexOf(rolle) >= 0;

      window.innloggetEpost = email;
      window.innloggetUserId = userId;
      window.innloggetAnsattId = tekst(ansatt && ansatt.id);
      window.erAdmin = !!admin;
      window.erSystemadmin = !!sys;
      window.innloggetRolle = sys ? 'sysadm' : (rolle || (admin ? 'admin' : 'bruker'));
      if (firmaBruker && firmaBruker.firma_id) window.aktivFirmaId = firmaBruker.firma_id;
      else if (ansatt && ansatt.firma_id) window.aktivFirmaId = ansatt.firma_id;

      try {
        localStorage.setItem('handInnloggetEpost', email);
        localStorage.setItem('innloggetEpost', email);
        localStorage.setItem('rettilommaSistEpost', email);
        localStorage.setItem('rettilommaValgtModul', 'handverker');
        localStorage.setItem('innloggetUserId', userId || '');
        localStorage.setItem('authUserId', userId || '');
        localStorage.setItem('innloggetAnsattId', window.innloggetAnsattId || '');
        localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
        localStorage.setItem('rilAdminModus', admin ? 'ja' : 'nei');
        if (sys) localStorage.setItem('rilSysadminModus', 'ja'); else localStorage.removeItem('rilSysadminModus');
        if (window.aktivFirmaId) {
          localStorage.setItem('aktivFirmaId', window.aktivFirmaId);
          localStorage.setItem('firmaId', window.aktivFirmaId);
          localStorage.setItem('firma_id', window.aktivFirmaId);
        }
      } catch (_) {}

      document.documentElement.classList.remove('hand-role-locking');
      document.documentElement.classList.add('ril-auth-ready', 'ril-role-ready', 'hand-role-ready');
      document.documentElement.classList.toggle('ril-admin-ready', !!admin);

      if (typeof window.visApp === 'function') await window.visApp();
      else {
        var loginSide = $('loginSide'), appSide = $('appSide');
        if (loginSide) { loginSide.classList.add('skjult'); loginSide.style.display = 'none'; }
        if (appSide) { appSide.hidden = false; appSide.classList.remove('skjult','hidden','ril-starter'); appSide.style.display = ''; }
      }
      if (admin) {
        if (typeof window.visAltForAdmin === 'function') window.visAltForAdmin();
        if (typeof window.skjulAlleSider === 'function') window.skjulAlleSider();
      } else {
        if (typeof window.skjulForVanligBruker === 'function') window.skjulForVanligBruker();
        if (typeof window.visTimerSide === 'function') window.visTimerSide();
      }
      await settAktivBilFraBruker(sb, ansatt);
      if (typeof window.fyllAlleBilvalg === 'function') { try { await window.fyllAlleBilvalg(); } catch (_) {} }
      if (typeof window.fyllVarevalgFraAktivBil === 'function') { try { await window.fyllVarevalgFraAktivBil(); } catch (_) {} }
      msg('');
    } catch (err) {
      console.error('Innlogging stoppet:', err);
      msg('Innlogging stoppet: ' + (err && err.message ? err.message : String(err)));
      try { if (window.supabaseClient && window.supabaseClient.auth) await window.supabaseClient.auth.signOut(); } catch (_) {}
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Logg inn'; }
    }
  }

  function bind() {
    var btn = $('loginKnapp');
    if (btn) {
      btn.type = 'button';
      btn.disabled = false;
      btn.onclick = login;
      btn.style.pointerEvents = 'auto';
      btn.style.visibility = 'visible';
    }
  }
  window.handLoginControllerLoggInn = login;
  window.loggInn = login;
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('#loginKnapp');
    if (!t) return;
    login(e);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var a = document.activeElement;
    if (!a || (a.id !== 'loginEpost' && a.id !== 'loginPassord')) return;
    e.preventDefault();
    login(e);
  }, true);
  document.addEventListener('DOMContentLoaded', bind);
  document.addEventListener('handPartialerLastet', bind);
  window.addEventListener('load', bind);
  setTimeout(bind, 0);
  setTimeout(bind, 300);
  setTimeout(bind, 1000);
})();
