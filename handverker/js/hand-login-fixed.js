(function () {
  'use strict';

  if (window.__handLoginFixedInstalled) return;
  window.__handLoginFixedInstalled = true;

  var busy = false;

  function byId(id) { return document.getElementById(id); }
  function text(v) { return String(v == null ? '' : v); }
  function setMessage(message, isError) {
    var el = byId('loginMelding');
    if (el) {
      el.textContent = message || '';
      el.style.color = isError ? '#fca5a5' : '';
      el.style.display = message ? 'block' : '';
    }
    var sticky = byId('handLoginStatusFast');
    if (!sticky && document.body) {
      sticky = document.createElement('div');
      sticky.id = 'handLoginStatusFast';
      sticky.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;padding:10px 12px;border-radius:8px;background:#111827;color:#fff;border:1px solid #334155;font:14px system-ui,sans-serif;display:none';
      document.body.appendChild(sticky);
    }
    if (sticky) {
      sticky.textContent = message || '';
      sticky.style.display = message ? 'block' : 'none';
      sticky.style.borderColor = isError ? '#ef4444' : '#334155';
    }
  }
  function setButton(loading) {
    var btn = byId('loginKnapp');
    if (!btn) return;
    btn.disabled = !!loading;
    btn.textContent = loading ? 'Logger inn ...' : 'Logg inn';
  }
  function timeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' tok for lang tid.')); }, ms);
      })
    ]);
  }
  function client() {
    return window.supabaseClient || window.sb || null;
  }
  function saveIdentity(session, email) {
    var userId = session && session.user ? (session.user.id || '') : '';
    window.innloggetEpost = email;
    window.handInnloggetEpost = email;
    window.innloggetUserId = userId;
    try {
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
      localStorage.setItem('innloggetUserId', userId);
      localStorage.setItem('authUserId', userId);
    } catch (_) {}
  }
  function showAppImmediately() {
    var login = byId('loginSide');
    var reset = byId('nyttPassordSide');
    var app = byId('appSide');
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');
    if (login) {
      login.hidden = true;
      login.classList.add('skjult', 'hidden');
      login.style.display = 'none';
    }
    if (reset) {
      reset.hidden = true;
      reset.classList.add('skjult', 'hidden');
      reset.style.display = 'none';
    }
    if (app) {
      app.hidden = false;
      app.classList.remove('skjult', 'hidden', 'ril-starter');
      app.style.display = '';
      app.style.visibility = 'visible';
    }
  }
  function isVisible(node) {
    if (!node) return false;
    var style = window.getComputedStyle ? window.getComputedStyle(node) : null;
    return !node.hidden &&
      !node.classList.contains('skjult') &&
      !node.classList.contains('hidden') &&
      (!style || (style.display !== 'none' && style.visibility !== 'hidden'));
  }
  function reloadOnceIfLoginBouncesBack() {
    setTimeout(function () {
      var login = byId('loginSide');
      var app = byId('appSide');
      if (isVisible(app) && !isVisible(login)) return;
      try {
        if (sessionStorage.getItem('handLoginReloadAfterSuccess') === '1') {
          setMessage('Innloggingen ble godkjent, men appvisningen stoppet. Prøv Oppdater én gang.', true);
          return;
        }
        sessionStorage.setItem('handLoginReloadAfterSuccess', '1');
      } catch (_) {}
      window.location.replace('index.html?login_ok=1&t=' + Date.now());
    }, 1200);
  }
  async function finishUi(email) {
    // Global systemadministrator must always be able to enter even if a profile table is blocked by RLS.
    if (email === 'greknuts@online.no') {
      window.erSystemadmin = true;
      window.erAdmin = true;
      window.innloggetRolle = 'sysadm';
      try {
        localStorage.setItem('handInnloggetRolle', 'sysadm');
        localStorage.setItem('rilSysadminModus', 'ja');
        localStorage.setItem('rilAdminModus', 'ja');
      } catch (_) {}
    }

    try {
      if (typeof window.visApp === 'function') {
        await timeout(Promise.resolve(window.visApp()), 5000, 'Visning av appen');
      } else {
        showAppImmediately();
      }
    } catch (e) {
      console.warn('visApp feilet; appen er allerede åpnet:', e);
      showAppImmediately();
    }

    // Role/profile enrichment is deliberately non-blocking.
    setTimeout(async function () {
      var sb = client();
      if (!sb) return;
      try {
        var sessionResult = await timeout(sb.auth.getSession(), 5000, 'Kontroll av innlogging');
        var session = sessionResult && sessionResult.data && sessionResult.data.session;
        if (!session) return;

        var userId = session.user && session.user.id ? session.user.id : '';
        var firma = null;
        var ansatt = null;

        try {
          var fq = userId
            ? sb.from('hand_firma_bruker').select('*').eq('user_id', userId).limit(1).maybeSingle()
            : sb.from('hand_firma_bruker').select('*').ilike('epost', email).limit(1).maybeSingle();
          var fr = await timeout(fq, 4000, 'Firmaoppslag');
          if (fr && !fr.error) firma = fr.data || null;
        } catch (_) {}

        try {
          var aq = userId
            ? sb.from('hand_ansatt').select('*').eq('user_id', userId).neq('aktiv', false).limit(1).maybeSingle()
            : sb.from('hand_ansatt').select('*').ilike('epost', email).neq('aktiv', false).limit(1).maybeSingle();
          var ar = await timeout(aq, 4000, 'Ansattoppslag');
          if (ar && !ar.error) ansatt = ar.data || null;
        } catch (_) {}

        var role = text((firma && firma.rolle) || (ansatt && ansatt.rolle)).toLowerCase();
        if (firma && firma.firma_id) window.aktivFirmaId = firma.firma_id;
        if (ansatt && ansatt.id) window.innloggetAnsattId = ansatt.id;
        if (!window.erSystemadmin) {
          window.innloggetRolle = role;
          window.erAdmin = ['admin', 'administrator', 'eier', 'owner', 'sysadm', 'sysadmin', 'systemadmin'].indexOf(role) >= 0;
          window.erSystemadmin = ['sysadm', 'sysadmin', 'systemadmin'].indexOf(role) >= 0;
        }
        try {
          if (window.aktivFirmaId) {
            localStorage.setItem('aktivFirmaId', window.aktivFirmaId);
            localStorage.setItem('firmaId', window.aktivFirmaId);
            localStorage.setItem('firma_id', window.aktivFirmaId);
          }
          if (window.innloggetAnsattId) localStorage.setItem('innloggetAnsattId', window.innloggetAnsattId);
          if (window.innloggetRolle) localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
        } catch (_) {}
        if (typeof window.oppdaterAdminVisning === 'function') window.oppdaterAdminVisning();
        if (typeof window.settInnloggetBrukerVisning === 'function') window.settInnloggetBrukerVisning();
      } catch (e) {
        console.warn('Bakgrunnsoppslag etter innlogging feilet uten å blokkere appen:', e);
      }
    }, 0);
  }

  async function login(event) {
    if (event) {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      if (typeof event.stopPropagation === 'function') event.stopPropagation();
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    }
    if (busy) return false;
    busy = true;
    window.handLoginInProgress = true;
    setButton(true);
    setMessage('Kontakter innloggingstjenesten ...', false);

    try {
      var email = text(byId('loginEpost') && byId('loginEpost').value).trim().toLowerCase();
      var password = text(byId('loginPassord') && byId('loginPassord').value);
      if (!email || !password) throw new Error('Skriv inn e-post og passord.');

      var sb = client();
      if (!sb || !sb.auth || typeof sb.auth.signInWithPassword !== 'function') {
        throw new Error(window.handConfigFeil || 'Supabase-klienten er ikke lastet.');
      }

      var result = await timeout(sb.auth.signInWithPassword({ email: email, password: password }), 20000, 'Innlogging');
      if (result && result.error) throw result.error;

      var session = result && result.data && result.data.session;
      if (!session) {
        var check = await timeout(sb.auth.getSession(), 5000, 'Kontroll av session');
        session = check && check.data && check.data.session;
      }
      if (!session) throw new Error('Supabase godkjente ikke en innlogget session.');

      saveIdentity(session, email);
      window.handLoginSessionConfirmed = true;
      showAppImmediately();
      setMessage('', false);
      await finishUi(email);
      showAppImmediately();
      reloadOnceIfLoginBouncesBack();
      return false;
    } catch (error) {
      console.error('Innlogging feilet:', error);
      var msg = error && error.message ? error.message : String(error);
      if (/invalid login credentials/i.test(msg)) msg = 'Feil e-post eller passord.';
      if (/failed to fetch|network/i.test(msg)) msg = 'Får ikke kontakt med innloggingstjenesten. Sjekk nett/dekning og prøv igjen.';
      setMessage('Innlogging feilet: ' + msg, true);
      window.handLoginSessionConfirmed = false;
      return false;
    } finally {
      busy = false;
      window.handLoginInProgress = false;
      setButton(false);
    }
  }

  window.loggInn = login;
  window.handLoginFixed = login;

  function installDirectLoginButton() {
    var old = byId('loginKnapp');
    if (!old || !old.parentNode) return false;

    if (old.dataset.handLoginFixedDirect === '1') return true;

    var fresh = old.cloneNode(true);
    fresh.type = 'button';
    fresh.disabled = false;
    fresh.textContent = 'Logg inn';
    fresh.onclick = null;
    fresh.dataset.handLoginFixedDirect = '1';
    old.parentNode.replaceChild(fresh, old);
    fresh.addEventListener('click', login, true);
    return true;
  }

  function installRepeatedly() {
    installDirectLoginButton();
    setTimeout(installDirectLoginButton, 50);
    setTimeout(installDirectLoginButton, 250);
    setTimeout(installDirectLoginButton, 900);
    setTimeout(installDirectLoginButton, 1800);
  }

  function captureLoginClick(event) {
    var target = event.target && event.target.closest ? event.target.closest('#loginKnapp') : null;
    if (!target) return;
    login(event);
  }

  // Capture phase runs before all old bubbling/onclick handlers and cancels them.
  window.addEventListener('click', captureLoginClick, true);
  document.addEventListener('click', captureLoginClick, true);

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter') return;
    var active = document.activeElement;
    if (!active || (active.id !== 'loginEpost' && active.id !== 'loginPassord')) return;
    login(event);
  }, true);

  document.addEventListener('DOMContentLoaded', installRepeatedly);
  document.addEventListener('handPartialerLastet', installRepeatedly);
  window.addEventListener('load', installRepeatedly);
  if (document.readyState !== 'loading') installRepeatedly();
})();
