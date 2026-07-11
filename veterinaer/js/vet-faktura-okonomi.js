/* Økonomi, MVA, faktura og kreditnota
   Utskilt fra vet-app.js 2026-06-11. Lastes i samme rekkefølge som originalfilen. */

function tegnAdminOkonomiOversikt() {
  const liste = document.getElementById("adminOkonomiListe");
  const summer = document.getElementById("adminOkonomiSummer");
  if (!liste || !summer) return;

  const journaler = hentAdminOkonomiJournaler();
  const alle = vetJournal || [];
  const fakturertAlle = alle.filter(journalErFakturert);
  const ikkeFakturertAlle = alle.filter(j => !journalErFakturert(j));

  const sum = rader => rader.reduce((s, j) => s + Number(j.belop_eks_mva || 0), 0);
  const sumValgt = sum(journaler);
  const sumFakturert = sum(fakturertAlle);
  const sumIkkeFakturert = sum(ikkeFakturertAlle);

  summer.innerHTML = `
    <div class="okonomi-boks">Valgt visning<strong>${formaterKr(sumValgt)} kr</strong><span class="lite">${journaler.length} journal(er)</span></div>
    <div class="okonomi-boks">Ikke fakturert<strong class="okonomi-advarsel">${formaterKr(sumIkkeFakturert)} kr</strong><span class="lite">${ikkeFakturertAlle.length} journal(er)</span></div>
    <div class="okonomi-boks">Fakturert<strong>${formaterKr(sumFakturert)} kr</strong><span class="lite">${fakturertAlle.length} journal(er)</span></div>
  `;

  if (!journaler.length) {
    liste.innerHTML = '<p class="lite">Ingen journaler funnet for valgt filter.</p>';
    return;
  }

  const raderHtml = journaler.map(j => {
    const fakturert = journalErFakturert(j);
    const faktura = finnVetFakturaFraFakturanr(j.fakturanr);
    const betalt = faktura && (
      faktura.betalt === true ||
      String(faktura.betalingsstatus || "").toLowerCase() === "betalt" ||
      String(faktura.status || "").toLowerCase() === "betalt"
    );

    let handling = `
      <button type="button"
              class="secondary"
              onclick="forhandsvisVetFakturaFraOversikt('${htmlEscape(j.id || "")}')"
              style="padding:2px 6px;font-size:11px;line-height:1.2;margin-right:3px;">
        Vis faktura
      </button>
      <button type="button"
              class="primary"
              onclick="fakturerVetJournalFraOversikt('${htmlEscape(j.id || "")}')"
              style="padding:2px 6px;font-size:11px;line-height:1.2;">
        Fakturer
      </button>
    `;
    if (fakturert && betalt) {
      handling = `
        <button type="button"
                class="secondary"
                onclick="skrivUtVetFakturaFraOversikt('${htmlEscape(j.fakturanr || "")}')"
                style="padding:2px 6px;font-size:11px;line-height:1.2;margin-right:3px;">
          Skriv ut / vis faktura
        </button>
        <button type="button"
                class="danger"
                onclick="lagVetKreditnotaFraOversiktFaktura('${htmlEscape(j.fakturanr || "")}')"
                style="padding:2px 6px;font-size:11px;line-height:1.2;">
          Kreditnota
        </button>
        <span class="lite" style="display:block;margin-top:2px;">Betalt</span>
      `;
    } else if (fakturert) {
      handling = `
        <button type="button"
                class="secondary"
                onclick="skrivUtVetFakturaFraOversikt('${htmlEscape(j.fakturanr || "")}')"
                style="padding:2px 6px;font-size:11px;line-height:1.2;margin-right:3px;">
          Skriv ut / vis faktura
        </button>
        <button type="button"
                class="danger"
                onclick="lagVetKreditnotaFraOversiktFaktura('${htmlEscape(j.fakturanr || "")}')"
                style="padding:2px 6px;font-size:11px;line-height:1.2;margin-right:3px;">
          Kreditnota
        </button>
        <button type="button"
                class="secondary"
                onclick="settVetFakturaBetaltFraOversiktFaktura('${htmlEscape(j.fakturanr || "")}')"
                style="padding:2px 6px;font-size:11px;line-height:1.2;margin-right:3px;">
          Sett betalt
        </button>
        <button type="button"
                class="danger"
                onclick="lagVetPurringFraOversiktFaktura('${htmlEscape(j.fakturanr || "")}')"
                style="padding:2px 6px;font-size:11px;line-height:1.2;">
          Purring
        </button>
      `;
    }

    return `
      <tr>
        <td>${htmlEscape(j.dato || "")}</td>
        <td>${htmlEscape(hentJournalEierNavn(j))}</td>
        <td>${htmlEscape(hentJournalDyrNavn(j))}</td>
        <td>${htmlEscape(j.type || "")}</td>
        <td>${fakturert ? "Fakturert" : '<span class="okonomi-advarsel">Ikke fakturert</span>'}</td>
        <td style="text-align:right;">${formaterKr(j.belop_eks_mva || 0)} kr</td>
        <td>${htmlEscape(j.fakturanr || "")}</td>
        <td style="white-space:nowrap;width:230px;">${handling}</td>
      </tr>
    `;
  }).join("");

  liste.innerHTML = `
    <table class="okonomi-tabell">
      <thead>
        <tr>
          <th>Dato</th>
          <th>Dyreeier</th>
          <th>Dyr</th>
          <th>Type</th>
          <th>Status</th>
          <th style="text-align:right;">Beløp eks. mva</th>
          <th>Faktura</th>
          <th style="width:230px;">Handling</th>
        </tr>
      </thead>
      <tbody>
        ${raderHtml}
      </tbody>
    </table>
  `;
}


function finnDyreeierIdForJournal(journal) {
  if (!journal) return "";
  const dyr = (vetDyr || []).find(d => String(d.id) === String(journal.dyr_id)) || journal.vet_dyr || null;
  return String(
    journal.dyreeier_id ||
    dyr?.dyreeier_id ||
    dyr?.eier_id ||
    dyr?.vet_dyreeiere?.id ||
    ""
  );
}


async function forhandsvisVetFakturaFraOversikt(journalId) {
  vetMelding("adminOkonomiMelding", "");
  const journal = (vetJournal || []).find(j => String(j.id) === String(journalId));
  if (!journal) {
    vetMelding("adminOkonomiMelding", "Fant ikke journalen som skal forhåndsvises.");
    return;
  }

  const eierId = finnDyreeierIdForJournal(journal);
  if (!eierId) {
    vetMelding("adminOkonomiMelding", "Fant ikke dyreeier for journalen.");
    return;
  }

  const eier = (vetDyreeiere || []).find(e => String(e.id) === String(eierId)) || {};
  const journaler = (vetJournal || []).filter(j => {
    if (journalErFakturert(j)) return false;
    return String(finnDyreeierIdForJournal(j)) === String(eierId);
  });
  const linjer = lagFakturaLinjerFraJournaler(journaler);
  if (!linjer.length) {
    vetMelding("adminOkonomiMelding", "Fant ingen fakturalinjer å forhåndsvise.");
    return;
  }

  const klinikk = hentFakturaKlinikk();
  const fakturaDato = new Date().toISOString().slice(0, 10);
  const forfallsdato = fakturaDato;
  const fakturanr = "FORHÅNDSVISNING";
  const sumEks = linjer.reduce((sum, l) => sum + Number(l.sum || 0), 0);
  const mva = sumEks * 0.25;
  const sumInk = sumEks + mva;
  let rettilommaProfil = null;
  try {
    rettilommaProfil = typeof window.vetHentRettilommaFakturaprofil === "function"
      ? await window.vetHentRettilommaFakturaprofil()
      : (window.vetRettilommaFakturaprofil || null);
  } catch(e) { rettilommaProfil = window.vetRettilommaFakturaprofil || null; }

  const fakturaLogoUrl = (rettilommaProfil && rettilommaProfil.logo_url) || "";
  const logoHtml = fakturaLogoUrl
    ? `<img src="${htmlEscape(fakturaLogoUrl)}" alt="Rett i Lomma-logo" style="max-height:90px; max-width:260px; object-fit:contain;">`
    : "";
  const linjerHtml = linjer.map(l => `
    <tr>
      <td>${htmlEscape(l.tekst)}</td>
      <td>${htmlEscape(l.behandler || "")}</td>
      <td class="right">${formaterKr(l.antall)}</td>
      <td class="right">${formaterKr(l.pris)}</td>
      <td class="right">${formaterKr(l.sum)}</td>
    </tr>
  `).join("");

  const printHtml = `<!DOCTYPE html>
<html lang="no">
<head>
<meta charset="UTF-8">
<title>Forhåndsvisning faktura</title>
<style>
  body { font-family: Arial, sans-serif; margin: 32px; color: #222; }
  .topp { display:flex; justify-content:space-between; gap:30px; align-items:flex-start; border-bottom:2px solid #222; padding-bottom:18px; }
  .logo { margin-bottom:10px; }
  h1 { margin:0; font-size:30px; letter-spacing:1px; }
  .preview { margin:18px 0; padding:12px; border:2px dashed #d00; color:#d00; font-weight:bold; }
  .boks { margin-top:22px; display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .kort-print { border:1px solid #ddd; padding:14px; }
  table { width:100%; border-collapse:collapse; margin-top:24px; font-size:14px; }
  th, td { padding:8px; border-bottom:1px solid #ddd; vertical-align:top; }
  th { text-align:left; background:#f4f6f8; }
  .right { text-align:right; }
  .summer { margin-left:auto; margin-top:20px; width:320px; }
  .summer td { border-bottom:0; padding:5px 0; }
  .total { font-size:18px; font-weight:bold; border-top:2px solid #222; padding-top:8px; }

  .utskrift-verktolinje { position: fixed; top: 12px; right: 12px; z-index: 99999; padding: 10px; background: #ffffff; border: 2px solid #1f6feb; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.22); display: flex; gap: 8px; align-items: center; }
  .utskrift-verktolinje button { border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; font-weight: 700; font-size: 14px; }
  .utskrift-verktolinje .print-knapp { background: #1f6feb; color: #fff; }
  .utskrift-verktolinje .lukk-knapp { background: #555; color: #fff; }
  .utskrift-topplass { height: 58px; }
  @media print { .utskrift-verktolinje, button { display:none !important; } .utskrift-topplass { display:none !important; } body { margin:0; } }
</style>
</head>
<body>
  <div class="utskrift-verktolinje">
    <button type="button" class="print-knapp" onclick="window.print()">Skriv ut faktura</button>
    <button type="button" class="lukk-knapp" onclick="window.close()">Lukk</button>
  </div>
  <div class="utskrift-topplass"></div>
  <div class="preview">FORHÅNDSVISNING – ikke fakturert. Trykk «Fakturer» i oversikten for å lage og lagre faktura.</div>
  <div class="utskrift-topplass"></div>
  <div class="topp">
    <div>
      <div class="logo">${logoHtml}</div>
      ${vetRilAvsenderHtml(rettilommaProfil, klinikk)}
    </div>
    <div class="right">
      <h1>FAKTURA</h1>
      <p><strong>Status:</strong> ${htmlEscape(fakturanr)}<br>
      <strong>Dato:</strong> ${htmlEscape(fakturaDato)}<br>
      <strong>Forfall:</strong> ${htmlEscape(forfallsdato)}</p>
    </div>
  </div>

  <div class="boks">
    <div class="kort-print">
      <strong>Kunde</strong><br>
      ${htmlEscape(eier.navn || "")}<br>
      ${htmlEscape(eier.adresse || "")}<br>
      ${htmlEscape(eier.epost || "")} ${htmlEscape(eier.telefon || "")}
    </div>
    <div class="kort-print">
      <strong>Gjelder</strong><br>
      Veterinærbehandling, kjøring og varer/medisiner fra journal.
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Beskrivelse</th>
        <th>Behandler</th>
        <th class="right">Antall</th>
        <th class="right">Pris eks. mva</th>
        <th class="right">Sum eks. mva</th>
      </tr>
    </thead>
    <tbody>${linjerHtml}</tbody>
  </table>

  <table class="summer">
    <tr><td>Sum eks. mva</td><td class="right">${formaterKr(sumEks)} kr</td></tr>
    <tr><td>Mva 25%</td><td class="right">${formaterKr(mva)} kr</td></tr>
    <tr><td class="total">Å betale</td><td class="right total">${formaterKr(sumInk)} kr</td></tr>
  </table>

  ${hentFakturaVippsHtml(klinikk)}
</body>
</html>`;

  const vindu = window.open("", "_blank");
  if (!vindu) {
    vetMelding("adminOkonomiMelding", "Kunne ikke åpne forhåndsvisning. Tillat popup-vindu for siden.");
    return;
  }
  vindu.document.open();
  vindu.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(printHtml) : printHtml);
  vindu.document.close();
}

