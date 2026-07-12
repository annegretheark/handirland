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

    if (!admin) closeAndHideAdmin();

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

  async function refreshStrictRole() {
    var user = await authUser();
    var email = norm(user && user.email || window.innloggetEpost || window.handInnloggetEpost ||
      localStorage.getItem('handInnloggetEpost') || localStorage.getItem('innloggetEpost'));
    var userId = user && user.id ? String(user.id) : '';
    var role = await employeeRole(email, userId);

    /* Når en ansattrad finnes, er den fasit. Ellers beholdes bare en eksplisitt
       rolle; adminmodus-flagg alene gir aldri administratorrettigheter. */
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
