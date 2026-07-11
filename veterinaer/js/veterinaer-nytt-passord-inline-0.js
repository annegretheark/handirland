function visMelding(tekst, ok){
      const el = document.getElementById("melding");
      if (!el) return;
      el.textContent = tekst || "";
      el.classList.toggle("ok", !!ok);
    }
    function hashParams(){ return new URLSearchParams(String(window.location.hash || "").replace(/^#/, "")); }
    function queryParams(){ return new URLSearchParams(String(window.location.search || "").replace(/^\?/, "")); }

    async function klargjorRecoverySession(){
      const hp = hashParams();
      const qp = queryParams();
      const access_token = hp.get("access_token");
      const refresh_token = hp.get("refresh_token");
      const code = qp.get("code");

      // Supabase kan sende recovery-lenke enten med access_token/refresh_token i hash,
      // eller med PKCE-kode i query string. Støtt begge varianter.
      if (access_token && refresh_token) {
        const { error } = await supabaseClient.auth.setSession({ access_token, refresh_token });
        if (error) throw error;
        return;
      }
      if (code) {
        const { error } = await supabaseClient.auth.exchangeCodeForSession(code);
        if (error) throw error;
        return;
      }
    }

    async function lagrePassord(){
      const p1 = String(document.getElementById("nyttPassord")?.value || "");
      const p2 = String(document.getElementById("gjentaPassord")?.value || "");
      if (p1.length < 6) { visMelding("Passordet må være minst 6 tegn."); return; }
      if (p1 !== p2) { visMelding("Passordene er ikke like."); return; }
      visMelding("Lagrer nytt passord ...", true);
      try { await klargjorRecoverySession(); } catch(e) { visMelding("Passordlenken kunne ikke åpnes: " + e.message); return; }
      const { error } = await supabaseClient.auth.updateUser({ password: p1 });
      if (error) { visMelding("Kunne ikke oppdatere passord: " + error.message); return; }
      visMelding("Passordet er oppdatert. Du sendes til innlogging ...", true);
      setTimeout(function(){ window.location.href = "veterinaer-login.html"; }, 1200);
    }

    document.getElementById("lagrePassordKnapp")?.addEventListener("click", lagrePassord);
    document.getElementById("gjentaPassord")?.addEventListener("keydown", e => { if (e.key === "Enter") lagrePassord(); });
    visMelding("Klar til å lage nytt passord.", true);