async function fakturerVetJournalFraOversikt(journalId) {
  vetMelding("adminOkonomiMelding", "");
  const journal = (vetJournal || []).find(j => String(j.id) === String(journalId));
  if (!journal) {
    vetMelding("adminOkonomiMelding", "Fant ikke journalen som skal faktureres.");
    return;
  }
  if (journalErFakturert(journal)) {
    vetMelding("adminOkonomiMelding", "Denne journalen er allerede fakturert.");
    return;
  }

  const eierId = finnDyreeierIdForJournal(journal);
  if (!eierId) {
    vetMelding("adminOkonomiMelding", "Fant ikke dyreeier for journalen.");
    return;
  }

  const eier = (vetDyreeiere || []).find(e => String(e.id) === String(eierId));
  const navn = eier?.navn || "denne dyreeieren";
  const ok = confirm(`Lage faktura for alle ikke-fakturerte journaler hos ${navn}?`);
  if (!ok) return;

  if (typeof visVetSide === "function") visVetSide("fakturaSide");
  if (typeof fyllFakturaDyreeierValg === "function") fyllFakturaDyreeierValg();
  vetSett("fakturaDyreeierValg", eierId);
  if (typeof settStandardFakturaDatoer === "function") settStandardFakturaDatoer();
  if (typeof tegnFakturaGrunnlag === "function") tegnFakturaGrunnlag();

  await skrivUtVetFaktura();
  if (typeof visVetSide === "function") visVetSide("okonomiSide");
  if (typeof tegnAdminOkonomiOversikt === "function") tegnAdminOkonomiOversikt();
  if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt();
}

function finnFakturaKundeFraJournal(journal) {
  const eierId = finnDyreeierIdForJournal(journal);
  if (!eierId) return null;
  return (vetDyreeiere || []).find(e => String(e.id) === String(eierId)) || null;
}

function skrivUtVetFakturaFraOversikt(fakturanr) {
  vetMelding("adminOkonomiMelding", "");
  const nr = String(fakturanr || "").trim();
  const journaler = (vetJournal || []).filter(j => String(j.fakturanr || "").trim() === nr);

  // Noen gamle fakturaer finnes bare som fakturanr på journalen, mens raden i fakturaer
  // kan mangle eller være filtrert bort. Da bygger vi en visbar faktura fra journalen.
  let faktura = finnVetFakturaFraFakturanr(nr);
  if (!faktura && journaler.length) {
    const sumEksFallback = journaler.reduce((s, j) => s + Number(j.belop_eks_mva || 0), 0);
    faktura = {
      fakturanr: nr,
      dato: journaler[0]?.fakturadato || journaler[0]?.dato || "",
      forfallsdato: journaler[0]?.forfallsdato || "",
      kunden_id: finnDyreeierIdForJournal(journaler[0]),
      eks_mva: sumEksFallback,
      mva: sumEksFallback * 0.25,
      inkl_mva: sumEksFallback * 1.25
    };
  }

  if (!faktura) {
    vetMelding("adminOkonomiMelding", "Fant ikke fakturaen. Oppdater oversikten og prøv igjen.");
    return;
  }

  if (erKreditnotaFaktura(faktura)) {
    vetMelding("adminOkonomiMelding", "Valgt rad er en kreditnota.");
    return;
  }

  const linjer = lagFakturaLinjerFraJournaler(journaler);
  const kunde = finnFakturaKunde(faktura) || finnFakturaKundeFraJournal(journaler[0]) || {};
  const klinikk = hentFakturaKlinikk();
  const fakturaDato = faktura.dato || "";
  const forfallsdato = faktura.forfallsdato || faktura.forfall || "";
  const sumEks = Number(faktura.eks_mva || 0);
  const mva = Number(faktura.mva || 0) || (sumEks ? Math.abs(sumEks) * 0.25 : 0);
  const sumInk = Number(faktura.inkl_mva || 0) || (sumEks + mva);

  const fakturaLogoUrl = ((window.vetRettilommaFakturaprofil || {}).logo_url) || klinikk.logo_url || "";
  const logoHtml = fakturaLogoUrl
    ? `<img src="${htmlEscape(fakturaLogoUrl)}" alt="Rett i Lomma-logo" style="max-height:90px; max-width:260px; object-fit:contain;">`
    : "";

  const linjerHtml = linjer.length ? linjer.map(l => `
    <tr>
      <td>${htmlEscape(l.tekst)}</td>
      <td>${htmlEscape(l.behandler || "")}</td>
      <td class="right">${formaterKr(l.antall)}</td>
      <td class="right">${formaterKr(l.pris)}</td>
      <td class="right">${formaterKr(l.sum)}</td>
    </tr>
  `).join("") : `
    <tr>
      <td>Faktura ${htmlEscape(fakturanr)}</td>
      <td></td>
      <td class="right">1</td>
      <td class="right">${formaterKr(sumEks)}</td>
      <td class="right">${formaterKr(sumEks)}</td>
    </tr>
  `;

  const printHtml = `<!DOCTYPE html>
<html lang="no">
<head>
<meta charset="UTF-8">
<title>Faktura ${htmlEscape(fakturanr)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 32px; color: #222; }
  .topp { display:flex; justify-content:space-between; gap:30px; align-items:flex-start; border-bottom:2px solid #222; padding-bottom:18px; }
  .logo { margin-bottom:10px; }
  h1 { margin:0; font-size:30px; letter-spacing:1px; }
  .boks { margin-top:22px; display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .kort-print { border:1px solid #ddd; padding:14px; }
  table { width:100%; border-collapse:collapse; margin-top:24px; font-size:14px; }
  th, td { padding:8px; border-bottom:1px solid #ddd; vertical-align:top; }
  th { text-align:left; background:#f4f6f8; }
  .right { text-align:right; }
  .summer { margin-left:auto; margin-top:20px; width:320px; }
  .summer td { border-bottom:0; padding:5px 0; }
  .total { font-size:18px; font-weight:bold; border-top:2px solid #222; padding-top:8px; }

  .utskrift-verktolinje { position: fixed; top: 12px; right: 12px; z-index: 99999; padding: 10px; background: #ffffff; border: 2px solid #1f6feb; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.22); display: flex; gap: 8px; align-items: center; }
  .utskrift-verktolinje button { border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; font-weight: 700; font-size: 14px; }
  .utskrift-verktolinje .print-knapp { background: #1f6feb; color: #fff; }
  .utskrift-verktolinje .lukk-knapp { background: #555; color: #fff; }
  .utskrift-topplass { height: 58px; }
  @media print { .utskrift-verktolinje, button { display:none !important; } .utskrift-topplass { display:none !important; } body { margin:0; } }
</style>
</head>
<body>
  <div class="utskrift-verktolinje">
    <button type="button" class="print-knapp" onclick="window.print()">Skriv ut faktura</button>
    <button type="button" class="lukk-knapp" onclick="window.close()">Lukk</button>
  </div>
  <div class="utskrift-topplass"></div>
  <div class="topp">
    <div>
      <div class="logo">${logoHtml}</div>
      <strong>${htmlEscape(klinikk.navn || "Klinikk")}</strong><br>
      ${htmlEscape(klinikk.adresse || "")}<br>
      ${htmlEscape(klinikk.telefon || "")} ${htmlEscape(klinikk.epost || "")}
    </div>
    <div class="right">
      <h1>FAKTURA</h1>
      <p><strong>Fakturanr:</strong> ${htmlEscape(fakturanr)}<br>
      <strong>Dato:</strong> ${htmlEscape(fakturaDato)}<br>
      <strong>Forfall:</strong> ${htmlEscape(forfallsdato)}</p>
    </div>
  </div>

  <div class="boks">
    <div class="kort-print">
      <strong>Kunde</strong><br>
      ${htmlEscape(kunde.navn || "")}<br>
      ${htmlEscape(kunde.adresse || "")}<br>
      ${htmlEscape(kunde.epost || "")} ${htmlEscape(kunde.telefon || "")}
    </div>
    <div class="kort-print">
      <strong>Gjelder</strong><br>
      Veterinærbehandling, kjøring og varer/medisiner fra journal.
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Beskrivelse</th>
        <th>Behandler</th>
        <th class="right">Antall</th>
        <th class="right">Pris eks. mva</th>
        <th class="right">Sum eks. mva</th>
      </tr>
    </thead>
    <tbody>${linjerHtml}</tbody>
  </table>

  <table class="summer">
    <tr><td>Sum eks. mva</td><td class="right">${formaterKr(sumEks)} kr</td></tr>
    <tr><td>Mva 25%</td><td class="right">${formaterKr(mva)} kr</td></tr>
    <tr><td class="total">Å betale</td><td class="right total">${formaterKr(sumInk)} kr</td></tr>
  </table>

  ${hentFakturaVippsHtml(klinikk)}
</body>
</html>`;

  const vindu = window.open("", "_blank");
  if (!vindu) {
    vetMelding("adminOkonomiMelding", "Kunne ikke åpne faktura. Tillat popup-vindu for siden.");
    return;
  }
  vindu.document.open();
  vindu.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(printHtml) : printHtml);
  vindu.document.close();
}

async function lagVetKreditnotaFraOversiktFaktura(fakturanr) {
  vetMelding("adminOkonomiMelding", "");
  const faktura = finnVetFakturaFraFakturanr(fakturanr);
  if (!faktura) {
    vetMelding("adminOkonomiMelding", "Fant ikke fakturaen.");
    return;
  }
  if (erKreditnotaFaktura(faktura)) {
    vetMelding("adminOkonomiMelding", "Denne er allerede en kreditnota.");
    return;
  }
  const allerede = (vetFakturaer || []).find(f => String(f.kreditnota_for || "") === String(faktura.id));
  if (allerede) {
    vetMelding("adminOkonomiMelding", "Denne fakturaen har allerede kreditnota: " + (allerede.fakturanr || ""));
    return;
  }
  if (!confirm(`Lage kreditnota for faktura ${fakturanr}?`)) return;

  if (typeof fyllKreditnotaFakturaValg === "function") fyllKreditnotaFakturaValg();
  vetSett("kreditnotaFakturaValg", faktura.id);
  await lagVetKreditnota();
  if (typeof tegnAdminOkonomiOversikt === "function") tegnAdminOkonomiOversikt();
  if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt();
}

