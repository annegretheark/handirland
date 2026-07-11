(function () {
  'use strict';
  if (window.__RIL_VERIFIED_LOGIN_20260711) return;
  window.__RIL_VERIFIED_LOGIN_20260711 = true;

  var busy = false;
  function $(id) { return document.getElementById(id); }
  function text(v) { return String(v == null ? '' : v); }
  function norm(v) { return text(v).trim().toLowerCase(); }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function timeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' brukte for lang tid.')); }, ms);
      })
    ]);
  }
  function setMessage(message, isError) {
    var el = $('loginMelding');
    if (!el) return;
    el.textContent = message || '';
    el.style.color = isError ? '#fca5a5' : '';
  }
  function setButton(loading) {
    var btn = $('loginKnapp');
    if (!btn) return;
    btn.disabled = !!loading;
    btn.textContent = loading ? 'Logger inn ...' : 'Logg inn';
  }
  function hide(el) {
    if (!el) return;
    el.hidden = true;
    el.classList.add('skjult', 'hidden');
    el.style.setProperty('display', 'none', 'important');
  }
  function show(el) {
    if (!el) return;
    el.hidden = false;
    el.classList.remove('skjult', 'hidden', 'ril-starter');
    el.style.removeProperty('display');
    el.style.removeProperty('visibility');
    if (getComputedStyle(el).display === 'none') el.style.setProperty('display', 'block', 'important');
    el.style.setProperty('visibility', 'visible', 'important');
  }
  function showApp(session) {
    var html = document.documentElement;
    html.classList.remove('hand-role-locking');
    html.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');
    hide($('loginSide'));
    hide($('nyttPassordSide'));
    show($('appSide'));

    var user = session && session.user;
    var email = norm(user && user.email);
    window.innloggetEpost = email;
    window.handInnloggetEpost = email;
    window.innloggetUserId = user && user.id ? user.id : '';
    try {
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('innloggetUserId', window.innloggetUserId || '');
      localStorage.setItem('authUserId', window.innloggetUserId || '');
    } catch (_) {}
    try { if (typeof window.settInnloggetBrukerVisning === 'function') window.settInnloggetBrukerVisning(); } catch (_) {}
  }
  async function safeQuery(promise, ms) {
    try {
      var r = await timeout(promise, ms || 2500, 'Databaseoppslag');
      return r && !r.error ? r.data : null;
    } catch (_) { return null; }
  }
  async function hydrateRole(client, session) {
    var user = session && session.user;
    var email = norm(user && user.email);
    var uid = text(user && user.id).trim();
    var sys = false, ansatt = null, firmaBruker = null;

    var sysRows = await safeQuery(client.from('hand_sysadm').select('id,epost,aktiv').ilike('epost', email).eq('aktiv', true).limit(1), 2200);
    sys = !!(sysRows && sysRows.length) || email === 'greknuts@online.no';

    if (uid) {
      var a1 = await safeQuery(client.from('hand_ansatt').select('*').eq('user_id', uid).limit(1), 2200);
      if (a1 && a1.length) ansatt = a1[0];
      var f1 = await safeQuery(client.from('hand_firma_bruker').select('*').eq('user_id', uid).limit(1), 2200);
      if (f1 && f1.length) firmaBruker = f1[0];
    }
    if (!ansatt && email) {
      var a2 = await safeQuery(client.from('hand_ansatt').select('*').ilike('epost', email).limit(1), 2200);
      if (a2 && a2.length) ansatt = a2[0];
    }
    if (!firmaBruker && email) {
      var f2 = await safeQuery(client.from('hand_firma_bruker').select('*').ilike('epost', email).limit(1), 2200);
      if (f2 && f2.length) firmaBruker = f2[0];
    }

    var role = norm((firmaBruker && firmaBruker.rolle) || (ansatt && ansatt.rolle));
    if (sys) role = 'sysadm';
    var admin = sys || ['admin','administrator','eier','owner','sysadm','sysadmin','systemadmin'].indexOf(role) >= 0;
    window.innloggetRolle = role || (admin ? 'admin' : 'bruker');
    window.erSystemadmin = sys;
    window.erAdmin = admin;
    window.innloggetAnsattId = ansatt && ansatt.id ? ansatt.id : '';
    if (firmaBruker && firmaBruker.firma_id) window.aktivFirmaId = firmaBruker.firma_id;
    try {
      localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
      localStorage.setItem('rilAdminModus', admin ? 'ja' : 'nei');
      if (sys) localStorage.setItem('rilSysadminModus', 'ja'); else localStorage.removeItem('rilSysadminModus');
      if (window.aktivFirmaId) {
        localStorage.setItem('aktivFirmaId', window.aktivFirmaId);
        localStorage.setItem('firmaId', window.aktivFirmaId);
        localStorage.setItem('firma_id', window.aktivFirmaId);
      }
    } catch (_) {}
    document.documentElement.classList.toggle('ril-admin-ready', admin);
    try { if (typeof window.oppdaterSysadmKnapp === 'function') window.oppdaterSysadmKnapp(email); } catch (_) {}
    try { if (typeof window.oppdaterAdminVisning === 'function') window.oppdaterAdminVisning(); } catch (_) {}
  }
  async function login(ev) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    }
    if (busy) return false;
    busy = true;
    setButton(true);
    setMessage('Logger inn ...', false);
    try {
      var client = window.supabaseClient || window.sb;
      if (!client || !client.auth || typeof client.auth.signInWithPassword !== 'function') {
        throw new Error(window.handConfigFeil || 'Supabase-klienten er ikke lastet. Kontroller js/core/config.js og internettforbindelsen.');
      }
      var email = norm($('loginEpost') && $('loginEpost').value);
      var password = text($('loginPassord') && $('loginPassord').value);
      if (!email || !password) throw new Error('Skriv inn e-post og passord.');

      var result = await timeout(client.auth.signInWithPassword({ email: email, password: password }), 20000, 'Innlogging');
      if (result && result.error) throw result.error;
      var session = result && result.data && result.data.session;
      if (!session) {
        var current = await timeout(client.auth.getSession(), 5000, 'Kontroll av innlogging');
        session = current && current.data && current.data.session;
      }
      if (!session || !session.user) throw new Error('Supabase returnerte ingen gyldig innlogging.');

      // Vis appen FØR alle profil-/RLS-oppslag. De kan aldri blokkere gyldig Auth-login.
      showApp(session);
      setMessage('', false);
      setButton(false);
      busy = false;
      hydrateRole(client, session).catch(function (e) { console.warn('Rolleoppslag feilet uten å blokkere innlogging:', e); });
      return false;
    } catch (err) {
      var message = err && err.message ? err.message : text(err);
      if (/invalid login credentials/i.test(message)) message = 'Feil e-post eller passord.';
      else if (/email not confirmed/i.test(message)) message = 'E-postadressen er ikke bekreftet.';
      else if (/failed to fetch|networkerror|load failed/i.test(message)) message = 'Fikk ikke kontakt med Supabase. Kontroller internett, URL og nøkkel i js/core/config.js.';
      setMessage('Innlogging feilet: ' + message, true);
      return false;
    } finally {
      if (busy) { busy = false; setButton(false); }
    }
  }
  function bind() {
    var old = $('loginKnapp');
    if (!old) return;
    // Clone removes every legacy onclick/addEventListener attached by older files.
    if (old.dataset.rilVerifiedLogin !== '1') {
      var btn = old.cloneNode(true);
      btn.dataset.rilVerifiedLogin = '1';
      btn.removeAttribute('onclick');
      old.parentNode.replaceChild(btn, old);
      btn.addEventListener('click', login, true);
    }
    var pass = $('loginPassord');
    if (pass && pass.dataset.rilVerifiedEnter !== '1') {
      pass.dataset.rilVerifiedEnter = '1';
      pass.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') login(e);
      }, true);
    }
  }
  async function clearOldWorkers() {
    try {
      if ('caches' in window) {
        var keys = await caches.keys();
        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }
      if ('serviceWorker' in navigator) {
        var regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(function (r) { return r.update().catch(function () {}); }));
      }
    } catch (_) {}
  }

  document.addEventListener('DOMContentLoaded', function () { bind(); clearOldWorkers(); });
  document.addEventListener('handPartialerLastet', function () { bind(); });
  window.addEventListener('load', function () { bind(); setTimeout(bind, 100); setTimeout(bind, 700); });
  window.rilVerifiedLogin = login;
})();
