/* Rett i Lomma - greknuts lagre firma + Supabase logo fix
   - Lagre firma-knappen fanges med document click, også når partial lastes etter window.load.
   - Greknuts/sysadm oppretter alltid NYTT firma fra blank Firma-skjerm.
   - Valgt logo lastes opp til Supabase Storage bucket "hand-logoer" og URL lagres i hand_firma.logo_url.
*/
(function(){
  'use strict';
  if (window.__HAND_GREKNUTS_FIRMA_SAVE_STORAGE_FIX__) return;
  window.__HAND_GREKNUTS_FIRMA_SAVE_STORAGE_FIX__ = true;

  var SYS_EMAIL = 'greknuts@online.no';
  var BUCKET = 'hand-logoer';

  function $(id){ return document.getElementById(id); }
  function norm(v){ return String(v == null ? '' : v).trim().toLowerCase(); }
  function val(id){ var el = $(id); return el && 'value' in el ? String(el.value || '').trim() : ''; }
  function setMsg(txt, isError){
    var m = $('firmaMelding');
    if (m) {
      m.textContent = txt || '';
      m.style.color = isError ? '#ff8080' : '';
    } else if (txt) {
      alert(txt);
    }
  }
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
  function safeName(name){
    return String(name || 'logo.png')
      .toLowerCase()
      .replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a')
      .replace(/[^a-z0-9._-]+/g,'_') || 'logo.png';
  }
  function valgtLogoFil(){
    var input = $('firmaLogo');
    return (input && input.files && input.files[0]) || window.firmaLogoFil || null;
  }
  async function lastOppLogoTilSupabase(){
    var fil = valgtLogoFil();
    if (!fil) return null;
    if (!window.supabaseClient) throw new Error('Supabase er ikke lastet. Kan ikke laste opp logo.');

    var extName = safeName(fil.name);
    var path = 'firma/logo-' + Date.now() + '-' + Math.random().toString(36).slice(2,8) + '-' + extName;
    var res = await window.supabaseClient.storage.from(BUCKET).upload(path, fil, {
      cacheControl: '3600',
      upsert: false,
      contentType: fil.type || undefined
    });
    if (res.error) throw new Error('Kunne ikke laste opp logo til Supabase Storage (' + BUCKET + '): ' + res.error.message);

    var pub = window.supabaseClient.storage.from(BUCKET).getPublicUrl(path);
    var publicUrl = pub && pub.data ? pub.data.publicUrl : '';
    return { path: path, url: publicUrl };
  }
  function samleFirmaData(){
    var firma = {};
    var mapping = [
      ['navn','firmaNavn'], ['adresse','firmaAdresse'], ['epost','firmaEpost'],
      ['kontonr','firmaKontonr'], ['konto_nr','firmaKontoNr'],
      ['vipps_nummer','firmaVippsNummer'], ['vipps_mottaker','firmaVippsMottaker'],
      ['brevhode_tekst','firmaBrevhode'], ['brevfot_tekst','firmaBrevfot'],
      ['orgnr','firmaOrgnr'], ['orgnr','firmaOrgNr'],
      ['mva_nr','firmaMvanr'], ['mva_nr','firmaMvaNr'],
      ['telefon','firmaTelefon'], ['kontaktperson','firmaKontaktperson'],
      ['andre_opplysninger','firmaAndreOpplysninger']
    ];
    mapping.forEach(function(pair){
      var v = val(pair[1]);
      if (v !== '') firma[pair[0]] = v;
    });
    return firma;
  }
  async function kobleGreknutsTilFirma(firmaId){
    if (!firmaId || !window.supabaseClient) return;
    try {
      var u = await window.supabaseClient.auth.getUser();
      var user = u && u.data ? u.data.user : null;
      var email = norm((user && user.email) || lesEpost() || SYS_EMAIL);
      var rad = { firma_id: firmaId, epost: email, rolle: 'admin' };
      if (user && user.id) rad.user_id = user.id;

      var finnes = await window.supabaseClient
        .from('hand_firma_bruker')
        .select('id')
        .eq('firma_id', firmaId)
        .ilike('epost', email)
        .limit(1)
        .maybeSingle();

      if (!finnes.error && finnes.data && finnes.data.id) {
        await window.supabaseClient.from('hand_firma_bruker').update(rad).eq('id', finnes.data.id);
      } else {
        await window.supabaseClient.from('hand_firma_bruker').insert([rad]);
      }
    } catch(e) {
      console.warn('Firma ble lagret, men bruker-kobling feilet:', e);
    }
  }
  function visLagretFirma(firma){
    window.firmaData = firma || {};
    window.firma = window.firmaData;
    window.aktivFirmaId = window.firmaData.id || null;
    try {
      if (window.aktivFirmaId) {
        localStorage.setItem('aktivFirmaId', window.aktivFirmaId);
        localStorage.setItem('firmaId', window.aktivFirmaId);
        localStorage.setItem('firma_id', window.aktivFirmaId);
        localStorage.setItem('handFirmaId', window.aktivFirmaId);
      }
    } catch(e) {}
    if (typeof window.visFirma === 'function') window.visFirma(window.firmaData);
    var prev = $('firmaLogoPreview');
    if (prev && window.firmaData.logo_url) {
      prev.src = window.firmaData.logo_url;
      prev.style.display = '';
      if (prev.classList) prev.classList.remove('hidden','skjult');
    }
    var input = $('firmaLogo');
    if (input) input.value = '';
    window.firmaLogoFil = null;
  }
  async function lagreGreknutsNyttFirma(){
    setMsg('Lagrer firma og laster opp logo...', false);
    if (!window.supabaseClient) { setMsg('Supabase er ikke lastet. Firma kan ikke lagres.', true); return; }

    var firma = samleFirmaData();
    try {
      var logo = await lastOppLogoTilSupabase();
      if (logo) {
        firma.logo_url = logo.url;
        firma.logo_path = logo.path;
        firma.logo = null;
      }
    } catch(e) {
      setMsg(e.message || String(e), true);
      return;
    }

    if (Object.keys(firma).length === 0) {
      setMsg('Fyll inn minst firmanavn eller velg logo før du lagrer.', true);
      return;
    }

    var res = await window.supabaseClient.from('hand_firma').insert([firma]).select().maybeSingle();
    if (res.error && String(res.error.message || '').toLowerCase().indexOf('logo_path') >= 0) {
      delete firma.logo_path;
      res = await window.supabaseClient.from('hand_firma').insert([firma]).select().maybeSingle();
    }
    if (res.error) {
      setMsg('Feil ved lagring av firma: ' + res.error.message, true);
      return;
    }

    await kobleGreknutsTilFirma(res.data && res.data.id);
    visLagretFirma(res.data || firma);
    if (typeof window.nullstillPdfLogoCache === 'function') window.nullstillPdfLogoCache();
    setMsg('Firma lagret. Logo er lastet opp til Supabase Storage.', false);
  }

  var gammelLagreFirma = window.lagreFirma;
  window.lagreFirma = async function(){
    if (erGreknutsSysadm()) return await lagreGreknutsNyttFirma();
    if (typeof gammelLagreFirma === 'function') return await gammelLagreFirma.apply(this, arguments);
  };

  document.addEventListener('change', function(e){
    var t = e.target;
    if (!t || t.id !== 'firmaLogo') return;
    window.firmaLogoFil = t.files && t.files[0] ? t.files[0] : null;
    var prev = $('firmaLogoPreview');
    if (prev && window.firmaLogoFil) {
      prev.src = URL.createObjectURL(window.firmaLogoFil);
      prev.style.display = '';
      if (prev.classList) prev.classList.remove('hidden','skjult');
    }
  }, true);

  document.addEventListener('click', function(e){
    var btn = e.target && e.target.closest ? e.target.closest('#lagreFirmaKnapp') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    window.lagreFirma();
  }, true);
})();
