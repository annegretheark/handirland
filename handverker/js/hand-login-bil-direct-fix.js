/* RIL DIRECT LOGIN + BIL FIX 20260709
   Formaal:
   1) Login-knappen skal aldri vaere dod. Klikk viser status umiddelbart.
   2) Innlogging bruker eksisterende js/core/config.js og window.supabaseClient.
   3) Etter innlogging settes aktiv bil fra innlogget bruker og vises som navn/regnr, ikke tall/ID.
*/
(function () {
  'use strict';
  if (window.__rilDirectLoginBilFix20260709) return;
  window.__rilDirectLoginBilFix20260709 = true;

  var LOGIN_BUSY = false;

  function $(id) { return document.getElementById(id); }
  function tekst(v) { return String(v == null ? '' : v).trim(); }
  function lower(v) { return tekst(v).toLowerCase(); }

  function setMsg(msg, isError) {
    var el = $('loginMelding');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#fca5a5' : '#86efac';
  }

  function synligLogin() {
    var login = $('loginSide');
    var app = $('appSide');
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-auth-ready', 'ril-role-ready', 'hand-role-ready');
    if (app) {
      app.hidden = true;
      app.classList.add('skjult', 'hidden');
      app.style.display = 'none';
    }
    if (login) {
      login.hidden = false;
      login.classList.remove('skjult', 'hidden');
      login.style.display = '';
      login.style.visibility = 'visible';
    }
  }

  function synligApp() {
    var login = $('loginSide');
    var app = $('appSide');
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-auth-ready', 'ril-role-ready', 'hand-role-ready');
    if (login) {
      login.hidden = true;
      login.classList.add('skjult', 'hidden');
      login.style.display = 'none';
    }
    if (app) {
      app.hidden = false;
      app.classList.remove('skjult', 'hidden', 'ril-starter');
      app.style.display = '';
      app.style.visibility = 'visible';
    }
  }

  function supabaseClient() {
    return window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
  }

  async function ventPaSupabase(ms) {
    var start = Date.now();
    while (Date.now() - start < ms) {
      var c = window.supabaseClient;
      if (c && c.auth && typeof c.auth.signInWithPassword === 'function') return c;
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return window.supabaseClient || null;
  }

  function bilTekst(bil) {
    if (!bil) return '';
    var navn = tekst(bil.navn || bil.fullt_navn || bil.name || bil.bilnavn || bil.merke || bil.modell || bil.type || 'Bil');
    var reg = tekst(bil.regnr || bil.registreringsnummer || bil.reg_nr || bil.reg || bil.skilt || bil.kjennemerke || '');
    if (navn && reg && navn.indexOf(reg) === -1) return navn + ' - ' + reg;
    return navn || reg || tekst(bil.id || 'Bil');
  }

  function lagreAktivBil(id, navn) {
    id = tekst(id);
    navn = tekst(navn);
    window.aktivBilId = id;
    window.aktivBilNavn = navn;
    if (id) localStorage.setItem('aktivBilId', id); else localStorage.removeItem('aktivBilId');
    if (navn) localStorage.setItem('aktivBilNavn', navn); else localStorage.removeItem('aktivBilNavn');

    ['bilValg', 'bilLagerBilValg', 'lagerBilValg'].forEach(function (sid) {
      var s = $(sid);
      if (!s) return;
      var option = Array.from(s.options || []).find(function (o) { return String(o.value) === String(id); });
      if (option) {
        s.value = id;
        if (navn && (/^\d+$/.test(tekst(option.textContent)) || tekst(option.textContent) === id || tekst(option.textContent).length < 2)) {
          option.textContent = navn;
        }
      }
    });

    var info = $('aktivBilInfo');
    if (info) info.textContent = id ? ('Aktiv bil: ' + (navn || id)) : 'Ingen bil valgt.';
    if (typeof window.oppdaterAktivBilVisning === 'function') {
      try { window.oppdaterAktivBilVisning(); } catch (e) { console.warn('oppdaterAktivBilVisning feilet:', e); }
    }
  }

  async function hentAnsatt(cli, email, userId) {
    var r;
    if (userId) {
      try {
        r = await cli.from('hand_ansatt').select('*').eq('user_id', userId).neq('aktiv', false).limit(1).maybeSingle();
        if (!r.error && r.data) return r.data;
      } catch (_) {}
    }
    if (email) {
      try {
        r = await cli.from('hand_ansatt').select('*').ilike('epost', email).neq('aktiv', false).limit(1).maybeSingle();
        if (!r.error && r.data) return r.data;
      } catch (_) {}
      try {
        r = await cli.from('hand_ansatt').select('*').ilike('email', email).neq('aktiv', false).limit(1).maybeSingle();
        if (!r.error && r.data) return r.data;
      } catch (_) {}
    }
    return null;
  }

  async function hentFirmaBruker(cli, email, userId) {
    var r;
    if (userId) {
      try {
        r = await cli.from('hand_firma_bruker').select('*').eq('user_id', userId).limit(1).maybeSingle();
        if (!r.error && r.data) return r.data;
      } catch (_) {}
    }
    if (email) {
      try {
        r = await cli.from('hand_firma_bruker').select('*').ilike('epost', email).limit(1).maybeSingle();
        if (!r.error && r.data) return r.data;
      } catch (_) {}
      try {
        r = await cli.from('hand_firma_bruker').select('*').ilike('email', email).limit(1).maybeSingle();
        if (!r.error && r.data) return r.data;
      } catch (_) {}
    }
    return null;
  }

  async function finnBil(cli, bilId) {
    bilId = tekst(bilId);
    if (!bilId) return null;
    try {
      var r = await cli.from('hand_bil').select('*').eq('id', bilId).limit(1).maybeSingle();
      if (!r.error && r.data) return r.data;
    } catch (_) {}
    return null;
  }

  async function settBilFraBruker(cli, ansatt, email, userId) {
    var bilId = tekst(ansatt && (ansatt.standard_bil_id || ansatt.bil_id));
    if (!bilId && email) {
      try {
        var a = await hentAnsatt(cli, email, userId);
        bilId = tekst(a && (a.standard_bil_id || a.bil_id));
      } catch (_) {}
    }
    if (!bilId) {
      lagreAktivBil('', '');
      return;
    }
    var bil = await finnBil(cli, bilId);
    lagreAktivBil(bilId, bilTekst(bil) || bilId);
  }

  async function visEtterInnlogging(cli, email, userId) {
    var ansatt = await hentAnsatt(cli, email, userId);
    var firmaBruker = await hentFirmaBruker(cli, email, userId);

    window.innloggetEpost = email;
    window.innloggetUserId = userId || '';
    window.innloggetAnsattId = tekst(ansatt && ansatt.id);
    localStorage.setItem('handInnloggetEpost', email);
    localStorage.setItem('innloggetEpost', email);
    if (userId) localStorage.setItem('innloggetUserId', userId);
    if (window.innloggetAnsattId) localStorage.setItem('innloggetAnsattId', window.innloggetAnsattId);

    if (firmaBruker && firmaBruker.firma_id) {
      window.aktivFirmaId = firmaBruker.firma_id;
      localStorage.setItem('aktivFirmaId', firmaBruker.firma_id);
      localStorage.setItem('firmaId', firmaBruker.firma_id);
      localStorage.setItem('firma_id', firmaBruker.firma_id);
    } else if (ansatt && ansatt.firma_id) {
      window.aktivFirmaId = ansatt.firma_id;
      localStorage.setItem('aktivFirmaId', ansatt.firma_id);
      localStorage.setItem('firmaId', ansatt.firma_id);
      localStorage.setItem('firma_id', ansatt.firma_id);
    }

    var rolle = lower((firmaBruker && firmaBruker.rolle) || (ansatt && ansatt.rolle) || '');
    var sysadm = false;
    try {
      var sr = await cli.from('hand_sysadm').select('id').ilike('epost', email).eq('aktiv', true).limit(1);
      sysadm = !sr.error && sr.data && sr.data.length > 0;
    } catch (_) {}
    if (sysadm) rolle = 'sysadm';

    var vilAdmin = !!($('loginSomAdmin') && $('loginSomAdmin').checked);
    var adminRole = ['admin', 'administrator', 'eier', 'owner', 'sysadm', 'sysadmin', 'systemadmin'].indexOf(rolle) >= 0;
    window.innloggetRolle = rolle || (adminRole ? 'admin' : 'bruker');
    window.erSystemadmin = sysadm || ['sysadm', 'sysadmin', 'systemadmin'].indexOf(rolle) >= 0;
    window.erAdmin = window.erSystemadmin || (adminRole && vilAdmin);
    localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
    localStorage.setItem('rilAdminModus', window.erAdmin ? 'ja' : 'nei');
    if (window.erSystemadmin) localStorage.setItem('rilSysadminModus', 'ja'); else localStorage.removeItem('rilSysadminModus');

    await settBilFraBruker(cli, ansatt, email, userId);

    if (typeof window.settInnloggetBrukerVisning === 'function') {
      try { window.settInnloggetBrukerVisning(); } catch (_) {}
    }

    if (typeof window.visApp === 'function') {
      try { await window.visApp(); } catch (e) { console.warn('visApp feilet, viser app direkte:', e); synligApp(); }
    } else {
      synligApp();
    }
    synligApp();

    setTimeout(function () {
      try { if (typeof window.lastBiler === 'function') window.lastBiler(); } catch (_) {}
      try { if (typeof window.fyllBilValg === 'function') window.fyllBilValg(); } catch (_) {}
      try { if (typeof window.oppdaterAktivBilVisning === 'function') window.oppdaterAktivBilVisning(); } catch (_) {}
      try { if (typeof window.visTimerSide === 'function' && !window.erAdmin) window.visTimerSide(); } catch (_) {}
    }, 150);
  }

  async function directLogin(event) {
    if (event && event.preventDefault) event.preventDefault();
    if (event && event.stopPropagation) event.stopPropagation();
    if (event && event.stopImmediatePropagation) event.stopImmediatePropagation();
    if (LOGIN_BUSY) return false;
    LOGIN_BUSY = true;

    var btn = $('loginKnapp');
    if (btn) btn.disabled = true;
    setMsg('Logger inn ...', false);

    try {
      var email = lower($('loginEpost') && $('loginEpost').value);
      var password = String(($('loginPassord') && $('loginPassord').value) || '');
      if (!email || !password) {
        setMsg('Skriv inn e-post og passord.', true);
        return false;
      }

      var cli = await ventPaSupabase(2500);
      if (!cli || !cli.auth || typeof cli.auth.signInWithPassword !== 'function') {
        setMsg(window.handConfigFeil || 'Innlogging er ikke klar: Supabase mangler. Sjekk js/core/config.js og Supabase-nøkkel.', true);
        console.error('Supabase-klient mangler', { handConfigFeil: window.handConfigFeil, client: cli });
        return false;
      }

      setMsg('Kontrollerer brukeren ...', false);
      var loginPromise = cli.auth.signInWithPassword({ email: email, password: password });
      var timeoutPromise = new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error('Tidsavbrudd mot Supabase. Sjekk nettverk, Supabase URL og anon key.')); }, 12000);
      });
      var res = await Promise.race([loginPromise, timeoutPromise]);
      if (res && res.error) {
        setMsg('Innlogging feilet: ' + (res.error.message || 'ukjent feil'), true);
        return false;
      }

      var userRes = await cli.auth.getUser();
      var user = userRes && userRes.data && userRes.data.user ? userRes.data.user : null;
      setMsg('Innlogging ok. Laster app ...', false);
      await visEtterInnlogging(cli, email, user && user.id);
      setMsg('', false);
      return false;
    } catch (err) {
      console.error('Direkte login feilet:', err);
      setMsg('Teknisk feil ved innlogging: ' + (err && err.message ? err.message : String(err)), true);
      synligLogin();
      return false;
    } finally {
      LOGIN_BUSY = false;
      if (btn) btn.disabled = false;
    }
  }

  function bind() {
    var btn = $('loginKnapp');
    if (btn) {
      btn.type = 'button';
      btn.disabled = false;
      btn.hidden = false;
      btn.style.pointerEvents = 'auto';
      btn.style.visibility = 'visible';
      btn.onclick = directLogin;
    }
  }

  document.addEventListener('click', function (e) {
    var target = e.target && e.target.closest && e.target.closest('#loginKnapp');
    if (!target) return;
    return directLogin(e);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var a = document.activeElement;
    if (!a || (a.id !== 'loginEpost' && a.id !== 'loginPassord')) return;
    return directLogin(e);
  }, true);

  document.addEventListener('DOMContentLoaded', bind);
  document.addEventListener('handPartialerLastet', bind);
  window.addEventListener('load', bind);
  setTimeout(bind, 0);
  setTimeout(bind, 500);
  setTimeout(bind, 1500);

  window.rilDirectLogin = directLogin;
  window.rilBilTekst = bilTekst;
  window.rilLagreAktivBil = lagreAktivBil;
})();
