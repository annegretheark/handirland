/* Kjerne, globale variabler, meny, tilgang og datalasting
   Utskilt fra vet-app.js 2026-06-11. Lastes i samme rekkefølge som originalfilen. */

console.log("vet-app.js er lastet");

let vetKlinikker = [];
let vetDyreeiere = [];
let vetDyr = [];
let vetJournal = [];
let vetPriser = [];
let vetVarer = [];
let vetBiler = [];
let vetHovedlager = [];
let vetBilLager = [];
let vetFakturaer = [];
let vetAktivKlinikkId = null;
let vetAktivKlinikk = null;
let vetInnloggetEpost = "";
let vetInnloggetAuthUserId = "";
let vetInnloggetKlinikkBrukerId = "";
let vetErSystemAdmin = false;
let vetKlinikkRolle = "";
let vetInnloggetBrukerNavn = "";
let vetVisSomVeterinaer = false;
let vetAdminCache = null;
const VET_BILDE_BUCKET = "vet-bilder";
const VET_LOGO_BUCKET = "vet-logoer";
let vetJournalVarerTemp = [];
let vetJournalBehandlingerTemp = [];
let vetAlleKlinikkBrukere = [];

// Eksponer delte datasett uten Function/eval. Dette er nødvendig når CSP blokkerer unsafe-eval.
window.vetDyreeiere = vetDyreeiere;
window.vetDyr = vetDyr;
window.vetJournal = vetJournal;

function vetEpostErFastSystemAdmin(epost) {
  // SIKKERHET: Ingen hardkodede e-poster skal gi systemadmin.
  // Systemadmin maa komme fra vet_klinikk_brukere.rolle og RLS i databasen.
  return false;
}

function vetNormaliserRolle(rolle) {
  return String(rolle || "")
    .toLowerCase()
    .replace(/[\s_\-]+/g, "")
    .trim();
}

function vetRolleErAdmin(rolle) {
  const r = vetNormaliserRolle(rolle);
  // Godta alle skrivemåter som har vært brukt i databasen/UI.
  // Dette hindrer at klinikkadministrator mister Admin-knappen.
  return r === "admin" ||
    r === "klinikkadmin" ||
    r === "klinikkadm" ||
    r === "klinikkadministrator" ||
    r === "clinicadmin" ||
    r === "systemadmin" ||
    r === "systemadministrator" ||
    (r.includes("admin") && r.includes("klinikk"));
}

function vetOppdaterGlobalAdminFlagg() {
  const admin = vetErSystemAdmin === true || vetRolleErAdmin(vetKlinikkRolle);
  vetAdminCache = admin;
  try {
    window.erAdmin = admin;
    if (typeof erAdmin !== "undefined") erAdmin = admin;
  } catch(e) {}
  return admin;
}

function vetTekst(id) {
  return String(document.getElementById(id)?.value || "").trim();
}

function vetSett(id, verdi) {
  const el = document.getElementById(id);
  if (el) el.value = verdi ?? "";
}

function vetMelding(id, tekst) {
  const el = document.getElementById(id);
  if (el) el.textContent = tekst || "";
}

function visVetSide(id) {
  // Vanlig veterinær skal kunne bruke lager/biler for å legge varer på egen bil.
  // Admin-sider som klinikk, prisliste, økonomi og backup skjules fortsatt.
  if (erVetVisningVanlig() && ["klinikkSide","prisSide","okonomiSide","backupSide","rettilommaProfilSide"].includes(id)) {
    id = "journalSide";
  }
  if (id === "backupSide" && (typeof erKlinikkAdmin === "function") && !erKlinikkAdmin()) {
    id = erVetVisningVanlig() ? "journalSide" : "klinikkSide";
  }

  document.querySelectorAll("#klinikkSide,#eierSide,#dyrSide,#prisSide,#lagerSide,#journalSide,#fakturaSide,#okonomiSide,#backupSide,#rettilommaProfilSide,#lagerLoggSide,#journalLoggSide,#vetJournalApningsloggSide").forEach(el => {
    el.classList.add("skjult");
    el.style.display = "none";
  });
  const side = document.getElementById(id);
  if (side) {
    side.classList.remove("skjult");
    side.style.display = "";
  }
  if (id === "eierSide") {
    fyllDyreeierVelgForDyr();
    fyllDyreeierDyrValg(vetTekst("dyreeierId"));
    tegnDyreeiere();
  }
  if (id === "dyrSide") {
    fyllDyreeierValg();
    fyllDyreeierVelgForDyr();
    tegnDyr();
  }
  if (id === "lagerSide") { oppdaterVetLagerTekster(); fyllLagerValg(); tegnAltLager(); oppdaterLagerSideRollevisning(); }
  if (id === "journalSide") { fyllJournalDyreeierValg(); fyllDyrValg(); fyllPrisValg(); fyllJournalBilValg(); fyllJournalBilVareValg(); settStandardKmPrisFraKlinikk(); oppdaterJournalSum(); }
  if (id === "fakturaSide") { fyllFakturaDyreeierValg(); settStandardFakturaDatoer(); fyllKreditnotaFakturaValg(); tegnFakturaGrunnlag(); }
  if (id === "okonomiSide") { tegnAdminOkonomiOversikt(); tegnAdminMvaOversikt(); }
  if (id === "backupSide" && typeof vetOppdaterBackupGui === "function") { vetOppdaterBackupGui(); }
  if (id === "rettilommaProfilSide" && typeof vetLastRettilommaFakturaprofil === "function") { vetLastRettilommaFakturaprofil(); }
  if (id === "klinikkSide") { oppdaterAdminKlinikkSynlighet(); fyllKlinikkSkjemaMedAktivKlinikk(); settKlinikkSkjemaLesemodusForVanligVet(); }
  if (id === "journalLoggSide" && typeof lastJournalLogg === "function") {
    lastJournalLogg();
  }
}




