/* Backup, restore, CSV-import, klinikkbrukere og init
   Utskilt fra vet-app.js 2026-06-11. Lastes i samme rekkefølge som originalfilen. */

function vetBackupMelding(tekst, erFeil = false) {
  const el = document.getElementById("backupMelding");
  if (!el) return;
  el.textContent = tekst || "";
  el.style.color = erFeil ? "#b42318" : "#116329";
}

function vetLastNedFil() {
  // Deaktivert med vilje: backup skal ikke lastes ned lokalt fra nettleseren.
  // Backup lagres kun i Supabase Storage via Edge Function auto-vet-backup.
  console.warn("Lokal nedlasting av backup er deaktivert. Backup lagres i Supabase Storage.");
}


async function vetHentTabell(tabell) {
  const { data, error } = await supabaseClient
    .from(tabell)
    .select("*");

  if (error) {
    console.warn("Kunne ikke hente tabell", tabell, error.message);
    return { data: [], error: error.message };
  }

  return { data: data || [], error: null };
}

function vetBackupErSystemadmin() {
  try { if (window.vetErSystemAdmin === true || vetErSystemAdmin === true) return true; } catch(e) {}
  const r = String((window.vetKlinikkRolle || (typeof vetKlinikkRolle !== "undefined" ? vetKlinikkRolle : "")) || "").toLowerCase().replace(/[\s_\-]+/g, "").trim();
  return r === "systemadmin" || r === "systemadministrator";
}

function vetBackupErKjedeadmin() {
  try { if (typeof window.vetErKjedeAdmin === "function" && window.vetErKjedeAdmin()) return true; } catch(e) {}
  const r = String((window.vetKlinikkRolle || (typeof vetKlinikkRolle !== "undefined" ? vetKlinikkRolle : "")) || "").toLowerCase().replace(/[\s_\-]+/g, "").trim();
  return ["kjedeadmin", "kjedeadministrator", "konsernadmin", "konsernadministrator", "chainadmin"].includes(r);
}

function vetBackupScopeValg() {
  const scopeEl = document.getElementById("vetBackupScope");
  if (!scopeEl) return vetBackupErSystemadmin() ? "all" : (vetBackupErKjedeadmin() ? "chain" : "clinic");
  return String(scopeEl.value || "clinic").toLowerCase();
}

function vetSettBackupProgress(prosent, tekst) {
  const wrap = document.getElementById("vetBackupProgressWrap");
  const bar = document.getElementById("vetBackupProgressBar");
  const txt = document.getElementById("vetBackupProgressText");
  if (wrap) wrap.classList.remove("skjult");
  if (bar) bar.style.width = Math.max(0, Math.min(100, prosent || 0)) + "%";
  if (txt) txt.textContent = tekst || "";
}

function vetHentBackupHistorikk() {
  try { return JSON.parse(localStorage.getItem("vetBackupHistorikk") || "[]") || []; } catch(e) { return []; }
}


