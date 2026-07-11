(function () {
  'use strict';
  if (window.__handLoginEmergencyFinal) return;
  window.__handLoginEmergencyFinal = true;

  var busy = false;
  function byId(id) { return document.getElementById(id); }
  function message(text, bad) {
    var el = byId('loginMelding');
    if (!el) return;
    el.textContent = text || '';
    el.style.color = bad ? '#fca5a5' : '';
  }
  function showApp(email) {
    window.innloggetEpost = email;
    try {
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
    } catch (_) {}

    var login = byId('loginSide');
    var reset = byId('nyttPassordSide');
    var app = byId('appSide');
    if (login) {
      login.hidden = true;
      login.classList.add('skjult', 'hidden');
      login.style.setProperty('display', 'none', 'important');
    }
    if (reset) {
      reset.hidden = true;
      reset.classList.add('skjult', 'hidden');
      reset.style.setProperty('display', 'none', 'important');
    }
    if (app) {
      app.hidden = false;
      app.classList.remove('skjult', 'hidden', 'ril-starter');
      app.style.setProperty('display', 'block', 'important');
      app.style.setProperty('visibility', 'visible', 'important');
    }
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');

    // Never let profile/RLS lookups block a valid Auth session.
    setTimeout(function () {
      try {
        if (typeof window.settInnloggetBrukerVisning === 'function') window.settInnloggetBrukerVisning();
        if (typeof window.skjulAlleSider === 'function') window.skjulAlleSider();
      } catch (_) {}
    }, 0);
  }

  async function login(ev) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    }
    if (busy) return false;
    busy = true;
    var btn = byId('loginKnapp');
    if (btn) { btn.disabled = true; btn.textContent = 'Logger inn ...'; }
    message('', false);
    try {
      var sb = window.supabaseClient;
      if (!sb || !sb.auth || typeof sb.auth.signInWithPassword !== 'function') {
        throw new Error(window.handConfigFeil || 'Supabase-klienten er ikke lastet.');
      }
      var email = String((byId('loginEpost') || {}).value || '').trim().toLowerCase();
      var password = String((byId('loginPassord') || {}).value || '');
      if (!email || !password) throw new Error('Skriv inn e-post og passord.');

      var timeout = new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error('Innlogging tok for lang tid. Kontroller nett og prøv igjen.')); }, 20000);
      });
      var result = await Promise.race([
        sb.auth.signInWithPassword({ email: email, password: password }),
        timeout
      ]);
      if (result && result.error) throw result.error;
      var sessionResult = await sb.auth.getSession();
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      if (!session || !session.user) throw new Error('Supabase opprettet ingen gyldig innlogging.');

      showApp(String(session.user.email || email).toLowerCase());
      message('', false);
      return false;
    } catch (err) {
      console.error('Endelig innloggingsfeil:', err);
      message('Innlogging feilet: ' + (err && err.message ? err.message : String(err)), true);
      return false;
    } finally {
      busy = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Logg inn'; }
    }
  }

  function bind() {
    var old = byId('loginKnapp');
    if (!old || old.dataset.emergencyFinal === '1') return;
    var fresh = old.cloneNode(true);
    fresh.dataset.emergencyFinal = '1';
    fresh.type = 'button';
    fresh.disabled = false;
    fresh.textContent = 'Logg inn';
    old.parentNode.replaceChild(fresh, old);
    fresh.addEventListener('click', login, true);

    var pass = byId('loginPassord');
    if (pass && pass.dataset.emergencyFinal !== '1') {
      pass.dataset.emergencyFinal = '1';
      pass.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') login(e);
      }, true);
    }
  }

  window.handEmergencyLogin = login;
  document.addEventListener('DOMContentLoaded', bind);
  document.addEventListener('handPartialerLastet', function () { setTimeout(bind, 0); });
  window.addEventListener('load', function () { bind(); setTimeout(bind, 100); });
  setTimeout(bind, 0);
})();
