
/* ENDLIG: Ny behandling fra alle pasientliste-knapper */
(function () {
  function getGlobal(name, fallback) {
    try {
      const v = Function("return (typeof " + name + " !== 'undefined' ? " + name + " : undefined)")();
      return v === undefined ? fallback : v;
    } catch(e) { return fallback; }
  }

  function setv(id, v) {
    const el = document.getElementById(id);
    if (el) el.value = v == null ? "" : v;
  }

  function finnEierIdForDyr(d) {
    return d?.dyreeier_id || d?.eier_id || d?.kunde_id || d?.owner_id || d?.vet_dyreeiere?.id || d?.dyreeier?.id || "";
  }

  function finnDyrIdFraKnapp(btn) {
    if (!btn) return "";
    let id = btn.getAttribute("data-dyr-id") || "";
    if (id) return id;

    const onclick = btn.getAttribute("onclick") || "";
    const m = onclick.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (m) return m[0];

    const panel = btn.closest("[id^='vetBehandlingPanel_']");
    if (panel && panel.id) return panel.id.replace("vetBehandlingPanel_", "");

    const kort = btn.closest(".vet-dyr-kort");
    if (kort) {
      const b = kort.querySelector("button[data-dyr-id]");
      if (b) return b.getAttribute("data-dyr-id") || "";
    }
    return "";
  }

  function apneJournalForDyr(dyrId) {
    const dyrListe = getGlobal("vetDyr", []) || [];
    const d = dyrListe.find(x => String(x.id || "") === String(dyrId || ""));

    if (!d) {
      alert("Fant ikke dyret for ny behandling. Trykk Oppdater og prøv igjen.");
      return false;
    }

    const eierId = finnEierIdForDyr(d);
    if (!eierId) {
      alert("Dyret mangler eierkobling.");
      return false;
    }

    try { if (typeof window.vetLukkNyBehandlingInline === "function") window.vetLukkNyBehandlingInline(); } catch(e) {}
    try { window.vetRedigerJournalId = ""; } catch(e) {}

    document.querySelectorAll("#klinikkSide,#eierSide,#dyrSide,#prisSide,#lagerSide,#journalSide,#fakturaSide,#okonomiSide,#backupSide,#lagerLoggSide,#journalLoggSide,#vetJournalApningsloggSide").forEach(function(el) {
      if (!el) return;
      el.classList.add("skjult");
      el.style.display = "none";
    });

    const side = document.getElementById("journalSide");
    if (!side) {
      alert("Fant ikke journalbildet.");
      return false;
    }
    side.classList.remove("skjult");
    side.style.display = "";

    setTimeout(function () {
      try { if (typeof fyllJournalDyreeierValg === "function") fyllJournalDyreeierValg(); } catch(e) {}
      setv("journalDyreeierValg", eierId);
      const eierValg = document.getElementById("journalDyreeierValg");
      if (eierValg) {
        try { eierValg.dispatchEvent(new Event("change", { bubbles:true })); } catch(e) {}
      }

      setTimeout(function () {
        try { if (typeof fyllDyrValg === "function") fyllDyrValg(); } catch(e) {}
        setv("journalDyrValg", d.id);
        const dyrValg = document.getElementById("journalDyrValg");
        if (dyrValg) {
          try { dyrValg.dispatchEvent(new Event("change", { bubbles:true })); } catch(e) {}
        }

        setv("journalDato", new Date().toISOString().slice(0,10));
        ["journalNotat","journalMedisin","journalMedisinKladd","journalBildeTekst","journalVareNavn","journalVarePris"].forEach(id => setv(id, ""));
        ["journalFastpris","journalTimepris","journalTimer","journalKm"].forEach(id => setv(id, ""));

        try { if (typeof settStandardKmPrisFraKlinikk === "function") settStandardKmPrisFraKlinikk(); } catch(e) {}
        try { if (typeof fyllPrisValg === "function") fyllPrisValg(); } catch(e) {}
        try { if (typeof fyllJournalBilValg === "function") fyllJournalBilValg(); } catch(e) {}
        try { if (typeof fyllJournalBilVareValg === "function") fyllJournalBilVareValg(); } catch(e) {}
        try { if (typeof oppdaterJournalSum === "function") oppdaterJournalSum(); } catch(e) {}

        const lagre = document.getElementById("lagreJournalKnapp");
        if (lagre) lagre.textContent = "Lagre journal";
        const h = document.querySelector("#journalSide h2");
        if (h) h.textContent = "Ny behandling";
        const msg = document.getElementById("journalMelding");
        if (msg) msg.textContent = "Ny behandling for " + (d.navn || "valgt dyr") + ".";
        side.scrollIntoView({ behavior:"smooth", block:"start" });
        const notat = document.getElementById("journalNotat");
        if (notat) notat.focus();
      }, 100);
    }, 100);
    return false;
  }

  window.vetApneJournalForDyr = apneJournalForDyr;

  document.addEventListener("click", function (ev) {
    const btn = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!btn || !btn.closest("#eierSide")) return;

    const tekst = String(btn.textContent || "").trim().toLowerCase();
    const erNyBehandling = btn.matches(".vet-nybehandling-radknapp,[data-dyr-id],.vet-nybehandling-direkte") || tekst === "ny behandling";
    if (!erNyBehandling) return;

    const dyrId = finnDyrIdFraKnapp(btn);
    if (!dyrId) return;

    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    return apneJournalForDyr(dyrId);
  }, true);
})();