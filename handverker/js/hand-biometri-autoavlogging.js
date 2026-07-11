(function () {
  'use strict';

  const IDLE_LIMIT_MS = 15 * 60 * 1000;
  const WARNING_MS = 60 * 1000;
  const STORAGE_CREDENTIAL = 'handBiometriCredentialId';
  const STORAGE_EMAIL = 'handBiometriEmail';
  const STORAGE_ENABLED = 'handBiometriEnabled';

  let idleTimer = null;
  let warningTimer = null;
  let warningBox = null;
  let lastActivity = Date.now();
  let idleTrackingStarted = false;

  function b64url(bytes) {
    return btoa(String.fromCharCode.apply(null, Array.from(bytes)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function fromB64url(value) {
    const base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
    const raw = atob(padded);
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
  }

  function setStatus(text, type) {
    const el = document.getElementById('biometriStatus');
    if (!el) return;
    el.textContent = text || '';
    el.dataset.type = type || 'info';
  }

  function isSecureContextAvailable() {
    return window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  }

  async function platformAuthenticatorAvailable() {
    if (!window.PublicKeyCredential || !navigator.credentials || !isSecureContextAvailable()) return false;
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') return true;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (_) {
      return false;
    }
  }

  async function updateBiometricUi() {
    const button = document.getElementById('biometriLoginKnapp');
    const setup = document.getElementById('biometriAktiverEtterLogin');
    if (!button) return;

    button.hidden = false;
    button.style.display = '';
    const supported = await platformAuthenticatorAvailable();
    const registered = !!localStorage.getItem(STORAGE_CREDENTIAL);

    if (!isSecureContextAvailable()) {
      button.disabled = true;
      setStatus('Biometri krever HTTPS eller localhost.', 'warning');
    } else if (!supported) {
      button.disabled = true;
      setStatus('Denne enheten eller nettleseren støtter ikke enhetsbiometri.', 'warning');
    } else {
      button.disabled = false;
      button.textContent = 'Logg inn med biometri';
      setStatus(registered
        ? 'Biometri er registrert på denne enheten.'
        : 'Første gang: velg aktivering og logg inn med e-post og passord.', 'info');
    }

    if (setup) setup.checked = localStorage.getItem(STORAGE_ENABLED) === 'ja';
  }

  async function registerBiometric(email) {
    if (!(await platformAuthenticatorAvailable())) {
      setStatus('Biometri er ikke tilgjengelig på denne enheten.', 'warning');
      return false;
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) return false;

    try {
      const credential = await navigator.credentials.create({
        publicKey: {
          challenge: randomBytes(32),
          rp: { name: 'Rett i Lomma Handverker' },
          user: {
            id: new TextEncoder().encode(normalizedEmail).slice(0, 64),
            name: normalizedEmail,
            displayName: normalizedEmail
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

      if (!credential) return false;
      localStorage.setItem(STORAGE_CREDENTIAL, b64url(new Uint8Array(credential.rawId)));
      localStorage.setItem(STORAGE_EMAIL, normalizedEmail);
      localStorage.setItem(STORAGE_ENABLED, 'ja');
      setStatus('Biometri er aktivert på denne enheten.', 'success');
      await updateBiometricUi();
      return true;
    } catch (error) {
      if (error && error.name === 'NotAllowedError') {
        setStatus('Biometrisk registrering ble avbrutt.', 'warning');
      } else {
        console.error('Biometrisk registrering feilet:', error);
        setStatus('Kunne ikke aktivere biometri på denne enheten.', 'error');
      }
      return false;
    }
  }

  async function biometricLogin() {
    const savedId = localStorage.getItem(STORAGE_CREDENTIAL);
    const emailField = document.getElementById('loginEpost');
    const savedEmail = localStorage.getItem(STORAGE_EMAIL) || '';
    if (emailField && !emailField.value && savedEmail) emailField.value = savedEmail;

    if (!savedId) {
      const setup = document.getElementById('biometriAktiverEtterLogin');
      if (setup) setup.checked = true;
      localStorage.setItem(STORAGE_ENABLED, 'ja');
      setStatus('Logg inn med e-post og passord nå. Biometri aktiveres etter vellykket innlogging.', 'info');
      const password = document.getElementById('loginPassord');
      if (password) password.focus();
      return;
    }

    try {
      setStatus('Bekreft med Face ID, Touch ID, fingeravtrykk eller Windows Hello …', 'info');
      await navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          allowCredentials: [{ type: 'public-key', id: fromB64url(savedId) }],
          userVerification: 'required',
          timeout: 60000
        }
      });

      const client = window.supabaseClient;
      const result = client && client.auth ? await client.auth.getSession() : null;
      const session = result && result.data && result.data.session;
      if (session) {
        setStatus('Biometri godkjent. Åpner systemet …', 'success');
        if (typeof window.startApp === 'function') await window.startApp();
        else location.reload();
      } else {
        setStatus('Biometri ble godkjent, men den sikre innloggingsøkten er utløpt. Logg inn med passord én gang.', 'warning');
        const password = document.getElementById('loginPassord');
        if (password) password.focus();
      }
    } catch (error) {
      if (error && error.name === 'NotAllowedError') setStatus('Biometrisk innlogging ble avbrutt.', 'warning');
      else {
        console.error('Biometrisk innlogging feilet:', error);
        setStatus('Biometrisk innlogging feilet.', 'error');
      }
    }
  }

  function removeWarning() {
    if (warningBox && warningBox.parentNode) warningBox.parentNode.removeChild(warningBox);
    warningBox = null;
  }

  function showWarning() {
    if (warningBox || !document.body) return;
    warningBox = document.createElement('div');
    warningBox.className = 'hand-idle-warning';
    warningBox.setAttribute('role', 'dialog');
    warningBox.setAttribute('aria-live', 'assertive');
    warningBox.innerHTML = '<strong>Du blir snart logget ut</strong><p>Økten avsluttes om ett minutt på grunn av inaktivitet.</p><button type="button" id="handFortsettOekt">Fortsett økten</button>';
    document.body.appendChild(warningBox);
    const continueButton = document.getElementById('handFortsettOekt');
    if (continueButton) continueButton.addEventListener('click', resetIdleTimers);
  }

  async function performIdleLogout() {
    removeWarning();
    try {
      sessionStorage.setItem('handAutoLogoutMessage', 'Du ble automatisk logget ut etter 15 minutter uten aktivitet.');
    } catch (_) {}
    if (typeof window.handLoggUtHardt === 'function') {
      await window.handLoggUtHardt();
    } else if (typeof window.loggUt === 'function') {
      await window.loggUt();
    } else {
      try { await window.supabaseClient?.auth?.signOut(); } catch (_) {}
      location.replace('index.html?logout=idle&t=' + Date.now());
    }
  }

  function resetIdleTimers() {
    lastActivity = Date.now();
    removeWarning();
    clearTimeout(warningTimer);
    clearTimeout(idleTimer);
    warningTimer = setTimeout(showWarning, IDLE_LIMIT_MS - WARNING_MS);
    idleTimer = setTimeout(performIdleLogout, IDLE_LIMIT_MS);
  }

  function activityHandler() {
    const now = Date.now();
    if (now - lastActivity < 1000) return;
    resetIdleTimers();
  }

  function visibilityHandler() {
    if (!document.hidden) activityHandler();
  }

  function startIdleTracking() {
    if (idleTrackingStarted) return;
    idleTrackingStarted = true;
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(eventName => {
      document.addEventListener(eventName, activityHandler, { passive: true, capture: true });
    });
    document.addEventListener('visibilitychange', visibilityHandler);
    resetIdleTimers();
  }

  function stopIdleTracking() {
    if (!idleTrackingStarted) return;
    idleTrackingStarted = false;
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(eventName => {
      document.removeEventListener(eventName, activityHandler, { capture: true });
    });
    document.removeEventListener('visibilitychange', visibilityHandler);
    clearTimeout(warningTimer);
    clearTimeout(idleTimer);
    removeWarning();
  }

  function bindUi() {
    const button = document.getElementById('biometriLoginKnapp');
    if (button && !button.dataset.bound) {
      button.dataset.bound = 'true';
      button.addEventListener('click', biometricLogin);
    }
    const setup = document.getElementById('biometriAktiverEtterLogin');
    if (setup && !setup.dataset.bound) {
      setup.dataset.bound = 'true';
      setup.addEventListener('change', function () {
        localStorage.setItem(STORAGE_ENABLED, setup.checked ? 'ja' : 'nei');
      });
    }
    updateBiometricUi();

    try {
      const message = sessionStorage.getItem('handAutoLogoutMessage');
      if (message) {
        sessionStorage.removeItem('handAutoLogoutMessage');
        const loginMessage = document.getElementById('loginMelding');
        if (loginMessage) loginMessage.textContent = message;
      }
    } catch (_) {}
  }

  async function onSignedIn(session) {
    if (localStorage.getItem(STORAGE_ENABLED) !== 'ja') return;
    if (localStorage.getItem(STORAGE_CREDENTIAL)) return;
    const email = session?.user?.email || localStorage.getItem('handInnloggetEpost') || '';
    await registerBiometric(email);
  }

  async function init() {
    bindUi();

    let attempts = 0;
    const authWait = setInterval(function () {
      attempts += 1;
      bindUi();
      if (window.supabaseClient?.auth) {
        clearInterval(authWait);
        window.supabaseClient.auth.getSession().then(function (result) {
          if (result && result.data && result.data.session) startIdleTracking();
          else stopIdleTracking();
        }).catch(function () { stopIdleTracking(); });
        window.supabaseClient.auth.onAuthStateChange(function (event, session) {
          if (event === 'SIGNED_IN') {
            startIdleTracking();
            setTimeout(function () { onSignedIn(session); }, 400);
          }
          if (event === 'SIGNED_OUT') stopIdleTracking();
        });
      } else if (attempts > 40) clearInterval(authWait);
    }, 250);
  }

  window.handBiometri = {
    register: registerBiometric,
    login: biometricLogin,
    refresh: updateBiometricUi
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
