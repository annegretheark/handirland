/* === ROLLEMODELL V3 2026-07-07 ===
   Systemadmin: full tilgang, kan opprette toppklinikker og kjedeadmin.
   Kjedeadmin: administrerer egen kjede/hovedklinikk og kan opprette underklinikker i egen kjede.
   Klinikkadmin: administrerer kun egen klinikk, ikke underklinikker i kjeden.
*/
(function () {
  function norm(rolle) {
    return String(rolle || "").toLowerCase().replace(/[\s_\-]+/g, "").trim();
  }
  function esc(v) {
    if (typeof vetEsc === "function") return vetEsc(v);
    return String(v ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
  }
  function rolle() { try { return norm(vetKlinikkRolle || window.vetKlinikkRolle || ""); } catch(e) { return ""; } }
  function sys() { try { return window.vetErSystemAdmin === true || vetErSystemAdmin === true || rolle() === "systemadmin" || rolle() === "systemadministrator"; } catch(e) { return false; } }
  function kjede() { const r = rolle(); return r === "kjedeadmin" || r === "kjedeadministrator" || r === "konsernadmin" || r === "konsernadministrator" || r === "chainadmin"; }
  function lokalAdminRolle(r) { r = norm(r); return r === "admin" || r === "klinikkadmin" || r === "klinikkadm" || r === "klinikkadministrator" || r === "clinicadmin"; }
  function lokalAdmin() { return lokalAdminRolle(rolle()); }
  function aktivId() { try { return String(vetAktivKlinikkId || window.vetAktivKlinikkId || ""); } catch(e) { return ""; } }
  function parentId(k) { return String((k && (k.parent_klinikk_id || k.overordnet_klinikk_id || k.hovedklinikk_id)) || ""); }
  function klinikkVedId(id) { try { return (vetKlinikker || []).find(k => String(k.id) === String(id)); } catch(e) { return null; } }
  function erEgenKlinikk(id) { return String(id || "") === aktivId(); }
  function erUnderEgenKjede(k) { return !!k && parentId(k) === aktivId(); }
  function kanSeKlinikk(k) {
    if (!k) return false;
    if (sys()) return true;
    if (kjede()) return erEgenKlinikk(k.id) || erUnderEgenKjede(k);
    if (lokalAdmin()) return erEgenKlinikk(k.id);
    return erEgenKlinikk(k.id);
  }
  function kanAdministrereKlinikkId(id) {
    if (sys()) return true;
    const k = klinikkVedId(id);
    if (kjede()) return erEgenKlinikk(id) || erUnderEgenKjede(k);
    if (lokalAdmin()) return erEgenKlinikk(id);
    return false;
  }
  function kanOppretteUnderklinikk() { return sys() || kjede(); }
  function erAdminNy() { return sys() || kjede() || lokalAdmin(); }

  window.vetErKjedeAdmin = kjede;
  window.vetErLokalKlinikkAdmin = lokalAdmin;
  window.vetKanOppretteUnderklinikk = kanOppretteUnderklinikk;
  window.vetKanAdministrereKlinikkId = kanAdministrereKlinikkId;

  window.vetRolleErAdmin = vetRolleErAdmin = function vetRolleErAdminV3(r) {
    return lokalAdminRolle(r) || ["systemadmin","systemadministrator","kjedeadmin","kjedeadministrator","konsernadmin","konsernadministrator","chainadmin"].includes(norm(r));
  };
  window.erKlinikkAdmin = erKlinikkAdmin = function erKlinikkAdminV3() { return erAdminNy(); };
  window.erVetAdminSync = erVetAdminSync = function erVetAdminSyncV3() { return erAdminNy(); };
  window.erVetVisningVanlig = erVetVisningVanlig = function erVetVisningVanligV3() { return !erAdminNy() || vetVisSomVeterinaer === true; };
  window.vetRolleVisningsnavn = vetRolleVisningsnavn = function vetRolleVisningsnavnV3() {
    if (sys()) return "Systemadministrator";
    if (kjede()) return "Kjedeadministrator";
    if (lokalAdmin()) return "Klinikkadministrator";
    return "Veterinær";
  };

  const originalEksponer = window.vetEksponerRolleStatus || vetEksponerRolleStatus;
  window.vetEksponerRolleStatus = vetEksponerRolleStatus = function vetEksponerRolleStatusV3() {
    try { if (typeof originalEksponer === "function") originalEksponer(); } catch(e) {}
    try {
      window.vetErSystemAdmin = sys();
      window.vetErKjedeAdmin = kjede;
      window.erAdmin = erAdminNy();
    } catch(e) {}
  };

  const originalLastKlinikker = window.lastKlinikker || lastKlinikker;
  window.lastKlinikker = lastKlinikker = async function lastKlinikkerRollemodellV3() {
    let query = supabaseClient.from("vet_klinikker").select("*").order("navn", { ascending: true });
    if (!sys() && !kjede() && !lokalAdmin()) query = filtrerKlinikkQuery(query, "id");
    const { data, error } = await query;
    if (error) {
      if (typeof originalLastKlinikker === "function") return originalLastKlinikker();
      vetMelding("klinikkMelding", "Feil ved henting av klinikker: " + error.message);
      return;
    }
    vetKlinikker = (data || []).filter(kanSeKlinikk);
    if (typeof tegnKlinikker === "function") tegnKlinikker();
  };

  window.nyUnderklinikk = function nyUnderklinikkRollemodellV3() {
    if (!kanOppretteUnderklinikk()) {
      vetMelding("klinikkMelding", "Bare systemadmin og kjedeadmin kan opprette klinikker i kjeden.");
      return;
    }
    const overordnet = (!sys() && kjede()) ? aktivId() : "";
    try { window.vetOppretterUnderklinikk = !!overordnet; } catch(e) {}
    vetSett("klinikkId", "");
    vetSett("klinikkNavn", "");
    vetSett("konsernNavn", (vetAktivKlinikk && (vetAktivKlinikk.konsern_navn || vetAktivKlinikk.navn)) || "");
    vetSett("klinikkTelefon", ""); vetSett("klinikkEpost", ""); vetSett("klinikkAdresse", "");
    vetSett("klinikkKmPris", (vetAktivKlinikk && vetAktivKlinikk.km_pris) || "5.30");
    vetSett("klinikkVippsNr", ""); vetSett("klinikkVippsTil", "");
    if (typeof visKlinikkLogoPreview === "function") visKlinikkLogoPreview("");
    vetMelding("klinikkMelding", overordnet ? "Ny underklinikk i egen kjede: fyll ut og lagre. Opprett deretter lokal admin." : "Ny klinikk: fyll ut og lagre.");
    if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]);
  };

  window.lagreKlinikk = async function lagreKlinikkRollemodellV3() {
    vetMelding("klinikkMelding", "");
    const id = vetTekst("klinikkId");
    if (!erAdminNy()) { vetMelding("klinikkMelding", "Du har ikke tilgang til å lagre klinikkoppsett."); return; }
    if (id && !kanAdministrereKlinikkId(id)) { vetMelding("klinikkMelding", "Du kan bare administrere egen klinikk. Klinikkadmin kan ikke administrere underklinikker i kjeden."); return; }
    const navn = vetTekst("klinikkNavn");
    if (!navn) { vetMelding("klinikkMelding", "Skriv klinikknavn før du lagrer."); return; }

    const skalHaParent = !id && kjede() && aktivId();
    const parent = skalHaParent ? aktivId() : null;
    const base = {
      navn,
      konsern_navn: vetTekst("konsernNavn") || null,
      telefon: vetTekst("klinikkTelefon") || null,
      epost: vetTekst("klinikkEpost") || null,
      adresse: vetTekst("klinikkAdresse") || null,
      km_pris: (typeof vetTall === "function" ? vetTall("klinikkKmPris") : Number(vetTekst("klinikkKmPris"))) || 5.30,
      vipps_nr: vetTekst("klinikkVippsNr") || null,
      vipps_til: vetTekst("klinikkVippsTil") || null
    };
    const parentFelter = parent ? { parent_klinikk_id: parent, overordnet_klinikk_id: parent, hovedklinikk_id: parent } : {};
    async function lagre(rad) {
      if (id) return supabaseClient.from("vet_klinikker").update(rad).eq("id", id).select("*").single();
      return supabaseClient.from("vet_klinikker").insert(rad).select("*").single();
    }
    const forsok = [{...base, ...parentFelter}, {...base}];
    let res;
    for (const rad of forsok) {
      res = await lagre(rad);
      if (!res.error) break;
      const msg = String(res.error.message || "").toLowerCase();
      if (!(msg.includes("column") || msg.includes("schema") || msg.includes("vipps") || msg.includes("parent") || msg.includes("overordnet") || msg.includes("hovedklinikk"))) break;
    }
    if (res && res.error) { vetMelding("klinikkMelding", "Feil ved lagring av klinikk: " + res.error.message); return; }
    let lagret = res.data;
    if (lagret && lagret.id) {
      vetSett("klinikkId", lagret.id);
      if (typeof visKlinikkLogoPreview === "function") visKlinikkLogoPreview(lagret.logo_url || "");
      if (typeof lastOppKlinikkLogo === "function") {
        try {
          const logoUrl = await lastOppKlinikkLogo(lagret.id);
          if (logoUrl) {
            const logoRes = await supabaseClient.from("vet_klinikker").update({ logo_url: logoUrl }).eq("id", lagret.id).select("*").single();
            if (!logoRes.error && logoRes.data) lagret = logoRes.data;
          }
        } catch(e) { console.warn("Logo ble ikke lagret:", e); }
      }
    }
    vetMelding("klinikkMelding", parent ? "Underklinikk lagret i egen kjede." : "Klinikk lagret.");
    await lastKlinikker();
    if (typeof fyllKlinikkSkjemaMedAktivKlinikk === "function") fyllKlinikkSkjemaMedAktivKlinikk();
    if (typeof lastKlinikkBrukere === "function") await lastKlinikkBrukere();
  };

  window.redigerKlinikk = redigerKlinikk = function redigerKlinikkRollemodellV3(id) {
    const k = (vetKlinikker || []).find(x => String(x.id) === String(id));
    if (!k || !kanSeKlinikk(k)) { vetMelding("klinikkMelding", "Du har ikke tilgang til denne klinikken."); return; }
    vetSett("klinikkId", k.id); vetSett("klinikkNavn", k.navn); vetSett("konsernNavn", k.konsern_navn);
    vetSett("klinikkTelefon", k.telefon); vetSett("klinikkEpost", k.epost); vetSett("klinikkAdresse", k.adresse);
    vetSett("klinikkKmPris", k.km_pris || "5.30"); vetSett("klinikkVippsNr", k.vipps_nr || ""); vetSett("klinikkVippsTil", k.vipps_til || "");
    if (typeof visKlinikkLogoPreview === "function") visKlinikkLogoPreview(k.logo_url || "");
    visVetSide("klinikkSide");
    const brukerEl = document.getElementById("adminKlinikkBrukere");
    const kanAdm = kanAdministrereKlinikkId(k.id);
    if (brukerEl) { brukerEl.classList.toggle("skjult", !kanAdm); brukerEl.style.display = kanAdm ? "" : "none"; }
    vetMelding("klinikkBrukerMelding", kanAdm ? "Valgt klinikk: " + (k.navn || "") : "Du kan se klinikken, men ikke administrere brukere her.");
    if (kanAdm && typeof lastKlinikkBrukere === "function") lastKlinikkBrukere();
    else if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]);
  };

  window.lastKlinikkBrukere = lastKlinikkBrukere = async function lastKlinikkBrukereRollemodellV3() {
    const klinikkId = vetTekst("klinikkId");
    if (!klinikkId || !kanAdministrereKlinikkId(klinikkId)) { if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]); return; }
    const { data, error } = await supabaseClient.from("vet_klinikk_brukere").select("*").eq("klinikk_id", klinikkId).order("epost", { ascending: true });
    if (error) { vetMelding("klinikkBrukerMelding", "Feil ved henting av brukere: " + error.message); return; }
    try { vetKlinikkBrukere = data || []; } catch(e) {}
    if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere(data || []);
  };

  function rolleOptions(gjeldende) {
    const r = norm(gjeldende);
    const opts = [
      ["veterinaer", "Veterinær"],
      ["admin", "Klinikkadmin"]
    ];
    if (sys()) opts.push(["kjedeadmin", "Kjedeadmin"], ["systemadmin", "Systemadmin"]);
    else if (kjede() && r === "kjedeadmin") opts.push(["kjedeadmin", "Kjedeadmin"]);
    return opts.map(o => '<option value="' + o[0] + '" ' + (r === o[0] ? 'selected' : '') + '>' + o[1] + '</option>').join("");
  }

  window.tegnKlinikkBrukere = tegnKlinikkBrukere = function tegnKlinikkBrukereRollemodellV3(liste) {
    const el = document.getElementById("klinikkBrukerListe");
    if (!el) return;
    const klinikkId = vetTekst("klinikkId");
    if (!kanAdministrereKlinikkId(klinikkId)) { el.innerHTML = '<p class="lite">Du kan bare administrere brukere i egen klinikk.</p>'; return; }
    if (!liste || !liste.length) { el.innerHTML = '<p class="lite">Ingen brukere koblet til valgt klinikk ennå.</p>'; return; }
    el.innerHTML = '<div style="display:grid;gap:8px;margin-top:10px;">' + liste.map(b => {
      const id = esc(b.id), navn = esc(b.navn || ""), epost = esc(b.epost || ""), aktiv = b.aktiv !== false;
      return '<div class="listekort" style="display:grid;grid-template-columns:minmax(150px,1fr) minmax(210px,1.3fr) minmax(140px,.8fr) minmax(110px,.6fr) 120px;gap:10px;align-items:end;">' +
        '<div><label for="bruker_navn_' + id + '" style="margin-top:0;">Navn</label><input id="bruker_navn_' + id + '" value="' + navn + '" style="margin:0;"></div>' +
        '<div><label for="bruker_epost_' + id + '" style="margin-top:0;">E-post</label><input id="bruker_epost_' + id + '" type="email" value="' + epost + '" style="margin:0;"></div>' +
        '<div><label for="bruker_rolle_' + id + '" style="margin-top:0;">Rolle</label><select id="bruker_rolle_' + id + '" style="margin:0;">' + rolleOptions(b.rolle) + '</select></div>' +
        '<div><label for="bruker_aktiv_' + id + '" style="margin-top:0;">Status</label><select id="bruker_aktiv_' + id + '" style="margin:0;"><option value="true" ' + (aktiv ? 'selected' : '') + '>Aktiv</option><option value="false" ' + (!aktiv ? 'selected' : '') + '>Inaktiv</option></select></div>' +
        '<button type="button" class="secondary" onclick="lagreEndretKlinikkBruker(\'' + id + '\')">Lagre</button></div>';
    }).join("") + '</div><p class="lite">Klinikkadmin kan bare styre egen klinikk. Kjedeadmin kan styre egne underklinikker. Bare systemadmin kan gi systemadmin/kjedeadmin.</p>';
  };

  function justerNyBrukerValg() {
    const s = document.getElementById("nyBrukerRolle");
    if (!s) return;
    const val = s.value || "veterinaer";
    s.innerHTML = '<option value="veterinaer">Vanlig bruker</option><option value="admin">Klinikkadmin</option>' + (sys() ? '<option value="kjedeadmin">Kjedeadmin</option><option value="systemadmin">Systemadmin</option>' : '');
    if ([...s.options].some(o => o.value === val)) s.value = val;
  }

  window.opprettKlinikkBruker = opprettKlinikkBruker = async function opprettKlinikkBrukerRollemodellV3() {
    vetMelding("klinikkBrukerMelding", "");
    const klinikkId = vetTekst("klinikkId");
    if (!kanAdministrereKlinikkId(klinikkId)) { vetMelding("klinikkBrukerMelding", "Du kan bare opprette brukere i klinikker du administrerer."); return; }
    const navn = vetTekst("nyBrukerNavn");
    const epost = vetTekst("nyBrukerEpost").toLowerCase();
    const passord = vetTekst("nyBrukerPassord");
    let r = vetTekst("nyBrukerRolle") || "veterinaer";
    if (!sys() && ["systemadmin","kjedeadmin","konsernadmin"].includes(norm(r))) r = "admin";
    if (!epost || !passord) { vetMelding("klinikkBrukerMelding", "Skriv e-post og passord."); return; }
    if (passord.length < 6) { vetMelding("klinikkBrukerMelding", "Passord må være minst 6 tegn."); return; }
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) { vetMelding("klinikkBrukerMelding", "Du er ikke innlogget."); return; }
    const res = await fetch(`${SUPABASE_URL}/functions/v1/opprett-vet-bruker`, { method:"POST", headers:{"Content-Type":"application/json","Authorization":`Bearer ${token}`}, body: JSON.stringify({ navn, epost, passord, rolle:r, klinikk_id:klinikkId }) });
    const svar = await res.json().catch(() => ({}));
    if (!res.ok || svar.error) { vetMelding("klinikkBrukerMelding", svar.error || "Kunne ikke opprette bruker."); return; }
    vetSett("nyBrukerNavn", ""); vetSett("nyBrukerEpost", ""); vetSett("nyBrukerPassord", ""); vetSett("nyBrukerRolle", "veterinaer");
    vetMelding("klinikkBrukerMelding", "Bruker opprettet og koblet til valgt klinikk.");
    await lastKlinikkBrukere();
  };

  const originalLagreEndret = window.lagreEndretKlinikkBruker;
  window.lagreEndretKlinikkBruker = async function lagreEndretKlinikkBrukerRollemodellV3(brukerId) {
    const klinikkId = vetTekst("klinikkId");
    if (!kanAdministrereKlinikkId(klinikkId)) { vetMelding("klinikkBrukerMelding", "Du kan bare redigere brukere i egen/tilordnet klinikk."); return; }
    const rolleEl = document.getElementById("bruker_rolle_" + brukerId);
    if (rolleEl && !sys() && ["systemadmin","kjedeadmin","konsernadmin"].includes(norm(rolleEl.value))) {
      rolleEl.value = "admin";
      vetMelding("klinikkBrukerMelding", "Bare systemadmin kan gi systemadmin/kjedeadmin. Rollen er satt til klinikkadmin.");
    }
    if (typeof originalLagreEndret === "function") return originalLagreEndret(brukerId);
  };

  function monter() {
    justerNyBrukerValg();
    const btn = document.getElementById("nyUnderklinikkKnapp");
    if (btn) {
      btn.style.display = kanOppretteUnderklinikk() ? "inline-block" : "none";
      btn.textContent = sys() ? "Ny klinikk" : "Ny underklinikk";
    }
  }
  document.addEventListener("DOMContentLoaded", monter);
  window.addEventListener("load", monter);
  setInterval(monter, 1500);
})();

