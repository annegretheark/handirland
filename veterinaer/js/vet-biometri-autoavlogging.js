(function () {
  'use strict';

  var INAKTIV_MS = 15 * 60 * 1000;
  var VARSEL_MS = 60 * 1000;
  var aktivitetTimer = null;
  var varselTimer = null;
  var loggerUt = false;
  var KEY_CREDENTIAL = 'vetWebAuthnCredentialId';
  var KEY_ENABLED = 'vetWebAuthnEnabled';

  function b64url(bytes) {
    var bin = '';
    new Uint8Array(bytes).forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromB64url(value) {
    var s = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function challenge() {
    var value = new Uint8Array(32);
    crypto.getRandomValues(value);
    return value;
  }

  function støttes() {
    return !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  }

  function brukerId(email) {
    var data = new TextEncoder().encode(String(email || 'vet-bruker'));
    return crypto.subtle.digest('SHA-256', data).then(function (hash) {
      return new Uint8Array(hash).slice(0, 32);
    });
  }

  async function hentEpost() {
    try {
      var result = await window.supabaseClient.auth.getUser();
      return result && result.data && result.data.user && result.data.user.email
        ? result.data.user.email
        : (localStorage.getItem('rettilommaSistEpost') || 'vet-bruker');
    } catch (_) {
      return localStorage.getItem('rettilommaSistEpost') || 'vet-bruker';
    }
  }

  async function registrerBiometri() {
    if (!støttes()) throw new Error('Biometri/passkeys krever HTTPS og en nettleser med WebAuthn-støtte.');
    var email = await hentEpost();
    var credential = await navigator.credentials.create({
      publicKey: {
        challenge: challenge(),
        rp: { name: 'Rett i Lomma Veterinær' },
        user: {
          id: await brukerId(email),
          name: email,
          displayName: email
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required'
        },
        timeout: 60000,
        attestation: 'none'
      }
    });
    if (!credential) throw new Error('Registreringen ble avbrutt.');
    localStorage.setItem(KEY_CREDENTIAL, b64url(credential.rawId));
    localStorage.setItem(KEY_ENABLED, '1');
    return true;
  }

  async function bekreftBiometri() {
    if (!støttes()) throw new Error('Biometri er ikke tilgjengelig i denne nettleseren.');
    var id = localStorage.getItem(KEY_CREDENTIAL);
    if (!id || localStorage.getItem(KEY_ENABLED) !== '1') throw new Error('Biometri er ikke aktivert på denne enheten.');
    var result = await navigator.credentials.get({
      publicKey: {
        challenge: challenge(),
        allowCredentials: [{ type: 'public-key', id: fromB64url(id), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!result || b64url(result.rawId) !== id) throw new Error('Biometrisk bekreftelse mislyktes.');
    sessionStorage.setItem('vetBiometriBekreftet', '1');
    return true;
  }

  function deaktiverBiometri() {
    localStorage.removeItem(KEY_CREDENTIAL);
    localStorage.removeItem(KEY_ENABLED);
    sessionStorage.removeItem('vetBiometriBekreftet');
  }

  function fjernVarsel() {
    var el = document.getElementById('vetAutoavloggingVarsel');
    if (el) el.remove();
  }

  function visVarsel() {
    if (document.getElementById('vetAutoavloggingVarsel')) return;
    var el = document.createElement('div');
    el.id = 'vetAutoavloggingVarsel';
    el.setAttribute('role', 'alertdialog');
    el.innerHTML = '<div class="vet-sikkerhet-dialog"><h2>Du blir snart logget ut</h2><p>Økten avsluttes om ett minutt på grunn av inaktivitet.</p><button id="vetFortsettOekt" type="button">Fortsett økten</button></div>';
    document.body.appendChild(el);
    document.getElementById('vetFortsettOekt').addEventListener('click', nullstillTid);
  }

  async function loggUtAutomatisk() {
    if (loggerUt) return;
    loggerUt = true;
    try {
      if (window.vetLagreAudit) await window.vetLagreAudit('AUTO_LOGOUT_INACTIVITY', { minutes: 15 });
      if (window.supabaseClient && window.supabaseClient.auth) await window.supabaseClient.auth.signOut();
    } catch (_) {}
    sessionStorage.removeItem('vetBiometriBekreftet');
    window.location.replace('veterinaer-login.html?timeout=1');
  }

  function nullstillTid() {
    if (loggerUt) return;
    clearTimeout(aktivitetTimer);
    clearTimeout(varselTimer);
    fjernVarsel();
    varselTimer = setTimeout(visVarsel, INAKTIV_MS - VARSEL_MS);
    aktivitetTimer = setTimeout(loggUtAutomatisk, INAKTIV_MS);
  }

  function startAktivitetsvakt() {
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (navn) {
      window.addEventListener(navn, nullstillTid, { passive: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) nullstillTid();
    });
    nullstillTid();
  }

  function lagSikkerhetsknapp() {
    if (!document.body || document.getElementById('vetBiometriKnapp')) return;
    var knapp = document.createElement('button');
    knapp.id = 'vetBiometriKnapp';
    knapp.type = 'button';
    knapp.className = 'vet-biometri-knapp';
    knapp.textContent = localStorage.getItem(KEY_ENABLED) === '1' ? 'Biometri: på' : 'Aktiver biometri';
    knapp.addEventListener('click', async function () {
      try {
        if (localStorage.getItem(KEY_ENABLED) === '1') {
          if (confirm('Vil du deaktivere biometri på denne enheten?')) {
            deaktiverBiometri();
            knapp.textContent = 'Aktiver biometri';
          }
        } else {
          await registrerBiometri();
          knapp.textContent = 'Biometri: på';
          alert('Biometri er aktivert på denne enheten.');
        }
      } catch (e) {
        alert(e && e.message ? e.message : String(e));
      }
    });
    document.body.appendChild(knapp);
  }

  async function krevBiometriVedOppstart() {
    if (localStorage.getItem(KEY_ENABLED) !== '1' || sessionStorage.getItem('vetBiometriBekreftet') === '1') return;
    try {
      await bekreftBiometri();
    } catch (e) {
      try { await window.supabaseClient.auth.signOut(); } catch (_) {}
      window.location.replace('veterinaer-login.html?biometri=feilet');
      throw e;
    }
  }

  window.vetBiometri = {
    støttes: støttes,
    registrer: registrerBiometri,
    bekreft: bekreftBiometri,
    deaktiver: deaktiverBiometri,
    aktivert: function () { return localStorage.getItem(KEY_ENABLED) === '1'; }
  };

  if (document.body && document.body.dataset.vetLogin === '1') return;

  document.addEventListener('DOMContentLoaded', async function () {
    try { await krevBiometriVedOppstart(); } catch (_) { return; }
    lagSikkerhetsknapp();
    startAktivitetsvakt();
  });
})();
