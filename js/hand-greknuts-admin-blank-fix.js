/* Rett i Lomma - greknuts admin blank fix 20260706
   Når greknuts/sysadm klikker Admin skal ingen kundeside/firma vises automatisk.
   Kun toppmenyen + åpen Admin-meny skal vises til et konkret menyvalg klikkes.
*/
(function(){
  'use strict';
  if (window.__HAND_GREKNUTS_ADMIN_BLANK_FIX__) return;
  window.__HAND_GREKNUTS_ADMIN_BLANK_FIX__ = true;

  var SYS_EMAIL = 'greknuts@online.no';
  var SIDE_IDS = [
    'adminKonsollSide','timerSide','jobberSide','fravaerSide','tilbudSide','backupSide','fakturaSide','varerSide','bilerSide',
    'kundeSide','kunderSide','ansattSide','ansatteSide','firmaSide','bilBestillingerSide','adminBilBestillinger','adminBilBestillingerPanel',
    'testSide','testpanelSide','lonnPanel','lonnSide','modulerSide','sysadminPanelSide','adminSide'
  ];

  function id(x){ return document.getElementById(x); }
  function n(v){ return String(v == null ? '' : v).trim().toLowerCase(); }
  function email(){
    try {
      return n(window.innloggetEpost || window.handInnloggetEpost || localStorage.getItem('handInnloggetEpost') || localStorage.getItem('innloggetEpost') || localStorage.getItem('rettilommaSistEpost') || localStorage.getItem('epost'));
    } catch(e) { return n(window.innloggetEpost || window.handInnloggetEpost); }
  }
  function rolle(){
    try { return n(window.innloggetRolle || window.handInnloggetRolle || localStorage.getItem('handInnloggetRolle') || localStorage.getItem('innloggetRolle') || localStorage.getItem('rolle') || localStorage.getItem('handRolle')); }
    catch(e){ return n(window.innloggetRolle || window.handInnloggetRolle); }
  }
  function isGreknutsSysadm(){
    var r = rolle();
    return email() === SYS_EMAIL || window.erSystemadmin === true || r === 'sysadm' || r === 'sysadmin' || r === 'systemadmin';
  }
  function ensureCss(){
    if (id('handGreknutsAdminBlankCss')) return;
    var st = document.createElement('style');
    st.id = 'handGreknutsAdminBlankCss';
    st.textContent =
      'html.ril-greknuts-admin-blank #adminKonsollSide,html.ril-greknuts-admin-blank #timerSide,html.ril-greknuts-admin-blank #jobberSide,html.ril-greknuts-admin-blank #fravaerSide,html.ril-greknuts-admin-blank #tilbudSide,html.ril-greknuts-admin-blank #backupSide,html.ril-greknuts-admin-blank #fakturaSide,html.ril-greknuts-admin-blank #varerSide,html.ril-greknuts-admin-blank #bilerSide,html.ril-greknuts-admin-blank #kundeSide,html.ril-greknuts-admin-blank #kunderSide,html.ril-greknuts-admin-blank #ansattSide,html.ril-greknuts-admin-blank #ansatteSide,html.ril-greknuts-admin-blank #firmaSide,html.ril-greknuts-admin-blank #bilBestillingerSide,html.ril-greknuts-admin-blank #adminBilBestillinger,html.ril-greknuts-admin-blank #adminBilBestillingerPanel,html.ril-greknuts-admin-blank #testSide,html.ril-greknuts-admin-blank #testpanelSide,html.ril-greknuts-admin-blank #lonnPanel,html.ril-greknuts-admin-blank #lonnSide,html.ril-greknuts-admin-blank #modulerSide,html.ril-greknuts-admin-blank #sysadminPanelSide,html.ril-greknuts-admin-blank #adminSide{display:none!important;visibility:hidden!important}' +
      '#adminMenyPanel.apen,#adminMenyPanel.open{display:block!important;visibility:visible!important;pointer-events:auto!important;opacity:1!important}' +
      'html.ril-sysadm-full-ui #sysadminPanelSide,html.ril-sysadm-full-ui #handSystemadminBlokk{display:block!important;visibility:visible!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  function hideSide(el){
    if(!el) return;
    el.hidden = true;
    if(el.classList){ el.classList.add('skjult','hidden'); el.classList.remove('ril-active-side'); }
    el.style.setProperty('display','none','important');
    el.style.setProperty('visibility','hidden','important');
    el.setAttribute('aria-hidden','true');
  }
  function blankAndOpenAdminMenu(){
    if(!isGreknutsSysadm()) return false;
    ensureCss();
    if (typeof window.handLockGreknutsSysadm === 'function') window.handLockGreknutsSysadm(SYS_EMAIL);
    document.documentElement.classList.add('ril-topmenu-only','ril-greknuts-admin-blank');
    document.documentElement.classList.remove('ril-side-selected');
    var app = id('appSide');
    if(app){
      app.hidden = false;
      if(app.classList) app.classList.remove('skjult','hidden','ril-starter');
      app.style.removeProperty('display');
      app.style.removeProperty('visibility');
    }
    SIDE_IDS.forEach(function(x){ hideSide(id(x)); });
    var h = id('handSideOverskrift');
    if(h) h.textContent = '';
    var g = id('adminMenyGruppe'), p = id('adminMenyPanel'), b = id('adminMenyKnapp');
    if(g && g.classList) g.classList.add('apen','open');
    if(p){
      p.hidden = false;
      if(p.classList) p.classList.add('apen','open');
      p.setAttribute('aria-hidden','false');
      p.style.setProperty('display','block','important');
      p.style.setProperty('visibility','visible','important');
      p.style.setProperty('pointer-events','auto','important');
      p.style.setProperty('opacity','1','important');
    }
    if(b) b.setAttribute('aria-expanded','true');
    return true;
  }
  function leaveBlankModeForMenuChoice(target){
    if(!target || !target.closest) return;
    var btn = target.closest('#adminMenyPanel button');
    if(btn) document.documentElement.classList.remove('ril-greknuts-admin-blank');
  }

  window.handGreknutsBlankAdmin = blankAndOpenAdminMenu;

  window.addEventListener('click', function(e){
    var target = e.target;
    if(!target || !target.closest) return;
    if(target.closest('#sysadminModeKnapp')){ document.documentElement.classList.remove('ril-greknuts-admin-blank','ril-topmenu-only'); document.documentElement.classList.add('ril-sysadm-full-ui','ril-side-selected'); return; }
    if(target.closest('#adminMenyKnapp')){
      if(blankAndOpenAdminMenu()){
        e.preventDefault();
        e.stopPropagation();
        if(e.stopImmediatePropagation) e.stopImmediatePropagation();
        [0,25,75,150,350].forEach(function(ms){ setTimeout(blankAndOpenAdminMenu, ms); });
        return false;
      }
    }
    leaveBlankModeForMenuChoice(target);
  }, true);

  document.addEventListener('handPartialerLastet', function(){ if(isGreknutsSysadm()) setTimeout(blankAndOpenAdminMenu, 100); });
  window.addEventListener('load', function(){ if(isGreknutsSysadm()) setTimeout(blankAndOpenAdminMenu, 300); });
})();