window.forhandsvisVetFakturaFraOversikt = forhandsvisVetFakturaFraOversikt;
window.fakturerVetJournalFraOversikt = fakturerVetJournalFraOversikt;
window.skrivUtVetFakturaFraOversikt = skrivUtVetFakturaFraOversikt;
window.lagVetKreditnotaFraOversiktFaktura = lagVetKreditnotaFraOversiktFaktura;

/* ===== Oversikt: sett betalt og purring via fakturanr ===== */
function finnVetFakturaFraFakturanr(fakturanr) {
  const nr = String(fakturanr || "").trim();
  if (!nr) return null;

  return (vetFakturaer || []).find(f => {
    const fnr = String(f.fakturanr || f.faktura_nr || f.faktura_nummer || "").trim();
    return fnr === nr;
  }) || null;
}

async function settVetFakturaBetaltFraOversiktFaktura(fakturanr) {
  vetMelding("adminOkonomiMelding", "");

  const faktura = finnVetFakturaFraFakturanr(fakturanr);
  if (!faktura) {
    vetMelding("adminOkonomiMelding", "Fant ikke fakturaen.");
    return;
  }

  const iDag = new Date().toISOString().slice(0, 10);

  const { error } = await supabaseClient
    .from("fakturaer")
    .update({
      status: "betalt",
      betalingsstatus: "betalt",
      betalt_dato: iDag
    })
    .eq("id", faktura.id);

  if (error) {
    vetMelding("adminOkonomiMelding", "Kunne ikke sette betalt: " + error.message);
    return;
  }

  vetMelding("adminOkonomiMelding", "Faktura er satt som betalt.");
  await lastVetFakturaer();
  tegnAdminOkonomiOversikt();
  if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt();
}

function lagVetPurringFraOversiktFaktura(fakturanr) {
  vetMelding("adminOkonomiMelding", "");

  const faktura = finnVetFakturaFraFakturanr(fakturanr);
  if (!faktura) {
    vetMelding("adminOkonomiMelding", "Fant ikke fakturaen.");
    return;
  }

  if (erKreditnotaFaktura(faktura)) {
    vetMelding("adminOkonomiMelding", "Du kan ikke lage purring på en kreditnota.");
    return;
  }

  skrivUtVetPurring(faktura);
}


