/* Klinikk, prisliste, bildehjelpere og journal-linjer
   Utskilt fra vet-app.js 2026-06-11. Lastes i samme rekkefølge som originalfilen. */

async function lastKlinikker() {
  let query = supabaseClient
    .from("vet_klinikker")
    .select("*")
    .order("navn", { ascending: true });

  query = filtrerKlinikkQuery(query, "id");

  const { data, error } = await query;
  if (error) {
    vetMelding("klinikkMelding", "Feil ved henting av klinikker: " + error.message);
    return;
  }
  vetKlinikker = data || [];
  tegnKlinikker();
}



function oppdaterAdminKlinikkSynlighet() {
  const logoEl = document.getElementById("adminKlinikkLogo");
  const brukerEl = document.getElementById("adminKlinikkBrukere");
  const synlig = erKlinikkAdmin() && !erVetVisningVanlig();

  [logoEl, brukerEl].forEach(el => {
    if (!el) return;
    if (synlig) {
      el.classList.remove("skjult");
      el.style.display = "";
    } else {
      el.classList.add("skjult");
      el.style.display = "none";
    }
  });
  oppdaterVetMenySynlighet();
}

async function visKlinikkLogoPreview(url) {
  const preview = document.getElementById("klinikkLogoPreview");
  if (!preview) return;

  const originalUrl = String(url || "").trim();
  if (!originalUrl) {
    preview.removeAttribute("src");
    preview.classList.add("skjult");
    preview.style.display = "none";
    return;
  }

  let visningsUrl = originalUrl;
  try {
    // logo_url kan være en utloepet Supabase signed URL. Filstien i URL-en er
    // fortsatt gyldig, saa lag en ny signed URL hver gang logoen vises.
    const parsed = window.VetSecureMedia?.parseStorageUrl?.(originalUrl);
    if (parsed?.path) {
      visningsUrl = await window.VetSecureMedia.signedUrl(parsed.bucket || VET_LOGO_BUCKET, parsed.path) || originalUrl;
      preview.dataset.vetStorageBucket = parsed.bucket || VET_LOGO_BUCKET;
      preview.dataset.vetStoragePath = parsed.path;
    }
  } catch (e) {
    console.warn("Kunne ikke fornye klinikklogo-URL:", e);
  }

  preview.onerror = async function() {
    if (preview.__vetLogoRetry) return;
    const bucket = preview.dataset.vetStorageBucket || VET_LOGO_BUCKET;
    const path = preview.dataset.vetStoragePath || "";
    if (!path || !window.VetSecureMedia?.signedUrl) return;
    preview.__vetLogoRetry = true;
    const nyUrl = await window.VetSecureMedia.signedUrl(bucket, path);
    if (nyUrl) preview.src = nyUrl;
    setTimeout(() => { preview.__vetLogoRetry = false; }, 2000);
  };

  preview.src = visningsUrl;
  preview.classList.remove("skjult");
  preview.style.display = "";
}

function forhåndsvisKlinikkLogo() {
  const fil = document.getElementById("klinikkLogoFil")?.files?.[0];
  if (!fil) return;

  const reader = new FileReader();
  reader.onload = e => visKlinikkLogoPreview(e.target.result);
  reader.readAsDataURL(fil);
}

async function lastOppKlinikkLogo(klinikkId) {
  const fil = document.getElementById("klinikkLogoFil")?.files?.[0];

  if (!fil || !klinikkId) {
    return null;
  }

  const filtype = (fil.name || "").split(".").pop() || "png";
  const tryggExt = String(filtype).toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const sti = (window.VetSecureMedia ? VetSecureMedia.makePrivatePath("logo", klinikkId, "logo." + tryggExt) : `${klinikkId}/logo.${tryggExt}`);

  const { error: uploadError } = await supabaseClient.storage
    .from(VET_LOGO_BUCKET)
    .upload(sti, fil, {
      cacheControl: "3600",
      upsert: true,
      contentType: fil.type || "image/png"
    });

  if (uploadError) {
    vetMelding("klinikkMelding", "Klinikk lagret, men logo kunne ikke lastes opp: " + uploadError.message);
    return null;
  }

  const signedLogo = window.VetSecureMedia ? await VetSecureMedia.signedUrl(VET_LOGO_BUCKET, sti) : null;
  return signedLogo || null;
}

function hentValgtKlinikk() {
  const id = vetTekst("klinikkId");
  if (!id && vetKlinikker.length === 1) return vetKlinikker[0];
  return vetKlinikker.find(k => String(k.id) === String(id)) || null;
}

function settStandardKmPrisFraKlinikk() {
  const k = hentValgtKlinikk();
  const kmPris = Number(k?.km_pris || 5.30);
  if (!vetTekst("journalKmPris")) {
    vetSett("journalKmPris", kmPris.toFixed(2));
  }
}



function settKlinikkSkjemaLesemodusForVanligVet() {
  const erAdmin = erKlinikkAdmin() && !erVetVisningVanlig();
  const ids = ["klinikkNavn","konsernNavn","klinikkTelefon","klinikkEpost","klinikkAdresse","klinikkKmPris","klinikkVippsNr","klinikkVippsTil","klinikkLogoFil"];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = !erAdmin;
  });

  const lagre = document.getElementById("lagreKlinikkKnapp");
  if (lagre) lagre.style.display = erAdmin ? "" : "none";
}

