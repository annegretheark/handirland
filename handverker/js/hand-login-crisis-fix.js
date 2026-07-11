/* Rett i Lomma - enkel og robust innlogging.
   Denne filen lastes sist og eier Logg inn-knappen alene.
   Auth skal ikke blokkeres av RLS/tilgangsfeil i profiltabeller. */
(function () {
  'use strict';

  if (window.__rilLoginCrisisFix) return;
  window.__rilLoginCrisisFix = true;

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
  function withTimeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error((label || 'Operasjonen') + ' tok for lang tid.')); }, ms);
      })
    ]);
  }
  function client() {
    return window.supabaseClient && window.supabaseClient.auth ? window.supabaseClient : null;
  }
  function show(node) {
    if (!node) return;
    node.hidden = false;
    node.classList.remove('skjult', 'hidden');
    node.style.removeProperty('display');
    node.style.removeProperty('visibility');
  }
  function hide(node) {
    if (!node) return;
    node.hidden = true;
    node.classList.add('skjult');
    node.style.setProperty('display', 'none');
  }

  function openAppImmediately() {
    document.documentElement.classList.remove('hand-role-locking');
    document.documentElement.classList.add('ril-role-ready', 'hand-role-ready', 'ril-auth-ready');
    hide(byId('loginSide'));
    hide(byId('nyttPassordSide'));
    var app = byId('appSide');
    if (app) {
      app.hidden = false;
      app.classList.remove('skjult', 'hidden', 'ril-starter');
      app.style.removeProperty('display');
      app.style.removeProperty('visibility');
      show(app);
    }
  }

  function storeIdentity(email, userId) {
    window.innloggetEpost = email;
    window.handInnloggetEpost = email;
    window.innloggetUserId = userId || '';
    try {
      localStorage.setItem('handInnloggetEpost', email);
      localStorage.setItem('innloggetEpost', email);
      localStorage.setItem('rettilommaSistEpost', email);
      localStorage.setItem('rettilommaValgtModul', 'handverker');
      if (userId) {
        localStorage.setItem('innloggetUserId', userId);
        localStorage.setItem('authUserId', userId);
      }
    } catch (_) {}
  }

  async function loadRoleInBackground(sb, email, userId, wantsAdmin) {
    var role = '';
    var employee = null;
    var companyUser = null;
    var isSysadmin = email === 'greknuts@online.no';

    try {
      var sys = await withTimeout(
        sb.from('hand_sysadm').select('id,aktiv').ilike('epost', email).eq('aktiv', true).limit(1),
        4000,
        'Sysadmin-oppslag'
      );
      if (!sys.error && sys.data && sys.data.length) isSysadmin = true;
    } catch (_) {}

    try {
      var employeeQuery = sb.from('hand_ansatt').select('*').neq('aktiv', false).limit(1);
      employeeQuery = userId ? employeeQuery.eq('user_id', userId) : employeeQuery.ilike('epost', email);
      var emp = await withTimeout(employeeQuery, 4000, 'Ansattoppslag');
      if (!emp.error && emp.data && emp.data.length) employee = emp.data[0];
    } catch (_) {}

    if (!employee) {
      try {
        var empEmail = await withTimeout(
          sb.from('hand_ansatt').select('*').ilike('epost', email).neq('aktiv', false).limit(1),
          4000,
          'Ansattoppslag'
        );
        if (!empEmail.error && empEmail.data && empEmail.data.length) employee = empEmail.data[0];
      } catch (_) {}
    }

    try {
      var companyQuery = sb.from('hand_firma_bruker').select('firma_id,rolle,epost,user_id').limit(1);
      companyQuery = userId ? companyQuery.eq('user_id', userId) : companyQuery.ilike('epost', email);
      var company = await withTimeout(companyQuery, 4000, 'Firmaoppslag');
      if (!company.error && company.data && company.data.length) companyUser = company.data[0];
    } catch (_) {}

    role = lower((companyUser && companyUser.rolle) || (employee && employee.rolle));
    if (isSysadmin) role = 'sysadm';
    var isAdmin = isSysadmin || wantsAdmin || ['admin','administrator','eier','owner','sysadm','sysadmin','systemadmin'].indexOf(role) >= 0;

    window.innloggetAnsattId = employee && employee.id ? employee.id : '';
    window.innloggetRolle = role || (isAdmin ? 'admin' : 'bruker');
    window.erAdmin = !!isAdmin;
    window.erSystemadmin = !!isSysadmin;

    if (companyUser && companyUser.firma_id) {
      window.aktivFirmaId = companyUser.firma_id;
      try {
        localStorage.setItem('aktivFirmaId', companyUser.firma_id);
        localStorage.setItem('firmaId', companyUser.firma_id);
        localStorage.setItem('firma_id', companyUser.firma_id);
      } catch (_) {}
    }

    try {
      localStorage.setItem('handInnloggetRolle', window.innloggetRolle);
      localStorage.setItem('rilAdminModus', isAdmin ? 'ja' : 'nei');
      if (isSysadmin) localStorage.setItem('rilSysadminModus', 'ja');
      else localStorage.removeItem('rilSysadminModus');
    } catch (_) {}

    document.documentElement.classList.toggle('ril-admin-ready', !!isAdmin);
    if (typeof window.oppdaterAdminVisning === 'function') {
      try { window.oppdaterAdminVisning(); } catch (_) {}
    }
    if (typeof window.oppdaterSysadmKnapp === 'function') {
      try { window.oppdaterSysadmKnapp(email); } catch (_) {}
    }
    if (typeof window.settInnloggetBrukerVisning === 'function') {
      try { window.settInnloggetBrukerVisning(); } catch (_) {}
    }
    if (typeof window.velgAktivBilVedInnlogging === 'function') {
      try { await window.velgAktivBilVedInnlogging(employee); } catch (_) {}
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

    var button = byId('loginKnapp');
    var original = button ? button.textContent : 'Logg inn';
    if (button) { button.disabled = true; button.textContent = 'Logger inn ...'; }
    message('Kontakter innloggingstjenesten ...', false);

    try {
      var sb = client();
      if (!sb) throw new Error(window.handConfigFeil || 'Supabase-klienten er ikke lastet. Sjekk internett og js/core/config.js.');

      var email = lower(byId('loginEpost') && byId('loginEpost').value);
      var password = String((byId('loginPassord') && byId('loginPassord').value) || '');
      var wantsAdmin = !!(byId('loginSomAdmin') && byId('loginSomAdmin').checked);
      if (!email || !password) throw new Error('Skriv inn e-post og passord.');

      var result = await withTimeout(
        sb.auth.signInWithPassword({ email: email, password: password }),
        20000,
        'Innlogging'
      );
      if (result.error) throw result.error;
      var session = result.data && result.data.session;
      var user = (result.data && result.data.user) || (session && session.user);
      if (!session || !user) throw new Error('Supabase godkjente ikke en aktiv økt. Prøv å logge inn på nytt.');

      storeIdentity(email, user.id || '');
      window.erAdmin = email === 'greknuts@online.no' || wantsAdmin;
      window.erSystemadmin = email === 'greknuts@online.no';
      window.innloggetRolle = window.erSystemadmin ? 'sysadm' : (window.erAdmin ? 'admin' : 'bruker');

      openAppImmediately();
      message('', false);

      try {
        if (typeof window.visApp === 'function') await window.visApp();
      } catch (appError) {
        console.warn('Appvisning hadde en ikke-kritisk feil:', appError);
        openAppImmediately();
      }

      loadRoleInBackground(sb, email, user.id || '', wantsAdmin).catch(function (e) {
        console.warn('Rolle/profil kunne ikke lastes, men innloggingen beholdes:', e);
      });
      return false;
    } catch (error) {
      console.error('Innlogging feilet:', error);
      var msg = error && error.message ? error.message : String(error);
      if (/invalid login credentials/i.test(msg)) msg = 'Feil e-post eller passord.';
      if (/email not confirmed/i.test(msg)) msg = 'E-postadressen er ikke bekreftet.';
      message('Innlogging feilet: ' + msg, true);
      show(byId('loginSide'));
      hide(byId('appSide'));
      return false;
    } finally {
      busy = false;
      var current = byId('loginKnapp');
      if (current) { current.disabled = false; current.textContent = original || 'Logg inn'; }
    }
  }

  function bind() {
    var oldButton = byId('loginKnapp');
    if (!oldButton) return;
    if (oldButton.dataset.rilCrisisLogin === '1') return;

    var button = oldButton.cloneNode(true);
    button.dataset.rilCrisisLogin = '1';
    button.type = 'button';
    button.onclick = null;
    oldButton.parentNode.replaceChild(button, oldButton);
    button.addEventListener('click', login, true);

    var password = byId('loginPassord');
    if (password && password.dataset.rilCrisisEnter !== '1') {
      password.dataset.rilCrisisEnter = '1';
      password.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') login(e);
      }, true);
    }
  }

  window.loggInn = login;
  window.handCrisisLogin = login;
  bind();
  document.addEventListener('DOMContentLoaded', bind);
  document.addEventListener('handPartialerLastet', function () { setTimeout(bind, 0); });
  window.addEventListener('load', function () { setTimeout(bind, 0); setTimeout(bind, 300); });
})();
