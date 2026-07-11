/* Stabil visning av eksisterende klinikkbrukere.
   Lastes sist for aa unngaa at eldre overstyringer skjuler brukere. */
(function () {
  "use strict";

  function tekst(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }

  function esc(verdi) {
    return String(verdi == null ? "" : verdi)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function valgtKlinikkId() {
    return String(window.vetValgtKlinikkId || tekst("klinikkId") || window.vetAktivKlinikkId || "").trim();
  }

  function rolle() {
    return String(window.vetInnloggetRolle || "").trim().toLowerCase();
  }

  function erAdmin() {
    const r = rolle();
    if (["systemadmin", "systemadministrator", "kjedeadmin", "kjedeadministrator", "konsernadmin", "admin", "klinikkadmin", "klinikkadministrator"].includes(r)) return true;
    try { return typeof window.erKlinikkAdmin === "function" && window.erKlinikkAdmin(); } catch (_) { return false; }
  }

  function melding(tekstverdi, feil) {
    const el = document.getElementById("klinikkBrukerMelding");
    if (!el) return;
    el.textContent = tekstverdi || "";
    el.classList.toggle("feil", !!feil);
  }

  function rolleOptions(gjeldende) {
    const r = String(gjeldende || "veterinaer").toLowerCase();
    const alternativer = [
      ["veterinaer", "Veterinaer / vanlig bruker"],
      ["admin", "Klinikkadmin"]
    ];
    if (["systemadmin", "systemadministrator"].includes(rolle())) {
      alternativer.push(["kjedeadmin", "Kjedeadmin"], ["systemadmin", "Systemadmin"]);
    }
    if (r && !alternativer.some(x => x[0] === r)) alternativer.unshift([r, r]);
    return alternativer.map(x => '<option value="' + esc(x[0]) + '"' + (x[0] === r ? " selected" : "") + '>' + esc(x[1]) + '</option>').join("");
  }

  function tegn(liste) {
    const el = document.getElementById("klinikkBrukerListe");
    if (!el) return;

    const brukere = Array.isArray(liste) ? liste : [];
    if (!brukere.length) {
      el.innerHTML = '<p class="lite">Ingen brukere er registrert direkte paa valgt klinikk.</p>';
      return;
    }

    el.innerHTML = '<p class="lite"><strong>' + brukere.length + '</strong> eksisterende bruker' + (brukere.length === 1 ? "" : "e") + ' paa valgt klinikk.</p>' +
      '<div style="display:grid;gap:10px;margin-top:10px;">' + brukere.map(function (b) {
        const id = esc(b.id || "");
        const aktiv = b.aktiv !== false;
        const authStatus = b.auth_user_id ? "Innlogging koblet" : "Mangler Auth-kobling";
        return '<div class="listekort" style="display:grid;grid-template-columns:minmax(150px,1fr) minmax(210px,1.3fr) minmax(150px,.8fr) minmax(115px,.6fr) 120px;gap:10px;align-items:end;">' +
          '<div><label for="bruker_navn_' + id + '" style="margin-top:0;">Navn</label><input id="bruker_navn_' + id + '" value="' + esc(b.navn || "") + '" style="margin:0;"><span class="lite">' + esc(authStatus) + '</span></div>' +
          '<div><label for="bruker_epost_' + id + '" style="margin-top:0;">E-post</label><input id="bruker_epost_' + id + '" type="email" value="' + esc(b.epost || "") + '" style="margin:0;"></div>' +
          '<div><label for="bruker_rolle_' + id + '" style="margin-top:0;">Rolle</label><select id="bruker_rolle_' + id + '" style="margin:0;">' + rolleOptions(b.rolle) + '</select></div>' +
          '<div><label for="bruker_aktiv_' + id + '" style="margin-top:0;">Status</label><select id="bruker_aktiv_' + id + '" style="margin:0;"><option value="true"' + (aktiv ? " selected" : "") + '>Aktiv</option><option value="false"' + (!aktiv ? " selected" : "") + '>Inaktiv</option></select></div>' +
          '<button type="button" class="secondary" data-lagre-klinikkbruker="' + id + '">Lagre</button>' +
          '</div>';
      }).join("") + '</div>';

    el.querySelectorAll("[data-lagre-klinikkbruker]").forEach(function (knapp) {
      knapp.addEventListener("click", function () {
        const id = knapp.getAttribute("data-lagre-klinikkbruker");
        if (typeof window.lagreEndretKlinikkBruker === "function") window.lagreEndretKlinikkBruker(id);
      });
    });
  }

  async function hentBrukere() {
    const klinikkId = valgtKlinikkId();
    const listeEl = document.getElementById("klinikkBrukerListe");
    const omrade = document.getElementById("adminKlinikkBrukere");
    if (!listeEl || !omrade) return;

    if (!erAdmin()) {
      omrade.classList.add("skjult");
      omrade.style.display = "none";
      return;
    }

    omrade.classList.remove("skjult");
    omrade.style.display = "";

    if (!klinikkId) {
      tegn([]);
      melding("Velg en klinikk for aa vise eksisterende brukere.", false);
      return;
    }

    listeEl.innerHTML = '<p class="lite">Henter eksisterende brukere ...</p>';
    melding("", false);

    try {
      if (!window.supabaseClient) throw new Error("Supabase-klienten er ikke klar.");
      const resultat = await window.supabaseClient
        .from("vet_klinikk_brukere")
        .select("id, navn, epost, rolle, aktiv, klinikk_id, auth_user_id")
        .eq("klinikk_id", klinikkId)
        .order("epost", { ascending: true, nullsFirst: false });

      if (resultat.error) throw resultat.error;

      const sett = new Set();
      const brukere = (resultat.data || []).filter(function (b) {
        const nokkel = String(b.id || b.auth_user_id || b.epost || "").toLowerCase();
        if (!nokkel || sett.has(nokkel)) return false;
        sett.add(nokkel);
        return true;
      });

      try { window.vetKlinikkBrukere = brukere; } catch (_) {}
      tegn(brukere);
      melding(brukere.length ? "Eksisterende brukere er lastet." : "Ingen brukere funnet paa valgt klinikk.", false);
    } catch (feil) {
      console.error("Kunne ikke hente klinikkbrukere", feil);
      tegn([]);
      melding("Feil ved henting av eksisterende brukere: " + String(feil && feil.message ? feil.message : feil), true);
    }
  }

  window.lastKlinikkBrukere = hentBrukere;
  window.tegnKlinikkBrukere = tegn;

  function koble() {
    const originalRediger = window.redigerKlinikk;
    if (typeof originalRediger === "function" && !originalRediger.__stabilBrukerliste) {
      const wrapper = function () {
        const svar = originalRediger.apply(this, arguments);
        window.setTimeout(hentBrukere, 50);
        return svar;
      };
      wrapper.__stabilBrukerliste = true;
      window.redigerKlinikk = wrapper;
      try { redigerKlinikk = wrapper; } catch (_) {}
    }

    const klinikkId = document.getElementById("klinikkId");
    if (klinikkId && !klinikkId.dataset.brukerlisteKoblet) {
      klinikkId.dataset.brukerlisteKoblet = "1";
      klinikkId.addEventListener("change", hentBrukere);
      klinikkId.addEventListener("input", function () { window.setTimeout(hentBrukere, 0); });
    }

    const sideknapper = document.querySelectorAll('[data-vet-side="klinikkSide"]');
    sideknapper.forEach(function (knapp) {
      if (knapp.dataset.brukerlisteKoblet) return;
      knapp.dataset.brukerlisteKoblet = "1";
      knapp.addEventListener("click", function () { window.setTimeout(hentBrukere, 100); });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    koble();
    window.setTimeout(hentBrukere, 250);
  });
  window.addEventListener("load", function () {
    koble();
    window.setTimeout(hentBrukere, 250);
  });
})();
