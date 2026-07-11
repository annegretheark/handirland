(function () {
  'use strict';

  if (window.__handLoginFinalControllerLoaded) return;
  window.__handLoginFinalControllerLoaded = true;

  var busy = false;

  function byId(id) { return document.getElementById(id); }
  function text(v) { return String(v == null ? '' : v).trim(); }
  function lower(v) { return text(v).toLowerCase(); }

  function message(value, isError) {
    var el = byId('loginMelding');
    if (!el) return;
    el.textContent = value || '';
    el.style.color = isError ? '#fca5a5' : '';
  }

  function setBusy(value) {
    busy = value;
    var btn = byId('loginKnapp');
    if (btn) {
      btn.disabled = value;
      btn.textContent = value ? 'Logger inn ...' : 'Logg inn';
    }
  }

  function withTimeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' tok for lang tid.')); }, ms);
      })
    ]);
  }

  function showElement(el) {
    if (!el) return;
    el.hidden = false;
    el.classList.remove('skjult', 'hidden', 'modul-skjult');
    el.style.removeProperty('display');
    el.style.removeProperty('visibility');
  }

  function hideElement(el) {
    if (!el) return;
    el.hidden = true;
    el.classList.add('skjult');
    el.style.setProperty('display', 'none', 'important');
  }

  function openAppDirectly() {
    var html = document.documentElement;
    html.classList.remove('hand-role-locking');
    html.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');

    hideElement(byId('loginSide'));
    hideElement(byId('nyttPassordSide'));

    var app = byId('appSide');
    if (app) {
      app.hidden = false;
      app.classList.remove('skjult', 'hidden', 'ril-starter');
      app.style.removeProperty('display');
      app.style.removeProperty('visibility');
    }
  }

  async function safeOne(table, select, filters) {
    try {
      var client = window.supabaseClient;
      if (!client) return null;
      var q = client.from(table).select(select || '*').limit(1);
      for (var i = 0; i < filters.length; i++) {
        var f = filters[i];
        if (f.op === 'eq') q = q.eq(f.col, f.value);
        else if (f.op === 'ilike') q = q.ilike(f.col, f.value);
        else if (f.op === 'neq') q = q.neq(f.col, f.value);
      }
      var r = await withTimeout(q.maybeSingle(), 5000, 'Oppslag i ' + table);
      if (r && !r.error) return r.data || null;
    } catch (e) {
      console.warn('Ikke-kritisk oppslag feilet i ' + table + ':', e);
    }
    return null;
  }

  async function establishRole(session, email) {
    var userId = text(session && session.user && session.user.id);
    var sysadm = await safeOne('hand_sysadm', 'id,epost,aktiv', [
      { op: 'ilike', col: 'epost', value: email },
      { op: 'eq', col: 'aktiv', value: true }
    ]);

    var firmaBruker = null;
    if (userId) {
      firmaBruker = await safeOne('hand_firma_bruker', 'firma_id,rolle,epost,user_id', [
        { op: 'eq', col: 'user_id', value: userId }
      ]);
    }
    if (!firmaBruker) {
      firmaBruker = await safeOne('hand_firma_bruker', 'firma_id,rolle,epost,user_id', [
        { op: 'ilike', col: 'epost', value: email }
      ]);
    }

    var ansatt = null;
    if (userId) {
      ansatt = await safeOne('hand_ansatt', '*', [
        { op: 'eq', col: 'user_id', value: userId },
        { op: 'neq', col: 'aktiv', value: false }
      ]);
    }
    if (!ansatt) {
      ansatt = await safeOne('hand_ansatt', '*', [
        { op: 'ilike', col: 'epost', value: email },
        { op: 'neq', col: 'aktiv', value: false }
      ]);
    }

    var rolle = lower((firmaBruker && firmaBruker.rolle) || (ansatt && ansatt.rolle) || 'bruker');
    var isSysadm = !!sysadm || email === 'greknuts@online.no' || ['sysadm', 'sysadmin', 'systemadmin'].indexOf(rolle) >= 0;
    var isAdmin = isSysadm || ['admin', 'administrator', 'eier', 'owner'].indexOf(rolle) >= 0;

    if (isSysadm) rolle = 'sysadm';
    else if (!rolle) rolle = isAdmin ? 'admin' : 'bruker';

    window.innloggetEpost = email;
    window.handInnloggetEpost = email;
    window.innloggetUserId = userId;
    window.innloggetAnsattId = ansatt && ansatt.id ? ansatt.id : '';
    window.innloggetRolle = rolle;
    window.erSystemadmin = isSysadm;
    window.erAdmin = isAdmin;

    if (firmaBruker && firmaBruker.firma_id) window.aktivFirmaId = firmaBruker.firma_id;
    else if (ansatt && ansatt.firma_id) window.aktivFirmaId = ansatt.firma_id;

    try {
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
      localStorage.setItem('innloggetUserId', userId);
      localStorage.setItem('authUserId', userId);
      localStorage.setItem('handInnloggetRolle', rolle || 'bruker');
      localStorage.setItem('rilAdminModus', isAdmin ? 'ja' : 'nei');
      if (isSysadm) localStorage.setItem('rilSysadminModus', 'ja');
      else localStorage.removeItem('rilSysadminModus');
      if (window.aktivFirmaId) {
        localStorage.setItem('aktivFirmaId', String(window.aktivFirmaId));
        localStorage.setItem('firmaId', String(window.aktivFirmaId));
        localStorage.setItem('firma_id', String(window.aktivFirmaId));
      }
    } catch (_) {}

    document.documentElement.classList.toggle('ril-admin-ready', isAdmin);
    return { ansatt: ansatt, isAdmin: isAdmin, isSysadm: isSysadm };
  }

  async function login(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }
    if (busy) return false;

    var email = lower(byId('loginEpost') && byId('loginEpost').value);
    var password = String((byId('loginPassord') && byId('loginPassord').value) || '');
    if (!email || !password) {
      message('Skriv inn e-post og passord.', true);
      return false;
    }

    var client = window.supabaseClient;
    if (!client || !client.auth || typeof client.auth.signInWithPassword !== 'function') {
      message(window.handConfigFeil || 'Supabase-klienten er ikke klar. Last siden på nytt.', true);
      return false;
    }

    setBusy(true);
    message('Logger inn ...', false);

    try {
      var result = await withTimeout(client.auth.signInWithPassword({ email: email, password: password }), 20000, 'Innlogging');
      if (!result || result.error) throw (result && result.error) || new Error('Ukjent innloggingsfeil.');

      var session = result.data && result.data.session;
      if (!session) {
        var s = await withTimeout(client.auth.getSession(), 5000, 'Kontroll av innlogging');
        session = s && s.data && s.data.session;
      }
      if (!session) throw new Error('Supabase godkjente ikke en gyldig sesjon.');

      // Vis appen med en gang. Database-/rolleoppslag er aldri lov til å blokkere innloggingen.
      openAppDirectly();
      message('', false);

      var role = await establishRole(session, email);

      try {
        if (typeof window.oppdaterAdminVisning === 'function') window.oppdaterAdminVisning();
        if (typeof window.oppdaterSysadmKnapp === 'function') window.oppdaterSysadmKnapp(email);
        if (role.isAdmin && typeof window.skjulAlleSider === 'function') window.skjulAlleSider();
        if (!role.isAdmin && typeof window.visTimerSide === 'function') window.visTimerSide();
      } catch (e) {
        console.warn('Etterarbeid etter innlogging feilet:', e);
      }

      setBusy(false);
      return false;
    } catch (e) {
      console.error('Innlogging feilet:', e);
      message('Innlogging feilet: ' + (e && e.message ? e.message : String(e)), true);
      setBusy(false);
      return false;
    }
  }

  function install() {
    var old = byId('loginKnapp');
    if (!old || !old.parentNode) return false;

    // Kloning fjerner alle gamle onclick/addEventListener-koblinger fra de mange eldre loginfilene.
    var fresh = old.cloneNode(true);
    fresh.removeAttribute('onclick');
    fresh.disabled = false;
    fresh.textContent = 'Logg inn';
    fresh.dataset.handFinalLogin = '1';
    old.parentNode.replaceChild(fresh, old);
    fresh.addEventListener('click', login, true);

    var email = byId('loginEpost');
    var pass = byId('loginPassord');
    [email, pass].forEach(function (field) {
      if (!field || field.dataset.handFinalEnter === '1') return;
      field.dataset.handFinalEnter = '1';
      field.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') login(e);
      }, true);
    });

    window.loggInn = login;
    return true;
  }

  function installRepeatedly() {
    install();
    setTimeout(install, 50);
    setTimeout(install, 250);
    setTimeout(install, 800);
    setTimeout(install, 1800);
  }

  document.addEventListener('DOMContentLoaded', installRepeatedly);
  document.addEventListener('handPartialerLastet', installRepeatedly);
  window.addEventListener('load', installRepeatedly);
  if (document.readyState !== 'loading') installRepeatedly();
})();
