/* Rett i Lomma - endelig innloggingsreparasjon 2026-07-11
   Én eier av innloggingsklikket. Supabase Auth avgjør om brukeren er innlogget.
   Profil-/rolleoppslag er best effort og får aldri blokkere selve innloggingen.
*/
(function () {
  'use strict';
  if (window.__handLoginRepairFinal) return;
  window.__handLoginRepairFinal = true;

  var busy = false;

  function $(id) { return document.getElementById(id); }
  function text(v) { return String(v == null ? '' : v).trim(); }
  function lower(v) { return text(v).toLowerCase(); }
  function message(value, isError) {
    var el = $('loginMelding');
    if (!el) return;
    el.textContent = value || '';
    el.style.color = isError ? '#fca5a5' : '';
    el.setAttribute('aria-live', 'polite');
  }
  function resetButton() {
    var btn = $('loginKnapp');
    if (!btn) return;
    btn.disabled = false;
    btn.textContent = 'Logg inn';
  }
  function setBusy() {
    var btn = $('loginKnapp');
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = 'Logger inn ...';
  }
  function timeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' tok for lang tid.')); }, ms);
      })
    ]);
  }
  function sb() {
    return window.supabaseClient && window.supabaseClient.auth ? window.supabaseClient : null;
  }
  function saveSessionIdentity(user) {
    var email = lower(user && user.email);
    var uid = text(user && user.id);
    window.innloggetEpost = email;
    window.handInnloggetEpost = email;
    window.innloggetUserId = uid;
    try {
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('innloggetUserId', uid);
      localStorage.setItem('authUserId', uid);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
    } catch (_) {}
  }
  async function queryOne(table, configure) {
    var client = sb();
    if (!client) return null;
    try {
      var q = client.from(table).select('*').limit(1);
      q = configure(q);
      var result = await timeout(q.maybeSingle(), 4500, 'Oppslag i ' + table);
      if (result && !result.error && result.data) return result.data;
    } catch (e) {
      console.warn('Innlogging: rolleoppslag feilet i ' + table, e);
    }
    return null;
  }
  async function applyRole(user, adminRequested) {
    var email = lower(user && user.email);
    var uid = text(user && user.id);

    var results = await Promise.all([
      queryOne('hand_firma_bruker', function (q) { return uid ? q.eq('user_id', uid) : q.ilike('epost', email); }),
      queryOne('hand_ansatt', function (q) { return uid ? q.eq('user_id', uid) : q.ilike('epost', email); }),
      queryOne('hand_sysadm', function (q) { return q.ilike('epost', email).eq('aktiv', true); })
    ]);

    var firmaBruker = results[0];
    var ansatt = results[1];
    var sysadm = results[2];
    var role = lower((firmaBruker && firmaBruker.rolle) || (ansatt && ansatt.rolle));
    var isSys = !!sysadm || email === 'greknuts@online.no' || ['sysadm','sysadmin','systemadmin'].indexOf(role) >= 0;
    var hasAdminRole = isSys || ['admin','administrator','eier','owner'].indexOf(role) >= 0;
    var isAdmin = isSys || (hasAdminRole && adminRequested);

    window.innloggetRolle = isSys ? 'sysadm' : (role || (isAdmin ? 'admin' : 'bruker'));
    window.erSystemadmin = isSys;
    window.erAdmin = isAdmin;
    window.innloggetAnsattId = text(ansatt && ansatt.id);

    var firmaId = text((firmaBruker && firmaBruker.firma_id) || (ansatt && ansatt.firma_id));
    if (firmaId) {
      window.aktivFirmaId = firmaId;
      window.handFirmaId = firmaId;
    }

    try {
      localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
      localStorage.setItem('rilAdminModus', isAdmin ? 'ja' : 'nei');
      if (isSys) localStorage.setItem('rilSysadminModus', 'ja');
      else localStorage.removeItem('rilSysadminModus');
      if (window.innloggetAnsattId) localStorage.setItem('innloggetAnsattId', window.innloggetAnsattId);
      if (firmaId) {
        localStorage.setItem('aktivFirmaId', firmaId);
        localStorage.setItem('handFirmaId', firmaId);
        localStorage.setItem('firmaId', firmaId);
        localStorage.setItem('firma_id', firmaId);
      }
    } catch (_) {}

    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-role-ready','hand-role-ready','ril-auth-ready');
    document.documentElement.classList.toggle('ril-admin-ready', isAdmin);
    document.documentElement.classList.toggle('ril-verified-sysadm', isSys);
  }
  function showAppDirectly() {
    var login = $('loginSide');
    var reset = $('nyttPassordSide');
    var app = $('appSide');
    if (login) { login.hidden = true; login.classList.add('skjult','hidden'); login.style.display = 'none'; }
    if (reset) { reset.hidden = true; reset.classList.add('skjult','hidden'); reset.style.display = 'none'; }
    if (app) {
      app.hidden = false;
      app.classList.remove('skjult','hidden','ril-starter');
      app.style.display = '';
      app.style.visibility = 'visible';
    }
  }
  async function enterApp() {
    try {
      if (typeof window.visApp === 'function') {
        await timeout(Promise.resolve(window.visApp()), 7000, 'Åpning av appen');
        return;
      }
    } catch (e) {
      console.warn('visApp feilet; viser appen direkte.', e);
    }
    showAppDirectly();
    if (typeof window.visTimerSide === 'function' && !window.erAdmin) {
      try { window.visTimerSide(); } catch (_) {}
    }
  }
  async function login(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }
    if (busy) return false;
    busy = true;
    setBusy();
    message('Logger inn ...', false);

    try {
      var email = lower($('loginEpost') && $('loginEpost').value);
      var password = String(($('loginPassord') && $('loginPassord').value) || '');
      var adminRequested = !!($('loginSomAdmin') && $('loginSomAdmin').checked);
      if (!email || !password) throw new Error('Skriv inn e-post og passord.');

      var client = sb();
      if (!client) throw new Error(window.handConfigFeil || 'Supabase-klienten er ikke lastet. Sjekk js/core/config.js og internettforbindelsen.');

      var result = await timeout(client.auth.signInWithPassword({ email: email, password: password }), 15000, 'Innlogging mot Supabase');
      if (!result || result.error) throw (result && result.error) || new Error('Ukjent innloggingsfeil.');
      var user = result.data && result.data.user;
      if (!user) {
        var sessionResult = await timeout(client.auth.getSession(), 5000, 'Henting av innloggingsøkt');
        user = sessionResult && sessionResult.data && sessionResult.data.session && sessionResult.data.session.user;
      }
      if (!user) throw new Error('Supabase godkjente innloggingen, men ingen brukerøkt ble opprettet.');

      saveSessionIdentity(user);
      message('Innlogging godkjent. Åpner Rett i Lomma ...', false);

      // Rolledata kan være sperret av RLS. Det skal aldri logge brukeren ut.
      try { await applyRole(user, adminRequested); }
      catch (e) { console.warn('Rolleoppslag feilet; fortsetter med vanlig brukertilgang.', e); }

      await enterApp();
      message('', false);
      return false;
    } catch (e) {
      console.error('Innlogging feilet:', e);
      var msg = e && e.message ? e.message : String(e);
      if (/invalid login credentials/i.test(msg)) msg = 'Feil e-post eller passord.';
      message('Innlogging feilet: ' + msg, true);
      return false;
    } finally {
      busy = false;
      resetButton();
    }
  }

  // Capture på window og siste-lastet fil gjør at gamle onclick/addEventListener-handlere ikke får starte parallelle innlogginger.
  window.addEventListener('click', function (event) {
    var target = event.target && event.target.closest && event.target.closest('#loginKnapp');
    if (target) return login(event);
  }, true);

  window.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter') return;
    var active = document.activeElement;
    if (active && (active.id === 'loginEpost' || active.id === 'loginPassord')) return login(event);
  }, true);

  window.handLoginRepairFinal = login;
  window.loggInn = login;
})();
