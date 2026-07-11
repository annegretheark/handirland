window.VET_PASIENT_JOURNAL_UI_VERSION = "20260711-flat-animal-list-final";
/* Rett i Lomma Veterinær: stabil pasient/journal-flyt
   2026-06-12 layoutfix
   Lastes SIST fra index.html.
*/
(function(){
  let valgtEierId = "";
  let valgtDyrId = "";
  let journalOriginalParent = null;
  let journalOriginalNext = null;

  function qs(id){ return document.getElementById(id); }
  function arr(name){
    try { return Function("return (typeof " + name + " !== 'undefined' ? " + name + " : [])")() || []; }
    catch(e){ return []; }
  }
  function esc(v){
    return String(v ?? "")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");
  }
  function setv(id, v){ const el = qs(id); if (el) el.value = v ?? ""; }
  function datoNo(d){
    const s = String(d || "");
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const p = s.slice(0,10).split("-");
      return `${p[2]}.${p[1]}.${p[0]}`;
    }
    return s || "";
  }
  function kr(v){
    try { return typeof formaterKr === "function" ? formaterKr(v) : Number(v || 0).toFixed(2).replace(".", ","); }
    catch(e){ return Number(v || 0).toFixed(2).replace(".", ","); }
  }
  function eierIdForDyr(d){
    return d?.dyreeier_id || d?.eier_id || d?.kunde_id || d?.owner_id || d?.vet_dyreeiere?.id || d?.dyreeier?.id || "";
  }
  function dyrBildeUrl(d){
    return d?.bilde_url || d?.bilde || d?.foto_url || d?.profilbilde_url || d?.profil_bilde_url || d?.image_url || d?.bildeUrl || "";
  }
  function eiere(){ return arr("vetDyreeiere").slice().sort((a,b)=>String(a.navn||"").localeCompare(String(b.navn||""),"nb")); }
  function dyr(){ return arr("vetDyr").slice().sort((a,b)=>String(a.navn||"").localeCompare(String(b.navn||""),"nb")); }
  function journalErArkivert(j){
    return j?.arkivert === true || j?.aktiv === false || j?.slettet === true ||
      String(j?.status || "").toLowerCase() === "arkivert" ||
      !!j?.arkivert_at || !!j?.slettet_at;
  }
  function journalAlle(){ return arr("vetJournal").slice(); }
  function journal(){ return journalAlle().filter(j => !journalErArkivert(j)); }
  function journalArkiv(){ return journalAlle().filter(j => journalErArkivert(j)); }
  function finnEier(id){ return eiere().find(e => String(e.id||"") === String(id||"")) || null; }
  function finnDyr(id){ return dyr().find(d => String(d.id||"") === String(id||"")) || null; }
  function finnJournal(id){
    const key = String(id || "");
    const cached = window.__vetJournalRadCache && window.__vetJournalRadCache[key];
    if (cached) return cached;
    return journalAlle().find(j => String(j.id || "") === key) || null;
  }
  function dyrForEier(eierId){ return dyr().filter(d => String(eierIdForDyr(d)) === String(eierId || "")); }
  function sorterJournalListe(liste){
    return liste.sort((a,b)=>String(b.dato||"").localeCompare(String(a.dato||"")) || String(b.created_at||"").localeCompare(String(a.created_at||"")));
  }
  function journalForDyr(dyrId){
    return sorterJournalListe(journal().filter(j => String(j.dyr_id || j.vet_dyr?.id || "") === String(dyrId || "")));
  }
  function arkivJournalForDyr(dyrId){
    return sorterJournalListe(journalArkiv().filter(j => String(j.dyr_id || j.vet_dyr?.id || "") === String(dyrId || "")));
  }

  function cssOnce(){
    if (qs("vetLayoutFixCss")) return;
    const s = document.createElement("style");
    s.id = "vetLayoutFixCss";
    s.textContent = `
      #eierSide{overflow:visible!important;}
      #eierSide .vet-ren-toolbar{display:flex!important;gap:8px!important;flex-wrap:wrap!important;margin:8px 0 14px!important;}
      #eierSide .vet-eier-kort{
        width:100%!important;box-sizing:border-box!important;margin:8px 0!important;padding:0!important;
        border:1px solid #374151!important;border-radius:8px!important;background:#202528!important;overflow:hidden!important;
      }
      #eierSide .vet-eier-head,#eierSide .vet-dyr-head,#eierSide .vet-beh-head{
        width:100%!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;
        justify-content:space-between!important;gap:12px!important;text-align:left!important;padding:10px 12px!important;
        border:0!important;background:transparent!important;color:#f8fafc!important;cursor:pointer!important;font-size:14px!important;
        margin:0!important;min-height:0!important;line-height:1.25!important;
      }
      #eierSide .vet-eier-head:hover,#eierSide .vet-dyr-head:hover,#eierSide .vet-beh-head:hover{background:#26313a!important;}
      #eierSide .vet-eier-main,#eierSide .vet-dyr-main,#eierSide .vet-beh-main{display:flex!important;gap:10px!important;align-items:center!important;min-width:0!important;flex:1!important;}
      #eierSide .vet-eier-main strong,#eierSide .vet-dyr-main strong{font-size:16px!important;white-space:nowrap!important;}
      #eierSide .vet-meta{color:#cbd5e1!important;font-size:13px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;}
      #eierSide .vet-eier-count,#eierSide .vet-beh-sum{color:#f8fafc!important;font-size:13px!important;white-space:nowrap!important;}
      #eierSide .vet-dyr-liste{padding:6px 10px 10px!important;border-top:1px solid #374151!important;background:#151b20!important;}
      #eierSide .vet-dyr-kort{margin:5px 0!important;border:1px solid #1f6feb!important;border-radius:7px!important;background:#0f172a!important;overflow:hidden!important;}
      #eierSide .vet-dyr-rad-stabil{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:6px!important;align-items:center!important;background:#1f2427!important;}
      #eierSide .vet-dyr-rad-stabil .vet-dyr-head{background:transparent!important;border:0!important;}
      #eierSide .vet-nybehandling-direkteknapp{width:auto!important;margin:4px 8px 4px 0!important;padding:7px 10px!important;white-space:nowrap!important;font-size:13px!important;}
      #eierSide .vet-dyr-rad-med-knapp{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:6px!important;align-items:center!important;background:#1f2427!important;}
      #eierSide .vet-dyr-rad-med-knapp .vet-dyr-head{background:transparent!important;border:0!important;}
      #eierSide .vet-nybehandling-radknapp{width:auto!important;margin:4px 8px 4px 0!important;padding:7px 10px!important;white-space:nowrap!important;font-size:13px!important;}
      #eierSide .vet-behandling-panel{padding:10px!important;border-top:1px solid #1f6feb!important;background:#0b1220!important;}
      #eierSide .vet-panel-topp{display:flex!important;justify-content:space-between!important;align-items:flex-start!important;gap:10px!important;flex-wrap:wrap!important;margin-bottom:8px!important;}
      #eierSide .vet-panel-knapper{display:flex!important;gap:6px!important;flex-wrap:wrap!important;}
      #eierSide .vet-panel-knapper button{width:auto!important;margin:0!important;padding:8px 10px!important;}
      #eierSide .vet-beh-wrap{margin:4px 0!important;}

      #eierSide .vet-beh-row{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:6px!important;align-items:stretch!important;}
      #eierSide .vet-rediger-beh-knapp{margin:0!important;padding:8px 10px!important;white-space:nowrap!important;border-radius:6px!important;}
      #eierSide .vet-beh-head{border:1px solid #374151!important;border-radius:6px!important;background:#202528!important;}
      #eierSide .vet-beh-main{flex-direction:column!important;align-items:flex-start!important;gap:2px!important;}
      #eierSide .vet-tom{padding:9px 10px!important;color:#cbd5e1!important;font-size:14px!important;}
      #eierSide .vet-arkiv-detaljer{margin-top:10px!important;border-top:1px dashed #64748b!important;padding-top:8px!important;}
      #eierSide .vet-arkiv-detaljer summary{cursor:pointer!important;color:#cbd5e1!important;font-weight:700!important;margin-bottom:6px!important;}
      #eierSide .vet-beh-arkivert .vet-beh-head{opacity:.78!important;border-style:dashed!important;}

      #eierSide .vet-journal-apnet{
        margin:10px 0!important;padding:12px!important;border:2px solid #2563eb!important;border-radius:10px!important;
        background:#0f172a!important;color:#f8fafc!important;font-size:14px!important;line-height:1.35!important;clear:both!important;
      }
      #eierSide .vet-journal-topp{display:flex!important;justify-content:space-between!important;gap:8px!important;align-items:center!important;margin-bottom:8px!important;}
      #eierSide .vet-journal-lukk{width:auto!important;padding:7px 10px!important;}
      #eierSide .vet-journal-grid{display:grid!important;grid-template-columns:120px minmax(0,1fr)!important;gap:5px 12px!important;margin:8px 0!important;max-width:850px!important;}
      #eierSide .vet-journal-grid div:nth-child(odd){font-weight:700!important;color:#cbd5e1!important;}
      #eierSide .vet-journal-blokk{margin-top:8px!important;padding:8px!important;border:1px solid #374151!important;border-radius:8px!important;background:#111827!important;}
      #eierSide .vet-journal-bilderad{display:flex!important;gap:8px!important;flex-wrap:wrap!important;margin:8px 0 12px!important;padding:8px!important;border:1px solid #374151!important;border-radius:8px!important;background:#111827!important;}
      #eierSide .vet-journal-bilderad a{display:block!important;width:170px!important;text-decoration:none!important;color:inherit!important;}
      #eierSide .vet-journal-bilderad img{width:170px!important;height:120px!important;object-fit:cover!important;border-radius:8px!important;border:1px solid #374151!important;background:#020617!important;}
      #eierSide .vet-journal-bildetom{width:170px!important;height:120px!important;border:1px dashed #64748b!important;border-radius:8px!important;display:flex!important;align-items:center!important;justify-content:center!important;color:#94a3b8!important;background:#020617!important;}
      #eierSide .vet-journal-inline-form #journalSide,#eierSide .vet-journal-inline-form #journalSide.skjult{display:block!important;}

      #eierSide .vet-beh-wrap .vet-journal-apnet{margin:4px 0 6px 0!important;padding:8px!important;border-width:1px!important;border-radius:6px!important;background:#101827!important;}
      #eierSide .vet-beh-wrap .vet-journal-topp{margin-bottom:4px!important;}
      #eierSide .vet-beh-wrap .vet-journal-bilderad{margin:4px 0 6px 0!important;padding:5px!important;}
      #eierSide .vet-beh-wrap .vet-journal-bilderad a{width:92px!important;}
      #eierSide .vet-beh-wrap .vet-journal-bilderad img{width:92px!important;height:68px!important;}
      #eierSide .vet-beh-wrap .vet-journal-grid{grid-template-columns:72px minmax(0,1fr)!important;gap:3px 8px!important;margin:5px 0!important;}
      #eierSide .vet-beh-wrap .vet-journal-blokk{margin-top:5px!important;padding:6px!important;}

      #eierSide .vet-flat-list{display:grid!important;gap:6px!important;margin-top:10px!important;}
      #eierSide .vet-flat-row{display:grid!important;grid-template-columns:64px minmax(130px,1.1fr) minmax(110px,.8fr) minmax(150px,1fr) auto!important;gap:10px!important;align-items:center!important;width:100%!important;box-sizing:border-box!important;padding:8px 10px!important;border:1px solid #374151!important;border-radius:8px!important;background:#151b20!important;color:#f8fafc!important;cursor:pointer!important;text-align:left!important;}
      #eierSide .vet-flat-row:hover,#eierSide .vet-flat-row:focus-within{background:#202a31!important;border-color:#3b82f6!important;}
      #eierSide .vet-flat-thumb{width:56px!important;height:48px!important;object-fit:cover!important;border-radius:7px!important;border:1px solid #64748b!important;background:#020617!important;}
      #eierSide .vet-flat-placeholder{width:56px!important;height:48px!important;display:flex!important;align-items:center!important;justify-content:center!important;border-radius:7px!important;border:1px dashed #64748b!important;background:#020617!important;color:#94a3b8!important;font-size:20px!important;}
      #eierSide .vet-flat-name{font-weight:800!important;font-size:15px!important;}
      #eierSide .vet-flat-meta{font-size:13px!important;color:#cbd5e1!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;}
      #eierSide .vet-flat-image-button{width:auto!important;margin:0!important;padding:7px 10px!important;white-space:nowrap!important;font-size:13px!important;}
      #eierSide .vet-flat-detail{grid-column:1/-1!important;margin-top:-2px!important;}
      @media(max-width:700px){#eierSide .vet-flat-row{grid-template-columns:58px minmax(0,1fr) auto!important;}#eierSide .vet-flat-art,#eierSide .vet-flat-owner{grid-column:2!important;}#eierSide .vet-flat-image-button{grid-column:3!important;grid-row:1/span 3!important;}
        #eierSide .vet-eier-head,#eierSide .vet-dyr-head,#eierSide .vet-beh-head{flex-direction:column!important;align-items:flex-start!important;}
        #eierSide .vet-journal-grid{grid-template-columns:1fr!important;}
        #eierSide .vet-journal-bilderad a,#eierSide .vet-journal-bilderad img,#eierSide .vet-journal-bildetom{width:100%!important;height:auto!important;min-height:120px!important;}
      }
    `;
    document.head.appendChild(s);
  }

  async function hentJournalBilder(journalPostEllerId){
    const journalId = typeof journalPostEllerId === "object" && journalPostEllerId
      ? journalPostEllerId.id
      : journalPostEllerId;
    const j = (typeof journalPostEllerId === "object" && journalPostEllerId)
      ? journalPostEllerId
      : (window.__vetJournalRadCache?.[String(journalId || "")] || finnJournal(journalId));

    let bilder = [];
    if (j) {
      bilder = [].concat(j.vet_journal_bilder || []).concat(j.bilder || []);
      ["bilde_url","url","foto_url","journalbilde_url","journal_bilde_url","image_url","bilde","foto"].forEach(k => {
        if (j[k]) bilder.push({ bilde_url:j[k], bildetekst:"Journalbilde" });
      });
    }
    if (bilder.length) return bilder;
    if (!journalId || !window.supabaseClient) return [];

    const r = await supabaseClient
      .from("vet_journal_bilder")
      .select("*")
      .eq("journal_id", journalId)
      .order("created_at", { ascending:true });
    if (r.error) throw new Error("Kunne ikke hente journalbilder: " + (r.error.message || String(r.error)));
    return Array.isArray(r.data) ? r.data : [];
  }
  async function hentJournalVarer(journalPostEllerId){
    const journalId = typeof journalPostEllerId === "object" && journalPostEllerId
      ? journalPostEllerId.id
      : journalPostEllerId;
    const j = (typeof journalPostEllerId === "object" && journalPostEllerId)
      ? journalPostEllerId
      : (window.__vetJournalRadCache?.[String(journalId || "")] || finnJournal(journalId));
    if (j?.vet_journal_varer?.length) return j.vet_journal_varer;
    if (!journalId || !window.supabaseClient) return [];
    const r = await supabaseClient.from("vet_journal_varer").select("*").eq("journal_id", journalId);
    if (r.error) throw new Error("Kunne ikke hente journalvarer: " + (r.error.message || String(r.error)));
    return Array.isArray(r.data) ? r.data : [];
  }
  async function tryggMediaUrl(rad, standardBucket){
    rad = rad || {};
    const bucket = rad.storage_bucket || rad.bucket || standardBucket || "vet-bilder";
    const path = rad.bilde_path || rad.storage_path || rad.path || "";

    if (path && window.VetSecureMedia?.signedUrl) {
      try {
        const signed = await window.VetSecureMedia.signedUrl(bucket, path);
        if (signed) return signed;
      } catch (e) {
        console.warn("Kunne ikke signere bilde", { bucket, path, error:e });
      }
    }

    const eksisterende = rad.bilde_url || rad.url || rad.foto_url || rad.image_url || "";
    if (eksisterende && window.VetSecureMedia?.parseStorageUrl && window.VetSecureMedia?.signedUrl) {
      try {
        const parsed = window.VetSecureMedia.parseStorageUrl(eksisterende);
        if (parsed?.path) {
          const signed = await window.VetSecureMedia.signedUrl(parsed.bucket || bucket, parsed.path);
          if (signed) return signed;
        }
      } catch (e) {
        console.warn("Kunne ikke fornye eksisterende bilde-URL", e);
      }
    }
    return eksisterende;
  }

  async function bilderHtml(bilder, d){
    if (bilder && bilder.length) {
      const kort = [];
      for (const b of bilder) {
        const url = await tryggMediaUrl(b, "vet-bilder");
        if (!url) continue;
        kort.push(`<a href="${esc(url)}" target="_blank" rel="noopener" data-vet-storage-bucket="${esc(b.storage_bucket || "vet-bilder")}" data-vet-storage-path="${esc(b.bilde_path || b.storage_path || "")}">
          <img src="${esc(url)}" alt="${esc(b.bildetekst || b.filnavn || "Journalbilde")}" data-vet-storage-bucket="${esc(b.storage_bucket || "vet-bilder")}" data-vet-storage-path="${esc(b.bilde_path || b.storage_path || "")}">
          <span class="lite">${esc(b.bildetekst || b.filnavn || "")}</span>
        </a>`);
      }
      if (kort.length) return `<div class="vet-journal-bilderad">${kort.join("")}</div>`;
    }

    const profil = await tryggMediaUrl({
      bilde_url: dyrBildeUrl(d),
      bilde_path: d?.bilde_path,
      storage_bucket: d?.storage_bucket || "vet-bilder"
    }, "vet-bilder");
    if (profil) {
      return `<div class="vet-journal-bilderad"><a href="${esc(profil)}" target="_blank" rel="noopener" data-vet-storage-bucket="${esc(d?.storage_bucket || "vet-bilder")}" data-vet-storage-path="${esc(d?.bilde_path || "")}">
        <img src="${esc(profil)}" alt="${esc(d?.navn || "Journalbilde")}" data-vet-storage-bucket="${esc(d?.storage_bucket || "vet-bilder")}" data-vet-storage-path="${esc(d?.bilde_path || "")}">
        <span class="lite">Profilbilde / journalbilde</span>
      </a></div>`;
    }
    return `<div class="vet-journal-bilderad"><div class="vet-journal-bildetom">Ingen bilder lagret eller bildefilen finnes ikke i Storage</div></div>`;
  }
  async function journalHtml(journalPost, tittel){
    if (!journalPost) {
      return `<div class="vet-journal-apnet">
        <div class="vet-journal-topp"><strong>${esc(tittel || "Journal")}</strong><button type="button" class="secondary vet-journal-lukk" data-vet-action="lukk-journal">Lukk</button></div>
        <div class="vet-journal-blokk">Ingen tidligere behandling finnes.</div>
      </div>`;
    }
    const d = finnDyr(journalPost.dyr_id || journalPost.vet_dyr?.id) || journalPost.vet_dyr || {};
    const e = finnEier(eierIdForDyr(d) || journalPost.dyreeier_id) || d.vet_dyreeiere || {};
    const bilder = await hentJournalBilder(journalPost);
    const varer = await hentJournalVarer(journalPost);
    const varerDel = varer.length ? `<div class="vet-journal-blokk"><strong>Varer / medisiner</strong><ul>${varer.map(v => {
      const ant = Number(v.antall || 0), pris = Number(v.pris || 0), sum = Number(v.sum_eks_mva || (ant * pris));
      return `<li>${esc(v.varenavn || v.navn || "Vare")} - ${esc(ant)} x ${esc(kr(pris))} kr = ${esc(kr(sum))} kr</li>`;
    }).join("")}</ul></div>` : "";
    return `<div class="vet-journal-apnet">
      <div class="vet-journal-topp"><strong>${esc(tittel || "Journal")}</strong><div class="vet-panel-knapper"><button type="button" class="vet-rediger-beh-knapp" data-vet-action="rediger-behandling" data-journal-id="${esc(journalPost.id)}">Rediger behandling</button><button type="button" class="secondary vet-journal-lukk" data-vet-action="lukk-journal">Lukk</button></div></div>
      <div class="vet-journal-blokk"><strong>Åpnet tidligere behandling</strong></div>
      <strong>Bilder</strong>${await bilderHtml(bilder, d)}
      <div class="vet-journal-grid">
        <div>Dato</div><div>${esc(datoNo(journalPost.dato))}</div>
        <div>Dyr</div><div>${esc(d.navn || "")}</div>
        <div>Eier</div><div>${esc(e.navn || "")}</div>
        <div>Type</div><div>${esc(journalPost.type || "Behandling")}</div>
        <div>Behandler</div><div>${esc((typeof finnBehandlerNavnForJournal === "function" ? finnBehandlerNavnForJournal(journalPost) : "") || "")}</div>
      </div>
      <div class="vet-journal-blokk"><strong>Journalnotat</strong><div class="lite" style="white-space:normal;margin-top:4px;">${esc(journalPost.notat || "Ingen journalnotat skrevet.").replace(/\n/g,"<br>")}</div></div>
      ${journalPost.medisin_kladd ? `<div class="vet-journal-blokk"><strong>Medisin / reseptkladd</strong><div class="lite">${esc(journalPost.medisin_kladd).replace(/\n/g,"<br>")}</div></div>` : ""}
      <div class="vet-journal-blokk"><strong>Pris / kjøring</strong><br>
        <span class="lite">Fastpris: ${esc(kr(journalPost.fastpris || 0))} kr | Timer: ${esc(journalPost.timer || 0)} x ${esc(kr(journalPost.timepris || 0))} kr | Kjøring: ${esc(journalPost.km || 0)} km x ${esc(kr(journalPost.km_pris || 0))} kr | Sum: ${esc(kr(journalPost.belop_eks_mva || 0))} kr eks. mva</span>
      </div>${varerDel}
    </div>`;
  }

  async function apneTidligereBehandling(journalId, trigger){
    cssOnce();
    const j = finnJournal(journalId);
    if (!j) {
      console.error("Journalen finnes i den viste raden, men kunne ikke hentes", { journalId, cache: window.__vetJournalRadCache });
      alert("Fant ikke behandlingen i journaldataene. Oppdater siden og prøv igjen.");
      return false;
    }

    const clicked = trigger && trigger.nodeType === 1 ? trigger : document.activeElement;
    const row = clicked && clicked.closest
      ? clicked.closest(".vet-behandling-linje,.vet-beh-wrap,.vet-ren-beh-wrap,.vet-start-behlinje")
      : null;
    const panel = row && row.closest
      ? (row.closest(".vet-behandling-panel,.vet-ren-behandling,.vet-start-behandling") || row.parentElement)
      : qs("eierSide");
    if (!panel) return false;

    panel.querySelectorAll(".vet-journal-apnet:not(.vet-journal-inline-form)").forEach(x => x.remove());

    const detail = document.createElement("div");
    detail.className = "vet-journal-apnet";
    detail.dataset.journalId = String(journalId || "");
    detail.innerHTML = '<div class="lite">Henter journal og bilder ...</div>';

    if (row && row.matches && row.matches("button")) row.insertAdjacentElement("afterend", detail);
    else if (row) row.appendChild(detail);
    else panel.appendChild(detail);

    try {
      const html = await journalHtml(j, "Tidligere behandling");
      detail.outerHTML = window.vetSanitizeHtml ? window.vetSanitizeHtml(html) : html;
      const opened = panel.querySelector('.vet-journal-apnet[data-journal-id="' + CSS.escape(String(journalId)) + '"]') || panel.querySelector(".vet-journal-apnet");
      if (opened) opened.scrollIntoView({ behavior:"smooth", block:"nearest" });
    } catch (e) {
      console.error("Kunne ikke vise behandling", e);
      detail.innerHTML = '<div class="vet-journal-blokk"><strong>Behandlingen kunne ikke lastes.</strong><br><span class="lite">' + esc(e?.message || e) + '</span></div>';
    }
    return false;
  }

  function flyttJournalTil(host){
    const side = qs("journalSide");
    if (!side) { alert("Finner ikke journalbildet/journalSide i index.html."); return null; }
    if (!journalOriginalParent) { journalOriginalParent = side.parentNode; journalOriginalNext = side.nextSibling; }
    host.querySelectorAll(".vet-journal-inline-form").forEach(x => x.remove());
    const wrap = document.createElement("div");
    wrap.className = "vet-journal-apnet vet-journal-inline-form";
    wrap.innerHTML = `<div class="vet-journal-topp">
      <strong>Ny behandling</strong>
      <button type="button" class="secondary vet-journal-lukk" data-vet-action="lukk-nybehandling">Lukk</button>
    </div>
    <div id="vetForrigeBehandlingInline" class="vet-journal-blokk">Henter forrige behandling ...</div>`;
    host.appendChild(wrap);
    wrap.appendChild(side);
    side.classList.remove("skjult");
    side.style.display = "block";
    return wrap;
  }
  window.vetLukkNyBehandlingInline = function(){
    const side = qs("journalSide");
    if (side && journalOriginalParent) {
      side.classList.add("skjult"); side.style.display = "none";
      if (journalOriginalNext) journalOriginalParent.insertBefore(side, journalOriginalNext);
      else journalOriginalParent.appendChild(side);
    }
    document.querySelectorAll(".vet-journal-inline-form").forEach(x => x.remove());
  };
  async function apneNyBehandling(dyrId){
    cssOnce();
    const d = finnDyr(dyrId);
    if (!d) { alert("Fant ikke dyret. Trykk Oppdater og prøv igjen."); return false; }
    const eid = eierIdForDyr(d);
    if (!eid) { alert("Dette dyret mangler sikker eierkobling. Rediger dyret og velg riktig dyreeier først."); return false; }

    valgtEierId = String(eid);
    valgtDyrId = String(d.id || "");

    try { window.vetRedigerJournalId = ""; } catch(e) {}
    try { fjernNyBehandlingFraRedigering(); } catch(e) {}
    try { if (typeof window.vetLukkNyBehandlingInline === "function") window.vetLukkNyBehandlingInline(); } catch(e) {}

    // Vis KUN journalbildet. Dette er bevisst direkte og overstyrer gammel menylogikk/caching.
    document.querySelectorAll("#klinikkSide,#eierSide,#dyrSide,#prisSide,#lagerSide,#journalSide,#fakturaSide,#okonomiSide,#backupSide,#lagerLoggSide,#journalLoggSide,#vetJournalApningsloggSide").forEach(el => {
      if (!el) return;
      el.classList.add("skjult");
      el.style.display = "none";
    });
    const side = qs("journalSide");
    if (!side) { alert("Finner ikke journalbildet/journalSide i index.html."); return false; }
    side.classList.remove("skjult");
    side.style.display = "";

    function velgSelect(id, verdi){
      const el = qs(id);
      if (!el) return false;
      el.value = String(verdi || "");
      return String(el.value || "") === String(verdi || "");
    }

    function fyllAlt(){
      try { if (typeof fyllJournalDyreeierValg === "function") fyllJournalDyreeierValg(); } catch(e) {}
      velgSelect("journalDyreeierValg", eid);
      try {
        const eierValg = qs("journalDyreeierValg");
        if (eierValg) eierValg.dispatchEvent(new Event("change", { bubbles:true }));
      } catch(e) {}
      try { if (typeof fyllDyrValg === "function") fyllDyrValg(); } catch(e) {}
      velgSelect("journalDyrValg", d.id);
      try {
        const dyrValg = qs("journalDyrValg");
        if (dyrValg) dyrValg.dispatchEvent(new Event("change", { bubbles:true }));
      } catch(e) {}
    }

    // Noen av de gamle filene fyller nedtrekkene asynkront. Vi prøver flere ganger,
    // så knappen virker selv om Chrome/serveren har litt etterslep.
    let forsok = 0;
    const timer = setInterval(function(){
      forsok += 1;
      fyllAlt();
      const okEier = String(qs("journalDyreeierValg")?.value || "") === String(eid);
      const okDyr = String(qs("journalDyrValg")?.value || "") === String(d.id || "");
      if ((okEier && okDyr) || forsok >= 12) {
        clearInterval(timer);

        setv("journalDato", new Date().toISOString().slice(0,10));
        ["journalNotat","journalMedisin","journalMedisinKladd","journalBildeTekst","journalVareNavn","journalVarePris"].forEach(id => setv(id, ""));
        ["journalFastpris","journalTimepris","journalTimer","journalKm"].forEach(id => setv(id, ""));

        try { if (typeof settStandardKmPrisFraKlinikk === "function") settStandardKmPrisFraKlinikk(); } catch(e) {}
        try { if (typeof fyllPrisValg === "function") fyllPrisValg(); } catch(e) {}
        try { if (typeof fyllJournalBilValg === "function") fyllJournalBilValg(); } catch(e) {}
        try { if (typeof fyllJournalBilVareValg === "function") fyllJournalBilVareValg(); } catch(e) {}
        try { if (typeof oppdaterJournalSum === "function") oppdaterJournalSum(); } catch(e) {}

        const lagre = qs("lagreJournalKnapp");
        if (lagre) lagre.textContent = "Lagre journal";
        const h = side.querySelector("h2");
        if (h) h.textContent = "Ny behandling";
        const msg = qs("journalMelding");
        if (msg) {
          msg.textContent = okDyr
            ? "Ny behandling for " + (d.navn || "valgt dyr") + "."
            : "Journalbildet er åpnet. Velg dyret hvis det ikke allerede står riktig.";
        }
        side.scrollIntoView({ behavior:"smooth", block:"start" });
        const notat = qs("journalNotat");
        if (notat) notat.focus();
      }
    }, 80);

    return false;
  }


  function sumFraJournalSkjema(){
    const fast = Number(qs("journalFastpris")?.value || 0);
    const timer = Number(qs("journalTimer")?.value || 0);
    const timepris = Number(qs("journalTimepris")?.value || 0);
    const km = Number(qs("journalKm")?.value || 0);
    const kmpris = Number(qs("journalKmPris")?.value || 0);
    return fast + (timer * timepris) + (km * kmpris);
  }

  function fjernNyBehandlingFraRedigering(){
    const ekstra = qs("vetNyBehandlingFraRedigeringKnapp");
    if (ekstra) ekstra.remove();
  }

  function visNyBehandlingFraRedigeringKnapp(dyrId){
    fjernNyBehandlingFraRedigering();
    const lagreBtn = qs("lagreJournalKnapp");
    if (!lagreBtn || !dyrId) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "vetNyBehandlingFraRedigeringKnapp";
    btn.className = "secondary";
    btn.style.marginLeft = "8px";
    btn.textContent = "Ny behandling";
    btn.onclick = function(ev){
      if (ev) { try { ev.preventDefault(); ev.stopPropagation(); } catch(e) {} }
      const aktivtDyrId = qs("journalDyrValg")?.value || dyrId;
      window.vetRedigerJournalId = "";
      const lagre = qs("lagreJournalKnapp");
      if (lagre) lagre.textContent = "Lagre journal";
      fjernNyBehandlingFraRedigering();
      apneNyBehandling(aktivtDyrId);
      return false;
    };

    lagreBtn.insertAdjacentElement("afterend", btn);
  }

  function settRedigeringsmodus(journalId, dyrId){
    window.vetRedigerJournalId = String(journalId || "");
    const btn = qs("lagreJournalKnapp");
    if (btn) btn.textContent = window.vetRedigerJournalId ? "Lagre endring" : "Lagre journal";
    if (window.vetRedigerJournalId) visNyBehandlingFraRedigeringKnapp(dyrId || qs("journalDyrValg")?.value || "");
    else fjernNyBehandlingFraRedigering();
    const msg = qs("journalMelding");
    if (msg && window.vetRedigerJournalId) msg.textContent = "Redigerer eksisterende behandling. Nye bilder kan fortsatt legges til som ny opplasting senere.";
  }

  async function apneRedigerBehandling(journalId, trigger){
    cssOnce();
    const j = finnJournal(journalId);
    if (!j) { alert("Fant ikke behandlingen som skal redigeres."); return false; }

    const dyrId = String(j.dyr_id || j.vet_dyr?.id || "");
    const d = finnDyr(dyrId) || j.vet_dyr || {};
    const eid = String(eierIdForDyr(d) || j.dyreeier_id || "");
    valgtEierId = eid;
    valgtDyrId = dyrId;

    // Redigering åpner samme journalbilde som Ny behandling, men med eksisterende verdier.
    try { if (typeof window.vetLukkNyBehandlingInline === "function") window.vetLukkNyBehandlingInline(); } catch(e) {}
    try { if (typeof window.visVetSide === "function") window.visVetSide("journalSide"); else if (typeof visVetSide === "function") visVetSide("journalSide"); } catch(e) {}

    setTimeout(function(){
      const side = qs("journalSide");
      if (side) {
        try {
          document.querySelectorAll("#klinikkSide,#eierSide,#dyrSide,#prisSide,#lagerSide,#journalSide,#fakturaSide,#okonomiSide,#backupSide").forEach(el => {
            el.classList.add("skjult");
            el.style.display = "none";
          });
        } catch(e) {}
        side.classList.remove("skjult");
        side.style.display = "";
      }

      try { if (typeof fyllJournalDyreeierValg === "function") fyllJournalDyreeierValg(); } catch(e) {}
      setv("journalDyreeierValg", eid);
      try {
        const eierValg = qs("journalDyreeierValg");
        if (eierValg) eierValg.dispatchEvent(new Event("change", { bubbles:true }));
      } catch(e) {}

      setTimeout(function(){
        try { if (typeof fyllDyrValg === "function") fyllDyrValg(); } catch(e) {}
        setv("journalDyrValg", dyrId);
        try {
          const dyrValg = qs("journalDyrValg");
          if (dyrValg) dyrValg.dispatchEvent(new Event("change", { bubbles:true }));
        } catch(e) {}

        setv("journalDato", String(j.dato || "").slice(0,10) || new Date().toISOString().slice(0,10));
        setv("journalNotat", j.notat || "");
        setv("journalMedisin", j.medisin_kladd || "");
        setv("journalMedisinKladd", j.medisin_kladd || "");
        setv("journalFastpris", j.fastpris || 0);
        setv("journalTimepris", j.timepris || 0);
        setv("journalTimer", j.timer || 0);
        setv("journalKm", j.km || 0);
        setv("journalKmPris", j.km_pris || 0);
        setv("journalBildeTekst", "");

        try { if (typeof fyllPrisValg === "function") fyllPrisValg(); } catch(e) {}
        try { if (typeof fyllJournalBilValg === "function") fyllJournalBilValg(); } catch(e) {}
        try { if (typeof fyllJournalBilVareValg === "function") fyllJournalBilVareValg(); } catch(e) {}
        try { if (typeof oppdaterJournalSum === "function") oppdaterJournalSum(); } catch(e) {}

        settRedigeringsmodus(j.id, dyrId);
        const h = qs("journalSide")?.querySelector("h2");
        if (h) h.textContent = "Rediger behandling";
        const msg = qs("journalMelding");
        if (msg) msg.textContent = "Redigerer tidligere behandling. Trykk Lagre endring når du er ferdig.";
        const notat = qs("journalNotat");
        if (notat) notat.focus();
        if (side) side.scrollIntoView({ behavior:"smooth", block:"start" });
      }, 80);
    }, 120);
    return false;
  }

  async function lagreRedigertJournal(ev){
    const journalId = String(window.vetRedigerJournalId || "");
    if (!journalId) return true;
    if (ev) { try { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } catch(e) {} }
    const j = finnJournal(journalId);
    if (!j) { alert("Fant ikke journalen som skulle redigeres."); return false; }
    const rad = {
      dato: qs("journalDato")?.value || j.dato || new Date().toISOString().slice(0,10),
      dyr_id: qs("journalDyrValg")?.value || j.dyr_id || j.vet_dyr?.id || null,
      notat: qs("journalNotat")?.value || "",
      medisin_kladd: qs("journalMedisin")?.value || "",
      fastpris: Number(qs("journalFastpris")?.value || 0),
      timepris: Number(qs("journalTimepris")?.value || 0),
      timer: Number(qs("journalTimer")?.value || 0),
      km: Number(qs("journalKm")?.value || 0),
      km_pris: Number(qs("journalKmPris")?.value || 0)
    };
    rad.belop_eks_mva = sumFraJournalSkjema() || Number(j.belop_eks_mva || 0);

    const msg = qs("journalMelding");
    if (msg) msg.textContent = "Lagrer endring ...";
    try {
      const { error } = await supabaseClient.from("vet_journal").update(rad).eq("id", journalId);
      if (error) throw error;
      Object.assign(j, rad);
      window.vetRedigerJournalId = "";
      fjernNyBehandlingFraRedigering();
      const btn = qs("lagreJournalKnapp");
      if (btn) btn.textContent = "Lagre journal";
      const h = qs("journalSide")?.querySelector("h2");
      if (h) h.textContent = "Journal / behandling";
      if (msg) msg.textContent = "Endringen er lagret.";
      try { if (typeof lastVetData === "function") await lastVetData(); } catch(e) {}
      try { byggPasienter(); } catch(e) {}
      return false;
    } catch(e) {
      if (msg) msg.textContent = "Kunne ikke lagre endring: " + (e?.message || e);
      else alert("Kunne ikke lagre endring: " + (e?.message || e));
      return false;
    }
  }

  function kobleRedigerLagring(){
    const btn = qs("lagreJournalKnapp");
    if (!btn || btn.dataset.vetEditHook === "1") return;
    btn.dataset.vetEditHook = "1";
    btn.addEventListener("click", function(ev){
      if (window.vetRedigerJournalId) return lagreRedigertJournal(ev);
      return true;
    }, true);
  }

  function behandlingPanel(d){
    const linjer = journalForDyr(d.id);
    const arkivLinjer = arkivJournalForDyr(d.id);
    const renderJournalRad = (j, arkivert) => {
        const tekst = String(j.notat || j.medisin_kladd || j.type || "").replace(/\s+/g," ").trim();
        const sum = Number(j.belop_eks_mva || 0) * 1.25;
        const arkivMeta = arkivert ? ` <span class="vet-meta">ARKIVERT${j.arkivert_at ? " " + esc(datoNo(j.arkivert_at)) : ""}</span>` : "";
        return `<div id="vetBehWrap_${esc(j.id)}" class="vet-beh-wrap ${arkivert ? "vet-beh-arkivert" : ""}">
          <div class="vet-beh-row">
            <button type="button" class="vet-beh-head" data-vet-action="apne-journal" data-journal-id="${esc(j.id)}">
              <div class="vet-beh-main"><strong>${esc(datoNo(j.dato))} · ${esc(j.type || "Behandling")}</strong>${arkivMeta}<span class="vet-meta">${esc(tekst ? (tekst.length > 130 ? tekst.slice(0,130) + "..." : tekst) : "Ingen notattekst")}</span></div>
              <span class="vet-beh-sum">${sum ? esc(kr(sum)) + " kr" : ""}</span>
            </button>
            <div class="vet-panel-knapper">
              ${arkivert ? "" : `<button type="button" class="secondary vet-rediger-beh-knapp" data-vet-action="rediger-behandling" data-journal-id="${esc(j.id)}">Rediger</button><button type="button" class="danger vet-arkiver-beh-knapp" data-vet-action="arkiver-journal" data-journal-id="${esc(j.id)}">Arkiver</button>`}
            </div>
          </div>
        </div>`;
      };
    return `<div id="vetBehandlingPanel_${esc(d.id)}" class="vet-behandling-panel">
      <div class="vet-panel-topp">
        <div><strong>${esc(d.navn || "Dyr")} - tidligere behandlinger</strong>
          <div class="lite">Eier: ${esc(finnEier(eierIdForDyr(d))?.navn || "")} | ${esc(d.art || "")} | ${esc(d.rase || "")}</div>
        </div>
        <div class="vet-panel-knapper">
<button type="button" class="vet-nybehandling-radknapp" data-vet-action="ny-behandling" data-dyr-id="${esc(d.id)}">Ny behandling</button>
<button type="button" class="secondary" data-vet-action="rediger-dyr" data-dyr-id="${esc(d.id)}">Rediger dyr</button>
        </div>
      </div>
      ${linjer.length ? linjer.map(j => renderJournalRad(j, false)).join("") : '<div class="vet-tom">Ingen aktive behandlinger på dette dyret ennå.</div>'}
      ${arkivLinjer.length ? `<details class="vet-arkiv-detaljer"><summary>Arkiv (${arkivLinjer.length})</summary>${arkivLinjer.map(j => renderJournalRad(j, true)).join("")}</details>` : ""}
    </div>`;
  }

  function flatOwnerName(d){
    return d?.vet_dyreeiere?.navn || d?.dyreeier?.navn || finnEier(eierIdForDyr(d))?.navn || "Ikke registrert";
  }
  async function flatAnimalImageUrl(d){
    const direct = dyrBildeUrl(d);
    const path = d?.bilde_path || d?.profilbilde_path || d?.storage_path || "";
    const bucket = d?.storage_bucket || d?.bilde_bucket || "vet-bilder";
    if (path) {
      try {
        if (window.VetSecureMedia?.signedUrl) {
          const signed = await window.VetSecureMedia.signedUrl(bucket, String(path).replace(/^\/+/, ""));
          if (signed) return signed;
        }
        if (window.supabaseClient?.storage) {
          const { data, error } = await window.supabaseClient.storage.from(bucket).createSignedUrl(String(path).replace(/^\/+/, ""), 3600);
          if (!error && data?.signedUrl) return data.signedUrl;
        }
      } catch(e) { console.warn("Kunne ikke hente dyrebilde", d?.id, e); }
    }
    return direct || "";
  }
  async function hydrateFlatAnimalImages(list){
    for (const d of list) {
      const holder = document.querySelector('.vet-flat-row[data-dyr-id="' + CSS.escape(String(d.id || "")) + '"] [data-vet-flat-image]');
      const btn = document.querySelector('.vet-flat-row[data-dyr-id="' + CSS.escape(String(d.id || "")) + '"] .vet-flat-image-button');
      if (!holder) continue;
      const url = await flatAnimalImageUrl(d);
      if (!url) { if (btn) btn.disabled = true; continue; }
      holder.innerHTML = '<img class="vet-flat-thumb" src="' + esc(url) + '" alt="Bilde av ' + esc(d.navn || "dyr") + '" data-full-url="' + esc(url) + '" loading="lazy">';
      if (btn) { btn.disabled = false; btn.dataset.imageUrl = url; }
    }
  }
  function byggPasienter(){
    const side = qs("eierSide");
    if (!side || window.__vetPasientSkjemaAktiv) return;
    cssOnce();
    const alleDyr = dyr();
    const rows = alleDyr.map(d => {
      const dId = String(d.id || "");
      const valgt = valgtDyrId === dId;
      const artRase = [d.art, d.rase].filter(Boolean).join(" / ") || "Art/rase ikke registrert";
      return `<div class="vet-flat-row" data-dyr-id="${esc(dId)}" role="button" tabindex="0" data-vet-action="velg-dyr">
        <span data-vet-flat-image><span class="vet-flat-placeholder">📷</span></span>
        <span><span class="vet-flat-name">${esc(d.navn || "Uten navn")}</span></span>
        <span class="vet-flat-meta vet-flat-art">${esc(artRase)}</span>
        <span class="vet-flat-meta vet-flat-owner">Eier: ${esc(flatOwnerName(d))}</span>
        <button type="button" class="secondary vet-flat-image-button" data-vet-action="apne-dyr-bilde" data-dyr-id="${esc(dId)}" disabled>Åpne bilde</button>
        ${valgt ? `<div class="vet-flat-detail">${behandlingPanel(d)}</div>` : ""}
      </div>`;
    }).join("");
    side.innerHTML = `<h2>Alle dyr</h2>
      <div class="vet-ren-toolbar">
        <button type="button" class="secondary" data-vet-action="oppdater">Oppdater</button>
        <button type="button" class="secondary" data-vet-action="ny-dyreeier">Ny dyreeier</button>
        <button type="button" class="secondary" data-vet-action="nytt-dyr">Nytt dyr</button>
      </div>
      <div class="vet-flat-list">${rows || '<div class="vet-tom">Ingen dyr registrert.</div>'}</div>
      <input id="dyreeierId" type="hidden"><input id="dyreeierVelgForDyr" type="hidden"><div id="dyreeierMelding" class="melding"></div>`;
    hydrateFlatAnimalImages(alleDyr);
  }



  window.arkiverVetJournal = async function(journalId, ev){
    if (ev) { try { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } catch(e) {} }
    const id = String(journalId || "");
    if (!id) { alert("Fant ikke journalen som skal arkiveres."); return false; }
    const j = finnJournal(id);
    const navn = j?.type || j?.dato || "denne journalen";
    if (!confirm("Arkivere " + navn + "? Journalen slettes ikke, men skjules fra aktiv oversikt.")) return false;
    try {
      if (!window.supabaseClient) throw new Error("Mangler Supabase-klient.");
      let rpcOk = false;
      if (typeof supabaseClient.rpc === "function") {
        const { error } = await supabaseClient.rpc("vet_arkiver_journal", { p_journal_id: id, p_grunn: "Arkivert fra GUI" });
        if (!error) rpcOk = true;
        else if (!String(error.message || "").match(/function .*vet_arkiver_journal|Could not find/i)) throw error;
      }
      if (!rpcOk) {
        const { error } = await supabaseClient.from("vet_journal").update({ arkivert:true, arkivert_at:new Date().toISOString(), status:"arkivert", aktiv:false }).eq("id", id);
        if (error) throw error;
      }
      try { if (typeof lastVetData === "function") await lastVetData(); } catch(e) {}
      byggPasienter();
      return false;
    } catch(e) {
      alert("Kunne ikke arkivere journal: " + (e?.message || e));
      return false;
    }
  };

  window.vetSamletVelgEier = function(eierId){ valgtEierId = valgtEierId === String(eierId) ? "" : String(eierId || ""); valgtDyrId = ""; byggPasienter(); return false; };
  window.vetSamletVelgDyr = function(dyrId){ const d = finnDyr(dyrId); if (!d) return false; valgtEierId = String(eierIdForDyr(d) || ""); valgtDyrId = valgtDyrId === String(dyrId) ? "" : String(dyrId || ""); byggPasienter(); return false; };
  window.vetSamletApneJournal = function(journalId, ev){
    if (ev) { try{ev.preventDefault();ev.stopPropagation();}catch(e){} }
    const trigger = ev?.currentTarget || document.activeElement || null;
    apneTidligereBehandling(journalId, trigger);
    return false;
  };
  window.vetSamletRedigerBehandling = function(journalId, ev){ if (ev) { try{ev.preventDefault();ev.stopPropagation();}catch(e){} } apneRedigerBehandling(journalId, ev?.currentTarget || null); return false; };
  window.vetSamletNyBehandling = function(dyrId, ev){
    if (ev) {
      try { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } catch(e) {}
    }
    if (!dyrId) {
      alert("Fant ikke valgt dyr for ny behandling.");
      return false;
    }
    try {
      apneNyBehandling(dyrId);
    } catch(e) {
      alert("Kunne ikke åpne ny behandling: " + (e?.message || e));
    }
    return false;
  };
  window.vetSamletOppdater = async function(){ try { if (typeof lastDyreeiere === "function") await lastDyreeiere(); } catch(e) {} try { if (typeof lastDyr === "function") await lastDyr(); } catch(e) {} try { if (typeof lastJournal === "function") await lastJournal(); } catch(e) {} byggPasienter(); return false; };

  window.vetRenNyBehandling = window.vetSamletNyBehandling;
  window.vetToggleInlineBehandling = window.vetSamletApneJournal;
  window.vetApneEksisterendeBehandling = window.vetSamletApneJournal;

  const gammelVisVetSide = window.visVetSide || (typeof visVetSide === "function" ? visVetSide : null);
  window.visVetSide = function(id){
    if (id === "eierSide") {
      if (gammelVisVetSide) gammelVisVetSide.call(this, id);
      setTimeout(byggPasienter, 0);
      return;
    }
    return gammelVisVetSide ? gammelVisVetSide.call(this, id) : undefined;
  };
  try { visVetSide = window.visVetSide; } catch(e) {}

  function init(){
    cssOnce();
    kobleRedigerLagring();
    const eierSide = qs("eierSide");
    if (eierSide && !eierSide.classList.contains("skjult") && eierSide.style.display !== "none") byggPasienter();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
  // Ryddet: init kjøres én gang. Ingen forsinket load-repaint.

  document.addEventListener("click", function(ev){
    const btn = ev.target && ev.target.closest ? ev.target.closest("button[data-vet-action], a[data-vet-action]") : null;
    if (!btn) return;

    const action = btn.getAttribute("data-vet-action") || "";
    if (!action) return;

    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();

    try {
      if (action === "velg-eier") return window.vetSamletVelgEier(btn.getAttribute("data-eier-id"));
      if (action === "velg-dyr") return window.vetSamletVelgDyr(btn.getAttribute("data-dyr-id"));
      if (action === "ny-behandling") {
        const dyrId = btn.getAttribute("data-dyr-id");
        if (!dyrId) { alert("Fant ikke valgt dyr for ny behandling."); return false; }
        return apneNyBehandling(dyrId);
      }
      if (action === "apne-journal") return apneTidligereBehandling(btn.getAttribute("data-journal-id"), btn);
      if (action === "rediger-behandling") return apneRedigerBehandling(btn.getAttribute("data-journal-id"), btn);
      if (action === "arkiver-journal") return window.arkiverVetJournal(btn.getAttribute("data-journal-id"), ev);
      if (action === "lukk-journal") { const box = btn.closest(".vet-journal-apnet"); if (box) box.remove(); return false; }
      if (action === "lukk-nybehandling") { if (typeof window.vetLukkNyBehandlingInline === "function") window.vetLukkNyBehandlingInline(); return false; }
      if (action === "oppdater") return window.vetSamletOppdater();
      if (action === "ny-dyreeier") { if (typeof window.nyDyreeier === "function") return window.nyDyreeier(ev); alert("Kunne ikke åpne skjema for ny dyreeier."); return false; }
      if (action === "nytt-dyr") { const fn = window.nyDyr || window.nyPasient; if (typeof fn === "function") return fn.call(window, ev); alert("Kunne ikke åpne skjema for nytt dyr."); return false; }
      if (action === "apne-dyr-bilde") { const url = btn.dataset.imageUrl || btn.closest(".vet-flat-row")?.querySelector("img[data-full-url]")?.dataset.fullUrl || ""; if (!url) { alert("Dette dyret har ikke et tilgjengelig bilde."); return false; } window.open(url, "_blank", "noopener,noreferrer"); return false; }
      if (action === "rediger-dyr") { try { redigerDyr(btn.getAttribute("data-dyr-id")); } catch(e) { alert("Kunne ikke åpne dyr: " + (e?.message || e)); } return false; }
    } catch(e) {
      alert("Kunne ikke utføre handling: " + (e?.message || e));
      return false;
    }
  }, true);

})();