function fyllKlinikkSkjemaMedAktivKlinikk() {
  if (!vetAktivKlinikk) return;

  vetSett("klinikkId", vetAktivKlinikk.id);
  vetSett("klinikkNavn", vetAktivKlinikk.navn);
  vetSett("konsernNavn", vetAktivKlinikk.konsern_navn);
  vetSett("klinikkTelefon", vetAktivKlinikk.telefon);
  vetSett("klinikkEpost", vetAktivKlinikk.epost);
  vetSett("klinikkAdresse", vetAktivKlinikk.adresse);
  vetSett("klinikkKmPris", vetAktivKlinikk.km_pris || "5.30");
  vetSett("klinikkVippsNr", vetAktivKlinikk.vipps_nr || localStorage.getItem("vetVipps_" + vetAktivKlinikk.id + "_nr") || "");
  vetSett("klinikkVippsTil", vetAktivKlinikk.vipps_til || localStorage.getItem("vetVipps_" + vetAktivKlinikk.id + "_til") || vetAktivKlinikk.navn || "");
  visKlinikkLogoPreview(vetAktivKlinikk.logo_url || "");
}

async function lastPriser() {
  const { data, error } = await supabaseClient
    .from("vet_priser")
    .select("*")
    .order("navn", { ascending: true });
  if (error) {
    vetMelding("prisMelding", "Feil ved henting av priser: " + error.message);
    return;
  }
  vetPriser = data || [];
  tegnPriser();
  fyllPrisValg();
}

function vetTall(id) {
  const verdi = String(document.getElementById(id)?.value || "").replace(",", ".").trim();
  const tall = Number(verdi);
  return Number.isFinite(tall) ? tall : 0;
}

function formaterKr(tall) {
  return Number(tall || 0).toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}


function vetTryggFilnavn(navn) {
  return String(navn || "bilde")
    .toLowerCase()
    .replace(/[æ]/g, "ae")
    .replace(/[ø]/g, "o")
    .replace(/[å]/g, "a")
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 80);
}

function hentValgteJournalBilder() {
  const filer = [];
  const galleri = document.getElementById("journalBildeGalleri");
  const kamera = document.getElementById("journalBildeKamera");

  if (galleri?.files?.length) filer.push(...Array.from(galleri.files));
  if (kamera?.files?.length) filer.push(...Array.from(kamera.files));

  return filer;
}

function oppdaterJournalBildeInfo() {
  const el = document.getElementById("journalBildeInfo");
  const preview = document.getElementById("journalBildePreview");
  const filer = hentValgteJournalBilder();
  if (el) el.textContent = filer.length ? `${filer.length} bilde(r) valgt.` : "Ingen bilder valgt.";

  if (!preview) return;
  preview.innerHTML = "";
  if (!filer.length) return;

  filer.slice(0, 6).forEach((fil) => {
    if (!fil || !String(fil.type || "").startsWith("image/")) return;
    const url = URL.createObjectURL(fil);
    const wrap = document.createElement("div");
    wrap.className = "journal-bilde-kort";
    const img = document.createElement("img");
    img.className = "journal-bilde-preview";
    img.alt = fil.name || "Valgt journalbilde";
    img.src = url;
    img.onload = () => { try { URL.revokeObjectURL(url); } catch(e) {} };
    const txt = document.createElement("div");
    txt.className = "lite";
    txt.textContent = fil.name || "Bilde";
    wrap.appendChild(img);
    wrap.appendChild(txt);
    preview.appendChild(wrap);
  });
}

function nullstillJournalBilder() {
  const galleri = document.getElementById("journalBildeGalleri");
  const kamera = document.getElementById("journalBildeKamera");
  if (galleri) galleri.value = "";
  if (kamera) kamera.value = "";
  vetSett("journalBildeTekst", "");
  const preview = document.getElementById("journalBildePreview");
  if (preview) preview.innerHTML = "";
  oppdaterJournalBildeInfo();
}