function fakturaDatoKort(f) {
  const verdi = f?.dato;
  if (!verdi) return "";
  const tekst = String(verdi);
  if (/^\d{4}-\d{2}-\d{2}/.test(tekst)) return tekst.slice(0, 10);
  const d = new Date(verdi);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function erKreditnotaFaktura(f) {
  const verdi = f?.er_kreditnota;
  return verdi === true || String(verdi).toLowerCase() === "true" || String(verdi) === "1";
}

function mvaBelopMedFortegn(f, felt) {
  const eks = Number(f?.eks_mva || 0);
  let tall = Number(f?.[felt] || 0);

  // Robust reparasjon: gamle fakturaer kan være lagret med mva = 0 selv om
  // eks. mva er positivt. Da skal 25 % brukes som standard.
  if (felt === "mva" && eks !== 0 && (!Number.isFinite(tall) || tall === 0)) {
    tall = Math.abs(eks) * 0.25;
  }
  if (felt === "inkl_mva" && eks !== 0 && (!Number.isFinite(tall) || tall === 0 || Math.abs(tall) === Math.abs(eks))) {
    const mva = Number(f?.mva || 0) || Math.abs(eks) * 0.25;
    tall = Math.abs(eks) + Math.abs(mva);
  }
  if (!Number.isFinite(tall)) return 0;

  // Faktura = positivt salg / utgående MVA.
  // Kreditnota skal trekkes fra salget.
  // Hvis kreditnota allerede er lagret med negative tall, beholdes negativt fortegn.
  if (erKreditnotaFaktura(f)) return tall > 0 ? -tall : tall;
  return tall;
}

function vetMvaSatsFraJournal(j) {
  const n = Number(j?.mva_sats ?? j?.mva_prosent ?? j?.mva ?? 25);
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : 25;
}

function vetFakturaDatoFraJournaler(journaler) {
  const j = (journaler || []).find(x => x?.fakturadato || x?.faktura_dato || x?.dato) || {};
  const verdi = j.fakturadato || j.faktura_dato || j.dato || "";
  const tekst = String(verdi || "");
  if (/^\d{4}-\d{2}-\d{2}/.test(tekst)) return tekst.slice(0, 10);
  const d = new Date(tekst);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function byggMvaFakturaerFraJournal() {
  const journaler = (typeof vetJournal !== "undefined" && Array.isArray(vetJournal)) ? vetJournal : (Array.isArray(window.vetJournal) ? window.vetJournal : []);
  const map = new Map();
  journaler.forEach(j => {
    const nr = String(j?.fakturanr || "").trim();
    if (!nr) return;
    if (!map.has(nr)) map.set(nr, []);
    map.get(nr).push(j);
  });
  return Array.from(map.entries()).map(([nr, js]) => {
    const eks = js.reduce((s, j) => s + Number(j.belop_eks_mva || 0), 0);
    const mva = js.reduce((s, j) => s + Number(j.belop_eks_mva || 0) * vetMvaSatsFraJournal(j) / 100, 0);
    const betalt = js.some(j => j.betalt === true || String(j.betalingsstatus || j.status || "").toLowerCase() === "betalt");
    return {
      id: nr,
      fakturanr: nr,
      dato: vetFakturaDatoFraJournaler(js),
      kunden_id: js[0]?.dyreeier_id || js[0]?.kunde_id || null,
      eks_mva: eks,
      mva: mva,
      inkl_mva: eks + mva,
      er_kreditnota: false,
      status: "fakturert",
      betalingsstatus: betalt ? "betalt" : "ubetalt",
      betalt: betalt,
      _fra_journal: true
    };
  });
}

function slåSammenMvaFakturaer(fakturaer, journalFakturaer) {
  const map = new Map();
  (fakturaer || []).forEach(f => {
    const nr = String(f?.fakturanr || f?.faktura_nr || f?.faktura_nummer || f?.id || "").trim();
    if (nr) map.set(nr, f);
  });
  (journalFakturaer || []).forEach(f => {
    const nr = String(f?.fakturanr || f?.id || "").trim();
    if (!nr) return;
    const eksisterende = map.get(nr);
    // Journal er fasit når faktura-tabellen mangler beløp/MVA, har 0-MVA-feilen, eller mangler helt.
    if (!eksisterende || Number(eksisterende.eks_mva || 0) === 0 || Number(eksisterende.mva || 0) === 0) {
      map.set(nr, Object.assign({}, eksisterende || {}, f));
    }
  });
  return Array.from(map.values());
}

function hentMvaFakturaer() {
  const fra = vetTekst("adminOkonomiFraDato");
  const til = vetTekst("adminOkonomiTilDato");

  const fraFakturatabell = Array.isArray(vetFakturaer) ? vetFakturaer : [];
  const fraJournal = byggMvaFakturaerFraJournal();
  const alle = slåSammenMvaFakturaer(fraFakturatabell, fraJournal);

  return alle.filter(f => {
    const dato = fakturaDatoKort(f);
    if (fra && dato && dato < fra) return false;
    if (til && dato && dato > til) return false;
    return true;
  });
}

function tegnAdminMvaOversikt() {
  const summer = document.getElementById("adminMvaSummer");
  const liste = document.getElementById("adminMvaListe");
  if (!summer || !liste) return;

  const fakturaer = hentMvaFakturaer();
  const fakturaAntall = fakturaer.filter(f => !erKreditnotaFaktura(f)).length;
  const kreditnotaAntall = fakturaer.filter(erKreditnotaFaktura).length;

  const sumEks = fakturaer.reduce((s, f) => s + mvaBelopMedFortegn(f, "eks_mva"), 0);
  const sumMva = fakturaer.reduce((s, f) => s + mvaBelopMedFortegn(f, "mva"), 0);
  const sumInkl = fakturaer.reduce((s, f) => s + mvaBelopMedFortegn(f, "inkl_mva"), 0);

  const inngaaendeMva = 0;
  const mvaAaBetale = sumMva - inngaaendeMva;

  summer.innerHTML = `
    <div class="okonomi-boks">Salg eks. mva<strong>${formaterKr(sumEks)} kr</strong><span class="lite">${fakturaAntall} faktura(er), ${kreditnotaAntall} kreditnota(er) trukket fra</span></div>
    <div class="okonomi-boks">Utgående MVA<strong>${formaterKr(sumMva)} kr</strong><span class="lite">Fra fakturaer og kreditnotaer</span></div>
    <div class="okonomi-boks">Inngående MVA<strong>${formaterKr(inngaaendeMva)} kr</strong><span class="lite">Kommer fra innkjøp senere</span></div>
    <div class="okonomi-boks">MVA å betale<strong>${formaterKr(mvaAaBetale)} kr</strong><span class="lite">Utgående minus inngående</span></div>
    <div class="okonomi-boks">Salg inkl. mva<strong>${formaterKr(sumInkl)} kr</strong><span class="lite">Kreditnota trekkes fra automatisk</span></div>
  `;

  if (!fakturaer.length) {
    liste.innerHTML = '<p class="lite">Ingen fakturaer funnet for valgt periode.</p>';
    return;
  }

  const grupper = {};
  fakturaer.forEach(f => {
    const dato = fakturaDatoKort(f);
    const key = dato ? dato.slice(0, 7) : "Uten dato";
    if (!grupper[key]) grupper[key] = { antall: 0, kreditnota: 0, eks: 0, mva: 0, inkl: 0 };
    if (erKreditnotaFaktura(f)) grupper[key].kreditnota += 1;
    else grupper[key].antall += 1;
    grupper[key].eks += mvaBelopMedFortegn(f, "eks_mva");
    grupper[key].mva += mvaBelopMedFortegn(f, "mva");
    grupper[key].inkl += mvaBelopMedFortegn(f, "inkl_mva");
  });

  const rader = Object.entries(grupper)
    .sort((a, b) => String(b[0]).localeCompare(String(a[0])));

  liste.innerHTML = `
    <table class="okonomi-tabell">
      <thead>
        <tr>
          <th>Periode</th>
          <th style="text-align:right;">Faktura</th>
          <th style="text-align:right;">Kreditnota</th>
          <th style="text-align:right;">Eks. mva</th>
          <th style="text-align:right;">Utgående MVA</th>
          <th style="text-align:right;">Inngående MVA</th>
          <th style="text-align:right;">MVA å betale</th>
          <th style="text-align:right;">Inkl. mva</th>
        </tr>
      </thead>
      <tbody>
        ${rader.map(([periode, r]) => `
          <tr>
            <td>${htmlEscape(periode)}</td>
            <td style="text-align:right;">${r.antall}</td>
            <td style="text-align:right;">${r.kreditnota}</td>
            <td style="text-align:right;">${formaterKr(r.eks)} kr</td>
            <td style="text-align:right;">${formaterKr(r.mva)} kr</td>
            <td style="text-align:right;">${formaterKr(0)} kr</td>
            <td style="text-align:right;">${formaterKr(r.mva)} kr</td>
            <td style="text-align:right;">${formaterKr(r.inkl)} kr</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function htmlEscape(verdi) {
  return String(verdi ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function fyllFakturaDyreeierValg() {
  const valg = document.getElementById("fakturaDyreeierValg");
  if (!valg) return;

  const valgt = valg.value;
  valg.innerHTML = '<option value="">Velg dyreeier</option>' + vetDyreeiere
    .map(e => `<option value="${e.id}">${htmlEscape(e.navn || "")}</option>`)
    .join("");

  if (valgt) valg.value = valgt;
}

function settStandardFakturaDatoer() {
  const datoEl = document.getElementById("fakturaDato");
  const forfallEl = document.getElementById("fakturaForfallsdato");
  const iDag = new Date();
  const forfall = new Date();
  forfall.setDate(forfall.getDate() + 14);

  if (datoEl && !datoEl.value) datoEl.value = iDag.toISOString().slice(0, 10);
  if (forfallEl && !forfallEl.value) forfallEl.value = forfall.toISOString().slice(0, 10);
}

function hentFakturaEier() {
  const eierId = vetTekst("fakturaDyreeierValg");
  return vetDyreeiere.find(e => String(e.id) === String(eierId)) || null;
}

function hentFakturaJournaler(inkluderFakturerte = false) {
  const eier = hentFakturaEier();
  if (!eier) return [];

  const dyreIds = vetDyr
    .filter(d => String(d.dyreeier_id) === String(eier.id))
    .map(d => String(d.id));

  return vetJournal
    .filter(j => dyreIds.includes(String(j.dyr_id)))
    .filter(j => inkluderFakturerte || !journalErFakturert(j))
    .sort((a, b) => String(a.dato || "").localeCompare(String(b.dato || "")));
}

function lagFakturaLinjerFraJournaler(journaler) {
  const linjer = [];

  journaler.forEach(j => {
    const dyr = vetDyr.find(d => String(d.id) === String(j.dyr_id));
    const dyrNavn = dyr?.navn || j.vet_dyr?.navn || "Dyr";
    const dato = j.dato || "";
    const type = j.type || "Behandling";
    const behandler = finnBehandlerNavnForJournal(j);

    const fastpris = Number(j.fastpris || 0);
    if (fastpris > 0) {
      linjer.push({
        tekst: `${dato} - ${dyrNavn}: ${type}`,
        behandler,
        antall: 1,
        pris: fastpris,
        sum: fastpris
      });
    }

    const timepris = Number(j.timepris || 0);
    const timer = Number(j.timer || 0);
    if (timepris > 0 && timer > 0) {
      linjer.push({
        tekst: `${dato} - ${dyrNavn}: Timearbeid`,
        behandler,
        antall: timer,
        pris: timepris,
        sum: timer * timepris
      });
    }

    const km = Number(j.km || 0);
    const kmPris = Number(j.km_pris || 0);
    if (km > 0 && kmPris > 0) {
      linjer.push({
        tekst: `${dato} - ${dyrNavn}: Kjøring`,
        behandler,
        antall: km,
        pris: kmPris,
        sum: km * kmPris
      });
    }

    (j.vet_journal_varer || []).forEach(v => {
      const antall = Number(v.antall || 0);
      const pris = Number(v.pris || 0);
      const sum = Number(v.sum_eks_mva || (antall * pris));
      linjer.push({
        tekst: `${dato} - ${dyrNavn}: ${v.varenavn || "Vare/medisin"}`,
        behandler,
        antall,
        pris,
        sum
      });
    });

    if (Number(j.belop_eks_mva || 0) > 0 && fastpris <= 0 && !(timepris > 0 && timer > 0) && !(km > 0 && kmPris > 0)) {
      linjer.push({
        tekst: `${dato} - ${dyrNavn}: ${type}`,
        behandler,
        antall: 1,
        pris: Number(j.belop_eks_mva || 0),
        sum: Number(j.belop_eks_mva || 0)
      });
    }
  });

  return linjer;
}

function tegnFakturaGrunnlag() {
  const liste = document.getElementById("fakturaGrunnlagListe");
  if (!liste) return;

  const eier = hentFakturaEier();
  if (!eier) {
    liste.innerHTML = '<p class="lite">Velg dyreeier for å se fakturagrunnlag.</p>';
    return;
  }

  const journaler = hentFakturaJournaler();
  const linjer = lagFakturaLinjerFraJournaler(journaler);

  if (!journaler.length || !linjer.length) {
    liste.innerHTML = '<p class="lite">Fant ingen journaler med beløp for valgt dyreeier.</p>';
    return;
  }

  const sumEks = linjer.reduce((sum, l) => sum + Number(l.sum || 0), 0);
  const behandlere = [...new Set(linjer.map(l => l.behandler).filter(Boolean))].join(", ");
  const mva = sumEks * 0.25;
  const sumInk = sumEks + mva;

  liste.innerHTML = `
    <div class="listekort">
      <strong>Fakturagrunnlag for ${htmlEscape(eier.navn || "")}</strong><br>
      <span class="lite">${journaler.length} journal(er), ${linjer.length} fakturalinje(r)</span>
      <table style="width:100%; border-collapse:collapse; margin-top:10px; font-size:14px;">
        <thead>
          <tr>
            <th style="text-align:left; border-bottom:1px solid #ddd; padding:6px;">Tekst</th>
            <th style="text-align:left; border-bottom:1px solid #ddd; padding:6px;">Behandler</th>
            <th style="text-align:right; border-bottom:1px solid #ddd; padding:6px;">Antall</th>
            <th style="text-align:right; border-bottom:1px solid #ddd; padding:6px;">Pris</th>
            <th style="text-align:right; border-bottom:1px solid #ddd; padding:6px;">Sum</th>
          </tr>
        </thead>
        <tbody>
          ${linjer.map(l => `
            <tr>
              <td style="padding:6px; border-bottom:1px solid #eee;">${htmlEscape(l.tekst)}</td>
              <td style="padding:6px; border-bottom:1px solid #eee;">${htmlEscape(l.behandler || "")}</td>
              <td style="padding:6px; border-bottom:1px solid #eee; text-align:right;">${formaterKr(l.antall)}</td>
              <td style="padding:6px; border-bottom:1px solid #eee; text-align:right;">${formaterKr(l.pris)}</td>
              <td style="padding:6px; border-bottom:1px solid #eee; text-align:right;">${formaterKr(l.sum)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p style="text-align:right;"><strong>Eks. mva:</strong> ${formaterKr(sumEks)} kr<br>
      <strong>Mva 25%:</strong> ${formaterKr(mva)} kr<br>
      <strong>Å betale:</strong> ${formaterKr(sumInk)} kr</p>
    </div>
  `;
}

function hentFakturaKlinikk() {
  if (vetAktivKlinikk) return vetAktivKlinikk;
  const valgt = hentValgtKlinikk();
  if (valgt) return valgt;
  const journaler = hentFakturaJournaler();
  const klinikkId = journaler.find(j => j.klinikk_id)?.klinikk_id || vetAktivKlinikkId;
  return vetKlinikker.find(k => String(k.id) === String(klinikkId)) || vetKlinikker[0] || {};
}

function hentFakturaVippsHtml(klinikk, rettilommaProfil) {
  const rp = rettilommaProfil || window.vetRettilommaFakturaprofil || null;
  const k = klinikk || {};
  const klinikkId = k.id || vetAktivKlinikkId || vetTekst("klinikkId");
  const vippsNr = (rp && rp.vipps_nr) || k.vipps_nr || (klinikkId ? localStorage.getItem("vetVipps_" + klinikkId + "_nr") : "") || vetTekst("klinikkVippsNr") || "";
  const vippsTil = (rp && rp.vipps_til) || k.vipps_til || (klinikkId ? localStorage.getItem("vetVipps_" + klinikkId + "_til") : "") || vetTekst("klinikkVippsTil") || (rp && rp.firmanavn) || k.navn || "";

  if (!vippsNr && !vippsTil) return "";

  return `
  <div class="vipps-boks">
    <div class="vipps-tittel">Betal med Vipps</div>
    ${vippsNr ? `<div><strong>Vipps nr:</strong> ${htmlEscape(vippsNr)}</div>` : ""}
    ${vippsTil ? `<div><strong>Vipps til:</strong> ${htmlEscape(vippsTil)}</div>` : ""}
  </div>`;
}


function fyllKreditnotaFakturaValg() {
  const valg = document.getElementById("kreditnotaFakturaValg");
  if (!valg) return;

  const valgt = valg.value;
  const fakturaer = (vetFakturaer || [])
    .filter(f => !erKreditnotaFaktura(f))
    .sort((a, b) => String(fakturaDatoKort(b)).localeCompare(String(fakturaDatoKort(a))));

  if (!fakturaer.length) {
    valg.innerHTML = '<option value="">Ingen fakturaer funnet</option>';
    return;
  }

  valg.innerHTML = '<option value="">Velg faktura</option>' + fakturaer.map(f => {
    const nr = f.fakturanr || f.id;
    const dato = fakturaDatoKort(f);
    const sum = formaterKr(f.inkl_mva || 0);
    return `<option value="${f.id}">${htmlEscape(nr)}${dato ? " - " + htmlEscape(dato) : ""} - ${sum} kr</option>`;
  }).join("");

  if (valgt && fakturaer.some(f => String(f.id) === String(valgt))) valg.value = valgt;

  // Legg til purring-knapp automatisk ved fakturavalget hvis HTML ikke allerede har egen knapp.
  const forelder = valg.parentElement;
  if (forelder && !document.getElementById("vetPurringKnapp")) {
    const knapp = document.createElement("button");
    knapp.id = "vetPurringKnapp";
    knapp.type = "button";
    knapp.textContent = "Lag purring";
    knapp.style.marginLeft = "8px";
    knapp.onclick = lagVetPurring;
    forelder.appendChild(knapp);
  }
}

function hentValgtKreditnotaFaktura() {
  const id = vetTekst("kreditnotaFakturaValg");
  if (!id) return null;
  return (vetFakturaer || []).find(f => String(f.id) === String(id)) || null;
}

async function lagVetKreditnota() {
  vetMelding("fakturaMelding", "");
  const original = hentValgtKreditnotaFaktura();
  if (!original) {
    vetMelding("fakturaMelding", "Velg faktura som skal krediteres.");
    return;
  }

  const allerede = (vetFakturaer || []).find(f => String(f.kreditnota_for || "") === String(original.id));
  if (allerede) {
    vetMelding("fakturaMelding", "Denne fakturaen har allerede kreditnota: " + (allerede.fakturanr || ""));
    skrivUtVetKreditnota(original, allerede.fakturanr || "KREDITNOTA");
    return;
  }

  const kreditnr = `K-${original.fakturanr || new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 12)}`;
  const rad = {
    fakturanr: kreditnr,
    kunden_id: original.kunden_id || null,
    dato: new Date().toISOString(),
    eks_mva: Number(original.eks_mva || 0),
    mva: Number(original.mva || 0),
    inkl_mva: Number(original.inkl_mva || 0),
    er_kreditnota: true,
    kreditnota_for: original.id,
    status: "kreditnota",
    betalingsstatus: "kreditert"
  };

  const { error } = await supabaseClient.from("fakturaer").insert(rad);
  if (error) {
    vetMelding("fakturaMelding", "Kunne ikke lagre kreditnota: " + error.message);
    return;
  }

  vetMelding("fakturaMelding", "Kreditnota laget: " + kreditnr);
  await lastVetFakturaer();
  fyllKreditnotaFakturaValg();
  tegnAdminMvaOversikt();
  skrivUtVetKreditnota(original, kreditnr);
}

function skrivUtVetKreditnota(original, kreditnr) {
  const klinikk = hentFakturaKlinikk();
  const dato = new Date().toISOString().slice(0, 10);
  const eks = Number(original.eks_mva || 0);
  const mva = Number(original.mva || 0);
  const inkl = Number(original.inkl_mva || 0);
  const fakturaLogoUrl = ((window.vetRettilommaFakturaprofil || {}).logo_url) || klinikk.logo_url || "";
  const logoHtml = fakturaLogoUrl
    ? `<img src="${htmlEscape(fakturaLogoUrl)}" alt="Rett i Lomma-logo" style="max-height:90px; max-width:260px; object-fit:contain;">`
    : "";

  const printHtml = `<!DOCTYPE html>
<html lang="no">
<head>
<meta charset="UTF-8">
<title>Kreditnota ${htmlEscape(kreditnr)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 32px; color: #222; }
  .topp { display:flex; justify-content:space-between; gap:30px; align-items:flex-start; border-bottom:2px solid #222; padding-bottom:18px; }
  h1 { margin:0; font-size:30px; letter-spacing:1px; }
  table { width:100%; border-collapse:collapse; margin-top:24px; font-size:14px; }
  th, td { padding:8px; border-bottom:1px solid #ddd; vertical-align:top; }
  th { text-align:left; background:#f4f6f8; }
  .right { text-align:right; }
  .summer { margin-left:auto; margin-top:20px; width:340px; }
  .summer td { border-bottom:0; padding:5px 0; }
  .total { font-size:18px; font-weight:bold; border-top:2px solid #222; padding-top:8px; }
  .vipps-boks { margin-top:28px; padding:14px 16px; border:2px solid #d00; border-radius:8px; max-width:360px; }
  .vipps-tittel { color:#d00; font-size:22px; font-weight:bold; margin-bottom:8px; }
  .ril-bunntekst { margin-top:30px; padding-top:12px; border-top:1px solid #ddd; font-size:12px; color:#444; }

  @page {
    margin: 18mm;
    @bottom-right {
      content: "Side " counter(page) " av " counter(pages);
      font-family: Arial, sans-serif;
      font-size: 9px;
      color: #555;
    }
  }
  @media print {
    .utskrift-sideinfo { display:none; }
  }

  .utskrift-verktolinje { position: fixed; top: 12px; right: 12px; z-index: 99999; padding: 10px; background: #ffffff; border: 2px solid #1f6feb; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.22); display: flex; gap: 8px; align-items: center; }
  .utskrift-verktolinje button { border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; font-weight: 700; font-size: 14px; }
  .utskrift-verktolinje .print-knapp { background: #1f6feb; color: #fff; }
  .utskrift-verktolinje .lukk-knapp { background: #555; color: #fff; }
  .utskrift-topplass { height: 58px; }
  @media print { .utskrift-verktolinje, button { display:none !important; } .utskrift-topplass { display:none !important; } body { margin:0; } }
</style>
</head>
<body>
  <div class="utskrift-verktolinje">
    <button type="button" class="print-knapp" onclick="window.print()">Skriv ut faktura</button>
    <button type="button" class="lukk-knapp" onclick="window.close()">Lukk</button>
  </div>
  <div class="utskrift-topplass"></div>
  <div class="topp">
    <div>
      ${logoHtml}<br>
      <strong>${htmlEscape(klinikk.navn || "Klinikk")}</strong><br>
      ${htmlEscape(klinikk.adresse || "")}<br>
      ${htmlEscape(klinikk.telefon || "")} ${htmlEscape(klinikk.epost || "")}
    </div>
    <div class="right">
      <h1>KREDITNOTA</h1>
      <p><strong>Kreditnotanr:</strong> ${htmlEscape(kreditnr)}<br>
      <strong>Dato:</strong> ${htmlEscape(dato)}<br>
      <strong>Krediterer faktura:</strong> ${htmlEscape(original.fakturanr || original.id)}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr><th>Beskrivelse</th><th class="right">Eks. mva</th><th class="right">MVA</th><th class="right">Inkl. mva</th></tr>
    </thead>
    <tbody>
      <tr>
        <td>Kreditering av faktura ${htmlEscape(original.fakturanr || original.id)}</td>
        <td class="right">-${formaterKr(eks)} kr</td>
        <td class="right">-${formaterKr(mva)} kr</td>
        <td class="right">-${formaterKr(inkl)} kr</td>
      </tr>
    </tbody>
  </table>

  <table class="summer">
    <tr><td>Sum eks. mva</td><td class="right">-${formaterKr(eks)} kr</td></tr>
    <tr><td>MVA</td><td class="right">-${formaterKr(mva)} kr</td></tr>
    <tr><td class="total">Sum kreditert</td><td class="right total">-${formaterKr(inkl)} kr</td></tr>
  </table>

  ${hentFakturaVippsHtml(klinikk, rettilommaProfil)}
  ${vetRilBunntekstHtml(rettilommaProfil)}

</body>
</html>`;

  const vindu = window.open("", "_blank");
  if (!vindu) {
    vetMelding("fakturaMelding", "Kunne ikke åpne kreditnota. Tillat popup-vindu for siden.");
    return;
  }
  vindu.document.open();
  vindu.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(printHtml) : printHtml);
  vindu.document.close();
}


function vetRilProfilVerdi(p, k, fallback = "") {
  return p && p[k] != null && p[k] !== "" ? p[k] : fallback;
}
function vetRilMultilineHtml(v) {
  return htmlEscape(v || "").replace(/\n/g, "<br>");
}
function vetRilAvsenderHtml(profil, klinikkFallback) {
  const p = profil || {};
  const k = klinikkFallback || {};
  const navn = vetRilProfilVerdi(p, "firmanavn", "Rett i Lomma");
  const brevhode = vetRilProfilVerdi(p, "brevhode_tekst", "");
  const adresse = [p.adresse, p.poststed].filter(Boolean).join(" ");
  const kontakt = [p.telefon, p.epost, p.nettside].filter(Boolean).join(" · ");
  const org = [p.orgnr ? "Org.nr. " + p.orgnr : "", p.mva_nr || ""].filter(Boolean).join(" · ");
  return `
    <strong>${htmlEscape(navn)}</strong><br>
    ${brevhode ? vetRilMultilineHtml(brevhode) + "<br>" : ""}
    ${adresse ? htmlEscape(adresse) + "<br>" : ""}
    ${kontakt ? htmlEscape(kontakt) + "<br>" : ""}
    ${org ? htmlEscape(org) : ""}
  `;
}
function vetRilBunntekstHtml(profil) {
  const p = profil || {};
  const deler = [];
  if (p.brevfot_tekst) deler.push(vetRilMultilineHtml(p.brevfot_tekst));
  const betaling = [p.bankkonto ? "Bankkonto: " + p.bankkonto : "", p.iban ? "IBAN: " + p.iban : "", p.bic ? "BIC: " + p.bic : "", p.vipps_nr ? "Vipps: " + p.vipps_nr : ""].filter(Boolean).join(" · ");
  if (betaling) deler.push(htmlEscape(betaling));
  return deler.length ? `<div class="ril-bunntekst">${deler.join("<br>")}</div>` : "";
}

async function skrivUtVetFaktura() {
  vetMelding("fakturaMelding", "");
  settStandardFakturaDatoer();

  // Sørg for at behandlerlisten er lastet før fakturalinjer bygges.
  // Uten dette kan Behandler-kolonnen bli tom selv om opprettet_av finnes.
  if (!vetAlleKlinikkBrukere.length) {
    await lastVetKlinikkBrukereAlle();
  }

  const eier = hentFakturaEier();
  if (!eier) {
    vetMelding("fakturaMelding", "Velg dyreeier først.");
    return;
  }

  const journaler = hentFakturaJournaler();
  const linjer = lagFakturaLinjerFraJournaler(journaler);
  if (!linjer.length) {
    vetMelding("fakturaMelding", "Fant ingen fakturalinjer for valgt dyreeier.");
    return;
  }

  const vindu = window.open("", "_blank");
  if (!vindu) {
    vetMelding("fakturaMelding", "Kunne ikke åpne utskrift. Tillat popup-vindu for siden.");
    return;
  }
  vindu.document.open();
  vindu.document.write("<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><title>Lager faktura</title></head><body><p>Lager og lagrer faktura...</p></body></html>");
  vindu.document.close();

  const klinikk = hentFakturaKlinikk();
  const fakturaDato = vetTekst("fakturaDato") || new Date().toISOString().slice(0, 10);
  const forfallsdato = vetTekst("fakturaForfallsdato") || fakturaDato;
  const fakturanr = `VET-${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 12)}`;
  const sumEks = linjer.reduce((sum, l) => sum + Number(l.sum || 0), 0);
  const behandlere = [...new Set(linjer.map(l => l.behandler).filter(Boolean))].join(", ");
  const mva = sumEks * 0.25;
  const sumInk = sumEks + mva;

  const journalIds = journaler.map(j => j.id).filter(Boolean);
  if (!journalIds.length) {
    vetMelding("fakturaMelding", "Fant ingen journaler som kan merkes som fakturert.");
    return;
  }

  const fakturaRad = {
    fakturanr,
    kunden_id: String(eier.id),
    dato: fakturaDato,
    forfallsdato,
    eks_mva: sumEks,
    mva,
    inkl_mva: sumInk,
    er_kreditnota: false,
    status: "fakturert",
    betalingsstatus: "ubetalt"
  };

  const { error: fakturaError } = await supabaseClient
    .from("fakturaer")
    .insert(fakturaRad);

  if (fakturaError) {
    vetMelding("fakturaMelding", "Faktura ble ikke lagret: " + fakturaError.message);
    return;
  }

  const { error: journalUpdateError } = await supabaseClient
    .from("vet_journal")
    .update({ fakturert: true, fakturanr })
    .in("id", journalIds);

  if (journalUpdateError) {
    vetMelding("fakturaMelding", "Faktura ble lagret, men journalene ble ikke merket som fakturert: " + journalUpdateError.message);
    return;
  }

  let rettilommaProfil = window.vetRettilommaFakturaprofil || null;
  try {
    rettilommaProfil = typeof window.vetHentRettilommaFakturaprofil === "function"
      ? await window.vetHentRettilommaFakturaprofil()
      : rettilommaProfil;
  } catch(e) {}
  const fakturaLogoUrl = (rettilommaProfil && rettilommaProfil.logo_url) || klinikk.logo_url || "";
  const logoHtml = fakturaLogoUrl
    ? `<img src="${htmlEscape(fakturaLogoUrl)}" alt="Rett i Lomma-logo" style="max-height:90px; max-width:260px; object-fit:contain;">`
    : "";

  const printHtml = `<!DOCTYPE html>
<html lang="no">
<head>
<meta charset="UTF-8">
<title>Faktura ${htmlEscape(fakturanr)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 32px; color: #222; }
  .topp { display:flex; justify-content:space-between; gap:30px; align-items:flex-start; border-bottom:2px solid #222; padding-bottom:18px; }
  .logo { margin-bottom:10px; }
  h1 { margin:0; font-size:30px; letter-spacing:1px; }
  .boks { margin-top:22px; display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .kort-print { border:1px solid #ddd; border-radius:0; padding:14px; }
  table { width:100%; border-collapse:collapse; margin-top:24px; font-size:14px; }
  th, td { padding:8px; border-bottom:1px solid #ddd; vertical-align:top; }
  th { text-align:left; background:#f4f6f8; }
  .right { text-align:right; }
  .summer { margin-left:auto; margin-top:20px; width:320px; }
  .summer td { border-bottom:0; padding:5px 0; }
  .total { font-size:18px; font-weight:bold; border-top:2px solid #222; padding-top:8px; }
  .vipps-boks { margin-top:28px; padding:14px 16px; border:2px solid #d00; border-radius:8px; max-width:360px; }
  .vipps-tittel { color:#d00; font-size:22px; font-weight:bold; margin-bottom:8px; }

  @page {
    margin: 18mm;
    @bottom-right {
      content: "Side " counter(page) " av " counter(pages);
      font-family: Arial, sans-serif;
      font-size: 9px;
      color: #555;
    }
  }
  @media print {
    .utskrift-sideinfo { display:none; }
  }

  .utskrift-verktolinje { position: fixed; top: 12px; right: 12px; z-index: 99999; padding: 10px; background: #ffffff; border: 2px solid #1f6feb; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.22); display: flex; gap: 8px; align-items: center; }
  .utskrift-verktolinje button { border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; font-weight: 700; font-size: 14px; }
  .utskrift-verktolinje .print-knapp { background: #1f6feb; color: #fff; }
  .utskrift-verktolinje .lukk-knapp { background: #555; color: #fff; }
  .utskrift-topplass { height: 58px; }
  @media print { .utskrift-verktolinje, button { display:none !important; } .utskrift-topplass { display:none !important; } body { margin:0; } }
</style>
</head>
<body>
  <div class="utskrift-verktolinje">
    <button type="button" class="print-knapp" onclick="window.print()">Skriv ut faktura</button>
    <button type="button" class="lukk-knapp" onclick="window.close()">Lukk</button>
  </div>
  <div class="utskrift-topplass"></div>
  <div class="topp">
    <div>
      <div class="logo">${logoHtml}</div>
      ${vetRilAvsenderHtml(rettilommaProfil, klinikk)}
    </div>
    <div class="right">
      <h1>FAKTURA</h1>
      <p><strong>Fakturanr:</strong> ${htmlEscape(fakturanr)}<br>
      <strong>Dato:</strong> ${htmlEscape(fakturaDato)}<br>
      <strong>Forfall:</strong> ${htmlEscape(forfallsdato)}</p>
    </div>
  </div>

  <div class="boks">
    <div class="kort-print">
      <strong>Kunde</strong><br>
      ${htmlEscape(eier.navn || "")}<br>
      ${htmlEscape(eier.adresse || "")}<br>
      ${htmlEscape(eier.epost || "")} ${htmlEscape(eier.telefon || "")}
    </div>
    <div class="kort-print">
      <strong>Gjelder</strong><br>
      Veterinærbehandling, kjøring og varer/medisiner fra journal.<br>
      <strong>Klinikk:</strong> ${htmlEscape(klinikk.navn || "")}<br>
      <strong>Behandler:</strong> ${htmlEscape(behandlere || "Ukjent")}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Beskrivelse</th>
        <th>Behandler</th>
        <th class="right">Antall</th>
        <th class="right">Pris eks. mva</th>
        <th class="right">Sum eks. mva</th>
      </tr>
    </thead>
    <tbody>
      ${linjer.map(l => `
        <tr>
          <td>${htmlEscape(l.tekst)}</td>
          <td>${htmlEscape(l.behandler || "")}</td>
          <td class="right">${formaterKr(l.antall)}</td>
          <td class="right">${formaterKr(l.pris)}</td>
          <td class="right">${formaterKr(l.sum)}</td>
        </tr>
      `).join("")}
    </tbody>
  </table>

  <table class="summer">
    <tr><td>Sum eks. mva</td><td class="right">${formaterKr(sumEks)} kr</td></tr>
    <tr><td>Mva 25%</td><td class="right">${formaterKr(mva)} kr</td></tr>
    <tr><td class="total">Å betale</td><td class="right total">${formaterKr(sumInk)} kr</td></tr>
  </table>

  ${hentFakturaVippsHtml(klinikk, rettilommaProfil)}
  ${vetRilBunntekstHtml(rettilommaProfil)}

</body>
</html>`;

  vindu.document.open();
  vindu.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(printHtml) : printHtml);
  vindu.document.close();

  vetMelding("fakturaMelding", "Faktura lagret og journalene er merket som fakturert: " + fakturanr);
  await lastJournal();
  await lastVetFakturaer();
  fyllKreditnotaFakturaValg();
  tegnFakturaGrunnlag();
  if (typeof tegnAdminOversikt === "function") tegnAdminOversikt();
  if (typeof tegnAdminMvaOversikt === "function") tegnAdminMvaOversikt();
}

function finnFakturaKunde(faktura) {
  if (!faktura) return null;
  const kundeId = faktura.kunden_id || faktura.kunde_id || faktura.dyreeier_id;
  return (vetDyreeiere || []).find(e => String(e.id) === String(kundeId)) || null;
}

function hentPurringFaktura() {
  const valgt = hentValgtKreditnotaFaktura ? hentValgtKreditnotaFaktura() : null;
  if (valgt) return valgt;

  const id = vetTekst("purringFakturaValg") || vetTekst("fakturaPurringValg");
  if (id) return (vetFakturaer || []).find(f => String(f.id) === String(id)) || null;

  return null;
}

function lagVetPurring() {
  vetMelding("fakturaMelding", "");
  const faktura = hentPurringFaktura();
  if (!faktura) {
    vetMelding("fakturaMelding", "Velg faktura som skal purres.");
    return;
  }

  if (erKreditnotaFaktura(faktura)) {
    vetMelding("fakturaMelding", "Du kan ikke lage purring på en kreditnota.");
    return;
  }

  skrivUtVetPurring(faktura);
}

function skrivUtVetPurring(faktura) {
  const klinikk = hentFakturaKlinikk();
  const kunde = finnFakturaKunde(faktura) || {};
  const fakturanr = faktura.fakturanr || faktura.id || "";
  const fakturaDato = fakturaDatoKort(faktura) || "";
  const opprinneligForfall = String(faktura.forfallsdato || faktura.forfall || "").slice(0, 10);
  const purringDato = new Date().toISOString().slice(0, 10);
  const nyForfall = new Date();
  nyForfall.setDate(nyForfall.getDate() + 7);
  const nyForfallsdato = nyForfall.toISOString().slice(0, 10);
  const eks = Number(faktura.eks_mva || 0);
  const mva = Number(faktura.mva || 0) || (eks ? Math.abs(eks) * 0.25 : 0);
  const inkl = Number(faktura.inkl_mva || 0) || (eks + mva);
  const gebyr = Number(faktura.purregebyr || 0);
  const total = inkl + gebyr;
  const fakturaLogoUrl = ((window.vetRettilommaFakturaprofil || {}).logo_url) || klinikk.logo_url || "";
  const logoHtml = fakturaLogoUrl
    ? `<img src="${htmlEscape(fakturaLogoUrl)}" alt="Rett i Lomma-logo" style="max-height:90px; max-width:260px; object-fit:contain;">`
    : "";

  const printHtml = `<!DOCTYPE html>
<html lang="no">
<head>
<meta charset="UTF-8">
<title>Purring ${htmlEscape(fakturanr)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 32px; color: #222; }
  .topp { display:flex; justify-content:space-between; gap:30px; align-items:flex-start; border-bottom:2px solid #222; padding-bottom:18px; }
  h1 { margin:0; font-size:30px; letter-spacing:1px; }
  .boks { margin-top:22px; display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .kort-print { border:1px solid #ddd; padding:14px; }
  .tekstboks { margin-top:24px; font-size:15px; line-height:1.45; }
  table { width:100%; border-collapse:collapse; margin-top:24px; font-size:14px; }
  th, td { padding:8px; border-bottom:1px solid #ddd; vertical-align:top; }
  th { text-align:left; background:#f4f6f8; }
  .right { text-align:right; }
  .summer { margin-left:auto; margin-top:20px; width:340px; }
  .summer td { border-bottom:0; padding:5px 0; }
  .total { font-size:18px; font-weight:bold; border-top:2px solid #222; padding-top:8px; }
  .advarsel { margin-top:18px; padding:12px 14px; border:2px solid #b00020; color:#b00020; font-weight:bold; }
  .vipps-boks { margin-top:28px; padding:14px 16px; border:2px solid #d00; border-radius:8px; max-width:360px; }
  .vipps-tittel { color:#d00; font-size:22px; font-weight:bold; margin-bottom:8px; }

  @page {
    margin: 18mm;
    @bottom-right {
      content: "Side " counter(page) " av " counter(pages);
      font-family: Arial, sans-serif;
      font-size: 9px;
      color: #555;
    }
  }

  .utskrift-verktolinje { position: fixed; top: 12px; right: 12px; z-index: 99999; padding: 10px; background: #ffffff; border: 2px solid #1f6feb; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.22); display: flex; gap: 8px; align-items: center; }
  .utskrift-verktolinje button { border: 0; border-radius: 8px; padding: 10px 14px; cursor: pointer; font-weight: 700; font-size: 14px; }
  .utskrift-verktolinje .print-knapp { background: #1f6feb; color: #fff; }
  .utskrift-verktolinje .lukk-knapp { background: #555; color: #fff; }
  .utskrift-topplass { height: 58px; }
  @media print { .utskrift-verktolinje, button { display:none !important; } .utskrift-topplass { display:none !important; } body { margin:0; } }
</style>
</head>
<body>
  <div class="utskrift-verktolinje">
    <button type="button" class="print-knapp" onclick="window.print()">Skriv ut faktura</button>
    <button type="button" class="lukk-knapp" onclick="window.close()">Lukk</button>
  </div>
  <div class="utskrift-topplass"></div>
  <div class="topp">
    <div>
      ${logoHtml}<br>
      <strong>${htmlEscape(klinikk.navn || "Klinikk")}</strong><br>
      ${htmlEscape(klinikk.adresse || "")}<br>
      ${htmlEscape(klinikk.telefon || "")} ${htmlEscape(klinikk.epost || "")}
    </div>
    <div class="right">
      <h1>PURRING</h1>
      <p><strong>Purringsdato:</strong> ${htmlEscape(purringDato)}<br>
      <strong>Fakturanr:</strong> ${htmlEscape(fakturanr)}<br>
      <strong>Fakturadato:</strong> ${htmlEscape(fakturaDato)}<br>
      <strong>Opprinnelig forfall:</strong> ${htmlEscape(opprinneligForfall)}<br>
      <strong>Ny betalingsfrist:</strong> ${htmlEscape(nyForfallsdato)}</p>
    </div>
  </div>

  <div class="boks">
    <div class="kort-print">
      <strong>Kunde</strong><br>
      ${htmlEscape(kunde.navn || "")}<br>
      ${htmlEscape(kunde.adresse || "")}<br>
      ${htmlEscape(kunde.epost || "")} ${htmlEscape(kunde.telefon || "")}
    </div>
    <div class="kort-print">
      <strong>Gjelder</strong><br>
      Purring på ubetalt faktura ${htmlEscape(fakturanr)}.<br>
      Betal innen ny frist for å unngå videre oppfølging.
    </div>
  </div>

  <div class="tekstboks">
    Vi kan ikke se at faktura ${htmlEscape(fakturanr)} er registrert betalt. Dersom betalingen allerede er sendt, kan du se bort fra denne purringen.
  </div>

  <table>
    <thead>
      <tr><th>Beskrivelse</th><th class="right">Eks. mva</th><th class="right">MVA</th><th class="right">Inkl. mva</th></tr>
    </thead>
    <tbody>
      <tr>
        <td>Ubetalt faktura ${htmlEscape(fakturanr)}</td>
        <td class="right">${formaterKr(eks)} kr</td>
        <td class="right">${formaterKr(mva)} kr</td>
        <td class="right">${formaterKr(inkl)} kr</td>
      </tr>
      ${gebyr > 0 ? `
      <tr>
        <td>Purregebyr</td>
        <td class="right">${formaterKr(gebyr)} kr</td>
        <td class="right">0,00 kr</td>
        <td class="right">${formaterKr(gebyr)} kr</td>
      </tr>` : ""}
    </tbody>
  </table>

  <table class="summer">
    <tr><td>Opprinnelig beløp</td><td class="right">${formaterKr(inkl)} kr</td></tr>
    ${gebyr > 0 ? `<tr><td>Purregebyr</td><td class="right">${formaterKr(gebyr)} kr</td></tr>` : ""}
    <tr><td class="total">Å betale</td><td class="right total">${formaterKr(total)} kr</td></tr>
  </table>

  <div class="advarsel">Ny betalingsfrist: ${htmlEscape(nyForfallsdato)}</div>

  ${hentFakturaVippsHtml(klinikk)}

</body>
</html>`;

  const vindu = window.open("", "_blank");
  if (!vindu) {
    vetMelding("fakturaMelding", "Kunne ikke åpne purring. Tillat popup-vindu for siden.");
    return;
  }
  vindu.document.open();
  vindu.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(printHtml) : printHtml);
  vindu.document.close();
  vetMelding("fakturaMelding", "Purring laget for faktura: " + fakturanr);
}


/* ===== SYSTEMATISK MVA- OG FAKTURA-FIX 2026-07-07 =====
   Rører ikke innlogging eller adminmeny. Retter bare faktura, MVA og oversikten.
   - Ingen bruk av public.fakturaer for lagring.
   - Faktura lagres på vet_journal med fakturert + fakturanr.
   - MVA bygges fra journal/fakturalinjer når fakturaer-tabellen mangler.
   - Fakturer én gang. Neste forsøk åpner kopi.
*/
(function(){
  function esc(v){ return (typeof htmlEscape === 'function' ? htmlEscape(v) : String(v ?? '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))); }
  function kr(v){ return (typeof formaterKr === 'function' ? formaterKr(v) : Number(v || 0).toLocaleString('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
  function msg(id, text){ if (typeof vetMelding === 'function') vetMelding(id, text); }
  function journals(){ return window.vetJournal || vetJournal || []; }
  function owners(){ return window.vetDyreeiere || vetDyreeiere || []; }
  function animals(){ return window.vetDyr || vetDyr || []; }
  function jErFakturert(j){ return j?.fakturert === true || String(j?.fakturert).toLowerCase() === 'true' || String(j?.fakturanr || '').trim() !== ''; }
  function satsForJournal(j){ const n = Number(j?.mva_sats ?? j?.mva_prosent ?? j?.mva ?? 25); return Number.isFinite(n) && n > 0 && n <= 100 ? n : 25; }
  function eierId(j){
    if (typeof finnDyreeierIdForJournal === 'function') return finnDyreeierIdForJournal(j);
    const dyr = animals().find(d => String(d.id) === String(j?.dyr_id)) || null;
    return String(j?.dyreeier_id || dyr?.dyreeier_id || dyr?.eier_id || '');
  }
  function eierNavn(j){
    if (typeof hentJournalEierNavn === 'function') return hentJournalEierNavn(j);
    return owners().find(e => String(e.id) === String(eierId(j)))?.navn || '';
  }
  function dyrNavn(j){
    if (typeof hentJournalDyrNavn === 'function') return hentJournalDyrNavn(j);
    return animals().find(d => String(d.id) === String(j?.dyr_id))?.navn || '';
  }
  function kundeFraJournal(j){ return owners().find(e => String(e.id) === String(eierId(j))) || {}; }
  function fakturanrNy(){ return 'VET-' + new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12); }
  function knapp(label, cls, onclick, extra){ return '<button type="button" class="'+(cls||'secondary')+'" onclick="'+onclick+'" style="padding:2px 6px;font-size:11px;line-height:1.2;margin:1px 2px 1px 0;white-space:nowrap;" '+(extra||'')+'>'+esc(label)+'</button>'; }

  function fakturaLinjerFraJournaler(journaler){
    let linjer = [];
    try { if (typeof lagFakturaLinjerFraJournaler === 'function') linjer = lagFakturaLinjerFraJournaler(journaler) || []; } catch(e) { linjer = []; }
    if (linjer.length) return linjer.map(l => ({ tekst:l.tekst || l.beskrivelse || '', behandler:l.behandler || '', antall:Number(l.antall || 1), pris:Number(l.pris || l.sum || 0), sum:Number(l.sum || 0) }));
    return (journaler || []).map(j => {
      const sum = Number(j.belop_eks_mva || 0);
      return { tekst: j.type || j.behandling || 'Veterinærbehandling', behandler: j.behandler || j.behandler_navn || '', antall: 1, pris: sum, sum };
    }).filter(l => Number(l.sum || 0) !== 0);
  }

  function summerJournaler(journaler){
    const eks = (journaler || []).reduce((s, j) => s + Number(j.belop_eks_mva || 0), 0);
    // Per journal gjør at fremtidige journaler med annen MVA-sats fortsatt blir riktige.
    const mva = (journaler || []).reduce((s, j) => s + Number(j.belop_eks_mva || 0) * satsForJournal(j) / 100, 0);
    return { eks, mva, inkl: eks + mva };
  }

  function fakturaFraJournaler(nr){
    const js = journals().filter(j => String(j.fakturanr || '').trim() === String(nr || '').trim());
    if (!js.length) return null;
    const sum = summerJournaler(js);
    const betalt = js.some(j => j.betalt === true || String(j.betalingsstatus || '').toLowerCase() === 'betalt');
    return { id:nr, fakturanr:nr, dato:String(js[0].fakturadato || js[0].faktura_dato || js[0].dato || '').slice(0,10), forfallsdato:String(js[0].forfallsdato || js[0].forfall || '').slice(0,10), kunden_id:eierId(js[0]), eks_mva:sum.eks, mva:sum.mva, inkl_mva:sum.inkl, status:'fakturert', betalingsstatus:betalt?'betalt':'ubetalt', betalt };
  }

  window.byggVetFakturaerFraJournal = function(){
    const map = new Map();
    journals().forEach(j => {
      const nr = String(j.fakturanr || '').trim();
      if (!nr) return;
      if (!map.has(nr)) map.set(nr, []);
      map.get(nr).push(j);
    });
    return Array.from(map.keys()).map(fakturaFraJournaler).filter(Boolean).sort((a,b)=>String(b.dato||'').localeCompare(String(a.dato||'')));
  };

  window.lastVetFakturaer = async function(){
    // Unngå feil dersom public.fakturaer ikke finnes. MVA hentes da fra vet_journal.
    try {
      const ids = new Set(owners().map(e => String(e.id)).filter(Boolean));
      if (ids.size) {
        const { data, error } = await supabaseClient.from('fakturaer').select('id,fakturanr,dato,eks_mva,mva,inkl_mva,er_kreditnota,kreditnota_for,kunden_id,status,betalingsstatus,betalt').in('kunden_id', Array.from(ids)).order('dato', { ascending:false });
        if (!error && Array.isArray(data) && data.length) {
          const fraJournal = window.byggVetFakturaerFraJournal ? window.byggVetFakturaerFraJournal() : [];
          const map = new Map();
          data.forEach(f => {
            const nr = String(f.fakturanr || f.id || '').trim();
            if (nr) map.set(nr, f);
          });
          fraJournal.forEach(f => {
            const nr = String(f.fakturanr || f.id || '').trim();
            const old = map.get(nr);
            if (!old || Number(old.eks_mva || 0) === 0 || Number(old.mva || 0) === 0) map.set(nr, Object.assign({}, old || {}, f));
          });
          window.vetFakturaer = vetFakturaer = Array.from(map.values());
          return;
        }
      }
    } catch(e) {}
    window.vetFakturaer = vetFakturaer = window.byggVetFakturaerFraJournal();
  };

  function finnFaktura(nr){
    const f = (window.vetFakturaer || vetFakturaer || []).find(x => String(x.fakturanr || x.id || '').trim() === String(nr || '').trim());
    return f || fakturaFraJournaler(nr);
  }
  window.finnVetFakturaFraFakturanr = finnFaktura;

  function erBetalt(nr){ const f = finnFaktura(nr); return !!(f && (f.betalt === true || String(f.betalingsstatus || f.status || '').toLowerCase() === 'betalt')); }

  window.tegnAdminOkonomiOversikt = function(){
    const liste = document.getElementById('adminOkonomiListe');
    const summer = document.getElementById('adminOkonomiSummer');
    if (!liste || !summer) return;
    const journaler = typeof hentAdminOkonomiJournaler === 'function' ? hentAdminOkonomiJournaler() : journals();
    const alle = journals();
    const fakturertAlle = alle.filter(jErFakturert);
    const ikkeFakturertAlle = alle.filter(j => !jErFakturert(j));
    const sumEks = r => r.reduce((s,j)=>s+Number(j.belop_eks_mva||0),0);
    const sumMva = r => r.reduce((s,j)=>s+Number(j.belop_eks_mva||0)*satsForJournal(j)/100,0);
    summer.innerHTML = '<div class="okonomi-boks">Valgt visning<strong>'+kr(sumEks(journaler))+' kr</strong><span class="lite">Eks. mva: '+journaler.length+' journal(er) | MVA '+kr(sumMva(journaler))+' kr</span></div><div class="okonomi-boks">Ikke fakturert<strong class="okonomi-advarsel">'+kr(sumEks(ikkeFakturertAlle))+' kr</strong><span class="lite">MVA '+kr(sumMva(ikkeFakturertAlle))+' kr</span></div><div class="okonomi-boks">Fakturert<strong>'+kr(sumEks(fakturertAlle))+' kr</strong><span class="lite">MVA '+kr(sumMva(fakturertAlle))+' kr</span></div>';
    if (!journaler.length) { liste.innerHTML = '<p class="lite">Ingen journaler funnet for valgt filter.</p>'; return; }
    const rows = journaler.map(j => {
      const id = esc(j.id || '');
      const nr = esc(j.fakturanr || '');
      const fakturert = jErFakturert(j);
      let h = '';
      if (!fakturert) {
        h += knapp('Vis faktura','secondary',"forhandsvisVetFakturaFraOversikt('"+id+"')");
        h += knapp('Fakturer','primary',"fakturerVetJournalFraOversikt('"+id+"')");
      } else {
        h += knapp('Vis faktura','secondary',"skrivUtVetFakturaFraOversikt('"+nr+"',false)");
        h += knapp('Kopi','secondary',"skrivUtVetFakturaFraOversikt('"+nr+"',true)");
        h += knapp('Krediter','danger',"lagVetKreditnotaFraOversiktFaktura('"+nr+"')");
        h += knapp('Sett betalt','secondary',"settVetFakturaBetaltFraOversiktFaktura('"+nr+"')", erBetalt(j.fakturanr) ? 'disabled title="Faktura er allerede betalt"' : '');
        h += knapp('Purring','danger',"lagVetPurringFraOversiktFaktura('"+nr+"')");
      }
      return '<tr><td>'+esc(j.dato||'')+'</td><td>'+esc(eierNavn(j))+'</td><td>'+esc(dyrNavn(j))+'</td><td>'+esc(j.type||'')+'</td><td>'+(fakturert?'Fakturert':'<span class="okonomi-advarsel">Ikke fakturert</span>')+'</td><td style="text-align:right;">'+kr(j.belop_eks_mva||0)+' kr</td><td>'+esc(j.fakturanr||'')+'</td><td class="vet-faktura-handlinger">'+h+'</td></tr>';
    }).join('');
    liste.innerHTML = '<table class="okonomi-tabell"><thead><tr><th>Dato</th><th>Dyreeier</th><th>Dyr</th><th>Type</th><th>Status</th><th style="text-align:right;">Beløp eks. mva</th><th>Faktura</th><th>Handling</th></tr></thead><tbody>'+rows+'</tbody></table>';
  };

  function apneFakturaHtml(tittel, nr, journaler, opts){
    opts = opts || {};
    const js = journaler || [];
    const linjer = fakturaLinjerFraJournaler(js);
    const sum = summerJournaler(js);
    const k = typeof hentFakturaKlinikk === 'function' ? hentFakturaKlinikk() : {};
    const kunde = kundeFraJournal(js[0] || {});
    const dato = new Date().toISOString().slice(0,10);
    const logoHtml = k.logo_url ? '<img src="'+esc(k.logo_url)+'" alt="Logo" style="max-height:90px;max-width:260px;object-fit:contain;">' : '';
    const linjerHtml = linjer.map(l => '<tr><td>'+esc(l.tekst)+'</td><td>'+esc(l.behandler||'')+'</td><td class="right">'+kr(l.antall)+'</td><td class="right">'+kr(l.pris)+'</td><td class="right">'+kr(l.sum)+'</td></tr>').join('') || '<tr><td>Faktura '+esc(nr)+'</td><td></td><td class="right">1</td><td class="right">'+kr(sum.eks)+'</td><td class="right">'+kr(sum.eks)+'</td></tr>';
    const dokumentNavn = opts.kopi ? 'kopi' : String(tittel || '').toLowerCase().includes('kredit') ? 'kreditnota' : 'faktura';
    const skrivUtTekst = 'Skriv ut ' + dokumentNavn;
    const knapper = opts.preview
      ? '<div class="knapper"><button class="primary" onclick="if(window.opener&&window.opener.fakturerVetJournalFraOversikt){window.opener.fakturerVetJournalFraOversikt(\''+esc(js[0]?.id||'')+'\');}window.close();">Fakturer</button><button class="secondary" onclick="window.print();">'+esc(skrivUtTekst)+'</button><button class="secondary" onclick="window.close();">Lukk</button></div><div class="preview">FORHÅNDSVISNING – ikke fakturert. Trykk «Fakturer» for å lage og lagre faktura.</div>'
      : '<div class="knapper"><button class="secondary" onclick="window.print();">'+esc(skrivUtTekst)+'</button><button class="secondary" onclick="window.close();">Lukk</button></div>';
    const kopi = opts.kopi ? '<div class="preview kopi">KOPI – fakturaen er allerede opprettet.</div>' : '';
    const html = '<!DOCTYPE html><html lang="no"><head><meta charset="UTF-8"><title>'+esc(tittel)+' '+esc(nr||'')+'</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#222}.knapper{position:sticky;top:0;background:#fff;padding:12px 0 16px;border-bottom:2px solid #1f6feb;margin-bottom:18px;z-index:99999}button{border:0;border-radius:6px;padding:10px 14px;margin-right:8px;font-weight:bold}.primary{background:#1f6feb;color:#fff}.secondary{background:#1f6feb;color:#fff}.preview{margin:12px 0;padding:12px;border:2px dashed #d00;color:#d00;font-weight:bold}.kopi{border-color:#555;color:#333}.topp{display:flex;justify-content:space-between;gap:30px;align-items:flex-start;border-bottom:2px solid #222;padding-bottom:18px}h1{margin:0;font-size:30px;letter-spacing:1px}.right{text-align:right}.boks{margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:24px}.kort-print{border:1px solid #ddd;padding:14px}table{width:100%;border-collapse:collapse;margin-top:24px;font-size:14px}th,td{padding:8px;border-bottom:1px solid #ddd;vertical-align:top}th{text-align:left;background:#f4f6f8}.summer{margin-left:auto;margin-top:20px;width:320px}.summer td{border-bottom:0;padding:5px 0}.total{font-size:18px;font-weight:bold;border-top:2px solid #222;padding-top:8px}@media print{.knapper,.preview button,button{display:none}body{margin:0}}</style></head><body>'+knapper+kopi+'<div class="topp"><div><div>'+logoHtml+'</div><strong>'+esc(k.navn||'Klinikk')+'</strong><br>'+esc(k.adresse||'')+'<br>'+esc(k.telefon||'')+' '+esc(k.epost||'')+'</div><div class="right"><h1>'+esc(tittel)+'</h1><p><strong>Fakturanr:</strong> '+esc(nr||'FORHÅNDSVISNING')+'<br><strong>Dato:</strong> '+esc(dato)+'</p></div></div><div class="boks"><div class="kort-print"><strong>Kunde</strong><br>'+esc(kunde.navn||'')+'<br>'+esc(kunde.adresse||'')+'<br>'+esc(kunde.epost||'')+' '+esc(kunde.telefon||'')+'</div><div class="kort-print"><strong>Gjelder</strong><br>Veterinærbehandling, kjøring og varer/medisiner fra journal.</div></div><table><thead><tr><th>Beskrivelse</th><th>Behandler</th><th class="right">Antall</th><th class="right">Pris eks. mva</th><th class="right">Sum eks. mva</th></tr></thead><tbody>'+linjerHtml+'</tbody></table><table class="summer"><tr><td>Sum eks. mva</td><td class="right">'+kr(sum.eks)+' kr</td></tr><tr><td>MVA 25%</td><td class="right">'+kr(sum.mva)+' kr</td></tr><tr><td class="total">Å betale</td><td class="right total">'+kr(sum.inkl)+' kr</td></tr></table>'+(typeof hentFakturaVippsHtml==='function'?hentFakturaVippsHtml(k):'')+'</body></html>';
    const w = window.open('', '_blank');
    if (!w) { msg('adminOkonomiMelding', 'Kunne ikke åpne faktura. Tillat popup-vindu for siden.'); return; }
    w.document.open(); w.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(html) : html); w.document.close();
  }

  window.forhandsvisVetFakturaFraOversikt = function(journalId){
    msg('adminOkonomiMelding','');
    const journal = journals().find(j => String(j.id) === String(journalId));
    if (!journal) { msg('adminOkonomiMelding','Fant ikke journalen som skal forhåndsvises.'); return; }
    if (jErFakturert(journal)) { window.skrivUtVetFakturaFraOversikt(journal.fakturanr, false); return; }
    const eid = eierId(journal);
    const js = journals().filter(j => !jErFakturert(j) && String(eierId(j)) === String(eid));
    apneFakturaHtml('FAKTURA', 'FORHÅNDSVISNING', js.length ? js : [journal], { preview:true });
  };

  window.fakturerVetJournalFraOversikt = async function(journalId){
    msg('adminOkonomiMelding','');
    const journal = journals().find(j => String(j.id) === String(journalId));
    if (!journal) { msg('adminOkonomiMelding','Fant ikke journalen som skal faktureres.'); return; }
    if (jErFakturert(journal)) { msg('adminOkonomiMelding','Journalen er allerede fakturert. Åpner kopi.'); window.skrivUtVetFakturaFraOversikt(journal.fakturanr, true); return; }
    const eid = eierId(journal);
    const js = journals().filter(j => !jErFakturert(j) && String(eierId(j)) === String(eid));
    if (!js.length) { msg('adminOkonomiMelding','Fant ingen journaler å fakturere.'); return; }
    const navn = kundeFraJournal(journal).navn || 'denne dyreeieren';
    if (!confirm('Lage faktura for alle ikke-fakturerte journaler hos ' + navn + '?')) return;
    const nr = fakturanrNy();
    const ids = js.map(j => j.id).filter(Boolean);
    const { error } = await supabaseClient.from('vet_journal').update({ fakturert:true, fakturanr:nr }).in('id', ids);
    if (error) { msg('adminOkonomiMelding','Faktura ble ikke lagret på journal: ' + error.message); return; }
    js.forEach(j => { j.fakturert = true; j.fakturanr = nr; });
    window.vetFakturaer = vetFakturaer = window.byggVetFakturaerFraJournal();
    msg('adminOkonomiMelding','Faktura lagret på journal: ' + nr);
    try { if (typeof lastJournal === 'function') await lastJournal(); } catch(e) {}
    try { window.vetFakturaer = vetFakturaer = window.byggVetFakturaerFraJournal(); } catch(e) {}
    try { window.tegnAdminOkonomiOversikt(); } catch(e) {}
    try { if (typeof tegnAdminMvaOversikt === 'function') tegnAdminMvaOversikt(); } catch(e) {}
    apneFakturaHtml('FAKTURA', nr, js, { kopi:false });
    try { if (typeof visVetSide === 'function') visVetSide('okonomiSide'); } catch(e) {}
    try { window.tegnAdminOkonomiOversikt(); } catch(e) {}
    try { if (typeof tegnAdminMvaOversikt === 'function') tegnAdminMvaOversikt(); } catch(e) {}
  };

  window.skrivUtVetFakturaFraOversikt = function(fakturanr, kopi){
    msg('adminOkonomiMelding','');
    const nr = String(fakturanr || '').trim();
    const js = journals().filter(j => String(j.fakturanr || '').trim() === nr);
    if (!nr || !js.length) { msg('adminOkonomiMelding','Fant ikke fakturaen på journal. Oppdater oversikten og prøv igjen.'); return; }
    apneFakturaHtml(kopi ? 'FAKTURAKOPI' : 'FAKTURA', nr, js, { kopi:!!kopi });
  };
  window.skrivUtVetFakturaKopiFraOversikt = function(fakturanr){ window.skrivUtVetFakturaFraOversikt(fakturanr, true); };

  window.settVetFakturaBetaltFraOversiktFaktura = async function(fakturanr){
    msg('adminOkonomiMelding','');
    const nr = String(fakturanr || '').trim();
    const ids = journals().filter(j => String(j.fakturanr || '').trim() === nr).map(j => j.id).filter(Boolean);
    if (!ids.length) { msg('adminOkonomiMelding','Fant ikke fakturaen på journal.'); return; }
    const { error } = await supabaseClient.from('vet_journal').update({ betalingsstatus:'betalt' }).in('id', ids);
    if (error) { msg('adminOkonomiMelding','Kunne ikke lagre betalt-status: ' + error.message); return; }
    journals().forEach(j => { if (String(j.fakturanr||'').trim() === nr) j.betalingsstatus = 'betalt'; });
    window.vetFakturaer = vetFakturaer = window.byggVetFakturaerFraJournal();
    msg('adminOkonomiMelding','Faktura er satt som betalt.');
    try { window.tegnAdminOkonomiOversikt(); } catch(e) {}
  };

  window.lagVetKreditnotaFraOversiktFaktura = function(fakturanr){
    const nr = String(fakturanr || '').trim();
    const js = journals().filter(j => String(j.fakturanr || '').trim() === nr);
    if (!js.length) { msg('adminOkonomiMelding','Fant ikke fakturaen på journal.'); return; }
    apneFakturaHtml('KREDITNOTA', 'K-' + nr, js, { kopi:false });
  };

  window.lagVetPurringFraOversiktFaktura = function(fakturanr){
    const nr = String(fakturanr || '').trim();
    const js = journals().filter(j => String(j.fakturanr || '').trim() === nr);
    if (!js.length) { msg('adminOkonomiMelding','Fant ikke fakturaen på journal.'); return; }
    apneFakturaHtml('PURRING', nr, js, { kopi:false });
  };
})();
