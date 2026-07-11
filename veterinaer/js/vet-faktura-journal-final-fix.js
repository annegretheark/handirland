/*
  Stabil faktura-fix 2026-07-07
  - Bruker vet_journal som sann kilde for fakturering.
  - Skriver aldri til tabellen public.fakturaer, fordi den ikke finnes i denne veterinærappen.
  - Fakturer kan bare kjøres én gang per fakturanummer/journalgruppe.
  - Neste forsøk på Fakturer åpner kopi.
  - Vis faktura for ikke-fakturert er bare forhåndsvisning med Fakturer og Lukk.
*/
(function () {
  'use strict';

  const STATUS_KEY = 'vet_faktura_status_v1';

  function esc(v) {
    return typeof htmlEscape === 'function' ? htmlEscape(v) : String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function kr(v) {
    return typeof formaterKr === 'function' ? formaterKr(v) : Number(v || 0).toLocaleString('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function msg(id, tekst) {
    if (typeof vetMelding === 'function') vetMelding(id, tekst || '');
  }

  function getStatusMap() {
    try { return JSON.parse(localStorage.getItem(STATUS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  function setStatus(fakturanr, patch) {
    const nr = String(fakturanr || '').trim();
    if (!nr) return;
    const map = getStatusMap();
    map[nr] = Object.assign({}, map[nr] || {}, patch || {});
    try { localStorage.setItem(STATUS_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function getStatus(fakturanr) {
    return getStatusMap()[String(fakturanr || '').trim()] || {};
  }

  function dyreeierIdForJournal(journal) {
    if (typeof finnDyreeierIdForJournal === 'function') return String(finnDyreeierIdForJournal(journal) || '');
    const dyr = (window.vetDyr || []).find(d => String(d.id) === String(journal?.dyr_id));
    return String(journal?.dyreeier_id || dyr?.dyreeier_id || dyr?.eier_id || '');
  }

  function journalerForFakturanr(fakturanr) {
    const nr = String(fakturanr || '').trim();
    if (!nr) return [];
    return (window.vetJournal || []).filter(j => String(j.fakturanr || '').trim() === nr);
  }

  function journalErFakturertTrygt(journal) {
    if (typeof journalErFakturert === 'function') return journalErFakturert(journal);
    return journal?.fakturert === true || String(journal?.fakturanr || '').trim() !== '';
  }

  function byggFakturaFraJournaler(fakturanr, journaler) {
    const nr = String(fakturanr || '').trim();
    let f = null;
    if (Array.isArray(window.vetFakturaer)) {
      f = window.vetFakturaer.find(x => String(x.fakturanr || x.faktura_nr || x.faktura_nummer || '').trim() === nr) || null;
    }
    if (f) return f;
    const sumEks = (journaler || []).reduce((s, j) => s + Number(j.belop_eks_mva || 0), 0);
    const st = getStatus(nr);
    return {
      id: nr,
      fakturanr: nr,
      dato: journaler?.[0]?.fakturadato || journaler?.[0]?.dato || new Date().toISOString().slice(0, 10),
      forfallsdato: journaler?.[0]?.forfallsdato || '',
      kunden_id: dyreeierIdForJournal(journaler?.[0]),
      eks_mva: sumEks,
      mva: sumEks * 0.25,
      inkl_mva: sumEks * 1.25,
      status: st.betalt ? 'betalt' : 'fakturert',
      betalingsstatus: st.betalt ? 'betalt' : 'ubetalt',
      betalt: st.betalt === true,
      er_kreditnota: st.kreditert === true
    };
  }

  function fakturaBetalt(fakturanr, faktura) {
    const st = getStatus(fakturanr);
    return st.betalt === true || faktura?.betalt === true || String(faktura?.betalingsstatus || '').toLowerCase() === 'betalt' || String(faktura?.status || '').toLowerCase() === 'betalt';
  }

  function fakturaKreditert(fakturanr, faktura) {
    const st = getStatus(fakturanr);
    return st.kreditert === true || faktura?.er_kreditnota === true || String(faktura?.status || '').toLowerCase().includes('kredit');
  }

  function linjerFraJournaler(journaler) {
    if (typeof lagFakturaLinjerFraJournaler === 'function') {
      const l = lagFakturaLinjerFraJournaler(journaler || []);
      if (Array.isArray(l) && l.length) return l;
    }
    return (journaler || []).map(j => ({
      tekst: j.type || j.notat || 'Veterinærbehandling',
      behandler: typeof finnBehandlerNavnForJournal === 'function' ? finnBehandlerNavnForJournal(j) : '',
      antall: 1,
      pris: Number(j.belop_eks_mva || 0),
      sum: Number(j.belop_eks_mva || 0)
    }));
  }

  function kundeFraJournaler(journaler, faktura) {
    if (typeof finnFakturaKunde === 'function') {
      const k = finnFakturaKunde(faktura);
      if (k && (k.navn || k.epost || k.telefon)) return k;
    }
    if (typeof finnFakturaKundeFraJournal === 'function') {
      const k = finnFakturaKundeFraJournal(journaler?.[0]);
      if (k) return k;
    }
    const eierId = dyreeierIdForJournal(journaler?.[0]);
    return (window.vetDyreeiere || []).find(e => String(e.id) === String(eierId)) || {};
  }

  function klinikk() {
    return (typeof hentFakturaKlinikk === 'function' ? hentFakturaKlinikk() : null) || window.vetAktivKlinikk || {};
  }

  function vippsHtml(k) {
    return typeof hentFakturaVippsHtml === 'function' ? hentFakturaVippsHtml(k || {}) : '';
  }

  function fakturaHtml({ fakturanr, journaler, kopi = false, preview = false, kreditnota = false, purring = false }) {
    journaler = journaler || [];
    const f = byggFakturaFraJournaler(fakturanr, journaler);
    const k = klinikk();
    const kunde = kundeFraJournaler(journaler, f);
    const linjer = linjerFraJournaler(journaler);
    const sumEks = linjer.reduce((s, l) => s + Number(l.sum || 0), 0) || Number(f.eks_mva || 0);
    const mva = kreditnota ? -(Math.abs(Number(f.mva || sumEks * 0.25))) : Number(f.mva || sumEks * 0.25);
    const inkl = kreditnota ? -(Math.abs(Number(f.inkl_mva || sumEks * 1.25))) : Number(f.inkl_mva || sumEks + Number(f.mva || sumEks * 0.25));
    const fakturaDato = f.dato || new Date().toISOString().slice(0, 10);
    const logoHtml = k.logo_url ? `<img src="${esc(k.logo_url)}" alt="Logo" style="max-height:90px;max-width:260px;object-fit:contain;">` : '';
    const h1 = kreditnota ? 'KREDITNOTA' : purring ? 'PURRING' : kopi ? 'FAKTURAKOPI' : 'FAKTURA';
    const nrTekst = preview ? 'FORHÅNDSVISNING' : (kreditnota ? 'K-' + fakturanr : fakturanr);
    const banner = preview
      ? '<div class="preview">FORHÅNDSVISNING – ikke fakturert. Trykk «Fakturer» for å lage og lagre faktura.</div>'
      : kopi
        ? '<div class="preview kopi">KOPI – fakturaen er allerede opprettet.</div>'
        : kreditnota
          ? '<div class="preview kredit">KREDITNOTA – fakturaen er kreditert.</div>'
          : purring
            ? '<div class="preview purring">PURRING – ubetalt faktura.</div>'
            : '';

    const dokumentNavn = kreditnota ? 'kreditnota' : kopi ? 'kopi' : 'faktura';
    const skrivUtTekst = 'Skriv ut ' + dokumentNavn;
    const knapper = preview
      ? `<div class="knapper"><button class="primary" onclick="if(window.opener&&window.opener.fakturerVetJournalFraOversikt){window.opener.fakturerVetJournalFraOversikt('${esc(journaler[0]?.id || '')}');}window.close();">Fakturer</button><button class="secondary" onclick="window.print();">${esc(skrivUtTekst)}</button><button class="secondary" onclick="window.close();">Lukk</button></div>`
      : `<div class="knapper"><button class="secondary" onclick="window.print();">${esc(skrivUtTekst)}</button><button class="secondary" onclick="window.close();">Lukk</button></div>`;

    const linjerHtml = linjer.length
      ? linjer.map(l => `<tr><td>${esc(l.tekst)}</td><td>${esc(l.behandler || '')}</td><td class="right">${kr(l.antall || 1)}</td><td class="right">${kr(l.pris || 0)}</td><td class="right">${kr(kreditnota ? -Math.abs(Number(l.sum || 0)) : Number(l.sum || 0))}</td></tr>`).join('')
      : `<tr><td>Veterinærbehandling</td><td></td><td class="right">1</td><td class="right">${kr(sumEks)}</td><td class="right">${kr(sumEks)}</td></tr>`;

    return `<!DOCTYPE html><html lang="no"><head><meta charset="UTF-8"><title>${esc(h1)} ${esc(nrTekst)}</title>
<style>
body{font-family:Arial,sans-serif;margin:24px;color:#222;background:#fff}.knapper{position:sticky;top:0;background:#fff;padding:12px 0 16px;border-bottom:2px solid #1f6feb;margin-bottom:18px;z-index:99999}button{border:0;border-radius:6px;padding:10px 14px;margin-right:8px;font-weight:bold}.primary{background:#1f6feb;color:#fff}.secondary{background:#1f6feb;color:#fff}.preview{margin:12px 0;padding:12px;border:2px dashed #d00;color:#d00;font-weight:bold}.kopi{border-color:#555;color:#333}.kredit{border-color:#b00020;color:#b00020}.purring{border-color:#b65f00;color:#b65f00}.topp{display:flex;justify-content:space-between;gap:30px;align-items:flex-start;border-bottom:2px solid #222;padding-bottom:18px}.right{text-align:right}h1{margin:0;font-size:30px;letter-spacing:1px}.boks{margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:24px}.kort-print{border:1px solid #ddd;padding:14px}table{width:100%;border-collapse:collapse;margin-top:24px;font-size:14px}th,td{padding:8px;border-bottom:1px solid #ddd;vertical-align:top}th{text-align:left;background:#f4f6f8}.summer{margin-left:auto;margin-top:20px;width:320px}.summer td{border-bottom:0;padding:5px 0}.total{font-size:18px;font-weight:bold;border-top:2px solid #222;padding-top:8px}@media(max-width:700px){body{margin:12px}.topp,.boks{display:block}.right{text-align:left}.summer{width:100%}}@media print{.knapper{display:none}body{margin:0}}
</style></head><body>${knapper}${banner}
<div class="topp"><div><div>${logoHtml}</div><strong>${esc(k.navn || 'Klinikk')}</strong><br>${esc(k.adresse || '')}<br>${esc(k.telefon || '')} ${esc(k.epost || '')}</div><div class="right"><h1>${h1}</h1><p><strong>Nr:</strong> ${esc(nrTekst)}<br><strong>Dato:</strong> ${esc(fakturaDato)}${f.forfallsdato ? '<br><strong>Forfall:</strong> ' + esc(f.forfallsdato) : ''}</p></div></div>
<div class="boks"><div class="kort-print"><strong>Kunde</strong><br>${esc(kunde.navn || '')}<br>${esc(kunde.adresse || '')}<br>${esc(kunde.epost || '')} ${esc(kunde.telefon || '')}</div><div class="kort-print"><strong>Gjelder</strong><br>Veterinærbehandling, kjøring og varer/medisiner fra journal.</div></div>
<table><thead><tr><th>Beskrivelse</th><th>Behandler</th><th class="right">Antall</th><th class="right">Pris eks. mva</th><th class="right">Sum eks. mva</th></tr></thead><tbody>${linjerHtml}</tbody></table>
<table class="summer"><tr><td>Sum eks. mva</td><td class="right">${kr(kreditnota ? -Math.abs(sumEks) : sumEks)} kr</td></tr><tr><td>Mva 25%</td><td class="right">${kr(mva)} kr</td></tr><tr><td class="total">${kreditnota ? 'Sum kreditert' : 'Å betale'}</td><td class="right total">${kr(inkl)} kr</td></tr></table>${vippsHtml(k)}
</body></html>`;
  }

  function writeWindow(w, html) {
    if (!w) return false;
    try { w.document.open(); w.document.write(window.vetSanitizeHtml ? window.vetSanitizeHtml(html) : html); w.document.close(); return true; } catch (e) { return false; }
  }

  function fakturaNrNy() {
    return 'VET-' + new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12);
  }

  function compactButton(label, cls, onclick, extra) {
    return `<button type="button" class="${cls || 'secondary'}" onclick="${onclick}" style="padding:2px 6px;font-size:11px;line-height:1.2;margin:1px 2px 1px 0;white-space:nowrap;" ${extra || ''}>${esc(label)}</button>`;
  }

  window.finnVetFakturaFraFakturanr = function (fakturanr) {
    const nr = String(fakturanr || '').trim();
    if (!nr) return null;
    const fraTabell = Array.isArray(window.vetFakturaer) ? window.vetFakturaer.find(f => String(f.fakturanr || f.faktura_nr || f.faktura_nummer || '').trim() === nr) : null;
    if (fraTabell) return fraTabell;
    const journaler = journalerForFakturanr(nr);
    if (!journaler.length) return null;
    return byggFakturaFraJournaler(nr, journaler);
  };

  window.tegnAdminOkonomiOversikt = function () {
    const liste = document.getElementById('adminOkonomiListe');
    const summer = document.getElementById('adminOkonomiSummer');
    if (!liste || !summer) return;

    const journaler = typeof hentAdminOkonomiJournaler === 'function' ? hentAdminOkonomiJournaler() : (window.vetJournal || []);
    const alle = window.vetJournal || [];
    const fakturertAlle = alle.filter(journalErFakturertTrygt);
    const ikkeFakturertAlle = alle.filter(j => !journalErFakturertTrygt(j));
    const sum = rader => rader.reduce((s, j) => s + Number(j.belop_eks_mva || 0), 0);

    summer.innerHTML = `<div class="okonomi-boks">Valgt visning<strong>${kr(sum(journaler))} kr</strong><span class="lite">${journaler.length} journal(er)</span></div><div class="okonomi-boks">Ikke fakturert<strong class="okonomi-advarsel">${kr(sum(ikkeFakturertAlle))} kr</strong><span class="lite">${ikkeFakturertAlle.length} journal(er)</span></div><div class="okonomi-boks">Fakturert<strong>${kr(sum(fakturertAlle))} kr</strong><span class="lite">${fakturertAlle.length} journal(er)</span></div>`;

    if (!journaler.length) {
      liste.innerHTML = '<p class="lite">Ingen journaler funnet for valgt filter.</p>';
      return;
    }

    const rows = journaler.map(j => {
      const id = esc(j.id || '');
      const nrRaw = String(j.fakturanr || '').trim();
      const nr = esc(nrRaw);
      const fakturert = journalErFakturertTrygt(j);
      const f = fakturert ? window.finnVetFakturaFraFakturanr(nrRaw) : null;
      const betalt = fakturert && fakturaBetalt(nrRaw, f);
      const kreditert = fakturert && fakturaKreditert(nrRaw, f);
      let handling = '';
      if (!fakturert) {
        handling += compactButton('Vis faktura', 'secondary', `forhandsvisVetFakturaFraOversikt('${id}')`);
        handling += compactButton('Fakturer', 'primary', `fakturerVetJournalFraOversikt('${id}')`);
      } else {
        handling += compactButton('Vis faktura', 'secondary', `skrivUtVetFakturaFraOversikt('${nr}', false)`);
        handling += compactButton('Kopi', 'secondary', `skrivUtVetFakturaFraOversikt('${nr}', true)`);
        handling += compactButton(kreditert ? 'Kreditert' : 'Krediter', 'danger', `lagVetKreditnotaFraOversiktFaktura('${nr}')`, kreditert ? 'disabled title="Faktura er kreditert"' : '');
        handling += compactButton(betalt ? 'Betalt' : 'Sett betalt', 'secondary', `settVetFakturaBetaltFraOversiktFaktura('${nr}')`, betalt ? 'disabled title="Faktura er allerede betalt"' : '');
        handling += compactButton('Purring', 'danger', `lagVetPurringFraOversiktFaktura('${nr}')`, betalt || kreditert ? 'disabled title="Ikke aktuelt"' : '');
      }

      return `<tr><td>${esc(j.dato || '')}</td><td>${esc(typeof hentJournalEierNavn === 'function' ? hentJournalEierNavn(j) : '')}</td><td>${esc(typeof hentJournalDyrNavn === 'function' ? hentJournalDyrNavn(j) : '')}</td><td>${esc(j.type || '')}</td><td>${fakturert ? 'Fakturert' : '<span class="okonomi-advarsel">Ikke fakturert</span>'}</td><td style="text-align:right;">${kr(j.belop_eks_mva || 0)} kr</td><td>${nr}</td><td class="vet-faktura-handlinger" style="white-space:nowrap;min-width:245px;">${handling}</td></tr>`;
    }).join('');

    liste.innerHTML = `<table class="okonomi-tabell"><thead><tr><th>Dato</th><th>Dyreeier</th><th>Dyr</th><th>Type</th><th>Status</th><th style="text-align:right;">Beløp eks. mva</th><th>Faktura</th><th>Handling</th></tr></thead><tbody>${rows}</tbody></table>`;
  };

  window.forhandsvisVetFakturaFraOversikt = function (journalId) {
    msg('adminOkonomiMelding', '');
    const journal = (window.vetJournal || []).find(j => String(j.id) === String(journalId));
    if (!journal) { msg('adminOkonomiMelding', 'Fant ikke journalen som skal forhåndsvises.'); return; }
    if (journalErFakturertTrygt(journal)) { window.skrivUtVetFakturaFraOversikt(journal.fakturanr, false); return; }
    const eierId = dyreeierIdForJournal(journal);
    const journaler = (window.vetJournal || []).filter(j => !journalErFakturertTrygt(j) && String(dyreeierIdForJournal(j)) === String(eierId));
    const w = window.open('', '_blank');
    if (!w) { msg('adminOkonomiMelding', 'Kunne ikke åpne forhåndsvisning. Tillat popup-vindu for siden.'); return; }
    writeWindow(w, fakturaHtml({ fakturanr: 'FORHÅNDSVISNING', journaler, preview: true }));
  };

  window.fakturerVetJournalFraOversikt = async function (journalId) {
    msg('adminOkonomiMelding', '');
    const journal = (window.vetJournal || []).find(j => String(j.id) === String(journalId));
    if (!journal) { msg('adminOkonomiMelding', 'Fant ikke journalen som skal faktureres.'); return; }
    if (journalErFakturertTrygt(journal)) {
      msg('adminOkonomiMelding', 'Journalen er allerede fakturert. Åpner kopi.');
      window.skrivUtVetFakturaFraOversikt(journal.fakturanr, true);
      return;
    }

    const eierId = dyreeierIdForJournal(journal);
    if (!eierId) { msg('adminOkonomiMelding', 'Fant ikke dyreeier for journalen.'); return; }
    const eier = (window.vetDyreeiere || []).find(e => String(e.id) === String(eierId));
    const journaler = (window.vetJournal || []).filter(j => !journalErFakturertTrygt(j) && String(dyreeierIdForJournal(j)) === String(eierId));
    if (!journaler.length) { msg('adminOkonomiMelding', 'Ingen ikke-fakturerte journaler å fakturere.'); return; }
    if (!confirm(`Lage faktura for alle ikke-fakturerte journaler hos ${eier?.navn || 'denne dyreeieren'}?`)) return;

    const w = window.open('', '_blank');
    if (w) writeWindow(w, '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Lager faktura</title></head><body style="font-family:Arial,sans-serif;margin:24px;"><p>Lager og lagrer faktura...</p></body></html>');

    const fakturanr = fakturaNrNy();
    const ids = journaler.map(j => j.id).filter(Boolean);
    const { error } = await supabaseClient.from('vet_journal').update({ fakturert: true, fakturanr }).in('id', ids);
    if (error) {
      const tekst = 'Faktura ble ikke lagret på journal: ' + error.message;
      msg('adminOkonomiMelding', tekst);
      if (w) writeWindow(w, '<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;margin:24px;"><p>' + esc(tekst) + '</p><button onclick="window.close()">Lukk</button></body></html>');
      return;
    }

    journaler.forEach(j => { j.fakturert = true; j.fakturanr = fakturanr; });
    msg('adminOkonomiMelding', 'Faktura lagret på journal: ' + fakturanr);
    if (w) writeWindow(w, fakturaHtml({ fakturanr, journaler, kopi: false }));
    try { if (typeof lastJournal === 'function') await lastJournal(); } catch (e) {}
    try { window.tegnAdminOkonomiOversikt(); } catch (e) {}
  };

  window.skrivUtVetFakturaFraOversikt = function (fakturanr, kopi) {
    msg('adminOkonomiMelding', '');
    const nr = String(fakturanr || '').trim();
    const journaler = journalerForFakturanr(nr);
    if (!nr || !journaler.length) { msg('adminOkonomiMelding', 'Fant ikke fakturaen på journalen. Oppdater oversikten og prøv igjen.'); return; }
    const w = window.open('', '_blank');
    if (!w) { msg('adminOkonomiMelding', 'Kunne ikke åpne faktura. Tillat popup-vindu for siden.'); return; }
    writeWindow(w, fakturaHtml({ fakturanr: nr, journaler, kopi: kopi === true }));
  };

  window.skrivUtVetFakturaKopiFraOversikt = function (fakturanr) {
    window.skrivUtVetFakturaFraOversikt(fakturanr, true);
  };

  window.settVetFakturaBetaltFraOversiktFaktura = async function (fakturanr) {
    const nr = String(fakturanr || '').trim();
    if (!nr) return;
    setStatus(nr, { betalt: true, betalt_dato: new Date().toISOString().slice(0, 10) });
    msg('adminOkonomiMelding', 'Faktura er satt som betalt lokalt: ' + nr);
    try { window.tegnAdminOkonomiOversikt(); } catch (e) {}
  };

  window.lagVetKreditnotaFraOversiktFaktura = function (fakturanr) {
    const nr = String(fakturanr || '').trim();
    const journaler = journalerForFakturanr(nr);
    if (!nr || !journaler.length) { msg('adminOkonomiMelding', 'Fant ikke fakturaen som skal krediteres.'); return; }
    if (fakturaKreditert(nr, window.finnVetFakturaFraFakturanr(nr))) { msg('adminOkonomiMelding', 'Fakturaen er allerede kreditert.'); return; }
    if (!confirm('Lage kreditnota for faktura ' + nr + '?')) return;
    setStatus(nr, { kreditert: true, kreditert_dato: new Date().toISOString().slice(0, 10) });
    const w = window.open('', '_blank');
    if (!w) { msg('adminOkonomiMelding', 'Kunne ikke åpne kreditnota. Tillat popup-vindu for siden.'); return; }
    writeWindow(w, fakturaHtml({ fakturanr: nr, journaler, kreditnota: true }));
    msg('adminOkonomiMelding', 'Kreditnota laget for faktura: ' + nr);
    try { window.tegnAdminOkonomiOversikt(); } catch (e) {}
  };

  window.lagVetPurringFraOversiktFaktura = function (fakturanr) {
    const nr = String(fakturanr || '').trim();
    const journaler = journalerForFakturanr(nr);
    if (!nr || !journaler.length) { msg('adminOkonomiMelding', 'Fant ikke fakturaen som skal purres.'); return; }
    if (fakturaBetalt(nr, window.finnVetFakturaFraFakturanr(nr))) { msg('adminOkonomiMelding', 'Fakturaen er allerede betalt.'); return; }
    const w = window.open('', '_blank');
    if (!w) { msg('adminOkonomiMelding', 'Kunne ikke åpne purring. Tillat popup-vindu for siden.'); return; }
    writeWindow(w, fakturaHtml({ fakturanr: nr, journaler, purring: true }));
    msg('adminOkonomiMelding', 'Purring laget for faktura: ' + nr);
  };

  // Tegn på nytt hvis økonomisiden allerede er åpen når filen lastes.
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
      try {
        if (document.getElementById('okonomiSide') && typeof window.tegnAdminOkonomiOversikt === 'function') {
          window.tegnAdminOkonomiOversikt();
        }
      } catch (e) { console.warn('Kunne ikke tegne fakturaoversikt:', e); }
    }, 0);
  }, { once: true });
})();
