/* Handverker security hardening patch
   Load this file after the existing Handverker scripts.
   Purpose: make client-side role state harder to spoof and provide shared XSS helpers.
   NOTE: Real protection must still be enforced with Supabase RLS / server-side checks.
*/
(function () {
  'use strict';
  if (window.__HAND_SECURITY_HARDENING_V1) return;
  window.__HAND_SECURITY_HARDENING_V1 = true;

  const SYS_ROLES = new Set(['sysadm', 'sysadmin', 'systemadmin']);
  const ADMIN_ROLES = new Set(['admin', 'administrator', 'eier', 'owner', 'firmaeier', 'sysadm', 'sysadmin', 'systemadmin']);
  const ROLE_KEYS = ['rilSysadminModus', 'sysadminModus', 'handSysadminModus', 'rilSysadminRettighet'];

  function norm(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function isSysRole(v) { return SYS_ROLES.has(norm(v)); }
  function isAdminRole(v) { return ADMIN_ROLES.has(norm(v)); }
  function client() { return window.supabaseClient || (window.supabase && window.supabase.from ? window.supabase : null); }
  function removeSysStorage() { ROLE_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} }); }
  function setAdminStorage(value) { try { localStorage.setItem('rilAdminModus', value ? 'ja' : 'nei'); } catch (e) {} }

  window.handEscHtml = window.handEscHtml || function handEscHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  window.handSetText = window.handSetText || function handSetText(el, value) {
    if (el) el.textContent = value == null ? '' : String(value);
  };

  async function getAuthEmail() {
    const c = client();
    try {
      const r = await c?.auth?.getUser?.();
      const email = norm(r?.data?.user?.email);
      if (email) return email;
    } catch (e) {}
    try {
      const r = await c?.auth?.getSession?.();
      const email = norm(r?.data?.session?.user?.email);
      if (email) return email;
    } catch (e) {}
    return norm(window.innloggetEpost || window.handInnloggetEpost || localStorage.getItem('handInnloggetEpost') || localStorage.getItem('innloggetEpost'));
  }

  async function readVerifiedRole(email) {
    const c = client();
    if (!c || !email) return { email, role: '', sys: false, admin: false, verified: false };

    try {
      const sys = await c.from('hand_sysadm').select('id').ilike('epost', email).eq('aktiv', true).limit(1);
      if (!sys.error && Array.isArray(sys.data) && sys.data.length > 0) {
        return { email, role: 'sysadm', sys: true, admin: true, verified: true };
      }
    } catch (e) {}

    try {
      const ansatt = await c.from('hand_ansatt').select('rolle,epost,aktiv').ilike('epost', email).limit(10);
      const rows = (!ansatt.error && Array.isArray(ansatt.data)) ? ansatt.data : [];
      const roles = rows.map(r => norm(r && r.rolle)).filter(Boolean);
      const sysRole = roles.find(isSysRole);
      const adminRole = roles.find(isAdminRole);
      const role = sysRole || adminRole || roles[0] || '';
      return { email, role, sys: !!sysRole, admin: isAdminRole(role), verified: rows.length > 0 };
    } catch (e) {
      return { email, role: '', sys: false, admin: false, verified: false };
    }
  }

  function applyVerifiedRole(state) {
    window.handVerifiedRoleState = Object.freeze(Object.assign({}, state));
    window.erSystemadmin = state.sys === true;
    window.erAdmin = state.admin === true;
    window.innloggetRolle = state.role || (state.verified ? 'bruker' : '');
    window.handInnloggetRolle = window.innloggetRolle;

    try { localStorage.setItem('handInnloggetRolle', window.innloggetRolle); } catch (e) {}
    try { localStorage.setItem('innloggetRolle', window.innloggetRolle); } catch (e) {}
    setAdminStorage(state.admin === true);
    if (!state.sys) removeSysStorage();

    document.documentElement.classList.toggle('ril-admin-ready', state.admin === true);
    document.documentElement.classList.toggle('ril-sysadm-ready', state.sys === true);
    document.documentElement.classList.toggle('ril-verified-sysadm', state.sys === true);
    document.documentElement.classList.toggle('hand-is-sysadm', state.sys === true);
  }

  async function refreshSecurityRole() {
    const email = await getAuthEmail();
    const state = await readVerifiedRole(email);
    applyVerifiedRole(state);
    return state;
  }

  window.handRefreshSecurityRole = refreshSecurityRole;
  window.handRequireVerifiedSysadm = async function handRequireVerifiedSysadm() {
    const state = await refreshSecurityRole();
    return state.sys === true;
  };

  document.addEventListener('click', function (event) {
    const target = event.target && event.target.closest && event.target.closest('#sysadminModeKnapp,#sysadminNyKundeKnapp,#sysadminKundelisteKnapp,#sysadminModulerKnapp,#visModulerKnapp,.systemadmin-only,.sysadmin-entry');
    if (!target) return;
    const cached = window.handVerifiedRoleState;
    if (!cached || cached.sys !== true) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      refreshSecurityRole().then(function (state) {
        if (!state.sys) alert('SysAdm er ikke verifisert for denne brukeren.');
      });
      return false;
    }
  }, true);

  document.addEventListener('DOMContentLoaded', function () {
    refreshSecurityRole();
    setTimeout(refreshSecurityRole, 500);
    setTimeout(refreshSecurityRole, 2000);
  });
  window.addEventListener('focus', refreshSecurityRole);
})();