async function hentVetInnloggetEpost() {
  try {
    const { data } = await supabaseClient.auth.getUser();
    vetInnloggetEpost = String(data?.user?.email || "").toLowerCase();
    vetInnloggetAuthUserId = data?.user?.id || "";
    return vetInnloggetEpost;
  } catch (e) {
    console.warn("Kunne ikke hente innlogget bruker:", e);
    return "";
  }
}

async function lastVetKlinikkTilgang() {
  const epost = await hentVetInnloggetEpost();
  vetErSystemAdmin = false;

  if (!epost) {
    vetAktivKlinikkId = null;
    vetAktivKlinikk = null;
    vetKlinikkRolle = "";
    vetInnloggetBrukerNavn = "";
    vetInnloggetKlinikkBrukerId = "";
    vetAdminCache = false;
    vetEksponerRolleStatus();
    oppdaterAktivKlinikkInfo();
    return;
  }

  if (vetErSystemAdmin) {
    // Systemadmin skal fortsatt se alle klinikker, men må ha en aktiv klinikk_id
    // når det lagres bil/lager. Hent brukerens egen klinikkkobling hvis den finnes.
    try {
      const { data: sysListe, error: sysErr } = await supabaseClient
        .from("vet_klinikk_brukere")
        .select("id, klinikk_id, rolle, navn, epost, auth_user_id, vet_klinikker(*)")
        .eq("epost", epost)
        .eq("aktiv", true)
        .limit(20);

      const sysBruker = Array.isArray(sysListe)
        ? (
            // Greknuts skal ha SYSADM, men MiniVet skal vaere aktiv arbeidsklinikk
            // slik at brukere/pasienter for MiniVet ikke forsvinner fra klinikkbildet.
            sysListe.find(b => String(b?.vet_klinikker?.navn || "").toLowerCase().includes("minivet")) ||
            sysListe.find(b => vetNormaliserRolle(b.rolle) === "systemadmin" && b.klinikk_id) ||
            sysListe.find(b => vetRolleErAdmin(b.rolle) && b.klinikk_id) ||
            sysListe.find(b => b.klinikk_id) ||
            sysListe[0]
          )
        : null;

      if (!sysErr && sysBruker) {
        vetAktivKlinikkId = sysBruker.klinikk_id || null;
        vetAktivKlinikk = sysBruker.vet_klinikker || null;
        vetInnloggetKlinikkBrukerId = sysBruker.id || "";
        vetInnloggetBrukerNavn = String(sysBruker.navn || sysBruker.epost || epost || "Systemadmin").trim();
      } else {
        vetAktivKlinikkId = null;
        vetAktivKlinikk = null;
        vetInnloggetKlinikkBrukerId = "";
        vetInnloggetBrukerNavn = "Systemadmin";
      }
    } catch (e) {
      console.warn("Kunne ikke hente klinikkkobling for systemadmin:", e);
      vetAktivKlinikkId = null;
      vetAktivKlinikk = null;
      vetInnloggetKlinikkBrukerId = "";
      vetInnloggetBrukerNavn = "Systemadmin";
    }

    vetKlinikkRolle = "systemadmin";
    vetAdminCache = true;
    vetEksponerRolleStatus();
    oppdaterAktivKlinikkInfo();
    return;
  }

  const { data: tilgangListe, error } = await supabaseClient
    .from("vet_klinikk_brukere")
    .select("id, klinikk_id, rolle, navn, epost, auth_user_id, vet_klinikker(*)")
    .eq("epost", epost)
    .eq("aktiv", true)
    .limit(20);

  const data = Array.isArray(tilgangListe)
    ? (tilgangListe.find(b => vetNormaliserRolle(b.rolle) === "systemadmin") || tilgangListe.find(b => vetRolleErAdmin(b.rolle)) || tilgangListe[0])
    : null;

  if (error) {
    console.warn("Feil ved henting av klinikktilgang:", error.message);
    vetAktivKlinikkId = null;
    vetAktivKlinikk = null;
    vetKlinikkRolle = "";
    vetAdminCache = false;
    vetEksponerRolleStatus();
    oppdaterAktivKlinikkInfo("Fant ikke klinikktilgang for innlogget bruker.");
    return;
  }

  vetInnloggetKlinikkBrukerId = data?.id || "";
  vetAktivKlinikkId = data?.klinikk_id || null;
  vetAktivKlinikk = data?.vet_klinikker || null;
  vetKlinikkRolle = data?.rolle || "veterinaer";
  vetInnloggetBrukerNavn = String(data?.navn || data?.epost || epost || "").trim();

  const rolle = vetNormaliserRolle(vetKlinikkRolle);
  vetErSystemAdmin =
    vetErSystemAdmin ||
    rolle === "systemadmin";

  vetOppdaterGlobalAdminFlagg();

  vetEksponerRolleStatus();
  oppdaterAktivKlinikkInfo();
}

