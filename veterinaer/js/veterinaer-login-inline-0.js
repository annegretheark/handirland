function tekst(id){ return String(document.getElementById(id)?.value || "").trim(); }
    function visMelding(tekst, ok){
      const el = document.getElementById("melding");
      if (!el) return;
      el.textContent = tekst || "";
      el.classList.toggle("ok", !!ok);
    }
    function loginSideUrl(){
      return window.location.href.split("#")[0].split("?")[0];
    }
    function nyttPassordUrl(){
      // Veterinærmodulen skal alltid sende til veterinaer-nytt-passord.html i samme mappe.
      // Når filene ligger under /rettilomma/veterinaer/, blir dette /rettilomma/veterinaer-nytt-passord.html.
      return new URL("veterinaer-nytt-passord.html", window.location.href.split("#")[0].split("?")[0]).href;
    }
    function sjekkSupabase(){
      if (!window.supabaseClient || !window.supabaseClient.auth) {
        throw new Error("Supabase er ikke lastet. Sjekk at js/config.js finnes og at internett/CDN er tilgjengelig.");
      }
    }

    async function loggInn(){
      const email = tekst("epost").toLowerCase();
      const password = tekst("passord");
      if (!email || !password) { visMelding("Skriv e-post og passord."); return; }
      try { sjekkSupabase(); } catch(e) { visMelding(e.message); return; }
      visMelding("Logger inn ...", true);
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) { if (window.vetLagreAudit) vetLagreAudit("LOGIN_FAILED", { epost: email, error: error.message }); visMelding("Innlogging feilet: " + error.message); return; }
      if (window.vetLagreAudit) await vetLagreAudit("LOGIN_SUCCESS", { epost: email });
      localStorage.setItem("rettilommaSistEpost", email);
      window.location.href = "index.html";
    }

    async function sjekkAppBruker(email){
      try {
        const { data, error } = await supabaseClient
          .from("vet_klinikk_brukere")
          .select("id, epost, navn, aktiv")
          .eq("epost", email)
          .limit(1);
        if (error) return { ok:false, tekst:"Kunne ikke sjekke app-bruker: " + error.message };
        if (!data || !data.length) return { ok:false, tekst:"E-posten finnes ikke i vet_klinikk_brukere." };
        if (data[0].aktiv === false) return { ok:false, tekst:"Brukeren finnes i appen, men er satt inaktiv." };
        return { ok:true, tekst:"Brukeren finnes i app-tabellen." };
      } catch(e) {
        return { ok:false, tekst:"Kunne ikke sjekke app-bruker: " + (e && e.message ? e.message : e) };
      }
    }

    async function glemtPassord(){
      const knapp = document.getElementById("glemtPassordKnapp");
      const email = tekst("epost").toLowerCase();
      if (!email) { visMelding("Skriv inn e-postadressen først, og trykk Glemt passord igjen."); return; }
      try { sjekkSupabase(); } catch(e) { visMelding(e.message); return; }

      const redirectTo = nyttPassordUrl();
      knapp.disabled = true;
      visMelding("Sjekker bruker og sender passordlenke ...", true);

      const appSjekk = await sjekkAppBruker(email);

      try {
        const { data, error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) {
          visMelding(
            "Supabase avviste passordlenken: " + error.message +
            "\n\nApp-sjekk: " + appSjekk.tekst +
            "\n\nRedirect URL som brukes:\n" + redirectTo +
            "\n\nLegg denne inn i Supabase: Authentication > URL Configuration > Redirect URLs."
          );
          return;
        }

        // Viktig: Supabase returnerer ofte OK selv om e-posten ikke finnes i Authentication > Users.
        // Derfor viser vi ikke lenger bare 'sendt' uten forklaring.
        visMelding(
          "Forespørselen er sendt til Supabase.\n\n" +
          "App-sjekk: " + appSjekk.tekst + "\n\n" +
          "Hvis e-posten fortsatt ikke kommer, er årsaken nesten alltid én av disse:\n" +
          "1. E-posten finnes i app-tabellen, men IKKE i Supabase Authentication > Users.\n" +
          "2. Supabase har ikke godkjent/konfigurert e-postutsending for prosjektet.\n" +
          "3. E-posten ligger i spam/søppelpost.\n" +
          "4. Redirect URL er ikke lagt inn i Supabase.\n\n" +
          "Redirect URL som må være tillatt:\n" + redirectTo,
          true
        );
      } catch (e) {
        visMelding("Teknisk feil ved sending av passordlenke: " + (e && e.message ? e.message : e));
      } finally {
        knapp.disabled = false;
      }
    }

    document.getElementById("loggInnKnapp")?.addEventListener("click", loggInn);
    document.getElementById("glemtPassordKnapp")?.addEventListener("click", glemtPassord);
    document.getElementById("passord")?.addEventListener("keydown", e => { if (e.key === "Enter") loggInn(); });

    function settBiometriStatus(status, tekst, knappetekst, deaktivert){
      const panel = document.getElementById('biometriPanel');
      const statusEl = document.getElementById('biometriStatus');
      const knapp = document.getElementById('biometriKnapp');
      if (panel) panel.dataset.status = status || '';
      if (statusEl) statusEl.textContent = tekst || '';
      if (knapp) {
        knapp.hidden = false;
        knapp.style.display = 'block';
        knapp.textContent = knappetekst || 'Bruk biometri';
        knapp.disabled = !!deaktivert;
      }
    }

    async function visBiometriMulighet(){
      const knapp = document.getElementById('biometriKnapp');
      if (!knapp) return;

      if (!window.vetBiometri) {
        settBiometriStatus('utilgjengelig', 'Biometrimodulen kunne ikke lastes. Last siden på nytt.', 'Biometri utilgjengelig', true);
        return;
      }
      if (!vetBiometri.støttes()) {
        const grunn = !window.isSecureContext
          ? 'Biometri krever HTTPS (eller localhost).'
          : 'Denne nettleseren eller enheten støtter ikke WebAuthn/passkeys.';
        settBiometriStatus('utilgjengelig', grunn, 'Biometri støttes ikke her', true);
        return;
      }

      if (vetBiometri.aktivert()) {
        settBiometriStatus('aktiv', 'Biometri er aktivert på denne enheten. Etter full avlogging må passord oppgis sammen med biometrisk kontroll.', 'Logg inn med passord + biometri', false);
      } else {
        settBiometriStatus('klar', 'Face ID, Touch ID eller Windows Hello kan aktiveres på denne enheten. Skriv e-post og passord først.', 'Aktiver biometri', false);
      }
    }

    async function sikrePassordOekt(){
      const { data } = await supabaseClient.auth.getSession();
      if (data && data.session) return data.session;

      const email = tekst('epost').toLowerCase();
      const password = tekst('passord');
      if (!email || !password) throw new Error('Skriv e-post og passord først. Biometri kan ikke erstatte en fullstendig utlogget serverøkt uten egen passkey-tjener.');
      const result = await supabaseClient.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      localStorage.setItem('rettilommaSistEpost', email);
      return result.data && result.data.session;
    }

    async function loggInnMedBiometri(){
      const knapp = document.getElementById('biometriKnapp');
      try {
        sjekkSupabase();
        if (!window.vetBiometri || !vetBiometri.støttes()) {
          await visBiometriMulighet();
          return;
        }
        knapp.disabled = true;
        await sikrePassordOekt();

        if (!vetBiometri.aktivert()) {
          visMelding('Registrerer biometri på denne enheten …', true);
          await vetBiometri.registrer();
          if (window.vetLagreAudit) await vetLagreAudit('BIOMETRY_ENABLED', {});
          visMelding('Biometri er aktivert. Åpner systemet …', true);
        } else {
          visMelding('Venter på Face ID, Touch ID eller Windows Hello …', true);
          await vetBiometri.bekreft();
          if (window.vetLagreAudit) await vetLagreAudit('BIOMETRY_VERIFIED', {});
        }
        window.location.href = 'index.html';
      } catch (e) {
        visMelding('Biometri: ' + (e && e.message ? e.message : e));
        await visBiometriMulighet();
      } finally {
        if (knapp) knapp.disabled = false;
      }
    }

    document.getElementById('biometriKnapp')?.addEventListener('click', loggInnMedBiometri);
    (function visStatusFraUrl(){
      const p = new URLSearchParams(location.search);
      if (p.get('timeout') === '1') visMelding('Du ble automatisk logget ut etter 15 minutter uten aktivitet.');
      if (p.get('biometri') === 'feilet') visMelding('Biometrisk bekreftelse ble avbrutt. Logg inn på nytt.');
    })();
    visBiometriMulighet();