async function lagreJournalBilder(journalId) {
  const filer = hentValgteJournalBilder();
  if (!journalId || !filer.length) return true;

  const bildetekst = vetTekst("journalBildeTekst") || null;
  const rader = [];

  for (const fil of filer) {
    const filnavn = vetTryggFilnavn(fil.name || "journalbilde.jpg");
    const sti = window.VetSecureMedia ? VetSecureMedia.makePrivatePath("journal", journalId, filnavn) : `${journalId}/${Date.now()}_${Math.random().toString(16).slice(2)}_${filnavn}`;

    const { error: uploadError } = await supabaseClient.storage
      .from(VET_BILDE_BUCKET)
      .upload(sti, fil, {
        cacheControl: "3600",
        upsert: false,
        contentType: fil.type || "image/jpeg"
      });

    if (uploadError) {
      vetMelding("journalMelding", "Journal lagret, men bilde kunne ikke lastes opp: " + uploadError.message);
      return false;
    }

    const signedUrl = window.VetSecureMedia ? await VetSecureMedia.signedUrl(VET_BILDE_BUCKET, sti) : null;

    rader.push({
      journal_id: journalId,
      filnavn: fil.name || filnavn,
      bilde_url: signedUrl || null,
      bilde_path: sti,
      storage_bucket: VET_BILDE_BUCKET,
      bildetekst
    });
    if (window.vetLagreAudit) vetLagreAudit('IMAGE_UPLOAD', { table_name:'vet_journal_bilder', row_pk:String(journalId), storage_bucket:VET_BILDE_BUCKET, storage_path:sti });
  }

  if (!rader.length) return true;

  const { error } = await supabaseClient
    .from("vet_journal_bilder")
    .insert(rader);

  if (error) {
    vetMelding("journalMelding", "Journal lagret, men bildedata kunne ikke lagres: " + error.message);
    return false;
  }

  return true;
}



function journalBehandlingerSum() {
  return vetJournalBehandlingerTemp.reduce((sum, b) => {
    return sum + (Number(b.antall || 0) * Number(b.pris || 0));
  }, 0);
}

function journalBehandlingerTekst() {
  if (!vetJournalBehandlingerTemp.length) return "";
  const linjer = vetJournalBehandlingerTemp.map(b => {
    const sum = Number(b.antall || 0) * Number(b.pris || 0);
    return `- ${b.navn || "Behandling"} (${b.type || "fastpris"}): ${formaterKr(b.antall)} x ${formaterKr(b.pris)} kr = ${formaterKr(sum)} kr eks. mva`;
  });
  return "Behandlinger:\n" + linjer.join("\n");
}

function tegnJournalBehandlingListe() {
  const liste = document.getElementById("journalBehandlingListe");
  if (!liste) return;

  if (!vetJournalBehandlingerTemp.length) {
    liste.innerHTML = "Ingen behandlinger lagt til.";
    return;
  }

  liste.innerHTML = vetJournalBehandlingerTemp.map((b, index) => {
    const sum = Number(b.antall || 0) * Number(b.pris || 0);
    return `
      <div class="listekort">
        <strong>${String(b.navn || "").replaceAll("<", "&lt;")}</strong><br>
        <span class="lite">${b.type || "fastpris"}: ${formaterKr(b.antall)} x ${formaterKr(b.pris)} kr = ${formaterKr(sum)} kr eks. mva</span><br>
        <button type="button" class="danger" onclick="fjernJournalBehandling(${index})">Fjern</button>
      </div>
    `;
  }).join("");
}

async function leggTilJournalBehandling() {
  vetMelding("journalMelding", "");

  const id = vetTekst("journalPrisValg");
  const p = vetPriser.find(x => String(x.id) === String(id));

  if (!p) {
    vetMelding("journalMelding", "Velg behandling før du legger den til.");
    return;
  }

  if (!erPrisEnBehandling(p)) {
    vetMelding("journalMelding", "Dette er ikke en behandling. Bruk eget felt for kjøring eller varer/medisiner fra bil.");
    vetSett("journalPrisValg", "");
    return;
  }

  const antall = vetTall("journalBehandlingAntall") || 1;

  if (antall <= 0) {
    vetMelding("journalMelding", "Antall/timer må være større enn 0.");
    return;
  }

  const behandling = {
    pris_id: p.id,
    navn: p.navn || "Behandling",
    type: p.type || "fastpris",
    antall,
    pris: Number(p.pris || 0)
  };

  vetJournalBehandlingerTemp.push(behandling);

  vetSett("journalPrisValg", "");
  vetSett("journalBehandlingAntall", "1");

  const dyrValgt = vetTekst("journalDyrValg");

  // Mobilflyt: hvis dyr er valgt autolagres journalen.
  // Ikke tegn midlertidig behandlingskort først, fordi lagreJournal nullstiller skjemaet.
  // Det var årsaken til at behandlingen blinket fram og forsvant.
  if (dyrValgt && typeof lagreJournal === "function") {
    const liste = document.getElementById("journalBehandlingListe");
    const sum = Number(behandling.antall || 0) * Number(behandling.pris || 0);
    if (liste) {
      liste.innerHTML = `
        <div class="listekort vet-autolagrer-behandling">
          <strong>Lagrer behandling ...</strong><br>
          <span class="lite">${String(behandling.navn || "Behandling").replaceAll("<", "&lt;")} - ${formaterKr(behandling.antall)} x ${formaterKr(behandling.pris)} kr = ${formaterKr(sum)} kr eks. mva</span>
        </div>`;
    }
    oppdaterJournalSum();
    vetMelding("journalMelding", "Lagrer journal automatisk ...");
    try {
      const journalId = await lagreJournal();
      if (liste) {
        liste.innerHTML = `
          <div class="listekort vet-behandling-lagret">
            <strong>Behandling lagret</strong><br>
            <span class="lite">${String(behandling.navn || "Behandling").replaceAll("<", "&lt;")} - ${formaterKr(behandling.antall)} x ${formaterKr(behandling.pris)} kr = ${formaterKr(sum)} kr eks. mva</span>
            ${journalId ? `<br><span class="lite">Lagret i journalen.</span>` : ""}
          </div>`;
      }
      try { if (typeof window.vetVisBehandlingLagret === "function") window.vetVisBehandlingLagret(behandling, journalId); } catch(e) {}
      vetMelding("journalMelding", "Behandling lagret automatisk.");
    } catch (e) {
      tegnJournalBehandlingListe();
      vetMelding("journalMelding", "Behandling lagt til, men automatisk lagring feilet: " + (e?.message || e));
    }
  } else {
    tegnJournalBehandlingListe();
    oppdaterJournalSum();
    vetMelding("journalMelding", "Behandling lagt til. Velg dyreeier og dyr for automatisk lagring.");
  }
}