function erKlinikkAdmin() {
  return vetErSystemAdmin === true || vetRolleErAdmin(vetKlinikkRolle);
}

async function erVetAdmin() {
  if (vetAdminCache === null) await lastVetKlinikkTilgang();
  return vetAdminCache === true || vetErSystemAdmin === true;
}

function erVetAdminSync() {
  return erKlinikkAdmin();
}

function erVetVisningVanlig() {
  return !erKlinikkAdmin() || vetVisSomVeterinaer === true;
}


function vetRolleVisningsnavn() {
  if (vetErSystemAdmin) return "Systemadministrator";
  const rolle = vetNormaliserRolle(vetKlinikkRolle || "veterinaer");
  if (rolle === "admin" || rolle === "klinikkadmin" || rolle === "klinikkadm") return "Klinikkadministrator";
  return "Veterinær";
}

function vetEksponerRolleStatus() {
  const admin = vetOppdaterGlobalAdminFlagg();
  try {
    window.vetErSystemAdmin = vetErSystemAdmin;
    window.vetKlinikkRolle = vetKlinikkRolle;
    window.vetAktivKlinikkId = vetAktivKlinikkId;
    window.vetAktivKlinikk = vetAktivKlinikk;
    window.vetInnloggetEpost = vetInnloggetEpost;
    window.vetInnloggetAuthUserId = vetInnloggetAuthUserId;
    window.vetInnloggetKlinikkBrukerId = vetInnloggetKlinikkBrukerId;
    window.erAdmin = admin;
  } catch(e) {}
}

function oppdaterVetToppInfo() {
  const navnEl = document.getElementById("vetToppNavn");
  const rolleEl = document.getElementById("vetToppRolle");

  const navn = String(vetInnloggetBrukerNavn || vetInnloggetEpost || "Veterinær").trim();
  if (navnEl) navnEl.textContent = navn || "Veterinær";
  if (rolleEl) rolleEl.textContent = vetRolleVisningsnavn();
}

function vetSettToppInfoFallback() {
  // Hindrer at toppfeltet blir stående på "Laster rolle ..." hvis brukerdata
  // eller klinikkkobling ikke er ferdig satt når siden tegnes.
  const rolleEl = document.getElementById("vetToppRolle");
  if (rolleEl && String(rolleEl.textContent || "").toLowerCase().includes("laster")) {
    rolleEl.textContent = vetRolleVisningsnavn();
  }
  const navnEl = document.getElementById("vetToppNavn");
  if (navnEl && (!String(navnEl.textContent || "").trim() || String(navnEl.textContent || "").toLowerCase().includes("veterinær"))) {
    navnEl.textContent = String(vetInnloggetBrukerNavn || vetInnloggetEpost || "Veterinær").trim();
  }
}


function opprettVetPasientKnapper() {
  // Ryddet versjon: ingen ekstra hurtigknapper legges i toppmenyen.
  // Toppmenyen har allerede Pasienter / Journal / Bil og lager / Fyll bil / Lagerlogg.
  const wrap = document.getElementById("vetPasientHurtigKnapper");
  if (wrap) wrap.remove();
}



function visVetPasientKnapperAlltid() {
  const wrap = document.getElementById("vetPasientHurtigKnapper");
  if (!wrap) return;
  wrap.style.display = "flex";
  wrap.querySelectorAll("button").forEach(knapp => {
    knapp.style.display = "inline-block";
  });
}

function oppdaterVetMenySynlighet() {
  oppdaterVetToppInfo();

  const admin = erKlinikkAdmin();
  const vanlig = erVetVisningVanlig();

  const visInfo = document.getElementById("vetVisningInfo");
  if (visInfo) visInfo.style.display = "none";

  // Standard brukerknapper skal alltid være synlige for innlogget veterinær/admin.
  document.querySelectorAll(".vet-bruker-nav").forEach(el => {
    el.style.display = "inline-block";
  });

  // Admin og systemadmin skal se adminvalg. Vanlig veterinær skal ikke.
  document.querySelectorAll(".vet-admin-nav").forEach(el => {
    el.style.display = admin ? "inline-block" : "none";
    el.classList.toggle("skjult", !admin);
  });

  document.querySelectorAll(".vet-systemadmin-nav").forEach(el => {
    el.style.display = vetErSystemAdmin ? "inline-block" : "none";
    el.classList.toggle("skjult", !vetErSystemAdmin);
  });

  document.querySelectorAll(".vet-faktura-nav").forEach(el => {
    el.style.display = admin ? "inline-block" : "none";
    el.classList.toggle("skjult", !admin);
  });

  const sysadmKnapp = document.getElementById("vetSysadmKnapp");
  if (sysadmKnapp) {
    sysadmKnapp.style.display = vetErSystemAdmin ? "inline-block" : "none";
    sysadmKnapp.classList.toggle("skjult", !vetErSystemAdmin);
    sysadmKnapp.disabled = !vetErSystemAdmin;
    sysadmKnapp.textContent = "SYSADM";
  }

  const oppsettKnapp = document.getElementById("vetOppsettKnapp");
  if (oppsettKnapp) {
    oppsettKnapp.style.display = admin ? "inline-block" : "none";
    oppsettKnapp.classList.toggle("skjult", !admin);
    oppsettKnapp.disabled = !admin;
    oppsettKnapp.textContent = "ADM";
  }

  const visSomVetKnapp = document.getElementById("vetVisSomVeterinaerKnapp");
  if (visSomVetKnapp) {
    visSomVetKnapp.style.display = admin ? "inline-block" : "none";
    visSomVetKnapp.textContent = vetVisSomVeterinaer ? "Vis som admin" : "Vis som vanlig veterinær";
  }

  ["vetArbeidMeny", "vetAdminMeny"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add("skjult");
      el.style.display = "none";
    }
  });

  // Siste autoritative justering: admin/klinikkadmin skal alltid ha Admin-knapp.
  vetSikreAdminKonsollSynlig();
}