/* === ROLLEMODELL V4 2026-07-07 ===
   Valgt klinikk isoleres i klinikklisten.
   Brukerlisten viser bare brukere på valgt klinikk som er opprettet/koblet,
   samt kjedeadmin fra overordnet/egen kjede. Veterinærer trekkes ikke inn automatisk.
*/
(function () {
  function norm(rolle) {
    return String(rolle || "").toLowerCase().replace(/[\s_\-]+/g, "").trim();
  }
  function esc(v) {
    if (typeof vetEsc === "function") return vetEsc(v);
    return String(v ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
  }
  function rolle() { try { return norm(vetKlinikkRolle || window.vetKlinikkRolle || ""); } catch(e) { return ""; } }
  function sys() { try { return window.vetErSystemAdmin === true || vetErSystemAdmin === true || rolle() === "systemadmin" || rolle() === "systemadministrator"; } catch(e) { return false; } }
  function kjede() { const r = rolle(); return r === "kjedeadmin" || r === "kjedeadministrator" || r === "konsernadmin" || r === "konsernadministrator" || r === "chainadmin"; }
  function lokalAdmin() { const r = rolle(); return r === "admin" || r === "klinikkadmin" || r === "klinikkadm" || r === "klinikkadministrator" || r === "clinicadmin"; }
  function aktivId() { try { return String(vetAktivKlinikkId || window.vetAktivKlinikkId || ""); } catch(e) { return ""; } }
  function parentId(k) { return String((k && (k.parent_klinikk_id || k.overordnet_klinikk_id || k.hovedklinikk_id)) || ""); }
  function klinikkVedId(id) { try { return (vetKlinikker || []).find(k => String(k.id) === String(id)); } catch(e) { return null; } }
  function erEgen(id) { return String(id || "") === aktivId(); }
  function erUnderEgen(k) { return !!k && parentId(k) === aktivId(); }
  function kanSe(k) {
    if (!k) return false;
    if (sys()) return true;
    if (kjede()) return erEgen(k.id) || erUnderEgen(k);
    return erEgen(k.id);
  }
  function kanAdm(id) {
    if (sys()) return true;
    const k = klinikkVedId(id);
    if (kjede()) return erEgen(id) || erUnderEgen(k);
    if (lokalAdmin()) return erEgen(id);
    return false;
  }
  function valgtId() { return String(window.vetValgtKlinikkId || vetTekst("klinikkId") || ""); }
  function erKjedeAdminRolle(r) { r = norm(r); return r === "kjedeadmin" || r === "kjedeadministrator" || r === "konsernadmin" || r === "konsernadministrator" || r === "chainadmin"; }
  function erAdminRolle(r) { r = norm(r); return r === "admin" || r === "klinikkadmin" || r === "klinikkadm" || r === "klinikkadministrator" || r === "systemadmin" || r === "systemadministrator" || erKjedeAdminRolle(r); }
  function erOpprettetBruker(b) {
    const r = norm(b && b.rolle);
    if (erAdminRolle(r)) return true;
    // SYSADM/Greknuts skal se alle aktive brukere pa valgt MiniVet-klinikk,
    // og klinikkadmin skal ikke miste eldre brukere som mangler auth_user_id.
    // Skjul bare helt tomme/importerte rader uten navn, e-post og auth.
    return !!(b && (b.auth_user_id || b.epost || b.navn));
  }
  function unikeBrukere(liste) {
    const sett = new Set();
    return (liste || []).filter(b => {
      const key = String(b.id || b.auth_user_id || b.epost || "").toLowerCase();
      if (!key || sett.has(key)) return false;
      sett.add(key);
      return true;
    });
  }

  window.visAlleKlinikkerIKjede = function visAlleKlinikkerIKjede() {
    window.vetValgtKlinikkId = "";
    vetSett("klinikkId", "");
    if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]);
    if (typeof lastKlinikker === "function") lastKlinikker();
  };

  window.tegnKlinikker = tegnKlinikker = function tegnKlinikkerValgtIsolert() {
    const liste = document.getElementById("klinikkListe");
    if (!liste) return;
    const alle = (vetKlinikker || []).filter(kanSe);
    const valgt = window.vetValgtKlinikkId ? alle.filter(k => String(k.id) === String(window.vetValgtKlinikkId)) : alle;
    if (!valgt.length) {
      liste.innerHTML = '<p class="lite">Ingen klinikker registrert ennå.</p>';
      return;
    }
    const tilbake = window.vetValgtKlinikkId && (sys() || kjede())
      ? '<button type="button" class="secondary" onclick="visAlleKlinikkerIKjede()" style="margin-bottom:10px;">Tilbake til klinikker</button>'
      : '';
    liste.innerHTML = tilbake + valgt.map(k => {
      const erUnder = parentId(k);
      const aktiv = String(k.id) === String(window.vetValgtKlinikkId);
      return '<button type="button" class="listekort vet-klinikk-kort" onclick="redigerKlinikk(\'' + esc(k.id) + '\')" style="width:100%;display:block;text-align:left;cursor:pointer;margin-bottom:10px;' + (aktiv ? 'outline:2px solid #7aa7ff;' : '') + '">' +
        '<strong>' + esc(k.navn || 'Klinikk') + '</strong>' + (erUnder ? ' <span class="lite">underklinikk</span>' : '') + '<br>' +
        '<span class="lite">' + esc(k.telefon || '') + (k.epost ? ' · ' + esc(k.epost) : '') + '</span><br>' +
        '<span class="lite">' + (aktiv ? 'Valgt klinikk' : 'Klikk for å velge denne klinikken') + '</span>' +
        '</button>';
    }).join('');
  };

  const originalRediger = window.redigerKlinikk || redigerKlinikk;
  window.redigerKlinikk = redigerKlinikk = function redigerKlinikkValgtIsolert(id) {
    const k = (vetKlinikker || []).find(x => String(x.id) === String(id));
    if (!k || !kanSe(k)) { vetMelding("klinikkMelding", "Du har ikke tilgang til denne klinikken."); return; }
    window.vetValgtKlinikkId = String(k.id);
    if (typeof originalRediger === "function") originalRediger(id);
    else {
      vetSett("klinikkId", k.id); vetSett("klinikkNavn", k.navn || ""); vetSett("konsernNavn", k.konsern_navn || "");
      vetSett("klinikkTelefon", k.telefon || ""); vetSett("klinikkEpost", k.epost || ""); vetSett("klinikkAdresse", k.adresse || "");
      vetSett("klinikkKmPris", k.km_pris || "5.30");
      if (typeof visVetSide === "function") visVetSide("klinikkSide");
    }
    if (typeof tegnKlinikker === "function") tegnKlinikker();
    const brukerEl = document.getElementById("adminKlinikkBrukere");
    if (brukerEl) { brukerEl.classList.toggle("skjult", !kanAdm(k.id)); brukerEl.style.display = kanAdm(k.id) ? "" : "none"; }
    vetMelding("klinikkBrukerMelding", kanAdm(k.id) ? "Valgt klinikk: " + (k.navn || "") : "Du kan se valgt klinikk, men ikke administrere brukere her.");
    if (kanAdm(k.id) && typeof lastKlinikkBrukere === "function") lastKlinikkBrukere();
    else if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]);
  };

  window.lastKlinikkBrukere = lastKlinikkBrukere = async function lastKlinikkBrukereValgtIsolert() {
    const klinikkId = valgtId();
    if (!klinikkId || !kanAdm(klinikkId)) { if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]); return; }
    const valgtKlinikk = klinikkVedId(klinikkId);
    const kjedeId = parentId(valgtKlinikk) || (kjede() ? aktivId() : "");

    const { data, error } = await supabaseClient
      .from("vet_klinikk_brukere")
      .select("id, navn, epost, rolle, aktiv, klinikk_id, auth_user_id")
      .eq("klinikk_id", klinikkId)
      .order("epost", { ascending: true });
    if (error) { vetMelding("klinikkBrukerMelding", "Feil ved henting av brukere: " + error.message); return; }

    let brukere = (data || []).filter(erOpprettetBruker);

    if (kjedeId && String(kjedeId) !== String(klinikkId)) {
      const { data: kjedeData, error: kjedeError } = await supabaseClient
        .from("vet_klinikk_brukere")
        .select("id, navn, epost, rolle, aktiv, klinikk_id, auth_user_id")
        .eq("klinikk_id", kjedeId);
      if (!kjedeError) brukere = brukere.concat((kjedeData || []).filter(b => erKjedeAdminRolle(b.rolle)));
    }

    brukere = unikeBrukere(brukere);
    try { vetKlinikkBrukere = brukere; } catch(e) {}
    if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere(brukere);
  };

  const originalOpprett = window.opprettKlinikkBruker || opprettKlinikkBruker;
  window.opprettKlinikkBruker = opprettKlinikkBruker = async function opprettKlinikkBrukerValgtIsolert() {
    const klinikkId = valgtId();
    if (!klinikkId || !kanAdm(klinikkId)) { vetMelding("klinikkBrukerMelding", "Velg klinikken først. Brukere opprettes bare på valgt klinikk."); return; }
    vetSett("klinikkId", klinikkId);
    if (typeof originalOpprett === "function") return originalOpprett();
  };

  function oppdaterTekst() {
    const s = document.getElementById("nyBrukerRolle");
    if (s && !s.__rollemodellV4) {
      s.__rollemodellV4 = true;
      const vanlig = [...s.options].find(o => o.value === "veterinaer");
      if (vanlig) vanlig.textContent = "Veterinær/bruker (opprettes manuelt)";
    }
  }
  document.addEventListener("DOMContentLoaded", oppdaterTekst);
  window.addEventListener("load", oppdaterTekst);
  setInterval(oppdaterTekst, 1500);
})();