function fjernJournalBehandling(index) {
  vetJournalBehandlingerTemp.splice(index, 1);
  tegnJournalBehandlingListe();
  oppdaterJournalSum();
}

function nullstillJournalBehandlinger() {
  vetJournalBehandlingerTemp = [];
  vetSett("journalPrisValg", "");
  vetSett("journalBehandlingAntall", "1");
  tegnJournalBehandlingListe();
  oppdaterJournalSum();
}

function journalVarerSum() {
  return vetJournalVarerTemp.reduce((sum, v) => {
    return sum + (Number(v.antall || 0) * Number(v.pris || 0));
  }, 0);
}

function tegnJournalVareListe() {
  const liste = document.getElementById("journalVareListe");
  if (!liste) return;

  if (!vetJournalVarerTemp.length) {
    liste.innerHTML = "Ingen varer lagt til.";
    return;
  }

  liste.innerHTML = vetJournalVarerTemp.map((v, index) => {
    const sum = Number(v.antall || 0) * Number(v.pris || 0);
    return `
      <div class="listekort">
        <span>${String(v.varenavn || "").replaceAll("<", "&lt;")}<span><br>
        <span class="lite">${formaterKr(v.antall)} x ${formaterKr(v.pris)} kr = ${formaterKr(sum)} kr eks. mva${v.bil_id ? " | Fra bil: " + bilNavn(v.bil_id) : ""}</span><br>
        <button type="button" class="danger" onclick="fjernJournalVare(${index})">Fjern</button>
      </div>
    `;
  }).join("");
}

function leggTilJournalVare() {
  vetMelding("journalMelding", "");

  const varenavn = vetTekst("journalVareNavn");
  const antall = vetTall("journalVareAntall");
  const pris = vetTall("journalVarePris");

  if (!varenavn) {
    vetMelding("journalMelding", "Skriv varenavn/medisin før du legger til vare.");
    return;
  }

  if (antall <= 0 || !Number.isInteger(antall)) {
    vetMelding("journalMelding", "Antall må være et heltall større enn 0.");
    return;
  }

  if (pris < 0) {
    vetMelding("journalMelding", "Pris kan ikke være negativ.");
    return;
  }

  vetJournalVarerTemp.push({
    varenavn,
    antall,
    pris
  });

  vetSett("journalVareNavn", "");
  vetSett("journalVareAntall", "1");
  vetSett("journalVarePris", "");

  tegnJournalBehandlingListe();
  tegnJournalVareListe();
  oppdaterJournalSum();
}

function fjernJournalVare(index) {
  vetJournalVarerTemp.splice(index, 1);
  tegnJournalBehandlingListe();
  tegnJournalVareListe();
  oppdaterJournalSum();
}

function nullstillJournalVarer() {
  vetJournalVarerTemp = [];
  vetSett("journalVareNavn", "");
  vetSett("journalVareAntall", "1");
  vetSett("journalVarePris", "");
  tegnJournalBehandlingListe();
  tegnJournalVareListe();
  oppdaterJournalSum();
}

async function lagreJournalVarer(journalId) {
  if (!journalId || !vetJournalVarerTemp.length) return true;

  const rader = vetJournalVarerTemp.map(v => ({
    journal_id: journalId,
    vare_id: v.vare_id || null,
    bil_id: v.bil_id || null,
    varenavn: v.varenavn,
    antall: Number(v.antall || 0),
    pris: Number(v.pris || 0)
  }));

  const { error } = await supabaseClient
    .from("vet_journal_varer")
    .insert(rader);

  if (error) {
    vetMelding("journalMelding", "Journal lagret, men varer kunne ikke lagres: " + error.message);
    return false;
  }

  const lagerOk = await trekkBilLagerEtterJournal();
  if (lagerOk) await lastVetLagerAlt();
  return lagerOk;
}


async function lagrePris() {
  vetMelding("prisMelding", "");
  const rad = {
    navn: vetTekst("prisNavn"),
    type: vetTekst("prisType") || "fastpris",
    pris: vetTall("prisBelop"),
    beskrivelse: vetTekst("prisBeskrivelse") || null,
    aktiv: true
  };
  if (!rad.navn) { vetMelding("prisMelding", "Skriv navn på prisen."); return; }
  if (rad.pris < 0) { vetMelding("prisMelding", "Pris kan ikke være negativ."); return; }
  const id = vetTekst("prisId");
  const query = id ? supabaseClient.from("vet_priser").update(rad).eq("id", id) : supabaseClient.from("vet_priser").insert(rad);
  const { error } = await query;
  if (error) { vetMelding("prisMelding", "Feil ved lagring av pris: " + error.message); return; }
  nullstillPris();
  vetMelding("prisMelding", "Pris lagret.");
  await lastPriser();
}