function vetSikreAdminKonsollSynlig() {
  const admin = erKlinikkAdmin();
  const adminBtn = document.getElementById("vetOppsettKnapp");
  if (adminBtn) {
    adminBtn.style.display = admin ? "inline-block" : "none";
    adminBtn.classList.toggle("skjult", !admin);
    adminBtn.disabled = !admin;
    adminBtn.textContent = "ADM";
  }
  const sysadmBtn = document.getElementById("vetSysadmKnapp");
  if (sysadmBtn) {
    sysadmBtn.style.display = vetErSystemAdmin ? "inline-block" : "none";
    sysadmBtn.classList.toggle("skjult", !vetErSystemAdmin);
    sysadmBtn.disabled = !vetErSystemAdmin;
    sysadmBtn.textContent = "SYSADM";
  }
  const visSomVetKnapp = document.getElementById("vetVisSomVeterinaerKnapp");
  if (visSomVetKnapp) {
    visSomVetKnapp.style.display = admin ? "inline-block" : "none";
    visSomVetKnapp.classList.toggle("skjult", !admin);
  }
  document.querySelectorAll(".vet-faktura-nav,.vet-oppsett-nav,.vet-admin-toggle").forEach(el => {
    if (el.id === "vetOppsettKnapp" || el.id === "vetVisSomVeterinaerKnapp") return;
    el.style.display = admin ? "inline-block" : "none";
    el.classList.toggle("skjult", !admin);
  });
  vetRyddDuplikatSysadmAdminKnapper();
  // Undermenyene skal bare vises når de er åpnet med riktig knapp.
  ["vetOppsettMeny", "vetSysadmMeny"].forEach(id => {
    const sub = document.getElementById(id);
    if (sub && !sub.dataset.vetOpen) {
      sub.classList.add("skjult");
      sub.style.display = "none";
    }
  });
}

function vetRyddDuplikatSysadmAdminKnapper() {
  const sys = document.getElementById("vetSysadmKnapp");
  const adm = document.getElementById("vetOppsettKnapp");
  if (sys) {
    sys.textContent = "SYSADM";
    sys.style.display = vetErSystemAdmin ? "inline-block" : "none";
    sys.classList.toggle("skjult", !vetErSystemAdmin);
    sys.disabled = !vetErSystemAdmin;
  }
  if (adm) {
    const admin = erKlinikkAdmin();
    adm.textContent = "ADM";
    adm.style.display = admin ? "inline-block" : "none";
    adm.classList.toggle("skjult", !admin);
    adm.disabled = !admin;
  }
  document.querySelectorAll(".vet-meny button").forEach(btn => {
    if (!btn || !btn.id) return;
    if (btn.id !== "vetSysadmKnapp" && btn.textContent.trim().toUpperCase() === "SYSADM") {
      btn.textContent = "ADM";
    }
  });
}

function toggleVetArbeidMeny() {
  const meny = document.getElementById("vetArbeidMeny");
  const adminMeny = document.getElementById("vetAdminMeny");
  if (!meny) return;

  if (adminMeny) {
    adminMeny.classList.add("skjult");
    adminMeny.style.display = "none";
  }

  const skalVises = meny.classList.contains("skjult") || meny.style.display === "none";
  meny.classList.toggle("skjult", !skalVises);
  meny.style.display = skalVises ? "block" : "none";
}

function toggleVetAdminMeny() {
  const meny = document.getElementById("vetAdminMeny");
  const arbeidMeny = document.getElementById("vetArbeidMeny");
  if (!meny) return;

  if (arbeidMeny) {
    arbeidMeny.classList.add("skjult");
    arbeidMeny.style.display = "none";
  }

  const skalVises = meny.classList.contains("skjult") || meny.style.display === "none";
  meny.classList.toggle("skjult", !skalVises);
  meny.style.display = skalVises ? "block" : "none";
}

function toggleVetSysadmMeny(ev) {
  if (ev) {
    try { ev.preventDefault(); ev.stopPropagation(); } catch(e) {}
  }
  if (!vetErSystemAdmin) return false;
  const adminMeny = document.getElementById("vetOppsettMeny");
  if (adminMeny) {
    delete adminMeny.dataset.vetOpen;
    adminMeny.classList.add("skjult");
    adminMeny.style.display = "none";
  }
  const meny = document.getElementById("vetSysadmMeny");
  if (!meny) return false;
  const erSkjult = meny.classList.contains("skjult") || meny.style.display === "none" || getComputedStyle(meny).display === "none";
  if (erSkjult) {
    meny.dataset.vetOpen = "1";
    meny.classList.remove("skjult");
    meny.style.display = "block";
  } else {
    delete meny.dataset.vetOpen;
    meny.classList.add("skjult");
    meny.style.display = "none";
  }
  return false;
}

