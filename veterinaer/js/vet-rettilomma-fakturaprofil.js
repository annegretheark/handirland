/* Global Rett i Lomma fakturaprofil - brukes som avsender på veterinærfakturaer. */
(function () {
  const PROFIL_KEY = "rettilomma_fakturaprofil";
  const LOCAL_KEY = "vetRettilommaFakturaprofil";

  function esc(v) {
    return String(v || "").replace(/[&<>\"]/g, s => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[s]));
  }

  function nl2br(v) {
    return esc(v).replace(/\n/g, "<br>");
  }

  function msg(t, feil) {
    const el = document.getElementById("rettilommaProfilMelding");
    if (!el) return;
    el.style.color = feil ? "#fca5a5" : "#bbf7d0";
    el.textContent = t || "";
  }

  function tomProfil() {
    return {
      firmanavn: "Rett i Lomma AS",
      orgnr: "",
      mva_nr: "",
      adresse: "",
      poststed: "",
      telefon: "",
      epost: "",
      nettside: "",
      bankkonto: "",
      iban: "",
      bic: "",
      vipps_nr: "",
      vipps_til: "Rett i Lomma",
      betalingsfrist_dager: 14,
      logo_url: "",
      brevhode_tekst: "Rett i Lomma AS\nMobil veterinærfakturering",
      brevfot_tekst: "Takk for at du benytter Rett i Lomma.\nBetaling skjer i henhold til betalingsbetingelsene.",
      oppdatert: new Date().toISOString()
    };
  }

  function lesFraSkjema() {
    const p = tomProfil();
    ["firmanavn","orgnr","mva_nr","adresse","poststed","telefon","epost","nettside","bankkonto","iban","bic","vipps_nr","vipps_til","logo_url","brevhode_tekst","brevfot_tekst"].forEach(k => {
      const el = document.getElementById("rettilomma_" + k);
      if (el) p[k] = el.value || "";
    });
    const bf = document.getElementById("rettilomma_betalingsfrist_dager");
    p.betalingsfrist_dager = Math.max(0, Number(bf && bf.value ? bf.value : 14) || 14);
    p.oppdatert = new Date().toISOString();
    return p;
  }

  function fyllSkjema(p) {
    p = Object.assign(tomProfil(), p || {});
    Object.keys(p).forEach(k => {
      const el = document.getElementById("rettilomma_" + k);
      if (el && k !== "oppdatert") el.value = p[k] || "";
    });
    tegnPreview(p);
  }

  function tegnPreview(p) {
    p = Object.assign(tomProfil(), p || lesFraSkjema());
    const logo = document.getElementById("rettilommaLogoPreview");
    if (logo) {
      if (p.logo_url) { logo.src = p.logo_url; logo.classList.remove("skjult"); }
      else { logo.removeAttribute("src"); logo.classList.add("skjult"); }
    }
    const prev = document.getElementById("rettilommaFakturaPreview");
    if (!prev) return;
    prev.innerHTML = `
      <div style="background:#fff;color:#111827;border-radius:10px;padding:18px;border:1px solid #d1d5db;max-width:760px;">
        <div style="display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #111827;padding-bottom:14px;">
          <div>${p.logo_url ? `<img src="${esc(p.logo_url)}" style="max-height:80px;max-width:240px;object-fit:contain;display:block;margin-bottom:8px;">` : ""}
            <strong>${esc(p.firmanavn)}</strong><br>${nl2br(p.brevhode_tekst || "")}
          </div>
          <div style="text-align:right;"><h2 style="margin:0;">FAKTURA</h2><div>Fakturanr: VET-000001</div><div>Forfall: ${esc(String(p.betalingsfrist_dager || 14))} dager</div></div>
        </div>
        <div style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:16px;">
          <div style="border:1px solid #e5e7eb;padding:10px;"><strong>Kunde</strong><br>Dyreeier AS<br>Kundeveien 1</div>
          <div style="border:1px solid #e5e7eb;padding:10px;"><strong>Avsender</strong><br>${esc(p.firmanavn)}<br>${esc(p.adresse)} ${esc(p.poststed)}<br>${esc(p.epost)} ${esc(p.telefon)}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;margin-top:18px;"><tr><th style="text-align:left;border-bottom:1px solid #ddd;padding:6px;">Beskrivelse</th><th style="text-align:right;border-bottom:1px solid #ddd;padding:6px;">Sum</th></tr><tr><td style="padding:6px;border-bottom:1px solid #ddd;">Veterinærbehandling</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right;">1 250,00</td></tr></table>
        <div style="margin-top:16px;text-align:right;"><strong>Å betale: 1 562,50 kr</strong></div>
        <div style="margin-top:18px;border-top:1px solid #d1d5db;padding-top:10px;font-size:12px;">${nl2br(p.brevfot_tekst || "")}<br>${p.bankkonto ? `Bankkonto: ${esc(p.bankkonto)} ` : ""}${p.vipps_nr ? ` Vipps: ${esc(p.vipps_nr)}` : ""}</div>
      </div>`;
  }

  async function lastProfil() {
    let p = null;
    try {
      const cached = localStorage.getItem(LOCAL_KEY);
      if (cached) p = JSON.parse(cached);
    } catch(e) {}
    try {
      if (window.supabaseClient) {
        const { data, error } = await supabaseClient.from("vet_system_innstillinger").select("value").eq("key", PROFIL_KEY).maybeSingle();
        if (!error && data && data.value) p = data.value;
        if (error && !p) msg("Kunne ikke lese Rett i Lomma-profil. Kjør migration først: " + error.message, true);
      }
    } catch(e) { if (!p) msg("Kunne ikke lese Rett i Lomma-profil: " + (e.message || e), true); }
    p = Object.assign(tomProfil(), p || {});
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(p)); } catch(e) {}
    window.vetRettilommaFakturaprofil = p;
    fyllSkjema(p);
    return p;
  }

  async function lagreProfil() {
    if (!(window.vetErSystemAdmin === true || /systemadmin/i.test(String(window.vetKlinikkRolle || "")))) {
      msg("Kun SYSADM kan lagre Rett i Lomma fakturaprofil.", true);
      return;
    }
    let p = lesFraSkjema();
    const fil = document.getElementById("rettilomma_logo_fil");
    if (fil && fil.files && fil.files[0]) {
      const f = fil.files[0];
      const ext = (f.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = window.VetSecureMedia ? VetSecureMedia.makePrivatePath("rettilomma-logo", "faktura", `faktura-logo.${ext}`) : `rettilomma/faktura-logo.${ext}`;
      const up = await supabaseClient.storage.from("vet-logoer").upload(path, f, { upsert: true, contentType: f.type || "image/png" });
      if (up.error) { msg("Kunne ikke laste opp logo: " + up.error.message, true); return; }
      const signedLogo = window.VetSecureMedia ? await VetSecureMedia.signedUrl("vet-logoer", path) : null;
      p.logo_url = signedLogo || p.logo_url;
      p.logo_path = path;
      p.logo_bucket = "vet-logoer";
      if (window.vetLagreAudit) vetLagreAudit("IMAGE_UPLOAD", { table_name:"vet_system_innstillinger", row_pk:"rettilomma_fakturaprofil", storage_bucket:"vet-logoer", storage_path:path });
      const logoUrlFelt = document.getElementById("rettilomma_logo_url");
      if (logoUrlFelt) logoUrlFelt.value = p.logo_url;
    }
    try {
      const { error } = await supabaseClient.from("vet_system_innstillinger").upsert({ key: PROFIL_KEY, value: p, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) { msg("Kunne ikke lagre profil. Kjør migration først: " + error.message, true); return; }
      localStorage.setItem(LOCAL_KEY, JSON.stringify(p));
      window.vetRettilommaFakturaprofil = p;
      tegnPreview(p);
      msg("Rett i Lomma fakturaprofil er lagret.", false);
    } catch(e) { msg("Kunne ikke lagre profil: " + (e.message || e), true); }
  }

  async function hentProfilForFaktura() {
    if (window.vetRettilommaFakturaprofil) return window.vetRettilommaFakturaprofil;
    return await lastProfil();
  }

  window.vetLastRettilommaFakturaprofil = lastProfil;
  window.vetLagreRettilommaFakturaprofil = lagreProfil;
  window.vetTegnRettilommaProfilPreview = function(){ tegnPreview(lesFraSkjema()); };
  window.vetHentRettilommaFakturaprofil = hentProfilForFaktura;
  window.vetRettilommaProfilHtml = { esc, nl2br };

  document.addEventListener("DOMContentLoaded", function () {
    setTimeout(function(){ if (document.getElementById("rettilommaProfilSide")) lastProfil(); }, 900);
    document.addEventListener("input", function(ev){ if (ev.target && String(ev.target.id || "").startsWith("rettilomma_")) tegnPreview(lesFraSkjema()); });
  });
})();