function nullstillPris() {
  ["prisId","prisNavn","prisBelop","prisBeskrivelse"].forEach(id => vetSett(id,""));
  vetSett("prisType", "fastpris");
}

function tegnPriser() {
  const liste = document.getElementById("prisListe");
  if (!liste) return;

  if (!vetPriser.length) {
    liste.innerHTML = '<p class="lite">Ingen priser registrert ennå.</p>';
    return;
  }

  const esc = txt => String(txt || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

  liste.innerHTML = `
    <div class="vet-pris-linjeliste" style="display:grid;gap:1px;margin-top:8px;font-size:14px;font-weight:400;">
      ${vetPriser.map(p => `
        <button
          type="button"
          class="vet-pris-linje"
          onclick="redigerPris('${esc(p.id)}')"
          title="Klikk for detaljer/redigering"
          style="
            width:100%;
            display:grid;
            grid-template-columns:minmax(220px,2fr) minmax(100px,.8fr) minmax(150px,1fr) minmax(160px,1.2fr);
            gap:10px;
            align-items:center;
            text-align:left;
            padding:3px 8px;
            border:1px solid rgba(255,255,255,.08);
            border-radius:0;
            background:rgba(255,255,255,.02);
            color:inherit;
            cursor:pointer;
            font-family:inherit;
            font-size:14px !important;
            font-weight:400 !important;
            line-height:1.15;
            margin:0;
          "
        >
          <span class="lite" style="font-size:14px !important;font-weight:400 !important;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.navn)}</span>
          <span class="lite" style="font-size:14px !important;font-weight:400 !important;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.type || "fastpris")}</span>
          <span class="lite" style="font-size:14px !important;font-weight:400 !important;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${formaterKr(p.pris)} kr eks. mva</span>
          <span class="lite" style="font-size:14px !important;font-weight:400 !important;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.beskrivelse || "")}</span>
        </button>
      `).join("")}
    </div>
  `;
}

function redigerPris(id) {
  const p = vetPriser.find(x => String(x.id) === String(id));
  if (!p) return;
  vetSett("prisId", p.id);
  vetSett("prisNavn", p.navn);
  vetSett("prisType", p.type || "fastpris");
  vetSett("prisBelop", p.pris);
  vetSett("prisBeskrivelse", p.beskrivelse);
  visVetSide("prisSide");
}

function erPrisEnBehandling(pris) {
  const type = String(pris?.type || "fastpris").toLowerCase().trim();
  const navn = String(pris?.navn || "").toLowerCase().trim();

  // Varer/medisiner skal legges inn fra bil-lager eller manuell varelinje,
  // og kjøring skal ligge i eget km-felt. De skal ikke blandes inn i behandlinger.
  const ikkeBehandlingTyper = ["vare", "varer", "medisin", "medisiner", "kmpris", "km", "kjoring", "kjøring"];
  if (ikkeBehandlingTyper.includes(type)) return false;

  if (navn.includes("kjøring") || navn.includes("kjoring") || navn.includes("km")) return false;

  return true;
}

function fyllPrisValg() {
  const valg = document.getElementById("journalPrisValg");
  if (!valg) return;

  const behandlinger = vetPriser
    .filter(p => p.aktiv !== false)
    .filter(erPrisEnBehandling);

  if (!behandlinger.length) {
    valg.innerHTML = '<option value="">Ingen behandlinger funnet</option>';
    return;
  }

  valg.innerHTML = '<option value="">Velg behandling</option>' + behandlinger
    .map(p => `<option value="${p.id}">${p.navn || ""} - ${formaterKr(p.pris)} kr</option>`)
    .join("");
}




/* ===== KLINIKK: lagre/rediger + Vipps nr og Vipps til ===== */
(function () {
  function esc(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function lagreVippsLokalt(klinikkId) {
    if (!klinikkId) return;
    const nr = vetTekst("klinikkVippsNr");
    const til = vetTekst("klinikkVippsTil");
    localStorage.setItem("vetVipps_" + klinikkId + "_nr", nr || "");
    localStorage.setItem("vetVipps_" + klinikkId + "_til", til || "");
  }

  function hentVippsLokalt(klinikkId, felt) {
    if (!klinikkId) return "";
    return localStorage.getItem("vetVipps_" + klinikkId + "_" + felt) || "";
  }

  window.lagreKlinikk = async function lagreKlinikk() {
    vetMelding("klinikkMelding", "");

    if (!erKlinikkAdmin() || erVetVisningVanlig()) {
      vetMelding("klinikkMelding", "Du har ikke tilgang til å lagre klinikkoppsett.");
      return;
    }

    const navn = vetTekst("klinikkNavn");
    if (!navn) {
      vetMelding("klinikkMelding", "Skriv klinikknavn før du lagrer.");
      return;
    }

    const id = vetTekst("klinikkId");
    const baseRad = {
      navn,
      konsern_navn: vetTekst("konsernNavn") || null,
      telefon: vetTekst("klinikkTelefon") || null,
      epost: vetTekst("klinikkEpost") || null,
      adresse: vetTekst("klinikkAdresse") || null,
      km_pris: vetTall("klinikkKmPris") || 5.30
    };

    const vippsRad = {
      ...baseRad,
      vipps_nr: vetTekst("klinikkVippsNr") || null,
      vipps_til: vetTekst("klinikkVippsTil") || null
    };

    async function lagreMed(rad) {
      if (id) {
        return await supabaseClient
          .from("vet_klinikker")
          .update(rad)
          .eq("id", id)
          .select("*")
          .single();
      }
      return await supabaseClient
        .from("vet_klinikker")
        .insert(rad)
        .select("*")
        .single();
    }

    let res = await lagreMed(vippsRad);
    if (res.error && String(res.error.message || "").toLowerCase().includes("vipps")) {
      console.warn("Vipps-kolonner mangler i vet_klinikker. Lagrer klinikk uten kolonnene og Vipps lokalt.", res.error.message);
      res = await lagreMed(baseRad);
    }

    if (res.error) {
      vetMelding("klinikkMelding", "Feil ved lagring av klinikk: " + res.error.message);
      return;
    }

    let lagret = res.data;

    if (lagret?.id) {
      vetSett("klinikkId", lagret.id);
      lagreVippsLokalt(lagret.id);

      const logoUrl = await lastOppKlinikkLogo(lagret.id);
      if (logoUrl) {
        const { data: medLogo, error: logoError } = await supabaseClient
          .from("vet_klinikker")
          .update({ logo_url: logoUrl })
          .eq("id", lagret.id)
          .select("*")
          .single();
        if (!logoError && medLogo) lagret = medLogo;
      }

      vetAktivKlinikkId = lagret.id;
      vetAktivKlinikk = {
        ...lagret,
        vipps_nr: vetTekst("klinikkVippsNr") || lagret.vipps_nr || hentVippsLokalt(lagret.id, "nr"),
        vipps_til: vetTekst("klinikkVippsTil") || lagret.vipps_til || hentVippsLokalt(lagret.id, "til") || lagret.navn
      };
    }

    vetMelding("klinikkMelding", "Klinikk lagret.");
    await lastKlinikker();
    fyllKlinikkSkjemaMedAktivKlinikk();
    if (typeof window.vetVippsOppdater === "function") window.vetVippsOppdater();
  };

  window.redigerKlinikk = function redigerKlinikk(id) {
    const k = (vetKlinikker || []).find(x => String(x.id) === String(id));
    if (!k) return;
    vetAktivKlinikkId = k.id;
    vetAktivKlinikk = k;
    vetSett("klinikkId", k.id);
    vetSett("klinikkNavn", k.navn || "");
    vetSett("konsernNavn", k.konsern_navn || "");
    vetSett("klinikkTelefon", k.telefon || "");
    vetSett("klinikkEpost", k.epost || "");
    vetSett("klinikkAdresse", k.adresse || "");
    vetSett("klinikkKmPris", k.km_pris || "5.30");
    vetSett("klinikkVippsNr", k.vipps_nr || hentVippsLokalt(k.id, "nr") || "");
    vetSett("klinikkVippsTil", k.vipps_til || hentVippsLokalt(k.id, "til") || k.navn || "");
    visKlinikkLogoPreview(k.logo_url || "");
    if (typeof window.vetVippsOppdater === "function") window.vetVippsOppdater();
    visVetSide("klinikkSide");
  };

  window.tegnKlinikker = function tegnKlinikker() {
    const liste = document.getElementById("klinikkListe");
    if (!liste) return;
    if (!vetKlinikker || !vetKlinikker.length) {
      liste.innerHTML = '<p class="lite">Ingen klinikker registrert ennå.</p>';
      return;
    }
    liste.innerHTML = vetKlinikker.map(k => {
      const nr = k.vipps_nr || hentVippsLokalt(k.id, "nr") || "";
      const til = k.vipps_til || hentVippsLokalt(k.id, "til") || k.navn || "";
      return '<div class="listekort">' +
        '<strong>' + esc(k.navn || "Klinikk") + '</strong><br>' +
        '<span class="lite">' + esc(k.telefon || "") + (k.epost ? ' · ' + esc(k.epost) : '') + '</span><br>' +
        '<span class="lite">Vipps nr: ' + esc(nr || "ikke satt") + ' · Vipps til: ' + esc(til || "ikke satt") + '</span><br>' +
        '<button type="button" class="secondary" onclick="redigerKlinikk(\'' + esc(k.id) + '\')">Rediger klinikk</button>' +
        '</div>';
    }).join("");
  };

  function kobleKlinikkKnapper() {
    const lagre = document.getElementById("lagreKlinikkKnapp");
    if (lagre && !lagre.__lagreKlinikkKoblet) {
      lagre.__lagreKlinikkKoblet = true;
      lagre.addEventListener("click", function (e) {
        e.preventDefault();
        window.lagreKlinikk();
      });
    }
    const logo = document.getElementById("klinikkLogoFil");
    if (logo && !logo.__previewKoblet) {
      logo.__previewKoblet = true;
      logo.addEventListener("change", forhåndsvisKlinikkLogo);
    }
  }

  document.addEventListener("DOMContentLoaded", kobleKlinikkKnapper);
  window.addEventListener("load", kobleKlinikkKnapper);
  setTimeout(kobleKlinikkKnapper, 300);
})();

/* === SYSADM / UNDERKLINIKK FIX 2026-07-07 ===
   - Greknuts/systemadmin skal alltid se alle klinikker.
   - Klinikkadmin kan opprette underklinikk fra Klinikk og brukere.
   - Ny underklinikk får aktiv klinikk som overordnet der databasen har slik kolonne.
   - Etter lagring kan lokal admin opprettes på valgt underklinikk. */
(function () {
  function erSys() {
    try { return window.vetErSystemAdmin === true || vetErSystemAdmin === true; } catch(e) { return false; }
  }
  function erAdm() {
    try { return typeof erKlinikkAdmin === "function" && erKlinikkAdmin() && !(typeof erVetVisningVanlig === "function" && erVetVisningVanlig()); } catch(e) { return false; }
  }
  function esc(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }
  function aktivId() {
    try { return vetAktivKlinikkId || window.vetAktivKlinikkId || ""; } catch(e) { return ""; }
  }
  function settAktivKlinikk(k) {
    if (!k) return;
    try { vetAktivKlinikkId = k.id || vetAktivKlinikkId; vetAktivKlinikk = k; } catch(e) {}
    try { window.vetAktivKlinikkId = k.id || window.vetAktivKlinikkId; window.vetAktivKlinikk = k; } catch(e) {}
  }

  window.nyUnderklinikk = function nyUnderklinikk() {
    if (!erAdm()) {
      vetMelding("klinikkMelding", "Kun systemadmin/klinikkadmin kan opprette underklinikk.");
      return;
    }
    const overordnet = aktivId();
    try { window.vetOppretterUnderklinikk = !erSys() && !!overordnet; } catch(e) {}
    vetSett("klinikkId", "");
    vetSett("klinikkNavn", "");
    vetSett("konsernNavn", (vetAktivKlinikk && (vetAktivKlinikk.konsern_navn || vetAktivKlinikk.navn)) || "");
    vetSett("klinikkTelefon", "");
    vetSett("klinikkEpost", "");
    vetSett("klinikkAdresse", "");
    vetSett("klinikkKmPris", (vetAktivKlinikk && vetAktivKlinikk.km_pris) || "5.30");
    vetSett("klinikkVippsNr", "");
    vetSett("klinikkVippsTil", "");
    if (typeof visKlinikkLogoPreview === "function") visKlinikkLogoPreview("");
    vetMelding("klinikkMelding", overordnet ? "Ny underklinikk: fyll ut og trykk Lagre klinikk. Opprett deretter lokal admin under Brukere." : "Ny klinikk: fyll ut og trykk Lagre klinikk.");
    if (typeof tegnKlinikkBrukere === "function") tegnKlinikkBrukere([]);
  };

  const originalLastKlinikker = typeof lastKlinikker === "function" ? lastKlinikker : null;
  lastKlinikker = window.lastKlinikker = async function lastKlinikkerSysUnderFix() {
    let query = supabaseClient.from("vet_klinikker").select("*").order("navn", { ascending: true });
    if (!erSys() && !erAdm()) query = filtrerKlinikkQuery(query, "id");
    const { data, error } = await query;
    if (error) {
      if (originalLastKlinikker) return originalLastKlinikker();
      vetMelding("klinikkMelding", "Feil ved henting av klinikker: " + error.message);
      return;
    }
    const egen = aktivId();
    vetKlinikker = (data || []).filter(k => {
      if (erSys()) return true;
      if (!erAdm()) return String(k.id) === String(egen);
      return String(k.id) === String(egen) ||
        String(k.parent_klinikk_id || "") === String(egen) ||
        String(k.overordnet_klinikk_id || "") === String(egen) ||
        String(k.hovedklinikk_id || "") === String(egen);
    });
    if (typeof tegnKlinikker === "function") tegnKlinikker();
  };

  const originalLagreKlinikk = window.lagreKlinikk;
  window.lagreKlinikk = async function lagreKlinikkMedUnderklinikk() {
    vetMelding("klinikkMelding", "");
    if (!erAdm()) {
      vetMelding("klinikkMelding", "Du har ikke tilgang til å lagre klinikkoppsett.");
      return;
    }
    const navn = vetTekst("klinikkNavn");
    if (!navn) {
      vetMelding("klinikkMelding", "Skriv klinikknavn før du lagrer.");
      return;
    }

    const id = vetTekst("klinikkId");
    const parentId = (!id && !erSys() && aktivId()) ? aktivId() : null;
    const baseRad = {
      navn,
      konsern_navn: vetTekst("konsernNavn") || null,
      telefon: vetTekst("klinikkTelefon") || null,
      epost: vetTekst("klinikkEpost") || null,
      adresse: vetTekst("klinikkAdresse") || null,
      km_pris: (typeof vetTall === "function" ? vetTall("klinikkKmPris") : Number(vetTekst("klinikkKmPris"))) || 5.30
    };
    const vippsFelter = {
      vipps_nr: vetTekst("klinikkVippsNr") || null,
      vipps_til: vetTekst("klinikkVippsTil") || null
    };
    const parentFelter = parentId ? {
      parent_klinikk_id: parentId,
      overordnet_klinikk_id: parentId,
      hovedklinikk_id: parentId
    } : {};

    async function lagreMed(rad) {
      if (id) {
        return await supabaseClient.from("vet_klinikker").update(rad).eq("id", id).select("*").single();
      }
      return await supabaseClient.from("vet_klinikker").insert(rad).select("*").single();
    }

    let forsok = [ { ...baseRad, ...vippsFelter, ...parentFelter } ];
    if (parentId) forsok.push({ ...baseRad, ...vippsFelter, parent_klinikk_id: parentId });
    if (parentId) forsok.push({ ...baseRad, ...vippsFelter });
    forsok.push({ ...baseRad });

    let res = null;
    for (const rad of forsok) {
      res = await lagreMed(rad);
      if (!res.error) break;
      const msg = String(res.error.message || "").toLowerCase();
      if (!(msg.includes("column") || msg.includes("schema") || msg.includes("vipps") || msg.includes("overordnet") || msg.includes("parent") || msg.includes("hovedklinikk"))) break;
    }
    if (res && res.error) {
      vetMelding("klinikkMelding", "Feil ved lagring av klinikk: " + res.error.message);
      return;
    }

    let lagret = res && res.data;
    if (lagret && lagret.id) {
      vetSett("klinikkId", lagret.id);
      settAktivKlinikk(lagret);
      try {
        if (typeof lastOppKlinikkLogo === "function") {
          const logoUrl = await lastOppKlinikkLogo(lagret.id);
          if (logoUrl) {
            const logoRes = await supabaseClient.from("vet_klinikker").update({ logo_url: logoUrl }).eq("id", lagret.id).select("*").single();
            if (!logoRes.error && logoRes.data) { lagret = logoRes.data; settAktivKlinikk(lagret); }
          }
        }
      } catch(e) { console.warn("Logo ble ikke lagret:", e); }
    }
    try { window.vetOppretterUnderklinikk = false; } catch(e) {}
    vetMelding("klinikkMelding", parentId ? "Underklinikk lagret. Opprett lokal admin under Brukere på klinikk." : "Klinikk lagret.");
    await lastKlinikker();
    if (typeof fyllKlinikkSkjemaMedAktivKlinikk === "function") fyllKlinikkSkjemaMedAktivKlinikk();
    if (typeof lastKlinikkBrukere === "function") await lastKlinikkBrukere();
  };

  const originalTegnKlinikker = typeof tegnKlinikker === "function" ? tegnKlinikker : null;
  tegnKlinikker = window.tegnKlinikker = function tegnKlinikkerUnderFix() {
    const liste = document.getElementById("klinikkListe");
    if (!liste) return;
    if (!vetKlinikker || !vetKlinikker.length) {
      liste.innerHTML = '<p class="lite">Ingen klinikker registrert ennå.</p>';
      return;
    }
    liste.innerHTML = vetKlinikker.map(k => {
      const erUnder = k.parent_klinikk_id || k.overordnet_klinikk_id || k.hovedklinikk_id;
      return '<button type="button" class="listekort vet-klinikk-kort" onclick="redigerKlinikk(\'' + esc(k.id) + '\')" style="width:100%;display:block;text-align:left;cursor:pointer;margin-bottom:10px;">' +
        '<strong>' + esc(k.navn || 'Klinikk') + '</strong>' + (erUnder ? ' <span class="lite">underklinikk</span>' : '') + '<br>' +
        '<span class="lite">' + esc(k.telefon || '') + (k.epost ? ' · ' + esc(k.epost) : '') + '</span><br>' +
        '<span class="lite">Klikk for klinikkoppsett og lokale adminer</span>' +
        '</button>';
    }).join('');
  };

  function monterUnderklinikkKnapp() {
    const lagre = document.getElementById("lagreKlinikkKnapp");
    if (!lagre || document.getElementById("nyUnderklinikkKnapp")) return;
    const btn = document.createElement("button");
    btn.id = "nyUnderklinikkKnapp";
    btn.type = "button";
    btn.className = "secondary";
    btn.style.marginRight = "8px";
    btn.textContent = "Ny underklinikk";
    btn.addEventListener("click", function (e) { e.preventDefault(); window.nyUnderklinikk(); });
    lagre.parentNode.insertBefore(btn, lagre);
  }
  document.addEventListener("DOMContentLoaded", monterUnderklinikkKnapp);
  window.addEventListener("load", monterUnderklinikkKnapp);
  setTimeout(monterUnderklinikkKnapp, 300);
})();