function toggleVetOppsettMeny(ev) {
  if (ev) {
    try { ev.preventDefault(); ev.stopPropagation(); } catch(e) {}
  }
  const sysadmMeny = document.getElementById("vetSysadmMeny");
  if (sysadmMeny) {
    delete sysadmMeny.dataset.vetOpen;
    sysadmMeny.classList.add("skjult");
    sysadmMeny.style.display = "none";
  }
  const meny = document.getElementById("vetOppsettMeny");
  if (!meny) return false;
  const erSkjult = meny.classList.contains("skjult") || meny.style.display === "none" || getComputedStyle(meny).display === "none";
  if (erSkjult) {
    meny.dataset.vetOpen = "1";
    meny.classList.remove("skjult");
    meny.style.display = "block";
  } else {
    delete meny.dataset.vetOpen;
    meny.classList.add("skjult");
    meny.style.display = "none";
  }
  return false;
}

function byttVetRollevisning() {
  if (!erKlinikkAdmin()) return;
  vetVisSomVeterinaer = !vetVisSomVeterinaer;
  oppdaterVetMenySynlighet();
  if (typeof oppdaterAdminKlinikkSynlighet === "function") oppdaterAdminKlinikkSynlighet();
  visVetSide("journalSide");
}


function oppdaterAktivKlinikkInfo(tekst = "") {
  vetEksponerRolleStatus();
  oppdaterVetToppInfo();
  const el = document.getElementById("aktivKlinikkInfo");
  if (!el) return;

  if (tekst) {
    el.textContent = tekst;
    return;
  }

  if (vetErSystemAdmin) {
    el.textContent = "Systemadmin: viser alle klinikker" + (vetAktivKlinikk?.navn ? " | aktiv klinikk for lagring: " + vetAktivKlinikk.navn : "");
  } else if (vetAktivKlinikk?.navn) {
    el.textContent = "Innlogget på klinikk: " + vetAktivKlinikk.navn +
      (vetKlinikkRolle ? " (" + vetKlinikkRolle + ")" : "");
  } else {
    el.textContent = "Ingen klinikk er koblet til brukeren.";
  }
}

function filtrerKlinikkQuery(query, kolonne = "klinikk_id") {
  if (vetErSystemAdmin === true) return query;
  if (!vetAktivKlinikkId) return query.eq(kolonne, "__ingen_klinikk__");
  return query.eq(kolonne, vetAktivKlinikkId);
}

// SYSADM/Greknuts skal kunne administrere klinikker og brukere,
// men skal ikke se alle pasienter/journaler i pasientbildene.
// Pasientdata filtreres derfor alltid til aktiv klinikk, også for systemadmin.
function filtrerPasientKlinikkQuery(query, kolonne = "klinikk_id") {
  if (!vetAktivKlinikkId) return query.eq(kolonne, "__ingen_klinikk__");
  return query.eq(kolonne, vetAktivKlinikkId);
}

function leggTilKlinikkHvisVanligBruker(rad) {
  // Nye pasient-/journalrader må alltid knyttes til aktiv klinikk.
  // Dette gjelder også Greknuts/SYSADM, ellers kan pasienter bli globale.
  if (vetAktivKlinikkId) {
    rad.klinikk_id = vetAktivKlinikkId;
  }
  return rad;
}


async function lastVetKlinikkBrukereAlle() {
  let query = supabaseClient
    .from("vet_klinikk_brukere")
    .select("id, navn, epost, rolle, aktiv, klinikk_id, auth_user_id")
    .eq("aktiv", true)
    .order("navn", { ascending: true });

  query = filtrerKlinikkQuery(query);

  const { data, error } = await query;
  if (error) {
    console.warn("Kunne ikke hente veterinærer/brukere:", error.message);
    vetAlleKlinikkBrukere = [];
    return;
  }

  vetAlleKlinikkBrukere = data || [];
}

function finnBehandlerNavnForJournal(journal) {
  const opprettetAv = String(journal?.opprettet_av || "");
  const epost = String(journal?.opprettet_av_epost || journal?.epost || "").toLowerCase();

  // 1) Direkte navn hvis vi senere lagrer det på journalen.
  if (journal?.behandler_navn) return String(journal.behandler_navn);

  // 2) Finn behandler via auth_user_id, intern bruker-id eller e-post.
  // Nye journaler lagrer helst vet_klinikk_brukere.id fordi auth_user_id ofte mangler på gamle testbrukere.
  const bruker = vetAlleKlinikkBrukere.find(b =>
    (opprettetAv && String(b.id || "") === opprettetAv) ||
    (opprettetAv && String(b.auth_user_id || "") === opprettetAv) ||
    (epost && String(b.epost || "").toLowerCase() === epost)
  );

  if (bruker?.navn) return bruker.navn;
  if (bruker?.epost) return bruker.epost;

  // 3) Journal laget av innlogget bruker i denne sesjonen.
  if (opprettetAv && (
      opprettetAv === String(vetInnloggetKlinikkBrukerId || "") ||
      opprettetAv === String(vetInnloggetAuthUserId || "")
    )) {
    return vetInnloggetBrukerNavn || vetInnloggetEpost || "";
  }

  // 4) Gamle testjournaler kan mangle opprettet_av. Da er det bedre å vise
  // innlogget veterinær enn "Ukjent" når en vanlig veterinær skriver ut.
  if (!vetErSystemAdmin && (vetInnloggetBrukerNavn || vetInnloggetEpost)) {
    return vetInnloggetBrukerNavn || vetInnloggetEpost;
  }

  // 5) Hvis klinikken bare har én aktiv veterinærbruker, bruk den som fallback.
  const aktiveVeterinaerer = vetAlleKlinikkBrukere.filter(b => String(b.rolle || "").toLowerCase() !== "admin");
  if (aktiveVeterinaerer.length === 1) {
    return aktiveVeterinaerer[0].navn || aktiveVeterinaerer[0].epost || "Ukjent";
  }

  return "Ukjent";
}