function vetBackupEscape(v) {
  const escFn = (typeof vetEsc === "function") ? vetEsc : (x) => String(x ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
  return escFn(v);
}

function vetBackupDatoFraPath(path) {
  const navn = String(path || "");
  const m = navn.match(/vet-backup-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
  if (!m) return "";
  return `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}:${m[6]}`;
}

let vetValgtBackupPath = "";
let vetSupabaseBackupHistorikk = [];
let vetValgtBackupKlinikker = [];

async function vetKallBackupFunction(body) {
  const { data, error } = await supabaseClient.functions.invoke("auto-vet-backup", { body });
  if (error) throw new Error(error.message || "Edge Function feilet.");
  if (!data || data.ok === false) throw new Error(data?.error || "Backup-funksjonen feilet.");
  return data;
}

function vetTegnRestoreKlinikkValg(klinikker, backupScope) {
  const wrap = document.getElementById("vetRestoreKlinikkWrap");
  const sel = document.getElementById("vetRestoreKlinikkId");
  const knapp = document.getElementById("vetRestoreKnapp");
  vetValgtBackupKlinikker = Array.isArray(klinikker) ? klinikker : [];
  if (!wrap || !sel) return;

  if (!vetValgtBackupPath) {
    wrap.classList.add("skjult");
    sel.innerHTML = '<option value="">Ingen backup valgt</option>';
    if (knapp) knapp.disabled = true;
    return;
  }

  if (!vetValgtBackupKlinikker.length) {
    wrap.classList.remove("skjult");
    sel.innerHTML = '<option value="">Fant ingen klinikker i valgt backup</option>';
    if (knapp) knapp.disabled = false;
    return;
  }

  const opts = ['<option value="">Velg klinikk som skal gjenopprettes</option>'].concat(vetValgtBackupKlinikker.map(function(k) {
    const id = vetBackupEscape(k.id || "");
    const navn = vetBackupEscape(k.navn || k.name || k.id || "Ukjent klinikk");
    return '<option value="' + id + '">' + navn + ' (' + id + ')</option>';
  }));
  sel.innerHTML = opts.join("");

  // Hvis backupen bare inneholder én klinikk, velg den automatisk.
  if (vetValgtBackupKlinikker.length === 1 && vetValgtBackupKlinikker[0]?.id) {
    sel.value = String(vetValgtBackupKlinikker[0].id);
  }

  wrap.classList.remove("skjult");
  if (knapp) knapp.disabled = !sel.value;
}

function vetOppdaterRestoreKnappEtterKlinikkvalg() {
  const knapp = document.getElementById("vetRestoreKnapp");
  const sel = document.getElementById("vetRestoreKlinikkId");
  if (!knapp) return;
  if (!vetValgtBackupPath) { knapp.disabled = true; return; }
  if (vetValgtBackupKlinikker.length > 0 && sel && !String(sel.value || "").trim()) {
    knapp.disabled = true;
    return;
  }
  knapp.disabled = false;
}

async function vetVelgBackupFraListe(path) {
  vetValgtBackupPath = String(path || "");
  const info = document.getElementById("vetRestoreValgtInfo");
  const knapp = document.getElementById("vetRestoreKnapp");
  if (info) info.textContent = vetValgtBackupPath ? ("Valgt backup: " + vetValgtBackupPath + " - henter klinikker ...") : "Ingen backup valgt.";
  if (knapp) knapp.disabled = true;
  vetTegnRestoreKlinikkValg([]);

  if (vetValgtBackupPath) {
    try {
      // Hent alltid klinikkliste fra valgt backup. Ikke stol på lokal rollevariabel i GUI.
      // Edge Function kontrollerer rettighetene sikkert på serversiden.
      const data = await vetKallBackupFunction({ action: "inspect", path: vetValgtBackupPath, source: "manual-gui" });
      const klinikker = data.klinikker || [];
      vetTegnRestoreKlinikkValg(klinikker, data.scope || "");
      if (info) {
        if (klinikker.length) {
          info.textContent = "Valgt backup: " + vetValgtBackupPath + " - velg klinikk under før gjenoppretting.";
        } else {
          info.textContent = "Valgt backup: " + vetValgtBackupPath + " - fant ingen klinikkliste i backupen.";
        }
      }
      vetBackupMelding(klinikker.length ? "Backup valgt. Velg klinikk som skal gjenopprettes." : "Backup valgt, men klinikklisten var tom.", !klinikker.length);
    } catch (e) {
      vetValgtBackupKlinikker = [];
      if (info) info.textContent = "Valgt backup: " + vetValgtBackupPath + " - kunne ikke hente klinikkliste.";
      vetBackupMelding("Backup valgt, men kunne ikke hente klinikkliste: " + (e.message || e), true);
    }
  } else {
    vetBackupMelding("");
  }
  vetOppdaterRestoreKnappEtterKlinikkvalg();
  const restoreOverskrift = document.getElementById("vetRestoreValgtInfo");
  if (restoreOverskrift && typeof restoreOverskrift.scrollIntoView === "function") {
    restoreOverskrift.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function vetTegnSupabaseBackupHistorikk(liste) {
  const el = document.getElementById("vetBackupHistorikk");
  if (!el) return;
  vetSupabaseBackupHistorikk = Array.isArray(liste) ? liste : [];
  if (!vetSupabaseBackupHistorikk.length) {
    el.innerHTML = '<p class="lite">Ingen backup funnet i Supabase Storage for din rolle/klinikk ennå.</p>';
    return;
  }
  el.innerHTML = vetSupabaseBackupHistorikk.map((b) => {
    const path = String(b.path || "");
    const dato = vetBackupEscape(b.laget || vetBackupDatoFraPath(path) || b.updated_at || "");
    const scope = vetBackupEscape(b.scope || b.scopeTekst || "backup");
    const storrelse = b.size ? ` - ${Math.round(Number(b.size) / 1024)} KB` : "";
    return `<div class="listekort" style="display:flex; justify-content:space-between; gap:12px; align-items:center; flex-wrap:wrap;">
      <div><b>${dato}</b><br><span>${scope}</span><br><span class="lite">${vetBackupEscape(path)}${vetBackupEscape(storrelse)}</span></div>
      <button type="button" class="secondary" onclick="vetVelgBackupFraListe('${vetBackupEscape(path)}')">Velg for gjenoppretting</button>
    </div>`;
  }).join("");
}

async function vetLastBackupHistorikkFraSupabase() {
  vetBackupMelding("");
  const el = document.getElementById("vetBackupHistorikk");
  if (el) el.textContent = "Henter backup-liste fra Supabase ...";
  try {
    const scope = vetBackupScopeValg();
    const data = await vetKallBackupFunction({
      action: "list",
      scope,
      klinikk_id: scope === "all" ? null : vetAktivKlinikkId,
      kjede_id: scope === "chain" ? vetAktivKlinikkId : null,
      source: "manual-gui"
    });
    vetTegnSupabaseBackupHistorikk(data.backups || []);
  } catch (e) {
    if (el) el.innerHTML = '<p class="lite">Kunne ikke hente backup-liste fra Supabase.</p>';
    vetBackupMelding("Feil ved henting av backup-liste: " + (e.message || e), true);
  }
}

async function vetRestoreValgtBackup(event) {
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  vetBackupMelding("");
  if (!vetValgtBackupPath) {
    vetBackupMelding("Velg en backup fra listen først.", true);
    return false;
  }
  const restoreKlinikkId = String(document.getElementById("vetRestoreKlinikkId")?.value || "").trim();
  if (vetValgtBackupKlinikker.length > 0 && !restoreKlinikkId) {
    vetBackupMelding("Velg klinikk som skal gjenopprettes først.", true);
    return false;
  }
  const restoreTekst = restoreKlinikkId ? ("kun klinikk " + restoreKlinikkId) : "hele valgt backup";
  const sikker = confirm("Gjenopprette " + restoreTekst + " fra Supabase? Eksisterende rader med samme ID blir overskrevet.");
  if (!sikker) return false;
  const knapp = document.getElementById("vetRestoreKnapp");
  if (knapp) { knapp.disabled = true; knapp.textContent = "Gjenoppretter ..."; }
  try {
    const data = await vetKallBackupFunction({ action: "restore", path: vetValgtBackupPath, restore_klinikk_id: restoreKlinikkId || null, source: "manual-gui" });
    vetBackupMelding(`Gjenoppretting ferdig fra Supabase. ${data.rows || 0} rader lest inn${data.restore_klinikk_id ? " for valgt klinikk" : ""}.`);
    if (typeof lastVetData === "function") await lastVetData();
  } catch (e) {
    vetBackupMelding("Feil ved gjenoppretting: " + (e.message || e), true);
  } finally {
    if (knapp) { knapp.disabled = false; knapp.textContent = "Gjenopprett valgt backup"; }
  }
  return false;
}

function vetLagreBackupHistorikk(rad) {
  const liste = vetHentBackupHistorikk();
  liste.unshift(rad);
  localStorage.setItem("vetBackupHistorikk", JSON.stringify(liste.slice(0, 20)));
  vetTegnBackupHistorikk();
}

function vetTegnBackupHistorikk() {
  // Historikken skal nå vises fra Supabase Storage, ikke bare fra localStorage.
  if (typeof vetLastBackupHistorikkFraSupabase === "function") {
    vetLastBackupHistorikkFraSupabase().catch(function(e){ console.warn("Kunne ikke laste Supabase-backuphistorikk", e); });
    return;
  }
}


function vetOppdaterBackupGui() {
  const scopeEl = document.getElementById("vetBackupScope");
  const infoEl = document.getElementById("vetBackupRolleInfo");
  const isSys = vetBackupErSystemadmin();
  const isChain = vetBackupErKjedeadmin();

  if (scopeEl) {
    const allOpt = scopeEl.querySelector('option[value="all"]');
    const chainOpt = scopeEl.querySelector('option[value="chain"]');
    const clinicOpt = scopeEl.querySelector('option[value="clinic"]');
    if (allOpt) allOpt.disabled = !isSys;
    if (chainOpt) chainOpt.disabled = !(isSys || isChain);
    if (clinicOpt) clinicOpt.disabled = false;
    if (!isSys && !isChain) scopeEl.value = "clinic";
    else if (!isSys && scopeEl.value === "all") scopeEl.value = "chain";
  }

  if (infoEl) {
    if (isSys) {
      infoEl.textContent = "Du er SYSADM: du kan ta backup av alle klinikker, hele aktiv kjede eller aktiv/valgt klinikk.";
    } else if (isChain) {
      infoEl.textContent = "Du er kjedeadmin: du kan ta backup av hele kjeden eller en klinikk i kjeden.";
    } else if (typeof erKlinikkAdmin === "function" && erKlinikkAdmin()) {
      infoEl.textContent = "Du er klinikkadmin: du kan ta backup av egen klinikk: " + (vetAktivKlinikk?.navn || "aktiv klinikk") + ".";
    } else {
      infoEl.textContent = "Backup er bare tilgjengelig for SYSADM, kjedeadmin og klinikkadmin.";
    }
  }
  vetTegnBackupHistorikk();
}

async function vetLagBackup() {
  vetBackupMelding("");
  vetOppdaterBackupGui();

  if (typeof erKlinikkAdmin === "function" && !erKlinikkAdmin()) {
    vetBackupMelding("Backup er bare tilgjengelig for SYSADM, kjedeadmin og klinikkadmin.", true);
    return;
  }

  const scope = vetBackupScopeValg();
  const isSys = vetBackupErSystemadmin();
  const isChain = vetBackupErKjedeadmin();
  if (scope === "all" && !isSys) {
    vetBackupMelding("Bare SYSADM kan ta backup av alle klinikker.", true);
    return;
  }
  if (scope === "chain" && !(isSys || isChain)) {
    vetBackupMelding("Bare SYSADM og kjedeadmin kan ta backup av hele kjeden.", true);
    return;
  }
  if (scope !== "all" && !vetAktivKlinikkId) {
    vetBackupMelding("Fant ikke aktiv klinikk/kjede for backup.", true);
    return;
  }

  const knapp = document.getElementById("vetBackupKnapp");
  if (knapp) { knapp.disabled = true; knapp.textContent = "Kjører backup ..."; }
  vetSettBackupProgress(8, "Starter backup ...");

  try {
    vetSettBackupProgress(22, "Henter klinikker og brukere ...");
    const { data, error } = await supabaseClient.functions.invoke("auto-vet-backup", {
      body: {
        scope,
        klinikk_id: scope === "all" ? null : vetAktivKlinikkId,
        kjede_id: scope === "chain" ? vetAktivKlinikkId : null,
        source: "manual-gui"
      }
    });

    vetSettBackupProgress(72, "Pakker backupdata ...");
    if (error) throw new Error(error.message || "Edge Function feilet.");
    if (!data || data.ok === false) throw new Error(data?.error || "Backup feilet.");

    const backup = data.backup || data;

    // Backup skal lagres i Supabase Storage av Edge Function-en.
    // Vi laster ikke automatisk ned lokal kopi her, slik at Supabase er kilden til backup.
    if (!data.path) {
      throw new Error("Backup ble laget, men mangler Storage-path fra Supabase.");
    }

    vetSettBackupProgress(100, "Backup lagret i Supabase Storage.");
    const tabeller = backup?.tabeller ? Object.keys(backup.tabeller).filter(k => !k.endsWith("_error")).length : (data.table_count || 0);
    const scopeTekst = scope === "all" ? "alle klinikker" : (scope === "chain" ? "hele kjeden" : "egen/valgt klinikk");
    const storageTekst = ` Lagret i Supabase Storage: vet-backups/${data.path}.`;
    const klinikkAntall = Number(backup?.status?.clinic_count ?? data?.clinic_count ?? 0);
    const klinikkTekst = scope === "all" ? ` Klinikker funnet: ${klinikkAntall}.` : "";
    vetBackupMelding(`Backup ferdig. Omfang: ${scopeTekst}. Tabeller: ${tabeller}.${klinikkTekst}${storageTekst}`);

    const info = document.getElementById("vetSisteBackupInfo");
    if (info) info.textContent = `Siste backup: ${new Date().toLocaleString("nb-NO")} - ${scopeTekst}`;
    vetLagreBackupHistorikk({
      dato: new Date().toLocaleString("nb-NO"),
      scopeTekst,
      navn: vetAktivKlinikk?.navn || "Alle",
      path: data.path
    });
    if (typeof vetLastBackupHistorikkFraSupabase === "function") await vetLastBackupHistorikkFraSupabase();
  } catch (e) {
    vetSettBackupProgress(100, "Backup feilet.");
    vetBackupMelding("Feil ved backup: " + (e.message || e), true);
  } finally {
    if (knapp) { knapp.disabled = false; knapp.textContent = "Start backup"; }
  }
}

function vetLesFilSomTekst(fil) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(String(e.target.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Kunne ikke lese fil."));
    reader.readAsText(fil, "utf-8");
  });
}

function vetRensRadForRestore(tabell, rad) {
  const kopi = { ...rad };

  // created_at kan beholdes, men tomme verdier fjernes.
  Object.keys(kopi).forEach(k => {
    if (kopi[k] === "") delete kopi[k];
  });

  return kopi;
}

async function vetRestoreBackup() {
  vetBackupMelding("");

  const input = document.getElementById("vetRestoreFil");
  const fil = input?.files?.[0];

  if (!fil) {
    vetBackupMelding("Velg en backupfil først.", true);
    return;
  }

  let backup;
  try {
    backup = JSON.parse(await vetLesFilSomTekst(fil));
  } catch (e) {
    vetBackupMelding("Kunne ikke lese backupfil: " + (e.message || e), true);
    return;
  }

  if (!backup || backup.type !== "rett-i-lomma-veterinaer-backup" || !backup.tabeller) {
    vetBackupMelding("Dette ser ikke ut som en gyldig veterinær-backup.", true);
    return;
  }

  const rekkefolge = [
    "vet_klinikker",
    "vet_klinikk_brukere",
    "vet_dyreeiere",
    "vet_dyr",
    "vet_priser",
    "vet_journal",
    "vet_journal_varer",
    "vet_journal_bilder"
  ];

  let antall = 0;

  for (const tabell of rekkefolge) {
    const rader = backup.tabeller[tabell] || [];
    if (!rader.length) continue;

    const renset = rader.map(rad => vetRensRadForRestore(tabell, rad));

    const { error } = await supabaseClient
      .from(tabell)
      .upsert(renset, { onConflict: "id" });

    if (error) {
      vetBackupMelding(`Restore stoppet på ${tabell}: ${error.message}`, true);
      return;
    }

    antall += renset.length;
  }

  vetBackupMelding(`Restore ferdig. ${antall} rader lest inn.`);
  await lastVetData();
}

function vetParseCsvLinje(linje) {
  const resultat = [];
  let felt = "";
  let inneISitat = false;

  for (let i = 0; i < linje.length; i++) {
    const tegn = linje[i];
    const neste = linje[i + 1];

    if (tegn === '"' && inneISitat && neste === '"') {
      felt += '"';
      i++;
    } else if (tegn === '"') {
      inneISitat = !inneISitat;
    } else if (tegn === "," && !inneISitat) {
      resultat.push(felt.trim());
      felt = "";
    } else if (tegn === ";" && !inneISitat) {
      resultat.push(felt.trim());
      felt = "";
    } else {
      felt += tegn;
    }
  }

  resultat.push(felt.trim());
  return resultat;
}

function vetParseCsv(tekst) {
  const linjer = tekst
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  if (!linjer.length) return [];

  const headers = vetParseCsvLinje(linjer[0]).map(h => h.toLowerCase().trim());

  return linjer.slice(1).map(linje => {
    const verdier = vetParseCsvLinje(linje);
    const rad = {};
    headers.forEach((h, i) => {
      rad[h] = verdier[i] ?? "";
    });
    return rad;
  });
}

function vetNormaliserPrisType(type) {
  const t = String(type || "fastpris").trim().toLowerCase();

  if (["time", "timer", "timepris"].includes(t)) return "timepris";
  if (["km", "kjøring", "kjoring", "kmpris"].includes(t)) return "kmpris";
  if (["vare", "varer", "medisin", "medisiner"].includes(t)) return "vare";
  if (["annet"].includes(t)) return "annet";

  return "fastpris";
}

async function vetImporterPriserCsv() {
  console.log("Importerer veterinærpriser fra CSV");
  vetBackupMelding("");

  const input = document.getElementById("vetImportPriserFil");
  const fil = input?.files?.[0];

  if (!fil) {
    vetBackupMelding("Velg CSV-fil først.", true);
    return;
  }

  let rader;
  try {
    rader = vetParseCsv(await vetLesFilSomTekst(fil));
  } catch (e) {
    vetBackupMelding("Kunne ikke lese CSV: " + (e.message || e), true);
    return;
  }

  const importRader = rader
    .map(r => ({
      navn: String(r.navn || r.behandling || r.vare || r.varenavn || "").trim(),
      type: vetNormaliserPrisType(r.type || r.pristype),
      pris: Number(String(r.pris || r.belop || r.beløp || 0).replace(",", ".")) || 0,
      beskrivelse: String(r.beskrivelse || r.tekst || "").trim() || null,
      aktiv: true
    }))
    .filter(r => r.navn);

  if (!importRader.length) {
    vetBackupMelding("Fant ingen gyldige rader. CSV må ha minst navn og pris.", true);
    return;
  }

  const { error } = await supabaseClient
    .from("vet_priser")
    .insert(importRader);

  if (error) {
    vetBackupMelding("Feil ved import: " + error.message, true);
    return;
  }

  vetBackupMelding(`Import ferdig. ${importRader.length} behandlinger/varer lest inn.`);
  await lastPriser();
}


function vetTallFraCsv(verdi, standard = 0) {
  if (verdi === undefined || verdi === null || String(verdi).trim() === "") return standard;
  const n = Number(String(verdi).replace(" ", "").replace(",", "."));
  return Number.isFinite(n) ? n : standard;
}

async function vetImporterVarerCsv() {
  console.log("Importerer veterinærvarer fra CSV");
  vetBackupMelding("");

  const klinikkId = hentKlinikkIdForLager();
  if (!klinikkId) {
    vetBackupMelding("Velg/lagre klinikk før du importerer varer.", true);
    return;
  }

  const input = document.getElementById("vetImportVarerFil");
  const fil = input?.files?.[0];

  if (!fil) {
    vetBackupMelding("Velg CSV-fil med medisiner/varer først.", true);
    return;
  }

  let rader;
  try {
    rader = vetParseCsv(await vetLesFilSomTekst(fil));
  } catch (e) {
    vetBackupMelding("Kunne ikke lese CSV: " + (e.message || e), true);
    return;
  }

  const importRader = rader
    .map(r => ({
      navn: String(r.navn || r.vare || r.varenavn || r.medisin || "").trim(),
      kategori: String(r.kategori || r.type || "medisin").trim() || "medisin",
      enhet: String(r.enhet || "stk").trim() || "stk",
      utsalgspris: vetTallFraCsv(r.utsalgspris ?? r.pris ?? r.salgspris ?? r.belop ?? r.beløp, 0),
      minimum_antall: vetTallFraCsv(r.minimum_antall ?? r.minimum ?? r.min ?? r.varsling, 0),
      hovedlager_antall: vetTallFraCsv(r.hovedlager_antall ?? r.antall ?? r.lager ?? r.beholdning, 0)
    }))
    .filter(r => r.navn);

  if (!importRader.length) {
    vetBackupMelding("Fant ingen gyldige rader. CSV må ha minst kolonnen navn.", true);
    return;
  }

  let opprettet = 0;
  let oppdatert = 0;
  let lagerOppdatert = 0;

  try {
    await lastVetVarer();

    for (const rad of importRader) {
      const eksisterende = vetVarer.find(v =>
        String(v.klinikk_id || "") === String(klinikkId) &&
        String(v.navn || "").trim().toLowerCase() === rad.navn.toLowerCase()
      );

      const vareRad = {
        klinikk_id: klinikkId,
        navn: rad.navn,
        kategori: rad.kategori,
        enhet: rad.enhet,
        utsalgspris: rad.utsalgspris,
        minimum_antall: rad.minimum_antall,
        aktiv: true
      };

      let vareId = eksisterende?.id;

      if (vareId) {
        const { error } = await supabaseClient
          .from("vet_varer")
          .update(vareRad)
          .eq("id", vareId);
        if (error) throw error;
        oppdatert++;
      } else {
        const { data, error } = await supabaseClient
          .from("vet_varer")
          .insert(vareRad)
          .select("id")
          .single();
        if (error) throw error;
        vareId = data.id;
        opprettet++;
      }

      if (rad.hovedlager_antall > 0 && vareId) {
        await settLagerAntall("vet_lager", { klinikk_id: klinikkId, vare_id: vareId }, rad.hovedlager_antall);
        lagerOppdatert++;
      }
    }

    if (input) input.value = "";
    await lastVetLagerAlt();
    vetBackupMelding(`Vareimport ferdig. Opprettet: ${opprettet}. Oppdatert: ${oppdatert}. Hovedlager satt på ${lagerOppdatert} varer.`);
  } catch (e) {
    vetBackupMelding("Feil ved vareimport: " + (e.message || e), true);
  }
}



let vetKlinikkBrukere = [];

async function lastKlinikkBrukere() {
  if (!erKlinikkAdmin()) return;

  const klinikkId = vetTekst("klinikkId");
  if (!klinikkId) {
    tegnKlinikkBrukere([]);
    return;
  }

  const { data, error } = await supabaseClient
    .from("vet_klinikk_brukere")
    .select("*")
    .eq("klinikk_id", klinikkId)
    .order("epost", { ascending: true });

  if (error) {
    vetMelding("klinikkBrukerMelding", "Feil ved henting av brukere: " + error.message);
    return;
  }

  vetKlinikkBrukere = data || [];
  tegnKlinikkBrukere(vetKlinikkBrukere);
}

function tegnKlinikkBrukere(liste = []) {
  const el = document.getElementById("klinikkBrukerListe");
  if (!el) return;

  if (!erKlinikkAdmin()) {
    el.innerHTML = "";
    return;
  }

  if (!liste.length) {
    el.innerHTML = '<p class="lite">Ingen brukere koblet til valgt klinikk ennå.</p>';
    return;
  }

  el.innerHTML = liste.map(b => `
    <div class="listekort">
      <strong>${b.epost || ""}</strong><br>
      <span class="lite">Rolle: ${b.rolle || "veterinaer"}</span>
    </div>
  `).join("");
}

async function lagreKlinikkBruker() {
  vetMelding("klinikkBrukerMelding", "");

  if (!erKlinikkAdmin()) {
    vetMelding("klinikkBrukerMelding", "Kun admin kan koble brukere til klinikk.");
    return;
  }

  let klinikkId = vetTekst("klinikkId");
  if (!vetErSystemAdmin && vetAktivKlinikkId) klinikkId = vetAktivKlinikkId;
  const epost = vetTekst("klinikkBrukerEpost").toLowerCase();
  const rolle = vetTekst("klinikkBrukerRolle") || "veterinaer";

  if (!klinikkId) {
    vetMelding("klinikkBrukerMelding", "Velg/rediger klinikk først.");
    return;
  }

  if (!epost) {
    vetMelding("klinikkBrukerMelding", "Skriv e-post.");
    return;
  }

  const { error } = await supabaseClient
    .from("vet_klinikk_brukere")
    .upsert({
      epost,
      klinikk_id: klinikkId,
      rolle,
      aktiv: true
    }, { onConflict: "epost" });

  if (error) {
    vetMelding("klinikkBrukerMelding", "Feil ved lagring av bruker: " + error.message);
    return;
  }

  vetSett("klinikkBrukerEpost", "");
  vetSett("klinikkBrukerRolle", "veterinaer");
  vetMelding("klinikkBrukerMelding", "Bruker koblet til klinikk.");
  await lastKlinikkBrukere();
}

function oppdaterAdminBrukerSynlighet() {
  const el = document.getElementById("adminKlinikkBrukere");
  if (!el) return;
  el.style.display = erKlinikkAdmin() ? "" : "none";
  if (erKlinikkAdmin()) el.classList.remove("skjult");
  else el.classList.add("skjult");
}


async function hentKlinikkIdForNyBruker() {
  let klinikkId = vetTekst("klinikkId");

  if (!vetErSystemAdmin && vetAktivKlinikkId) {
    klinikkId = vetAktivKlinikkId;
  }

  if (!klinikkId && vetAktivKlinikkId) {
    klinikkId = vetAktivKlinikkId;
  }

  return klinikkId;
}

async function opprettKlinikkBruker() {
  vetMelding("klinikkBrukerMelding", "");

  if (!erKlinikkAdmin()) {
    vetMelding("klinikkBrukerMelding", "Kun klinikkadmin kan opprette brukere.");
    return;
  }

  const klinikkId = await hentKlinikkIdForNyBruker();
  const navn = vetTekst("nyBrukerNavn");
  const epost = vetTekst("nyBrukerEpost").toLowerCase();
  const passord = vetTekst("nyBrukerPassord");
  const rolle = vetTekst("nyBrukerRolle") || "veterinaer";

  if (!klinikkId) {
    vetMelding("klinikkBrukerMelding", "Velg/rediger klinikk først.");
    return;
  }

  if (!epost || !passord) {
    vetMelding("klinikkBrukerMelding", "Skriv e-post og passord.");
    return;
  }

  if (passord.length < 6) {
    vetMelding("klinikkBrukerMelding", "Passord må være minst 6 tegn.");
    return;
  }

  const { data: sessionData } = await supabaseClient.auth.getSession();
  const token = sessionData?.session?.access_token;

  if (!token) {
    vetMelding("klinikkBrukerMelding", "Du er ikke innlogget.");
    return;
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/opprett-vet-bruker`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({
      navn,
      epost,
      passord,
      rolle,
      klinikk_id: klinikkId
    })
  });

  const svar = await res.json().catch(() => ({}));

  if (!res.ok) {
    vetMelding("klinikkBrukerMelding", svar.error || "Kunne ikke opprette bruker.");
    return;
  }

  vetSett("nyBrukerNavn", "");
  vetSett("nyBrukerEpost", "");
  vetSett("nyBrukerPassord", "");
  vetSett("nyBrukerRolle", "veterinaer");

  vetMelding("klinikkBrukerMelding", "Bruker opprettet og koblet til klinikken.");
  await lastKlinikkBrukere();
}


/* Eksporter bare backup/import/brukerfunksjoner.
   Viktig: init, meny og oppstart styres kun av js/vet-app.js.
   Tidligere lå en kopi av DOMContentLoaded/kobleVet her, som ga dobbel oppstart, blinking
   og kunne sende brukeren til feil startside. */
try { window.vetOppdaterBackupGui = vetOppdaterBackupGui; } catch(e) {}
try { window.vetLagBackup = vetLagBackup; } catch(e) {}
try { window.vetLastBackupHistorikkFraSupabase = vetLastBackupHistorikkFraSupabase; } catch(e) {}
try { window.vetVelgBackupFraListe = vetVelgBackupFraListe; } catch(e) {}
try { window.vetRestoreValgtBackup = vetRestoreValgtBackup; } catch(e) {}
try { window.vetRestoreBackup = vetRestoreBackup; } catch(e) {}
try { window.vetRestoreBackupDirekte = vetRestoreBackupDirekte; } catch(e) {}
try { window.vetImporterPriserCsv = vetImporterPriserCsv; } catch(e) {}
try { window.vetImporterVarerCsv = vetImporterVarerCsv; } catch(e) {}
try { window.lastKlinikkBrukere = lastKlinikkBrukere; } catch(e) {}
try { window.tegnKlinikkBrukere = tegnKlinikkBrukere; } catch(e) {}
try { window.opprettKlinikkBruker = opprettKlinikkBruker; } catch(e) {}
try { window.lagreKlinikkBruker = lagreKlinikkBruker; } catch(e) {}
try { window.redigerKlinikkBruker = redigerKlinikkBruker; } catch(e) {}
try { window.deaktiverKlinikkBruker = deaktiverKlinikkBruker; } catch(e) {}

/* === LOKAL ADMIN / SYSADM SAFETY FIX 2026-07-07 === */
(function () {
  function erSys() { try { return window.vetErSystemAdmin === true || vetErSystemAdmin === true; } catch(e) { return false; } }
  function aktivKlinikk() { try { return vetTekst("klinikkId") || vetAktivKlinikkId || window.vetAktivKlinikkId || ""; } catch(e) { return ""; } }
  const originalOpprett = typeof opprettKlinikkBruker === "function" ? opprettKlinikkBruker : null;
  opprettKlinikkBruker = window.opprettKlinikkBruker = async function opprettKlinikkBrukerLokalAdminFix() {
    vetMelding("klinikkBrukerMelding", "");
    if (typeof erKlinikkAdmin === "function" && !erKlinikkAdmin()) {
      vetMelding("klinikkBrukerMelding", "Kun klinikkadmin/systemadmin kan opprette brukere.");
      return;
    }
    const klinikkId = aktivKlinikk();
    const navn = vetTekst("nyBrukerNavn");
    const epost = vetTekst("nyBrukerEpost").toLowerCase();
    const passord = vetTekst("nyBrukerPassord");
    let rolle = vetTekst("nyBrukerRolle") || "veterinaer";
    if (!erSys() && String(rolle).toLowerCase() === "systemadmin") rolle = "admin";
    if (!klinikkId) { vetMelding("klinikkBrukerMelding", "Velg/rediger klinikk først."); return; }
    if (!epost || !passord) { vetMelding("klinikkBrukerMelding", "Skriv e-post og passord."); return; }
    if (passord.length < 6) { vetMelding("klinikkBrukerMelding", "Passord må være minst 6 tegn."); return; }
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) { vetMelding("klinikkBrukerMelding", "Du er ikke innlogget."); return; }
    const res = await fetch(`${SUPABASE_URL}/functions/v1/opprett-vet-bruker`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({ navn, epost, passord, rolle, klinikk_id: klinikkId })
    });
    const svar = await res.json().catch(() => ({}));
    if (!res.ok) {
      vetMelding("klinikkBrukerMelding", svar.error || "Kunne ikke opprette bruker. Kontroller at edge function tillater klinikkadmin å opprette lokal admin.");
      return;
    }
    vetSett("nyBrukerNavn", ""); vetSett("nyBrukerEpost", ""); vetSett("nyBrukerPassord", ""); vetSett("nyBrukerRolle", "veterinaer");
    vetMelding("klinikkBrukerMelding", rolle === "admin" ? "Lokal admin opprettet og koblet til valgt klinikk." : "Bruker opprettet og koblet til valgt klinikk.");
    if (typeof lastKlinikkBrukere === "function") await lastKlinikkBrukere();
  };
})();

/* === SUPABASE BACKUP GUI INIT 2026-07-08 === */
(function(){
  function oppdaterHvisBackupSide(){
    try {
      const side = document.getElementById("backupSide");
      if (side && !side.classList.contains("skjult") && side.style.display !== "none") {
        if (typeof vetOppdaterBackupGui === "function") vetOppdaterBackupGui();
        if (typeof vetLastBackupHistorikkFraSupabase === "function") vetLastBackupHistorikkFraSupabase();
      }
    } catch(e) { console.warn("Kunne ikke oppdatere backup GUI", e); }
  }
  const gammelVis = window.visVetSide || (typeof visVetSide === "function" ? visVetSide : null);
  if (gammelVis && !gammelVis.__vetBackupSupabaseWrap) {
    const nyVis = function(id){
      const r = gammelVis.apply(this, arguments);
      if (String(id) === "backupSide") setTimeout(oppdaterHvisBackupSide, 50);
      return r;
    };
    nyVis.__vetBackupSupabaseWrap = true;
    window.visVetSide = nyVis;
    try { visVetSide = nyVis; } catch(e) {}
  }
  document.addEventListener("DOMContentLoaded", function(){ setTimeout(oppdaterHvisBackupSide, 300); });
})();
