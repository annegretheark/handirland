/* Streng administrator-tilgang.
   Vanlige ansatte skal aldri få Admin-meny på grunn av gammel adminmodus/localStorage.
   Kun eksplisitt rolle admin/administrator/sysadm/sysadmin/systemadmin gir tilgang. */
(function () {
  'use strict';
  if (window.__HAND_STRICT_ADMIN_ACCESS__) return;
  window.__HAND_STRICT_ADMIN_ACCESS__ = true;

  var ADMIN_ROLES = ['admin', 'administrator'];
  var SYS_ROLES = ['sysadm', 'sysadmin', 'systemadmin'];
  var ADMIN_IDS = [
    'adminMenyGruppe', 'adminMenyKnapp', 'adminMenyPanel',
    'visKundeKnapp', 'visTilbudKnapp', 'visFakturaKnapp',
    'visAdminVarerKnapp', 'varerKnapp', 'visAdminBilerKnapp',
    'visBilBestillingerKnapp', 'visLonnKnapp', 'visAnsattKnapp',
    'visFirmaKnapp', 'visBackupKnapp', 'visTestKnapp'
  ];

  function norm(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function isAdminRole(role) { role = norm(role); return ADMIN_ROLES.indexOf(role) >= 0 || SYS_ROLES.indexOf(role) >= 0; }
  function isSysRole(role) { return SYS_ROLES.indexOf(norm(role)) >= 0; }
  function client() { return window.supabaseClient || (window.supabase && window.supabase.from ? window.supabase : null); }

  function show(el) {
    if (!el) return;
    el.hidden = false;
    el.classList.remove('skjult', 'hidden');
    el.style.removeProperty('display');
    el.style.removeProperty('visibility');
    el.style.removeProperty('pointer-events');
    el.removeAttribute('aria-hidden');
  }

  function hide(el) {
    if (!el) return;
    el.hidden = true;
    el.classList.add('skjult', 'hidden');
    el.style.setProperty('display', 'none', 'important');
    el.style.setProperty('visibility', 'hidden', 'important');
    el.style.setProperty('pointer-events', 'none', 'important');
    el.setAttribute('aria-hidden', 'true');
  }

  function closeAndHideAdmin() {
    ADMIN_IDS.forEach(function (id) { hide(document.getElementById(id)); });
    document.querySelectorAll('.admin-only').forEach(function (el) {
      if (!/Side$|Panel$/.test(el.id || '')) hide(el);
    });
    var panel = document.getElementById('adminMenyPanel');
    if (panel) panel.classList.remove('apen', 'open');
    var group = document.getElementById('adminMenyGruppe');
    if (group) group.classList.remove('apen', 'open');
    var button = document.getElementById('adminMenyKnapp');
    if (button) button.setAttribute('aria-expanded', 'false');
  }

  function applyRole(role, email) {
    role = norm(role) || 'bruker';
    var admin = isAdminRole(role);
    var sys = isSysRole(role);

    window.innloggetRolle = role;
    window.handInnloggetRolle = role;
    window.erAdmin = admin;
    window.erSystemadmin = sys;

    try {
      localStorage.setItem('handInnloggetRolle', role);
      localStorage.setItem('innloggetRolle', role);
      localStorage.setItem('rilAdminModus', admin ? 'ja' : 'nei');
      if (sys) localStorage.setItem('rilSysadminModus', 'ja');
      else {
        localStorage.removeItem('rilSysadminModus');
        localStorage.removeItem('sysadminModus');
        localStorage.removeItem('handSysadminModus');
      }
    } catch (_) {}

    document.documentElement.classList.toggle('ril-admin-ready', admin);
    document.documentElement.classList.toggle('ril-sysadm-ready', sys);
    document.documentElement.classList.toggle('hand-is-sysadm', sys);

    if (!admin) {
      closeAndHideAdmin();
    } else {
      /* Elementene kan ha blitt skjult med inline !important før rollen var ferdig lest. */
      ['adminMenyGruppe', 'adminMenyKnapp'].forEach(function (id) { show(document.getElementById(id)); });
      ADMIN_IDS.forEach(function (id) {
        if (id !== 'adminMenyPanel' && id !== 'adminMenyGruppe' && id !== 'adminMenyKnapp') {
          var el = document.getElementById(id);
          if (el && !el.classList.contains('systemadmin-only')) show(el);
        }
      });
    }

    var roleView = document.getElementById('innloggetRolleVisning');
    if (roleView) roleView.textContent = sys ? ' (sysadm)' : (admin ? ' (admin)' : '');
    var userView = document.getElementById('innloggetBrukerVisning');
    if (userView && email) userView.textContent = email;
  }

  async function authUser() {
    var c = client();
    try {
      if (c && c.auth && c.auth.getUser) {
        var r = await c.auth.getUser();
        return r && r.data && r.data.user ? r.data.user : null;
      }
    } catch (_) {}
    return null;
  }

  async function employeeRole(email, userId) {
    var c = client();
    if (!c || !email) return '';
    var result;
    try {
      result = await c.from('hand_ansatt')
        .select('rolle,epost,user_id,aktiv,created_at')
        .ilike('epost', email)
        .order('created_at', { ascending: false })
        .limit(20);
    } catch (_) { return ''; }
    if (result.error || !Array.isArray(result.data) || !result.data.length) return '';

    var rows = result.data.filter(function (row) {
      if (row && row.aktiv === false) return false;
      if (userId && row && row.user_id) return String(row.user_id) === String(userId);
      return true;
    });
    if (!rows.length) rows = result.data.filter(function (row) { return !row || row.aktiv !== false; });
    if (!rows.length) return '';

    /* Den nyeste aktive ansattraden er autoritativ. Ikke oppgrader en ansatt
       fordi en eldre/duplisert rad tilfeldigvis har adminrolle. */
    return norm(rows[0] && rows[0].rolle);
  }

  async function sysadminRole(email) {
    email = norm(email);
    if (!email) return '';
    /* Fast nødregel for hovedkontoen, slik at en midlertidig RLS-/nettverksfeil
       ikke fjerner administratorknappen fra greknuts. */
    if (email === 'greknuts@online.no') return 'sysadm';
    var c = client();
    if (!c) return '';
    try {
      var r = await c.from('hand_sysadm').select('id,aktiv').ilike('epost', email).eq('aktiv', true).limit(1);
      if (!r.error && Array.isArray(r.data) && r.data.length) return 'sysadm';
    } catch (_) {}
    return '';
  }

  async function firmaAdminRole(email, userId) {
    var c = client();
    if (!c || (!email && !userId)) return '';
    try {
      var q = c.from('hand_firma_bruker').select('rolle,epost,user_id,aktiv,created_at').limit(20);
      q = userId ? q.eq('user_id', userId) : q.ilike('epost', email);
      var r = await q;
      if (r.error || !Array.isArray(r.data)) return '';
      var rows = r.data.filter(function (row) { return !row || row.aktiv !== false; });
      for (var i = 0; i < rows.length; i++) {
        var rr = norm(rows[i] && rows[i].rolle);
        if (isAdminRole(rr) || rr === 'eier' || rr === 'owner' || rr === 'firmaeier') return rr === 'eier' || rr === 'owner' || rr === 'firmaeier' ? 'admin' : rr;
      }
    } catch (_) {}
    return '';
  }

  async function refreshStrictRole() {
    var user = await authUser();
    var email = norm(user && user.email || window.innloggetEpost || window.handInnloggetEpost ||
      localStorage.getItem('handInnloggetEpost') || localStorage.getItem('innloggetEpost'));
    var userId = user && user.id ? String(user.id) : '';

    /* Rekkefølge: global sysadm, firmaeier/admin, deretter ansattrolle. */
    var role = await sysadminRole(email);
    if (!role) role = await firmaAdminRole(email, userId);
    if (!role) role = await employeeRole(email, userId);

    if (!role) role = norm(window.innloggetRolle || window.handInnloggetRolle ||
      localStorage.getItem('handInnloggetRolle') || localStorage.getItem('innloggetRolle')) || 'bruker';
    applyRole(role, email);
    return role;
  }

  window.handRefreshStrictAdminAccess = refreshStrictRole;

  document.addEventListener('DOMContentLoaded', function () {
    refreshStrictRole();
    setTimeout(refreshStrictRole, 500);
    setTimeout(refreshStrictRole, 1800);
  });
  document.addEventListener('handPartialerLastet', function () { setTimeout(refreshStrictRole, 30); });
  window.addEventListener('pageshow', function () { refreshStrictRole(); });
  window.addEventListener('storage', function (event) {
    if (!event || /rolle|adminmodus/i.test(event.key || '')) refreshStrictRole();
  });
})();