function skjulAdminKnapperForVanligVet() {
  // Menyen styres med klasser i HTML.
  // Vanlig veterinær ser bare Pasienter, Min bil, Journal, Faktura og Logg ut.
  // Admin/systemadmin kan veksle til "Vis som vanlig veterinær".
  oppdaterVetMenySynlighet();
}


async function lastVetData() {
  await lastVetKlinikkTilgang();

  await Promise.all([
    lastKlinikker(),
    lastDyreeiere(),
    lastDyr(),
    lastJournal(),
    lastPriser(),
    lastVetLagerAlt(),
    lastVetKlinikkBrukereAlle()
  ]);

  // Må kjøres etter lastDyreeiere(), ellers kan felles faktura-tabell gi tall fra andre moduler.
  await lastVetFakturaer();

  fyllDyreeierValg();
  fyllDyrValg();
  fyllDyreeierDyrValg(vetTekst("dyreeierId"));
  skjulAdminKnapperForVanligVet();
  opprettVetPasientKnapper();
  vetSettToppInfoFallback();
  try { if (typeof window.vetForceAdminConsoleVisible === "function") window.vetForceAdminConsoleVisible(); } catch(e) {}

  // UI vises av hovedinit etter at riktig startside er valgt.
}



/* ===== JOURNALTILGANG: ikke vis blank side ===== */
(function(){
  const gammelLastJournalLogg = typeof window.lastJournalLogg === "function" ? window.lastJournalLogg : (typeof lastJournalLogg === "function" ? lastJournalLogg : null);

  window.lastJournalLogg = async function() {
    const liste = document.getElementById("journalLoggListe");
    if (liste && (!liste.innerHTML || !liste.innerHTML.trim())) {
      liste.innerHTML = '<p class="lite">Laster journaltilgang ...</p>';
    }

    try {
      if (gammelLastJournalLogg) {
        const r = await gammelLastJournalLogg();
        if (liste && !String(liste.innerHTML || "").trim()) {
          liste.innerHTML = '<p class="lite">Ingen journaltilgang er logget ennå.</p>';
        }
        return r;
      }

      if (liste) {
        liste.innerHTML = '<p class="lite">Journaltilgang-logg er ikke koblet ennå.</p>';
      }
    } catch (e) {
      if (liste) {
        liste.innerHTML =
          '<div class="melding">Kunne ikke hente journaltilgang: ' +
          String(e && e.message ? e.message : e)
            .replaceAll("&","&amp;")
            .replaceAll("<","&lt;")
            .replaceAll(">","&gt;") +
          '</div>';
      }
    }
  };
})();






/* ===== HOVEDINIT OG KNAPPEKOBLING =====
   Én autoritativ oppstart. Backup/import-filen skal ikke ha egen DOMContentLoaded-init. */
function vetBind(id, event, handler) {
  const el = document.getElementById(id);
  if (el && typeof handler === "function") el.addEventListener(event || "click", handler);
}

