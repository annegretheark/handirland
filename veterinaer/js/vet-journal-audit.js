/* Veterinaer journal-apningslogg
   Logger hvem som apner journaler med dato/tid. Selve loggen skal ikke endres.
   Kun feltet feil_notat kan oppdateres hvis journalen ble apnet ved en feil.
*/
(function () {
  'use strict';
  if (window.__vetJournalAudit20260709) return;
  window.__vetJournalAudit20260709 = true;

  const TABELL = 'vet_journal_apningslogg';
  const nyligLogget = new Map();

  function $(id) { return document.getElementById(id); }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) {
    return txt(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function db() { return window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null); }
  function klinikkId() { return window.vetAktivKlinikkId || localStorage.getItem('vetAktivKlinikkId') || null; }
  function brukerNavn() { return window.vetInnloggetBrukerNavn || window.vetInnloggetEpost || localStorage.getItem('vetInnloggetEpost') || ''; }
  function brukerEpost() { return window.vetInnloggetEpost || localStorage.getItem('vetInnloggetEpost') || ''; }
  function klinikkBrukerId() { return window.vetInnloggetKlinikkBrukerId || null; }
  function authUserId() { return window.vetInnloggetAuthUserId || null; }
  async function hentAuthUserId() {
    const cached = authUserId();
    if (cached) return cached;
    try {
      const cli = db();
      const res = cli && cli.auth && cli.auth.getUser ? await cli.auth.getUser() : null;
      const id = res?.data?.user?.id || '';
      if (id) window.vetInnloggetAuthUserId = id;
      return id || null;
    } catch(e) {
      return null;
    }
  }
  function erAdmin() {
    const r = String(window.vetKlinikkRolle || window.vetInnloggetRolle || '').toLowerCase();
    return window.vetErSystemAdmin === true || window.vetErAdmin === true || ['admin','administrator','systemadmin','sysadmin','sysadm'].includes(r);
  }

  function journalFraId(journalId) {
    const id = String(journalId || '');
    const liste = Array.isArray(window.vetJournal) ? window.vetJournal : [];
    return liste.find(j => String(j.id || '') === id) || null;
  }
  function journalDyrNavn(j) { return j?.vet_dyr?.navn || j?.dyr_navn || ''; }
  function journalEierNavn(j) { return j?.vet_dyr?.vet_dyreeiere?.navn || j?.eier_navn || ''; }

  async function loggJournalApnet(journalId, kilde) {
    const cli = db();
    const id = txt(journalId);
    if (!cli || !id) return;

    const key = id + '|' + txt(kilde);
    const now = Date.now();
    const sist = nyligLogget.get(key) || 0;
    if (now - sist < 5000) return;
    nyligLogget.set(key, now);

    const j = journalFraId(id);
    const authId = await hentAuthUserId();
    const kid = j?.klinikk_id || klinikkId();
    if (!authId || !kid) {
      console.warn('Journal-apningslogg hoppet over: mangler innlogget bruker eller klinikk.');
      return;
    }
    const payload = {
      journal_id: id,
      klinikk_id: kid,
      apnet_at: new Date().toISOString(),
      auth_user_id: authId,
      klinikk_bruker_id: klinikkBrukerId(),
      bruker_epost: brukerEpost() || null,
      bruker_navn: brukerNavn() || null,
      dyr_id: j?.dyr_id || null,
      dyr_navn: journalDyrNavn(j) || null,
      dyreeier_id: j?.vet_dyr?.dyreeier_id || j?.dyreeier_id || null,
      journal_dato: j?.dato || null,
      journal_type: j?.type || null,
      dyreeier_navn: journalEierNavn(j) || null,
      kilde: kilde || 'journal',
      feil_notat: null
    };

    try {
      const res = await cli.from(TABELL).insert([payload]);
      if (res.error) console.warn('Journal-apningslogg ble ikke lagret:', res.error.message || res.error);
    } catch (e) {
      console.warn('Journal-apningslogg feilet:', e);
    }
  }

  function finnJournalIdFraKlikk(el) {
    if (!el) return '';
    const dataId = el.dataset?.journalId || el.getAttribute?.('data-journal-id') || '';
    if (dataId) return dataId;
    const kort = el.closest?.('[id^="journalKort_"]');
    if (kort && kort.id) return kort.id.replace(/^journalKort_/, '');
    const onclick = String(el.getAttribute?.('onclick') || '');
    const m = onclick.match(/(?:toggleJournalDetaljer|vetApneEksisterendeBehandling)\(['"]?([^'")]+)['"]?\)/);
    return m ? m[1] : '';
  }

  const originalToggle = window.toggleJournalDetaljer;
  if (typeof originalToggle === 'function' && !originalToggle.__auditWrapped) {
    const wrapped = function (id) {
      const r = originalToggle.apply(this, arguments);
      loggJournalApnet(id, 'toggleJournalDetaljer');
      return r;
    };
    wrapped.__auditWrapped = true;
    window.toggleJournalDetaljer = wrapped;
  }

  const originalApne = window.vetApneEksisterendeBehandling;
  if (typeof originalApne === 'function' && !originalApne.__auditWrapped) {
    const wrapped2 = function (id) {
      const r = originalApne.apply(this, arguments);
      loggJournalApnet(id, 'vetApneEksisterendeBehandling');
      return r;
    };
    wrapped2.__auditWrapped = true;
    window.vetApneEksisterendeBehandling = wrapped2;
  }

  document.addEventListener('click', function (ev) {
    const el = ev.target && ev.target.closest ? ev.target.closest('.vet-journal-linje,[id^="journalKort_"],button,a') : null;
    if (!el) return;
    const id = finnJournalIdFraKlikk(el);
    if (!id) return;
    setTimeout(() => loggJournalApnet(id, 'klikk'), 0);
  }, true);

  function sikreAuditPanel() {
    let panel = $('vetJournalAuditPanel');
    if (panel) return panel;

    const root = $('vetJournalAuditGuiRoot') || $('journalSide');
    if (!root) return null;
    panel = document.createElement('div');
    panel.id = 'vetJournalAuditPanel';
    panel.className = 'listekort';
    panel.style.marginTop = '16px';
    panel.innerHTML = `
      <h3>Journal-åpningslogg</h3>
      <p class="lite">Viser hvem som har åpnet journaler, med dato og tid. Loggpostene kan ikke endres. Kun feltet “åpnet ved en feil” kan fylles ut.</p>
      <div class="rad">
        <div><label for="vetJournalAuditFilter">Søk</label><input id="vetJournalAuditFilter" placeholder="Søk etter bruker, dyr, eier eller journal-id"></div>
        <div style="align-self:end;"><button id="vetOppdaterJournalAuditKnapp" type="button" class="secondary">Oppdater logg</button></div>
      </div>
      <div id="vetJournalAuditMelding" class="melding"></div>
      <div id="vetJournalAuditListe"></div>
    `;
    root.appendChild(panel);
    const btn = $('vetOppdaterJournalAuditKnapp');
    if (btn) btn.onclick = lastJournalAuditLogg;
    const filter = $('vetJournalAuditFilter');
    if (filter) filter.oninput = () => tegnJournalAuditLogg(window.vetJournalAuditLogg || []);
    return panel;
  }

  function melding(t) { const el = $('vetJournalAuditMelding'); if (el) el.textContent = t || ''; }

  async function lastJournalAuditLogg() {
    sikreAuditPanel();
    const cli = db();
    if (!cli) { melding('Supabase er ikke lastet.'); return []; }
    melding('Henter journal-åpningslogg...');

    let q = cli.from(TABELL).select('*').order('apnet_at', { ascending: false }).limit(200);
    const kid = klinikkId();
    if (!window.vetErSystemAdmin && kid) q = q.eq('klinikk_id', kid);

    const res = await q;
    if (res.error) {
      melding('Kunne ikke hente journal-åpningslogg: ' + res.error.message + '. Kjør SQL-filen vet_journal_apningslogg.sql først.');
      return [];
    }
    window.vetJournalAuditLogg = res.data || [];
    melding('');
    tegnJournalAuditLogg(window.vetJournalAuditLogg);
    return window.vetJournalAuditLogg;
  }

  function tegnJournalAuditLogg(rows) {
    const liste = $('vetJournalAuditListe');
    if (!liste) return;
    const filter = txt($('vetJournalAuditFilter')?.value).toLowerCase();
    let data = Array.isArray(rows) ? rows.slice() : [];
    if (filter) {
      data = data.filter(r => [r.journal_id, r.bruker_navn, r.bruker_epost, r.dyr_navn, r.dyreeier_navn, r.feil_notat]
        .some(v => txt(v).toLowerCase().includes(filter)));
    }
    if (!data.length) {
      liste.innerHTML = '<p class="lite">Ingen loggposter funnet.</p>';
      return;
    }
    liste.innerHTML = `
      <div style="overflow:auto;">
        <table style="width:100%;border-collapse:collapse;min-width:820px;">
          <thead><tr>
            <th style="text-align:left;padding:6px;border-bottom:1px solid #374151;">Dato/tid</th>
            <th style="text-align:left;padding:6px;border-bottom:1px solid #374151;">Bruker</th>
            <th style="text-align:left;padding:6px;border-bottom:1px solid #374151;">Journal</th>
            <th style="text-align:left;padding:6px;border-bottom:1px solid #374151;">Pasient/eier</th>
            <th style="text-align:left;padding:6px;border-bottom:1px solid #374151;">Åpnet ved en feil</th>
          </tr></thead>
          <tbody>${data.map(r => {
            const d = r.apnet_at ? new Date(r.apnet_at).toLocaleString('nb-NO') : '';
            const feil = esc(r.feil_notat || '');
            const kanEditere = erAdmin() || txt(r.auth_user_id) === txt(authUserId()) || txt(r.klinikk_bruker_id) === txt(klinikkBrukerId());
            return `<tr>
              <td style="padding:6px;border-bottom:1px solid #273244;white-space:nowrap;">${esc(d)}</td>
              <td style="padding:6px;border-bottom:1px solid #273244;"><strong>${esc(r.bruker_navn || '')}</strong><br><span class="lite">${esc(r.bruker_epost || '')}</span></td>
              <td style="padding:6px;border-bottom:1px solid #273244;">${esc(r.journal_id || '')}<br><span class="lite">${esc(r.kilde || '')}</span></td>
              <td style="padding:6px;border-bottom:1px solid #273244;">${esc(r.dyr_navn || '')}<br><span class="lite">${esc(r.dyreeier_navn || '')}</span></td>
              <td style="padding:6px;border-bottom:1px solid #273244;">
                <textarea data-audit-id="${esc(r.id)}" ${kanEditere ? '' : 'disabled'} placeholder="Fyll ut hvis journalen ble åpnet ved en feil" style="min-height:44px;width:100%;">${feil}</textarea>
                ${kanEditere ? `<button type="button" class="secondary" data-lagre-audit="${esc(r.id)}">Lagre feilnotat</button>` : ''}
              </td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </div>`;

    liste.querySelectorAll('[data-lagre-audit]').forEach(btn => {
      btn.onclick = async function () {
        const id = btn.getAttribute('data-lagre-audit');
        const felt = liste.querySelector('[data-audit-id="' + CSS.escape(id) + '"]');
        await lagreFeilnotat(id, felt ? felt.value : '');
      };
    });
  }

  async function lagreFeilnotat(id, tekst) {
    const cli = db();
    if (!cli || !id) return;
    const res = await cli.from(TABELL).update({ feil_notat: txt(tekst), feil_markert_at: new Date().toISOString() }).eq('id', id);
    if (res.error) { melding('Kunne ikke lagre feilnotat: ' + res.error.message); return; }
    melding('Feilnotat lagret. Selve loggposten er uendret.');
    await lastJournalAuditLogg();
  }

  const originalVisVetSide = window.visVetSide;
  if (typeof originalVisVetSide === 'function' && !originalVisVetSide.__auditPanelWrapped) {
    const wrapped = function (id) {
      const r = originalVisVetSide.apply(this, arguments);
      if (String(id) === 'vetJournalApningsloggSide' || String(id) === 'journalSide') setTimeout(() => { sikreAuditPanel(); lastJournalAuditLogg(); }, 250);
      return r;
    };
    wrapped.__auditPanelWrapped = true;
    window.visVetSide = wrapped;
  }

  window.vetLoggJournalApnet = loggJournalApnet;
  window.vetLastJournalAuditLogg = lastJournalAuditLogg;
  window.vetTegnJournalAuditLogg = tegnJournalAuditLogg;
  window.vetSikreJournalAuditPanel = sikreAuditPanel;

  // Ryddet: panel sikres én gang uten forsinket load-redraw.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sikreAuditPanel, { once:true });
  else sikreAuditPanel();
})();
