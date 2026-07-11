/* Rett i Lomma - greknuts nytt firma blank fix 20260706
   Greknuts/sysadm skal kunne opprette et NYTT firma fra Admin > Firma.
   Da skal skjemaet alltid starte helt blankt, ikke hente første firma (Snekker)
   og ikke bruke gammel firma_id fra localStorage.
*/
(function(){
  'use strict';
  if (window.__HAND_GREKNUTS_NYTT_FIRMA_BLANK_FIX__) return;
  window.__HAND_GREKNUTS_NYTT_FIRMA_BLANK_FIX__ = true;

  var SYS_EMAIL = 'greknuts@online.no';
  var FELT = [
    'firmaNavn','firmaAdresse','firmaEpost','firmaKontonr','firmaKontoNr',
    'firmaVippsNummer','firmaVippsMottaker','firmaBrevhode','firmaBrevfot',
    'firmaOrgnr','firmaOrgNr','firmaMvanr','firmaMvaNr','firmaTelefon',
    'firmaKontaktperson','firmaAndreOpplysninger'
  ];
  var STORAGE_KEYS = ['aktivFirmaId','firmaId','firma_id','handFirmaId','handAktivFirmaId','valgtFirmaId'];

  function $(id){ return document.getElementById(id); }
  function norm(v){ return String(v == null ? '' : v).trim().toLowerCase(); }
  function lesEpost(){
    try {
      return norm(window.innloggetEpost || window.handInnloggetEpost || localStorage.getItem('handInnloggetEpost') || localStorage.getItem('innloggetEpost') || localStorage.getItem('rettilommaSistEpost') || localStorage.getItem('epost'));
    } catch(e) { return norm(window.innloggetEpost || window.handInnloggetEpost); }
  }
  function lesRolle(){
    try { return norm(window.innloggetRolle || window.handInnloggetRolle || localStorage.getItem('handInnloggetRolle') || localStorage.getItem('innloggetRolle') || localStorage.getItem('rolle') || localStorage.getItem('handRolle')); }
    catch(e){ return norm(window.innloggetRolle || window.handInnloggetRolle); }
  }
  function erGreknutsSysadm(){
    var r = lesRolle();
    return lesEpost() === SYS_EMAIL || window.erSystemadmin === true || r === 'sysadm' || r === 'sysadmin' || r === 'systemadmin';
  }
  function fjernLagretFirma(){
    window.aktivFirmaId = null;
    window.handFirmaId = null;
    window.firmaData = {};
    window.firma = {};
    try { STORAGE_KEYS.forEach(function(k){ localStorage.removeItem(k); }); } catch(e) {}
  }
  function blankFirmaSkjema(){
    FELT.forEach(function(id){
      var el = $(id);
      if (!el) return;
      if ('value' in el) el.value = '';
      el.removeAttribute('value');
    });
    var logo = $('firmaLogo');
    if (logo) logo.value = '';
    window.firmaLogoFil = null;
    var prev = $('firmaLogoPreview');
    if (prev) {
      prev.removeAttribute('src');
      if (prev.classList) prev.classList.add('hidden','skjult');
      prev.style.display = 'none';
    }
    var vis = $('firmaVisning');
    if (vis) vis.innerHTML = '';
    var msg = $('firmaMelding');
    if (msg) msg.textContent = 'Nytt firma: fyll inn feltene og velg logo, trykk deretter Lagre firma.';
  }
  function visFirmaSideBlank(){
    fjernLagretFirma();
    var side = $('firmaSide');
    if (side) {
      side.hidden = false;
      if (side.classList) side.classList.remove('skjult','hidden');
      side.style.removeProperty('display');
      side.style.removeProperty('visibility');
      side.removeAttribute('aria-hidden');
    }
    setTimeout(blankFirmaSkjema, 0);
    setTimeout(blankFirmaSkjema, 75);
    setTimeout(blankFirmaSkjema, 250);
  }

  var gammelHentAktivFirmaRad = window.hentAktivFirmaRad;
  var gammelHentFirmaData = window.hentFirmaData;
  var gammelLastFirma = window.lastFirma;
  var gammelFyllFirmaSkjema = window.fyllFirmaSkjema;
  var gammelTegnFirmaInfo = window.tegnFirmaInfo;
  var gammelHentAktivFirmaId = window.hentAktivFirmaId;

  window.hentAktivFirmaRad = async function(){
    if (erGreknutsSysadm()) { fjernLagretFirma(); return {}; }
    if (typeof gammelHentAktivFirmaRad === 'function') return await gammelHentAktivFirmaRad.apply(this, arguments);
    return {};
  };
  window.hentFirmaData = async function(){
    if (erGreknutsSysadm()) { fjernLagretFirma(); return {}; }
    if (typeof gammelHentFirmaData === 'function') return await gammelHentFirmaData.apply(this, arguments);
    return {};
  };
  window.hentAktivFirmaId = function(){
    if (erGreknutsSysadm()) return null;
    if (typeof gammelHentAktivFirmaId === 'function') return gammelHentAktivFirmaId.apply(this, arguments);
    return window.aktivFirmaId || window.firmaData?.id || window.firma?.id || null;
  };
  window.lastFirma = async function(){
    if (erGreknutsSysadm()) { visFirmaSideBlank(); return {}; }
    if (typeof gammelLastFirma === 'function') return await gammelLastFirma.apply(this, arguments);
    return {};
  };
  window.fyllFirmaSkjema = async function(){
    if (erGreknutsSysadm()) { visFirmaSideBlank(); return {}; }
    if (typeof gammelFyllFirmaSkjema === 'function') return await gammelFyllFirmaSkjema.apply(this, arguments);
    return {};
  };
  window.tegnFirmaInfo = async function(){
    if (erGreknutsSysadm()) { blankFirmaSkjema(); return {}; }
    if (typeof gammelTegnFirmaInfo === 'function') return await gammelTegnFirmaInfo.apply(this, arguments);
    return {};
  };

  window.handGreknutsNyttFirmaBlank = visFirmaSideBlank;

  document.addEventListener('click', function(e){
    var t = e.target;
    if (!t || !t.closest || !erGreknutsSysadm()) return;
    var btn = t.closest('#visFirmaKnapp, button');
    if (!btn) return;
    var txt = norm(btn.textContent || btn.value || btn.id);
    if (btn.id === 'visFirmaKnapp' || txt === 'firma' || txt.indexOf('nytt firma') >= 0) {
      setTimeout(visFirmaSideBlank, 0);
      setTimeout(visFirmaSideBlank, 120);
      setTimeout(visFirmaSideBlank, 350);
    }
  }, true);

  window.addEventListener('load', function(){
    var logoInput = $('firmaLogo');
    if (logoInput && typeof window.lastInnLogo === 'function') logoInput.onchange = window.lastInnLogo;
    var lagreKnapp = $('lagreFirmaKnapp');
    if (lagreKnapp && typeof window.lagreFirma === 'function') lagreKnapp.onclick = function(){ window.lagreFirma(); };
  });
})();