function kobleVet() {
  vetBind("vetSysadmKnapp", "click", toggleVetSysadmMeny);
  vetBind("vetOppsettKnapp", "click", toggleVetOppsettMeny);
  vetBind("vetVisSomVeterinaerKnapp", "click", byttVetRollevisning);

  vetBind("vetBackupKnapp", "click", typeof vetLagBackup === "function" ? vetLagBackup : null);
  vetBind("vetRestoreKnapp", "click", typeof vetRestoreValgtBackup === "function" ? vetRestoreValgtBackup : null);
  vetBind("vetImportPriserKnapp", "click", typeof vetImporterPriserCsv === "function" ? vetImporterPriserCsv : null);
  vetBind("vetImportVarerKnapp", "click", typeof vetImporterVarerCsv === "function" ? vetImporterVarerCsv : null);

  vetBind("hentFakturaGrunnlagKnapp", "click", typeof tegnFakturaGrunnlag === "function" ? tegnFakturaGrunnlag : null);
  vetBind("skrivUtVetFakturaKnapp", "click", typeof skrivUtVetFaktura === "function" ? skrivUtVetFaktura : null);
  vetBind("lagVetKreditnotaKnapp", "click", typeof lagVetKreditnota === "function" ? lagVetKreditnota : null);
  vetBind("fakturaDyreeierValg", "change", typeof tegnFakturaGrunnlag === "function" ? tegnFakturaGrunnlag : null);
  vetBind("oppdaterAdminOkonomiKnapp", "click", () => { if (typeof tegnAdminOkonomiOversikt === "function") tegnAdminOkonomiOversikt(); if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt(); });
  vetBind("adminOkonomiFilter", "change", typeof tegnAdminOkonomiOversikt === "function" ? tegnAdminOkonomiOversikt : null);
  vetBind("adminOkonomiFraDato", "change", () => { if (typeof tegnAdminOkonomiOversikt === "function") tegnAdminOkonomiOversikt(); if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt(); });
  vetBind("adminOkonomiTilDato", "change", () => { if (typeof tegnAdminOkonomiOversikt === "function") tegnAdminOkonomiOversikt(); if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt(); });

  vetBind("opprettKlinikkBrukerKnapp", "click", typeof opprettKlinikkBruker === "function" ? opprettKlinikkBruker : null);
  vetBind("lagreKlinikkBrukerKnapp", "click", typeof lagreKlinikkBruker === "function" ? lagreKlinikkBruker : null);
  vetBind("lagreKlinikkKnapp", "click", typeof lagreKlinikk === "function" ? lagreKlinikk : null);
  vetBind("klinikkLogoFil", "change", typeof forhåndsvisKlinikkLogo === "function" ? forhåndsvisKlinikkLogo : null);

  vetBind("lagreDyreeierKnapp", "click", typeof lagreDyreeier === "function" ? lagreDyreeier : null);
  vetBind("lagreDyrKnapp", "click", typeof lagreDyr === "function" ? lagreDyr : null);
  vetBind("lagreJournalKnapp", "click", typeof lagreJournal === "function" ? lagreJournal : null);
  vetBind("lagrePrisKnapp", "click", typeof lagrePris === "function" ? lagrePris : null);
  vetBind("nyPrisKnapp", "click", typeof nullstillPris === "function" ? nullstillPris : null);

  vetBind("dyreeierDyrValg", "change", typeof brukValgtDyrFraDyreeier === "function" ? brukValgtDyrFraDyreeier : null);
  vetBind("nyttDyrForEierKnapp", "click", typeof leggTilNyttDyrForValgtDyreeier === "function" ? leggTilNyttDyrForValgtDyreeier : null);
  vetBind("redigerValgtDyrKnapp", "click", typeof redigerValgtDyrForDyreeier === "function" ? redigerValgtDyrForDyreeier : null);
  vetBind("dyreeierVelgForDyr", "change", typeof brukValgtDyreeierForDyr === "function" ? brukValgtDyreeierForDyr : null);

  vetBind("journalDyreeierValg", "change", typeof brukValgtJournalDyreeier === "function" ? brukValgtJournalDyreeier : null);
  vetBind("journalPrisValg", "change", typeof brukValgtPrisIJournal === "function" ? brukValgtPrisIJournal : null);
  vetBind("leggTilJournalBehandlingKnapp", "click", typeof leggTilJournalBehandling === "function" ? leggTilJournalBehandling : null);
  vetBind("leggTilJournalKjoringKnapp", "click", typeof leggTilJournalKjoring === "function" ? leggTilJournalKjoring : null);
  vetBind("leggTilJournalVareKnapp", "click", typeof leggTilJournalVare === "function" ? leggTilJournalVare : null);
  vetBind("journalBildeGalleri", "change", typeof oppdaterJournalBildeInfo === "function" ? oppdaterJournalBildeInfo : null);
  vetBind("journalBildeKamera", "change", typeof oppdaterJournalBildeInfo === "function" ? oppdaterJournalBildeInfo : null);

  vetBind("lagreVetVareKnapp", "click", typeof lagreVetVare === "function" ? lagreVetVare : null);
  vetBind("nyVetVareKnapp", "click", typeof nullstillVetVare === "function" ? nullstillVetVare : null);
  vetBind("oppdaterHovedlagerKnapp", "click", typeof oppdaterHovedlager === "function" ? oppdaterHovedlager : null);
  vetBind("lagreVetBilKnapp", "click", typeof lagreVetBil === "function" ? lagreVetBil : null);
  vetBind("nyVetBilKnapp", "click", typeof nullstillVetBil === "function" ? nullstillVetBil : null);
  vetBind("flyttTilBilKnapp", "click", typeof flyttTilBil === "function" ? flyttTilBil : null);
  vetBind("minBilValg", "change", typeof fyllMinBilSide === "function" ? fyllMinBilSide : null);
  vetBind("fyllMinBilFlereKnapp", "click", typeof fyllMinBilMedFlereVarer === "function" ? fyllMinBilMedFlereVarer : null);
  vetBind("journalBilValg", "change", typeof fyllJournalBilVareValg === "function" ? fyllJournalBilVareValg : null);
  vetBind("journalBilValg", "click", () => { if (typeof fyllJournalBilVareValg === "function") setTimeout(fyllJournalBilVareValg, 20); });
  vetBind("leggTilJournalVarerFraBilListeKnapp", "click", typeof leggTilJournalVarerFraBilListe === "function" ? leggTilJournalVarerFraBilListe : null);
  vetBind("leggTilJournalVareFraBilKnapp", "click", typeof leggTilJournalVareFraBil === "function" ? leggTilJournalVareFraBil : null);

  ["journalFastpris","journalTimepris","journalTimer","journalBehandlingAntall","journalVareAntall","journalVarePris","journalBilVareAntall"].forEach(id => vetBind(id, "input", typeof oppdaterJournalSum === "function" ? oppdaterJournalSum : null));
  ["journalKm","journalKmPris"].forEach(id => vetBind(id, "input", () => { if (typeof tegnJournalKjoring === "function") tegnJournalKjoring(); if (typeof oppdaterJournalSum === "function") oppdaterJournalSum(); }));

  vetSett("journalDato", new Date().toISOString().split("T")[0]);
  if (!vetTekst("journalKmPris")) vetSett("journalKmPris", "5.30");
  try { if (typeof settStandardFakturaDatoer === "function") settStandardFakturaDatoer(); } catch(e) {}
  try { if (typeof fyllFakturaDyreeierValg === "function") fyllFakturaDyreeierValg(); } catch(e) {}
  try { if (typeof fyllKreditnotaFakturaValg === "function") fyllKreditnotaFakturaValg(); } catch(e) {}
  try { if (typeof oppdaterAdminKlinikkSynlighet === "function") oppdaterAdminKlinikkSynlighet(); } catch(e) {}
  try { if (typeof tegnJournalBehandlingListe === "function") tegnJournalBehandlingListe(); } catch(e) {}
  try { if (typeof tegnJournalKjoring === "function") tegnJournalKjoring(); } catch(e) {}
  try { if (typeof tegnJournalVareListe === "function") tegnJournalVareListe(); } catch(e) {}
}

async function ventPaSupabaseClient(maxMs = 5000) {
  const start = Date.now();
  while (!window.supabaseClient && Date.now() - start < maxMs) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return !!window.supabaseClient;
}

function vetVisInitFeil(melding, error) {
  console.error("Veterinaer init-feil:", melding, error || "");
  try { window.vetAppReady = true; document.body.classList.remove("vet-loading"); } catch(e) {}

  const rolleEl = document.getElementById("vetToppRolle");
  if (rolleEl) rolleEl.textContent = "Kunne ikke laste rolle";

  const infoEl = document.getElementById("aktivKlinikkInfo");
  if (infoEl) {
    infoEl.textContent = melding || "Ukjent feil ved oppstart.";
    infoEl.classList.remove("skjult");
    infoEl.style.display = "";
  }

  try { oppdaterVetMenySynlighet(); } catch(e) {}
  try { visVetSide("journalSide"); } catch(e) {}
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    window.vetAppReady = false;
    if (!(await ventPaSupabaseClient())) {
      vetVisInitFeil("Supabase/config.js ble ikke lastet. Sjekk at js/config.js finnes og er publisert.");
      return;
    }

    const sessionResult = await supabaseClient.auth.getSession();
    const session = sessionResult?.data?.session;

    if (!session) {
      window.location.replace("veterinaer-login.html");
      return;
    }

    await lastVetKlinikkTilgang();
    try { vetSettToppInfoFallback(); } catch(e) {}
    try { oppdaterVetMenySynlighet(); } catch(e) {}

    if (!vetErSystemAdmin && !vetAktivKlinikkId) {
      vetVisInitFeil("Ingen aktiv klinikk er koblet til denne brukeren. Be admin koble brukeren til klinikk eller bil.");
      return;
    }

    try { kobleVet(); } catch(e) { console.warn("Kobling av knapper feilet, fortsetter:", e); }

    try {
      await lastVetData();
    } catch(e) {
      console.error("Feil ved lasting av veterinærdata:", e);
      vetVisInitFeil("Rolle er lastet, men noen data kunne ikke hentes: " + (e?.message || e));
      return;
    }

    try { vetSettToppInfoFallback(); } catch(e) {}
    try { oppdaterVetMenySynlighet(); } catch(e) {}
    try { vetSikreAdminKonsollSynlig(); } catch(e) {}

    // Mobilapp: Journal skal alltid være første skjerm etter innlogging.
    visVetSide("journalSide");
  } catch(e) {
    vetVisInitFeil("Oppstart stoppet: " + (e?.message || e), e);
  } finally {
    try { window.vetAppReady = true; } catch(e) {}
    try { document.body.classList.remove("vet-loading"); } catch(e) {}
    try { vetSettToppInfoFallback(); } catch(e) {}
    try { vetSikreAdminKonsollSynlig(); } catch(e) {}
  }
});

try { window.kobleVet = kobleVet; } catch(e) {}
try { window.erVetAdmin = erVetAdmin; } catch(e) {}
try { window.erVetAdminSync = erVetAdminSync; } catch(e) {}
try { window.erKlinikkAdmin = erKlinikkAdmin; } catch(e) {}
try { window.visVetSide = visVetSide; } catch(e) {}
try { window.toggleVetSysadmMeny = toggleVetSysadmMeny; } catch(e) {}
try { window.toggleVetOppsettMeny = toggleVetOppsettMeny; } catch(e) {}
try { window.byttVetRollevisning = byttVetRollevisning; } catch(e) {}
try { window.oppdaterVetMenySynlighet = oppdaterVetMenySynlighet; } catch(e) {}
try { window.vetSikreAdminKonsollSynlig = vetSikreAdminKonsollSynlig; } catch(e) {}
try { window.vetRyddDuplikatSysadmAdminKnapper = vetRyddDuplikatSysadmAdminKnapper; } catch(e) {}
