/* === FIX 2026-07-07: Opprett dyreeier/dyr fra pasientlisten på ny klinikk ===
   Problem: Pasientlisten erstattet eierSide med trevisning. Knappene "Ny dyreeier"
   og "Nytt dyr" hadde enten ingen funksjon eller ble straks overskrevet av trevisningen.
   Denne patchen viser ekte lagringsskjema, beholder aktiv klinikk og kobler knappene på nytt. */
(function () {
  function qs(id){ return document.getElementById(id); }
  function val(id){ return String(qs(id)?.value || '').trim(); }
  function setv(id,v){ const el=qs(id); if(el) el.value = v ?? ''; }
  function esc(v){ return String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'); }
  function msg(id,t){ try{ if(typeof vetMelding==='function') vetMelding(id,t); else { const el=qs(id); if(el) el.textContent=t||''; } }catch(e){} }
  function owners(){ return Array.isArray(window.vetDyreeiere) ? window.vetDyreeiere : (typeof vetDyreeiere !== 'undefined' && Array.isArray(vetDyreeiere) ? vetDyreeiere : []); }


  function ensureFormCss(){
    if(document.getElementById('vetOpprettSkjemaCss')) return;
    const st=document.createElement('style');
    st.id='vetOpprettSkjemaCss';
    st.textContent = `
      #eierSide.vet-opprett-skjema .rad { display:grid !important; }
      #eierSide.vet-opprett-skjema > p.lite { display:block !important; }
      #eierSide.vet-opprett-skjema label { display:block !important; }
      #eierSide.vet-opprett-skjema input,
      #eierSide.vet-opprett-skjema select,
      #eierSide.vet-opprett-skjema textarea { display:block !important; }
      #eierSide.vet-opprett-skjema input[type="hidden"],
      #dyrSide.vet-opprett-skjema input[type="hidden"],
      #eierSide.vet-opprett-skjema #dyreeierVelgForDyr,
      #eierSide.vet-opprett-skjema #dyreeierDyrValg,
      #eierSide.vet-opprett-skjema #dyreeierListe { display:none !important; }
      #eierSide.vet-opprett-skjema #lagreDyreeierKnapp,
      #eierSide.vet-opprett-skjema .knapper button { display:inline-block !important; }
      #eierSide.vet-opprett-skjema #dyreeierMelding,
      #eierSide.vet-opprett-skjema #dyreeierDyrInfo { display:block !important; }
      #dyrSide.vet-opprett-skjema .rad { display:grid !important; }
      #dyrSide.vet-opprett-skjema label { display:block !important; }
      #dyrSide.vet-opprett-skjema input,
      #dyrSide.vet-opprett-skjema select,
      #dyrSide.vet-opprett-skjema textarea { display:block !important; }
      #dyrSide.vet-opprett-skjema .knapper button { display:inline-block !important; }
    `;
    document.head.appendChild(st);
  }

  function bindOwnerButton(){ const b=qs('lagreDyreeierKnapp'); if(b){ b.onclick=window.lagreDyreeier; b.addEventListener('click', window.lagreDyreeier, true); } }
  function bindAnimalButton(){ const b=qs('lagreDyrKnapp'); if(b){ b.onclick=window.lagreDyr; b.addEventListener('click', window.lagreDyr, true); } }

  function renderOwnerForm(){
    ensureFormCss();
    const side=qs('eierSide'); if(!side) return;
    side.classList.add('vet-opprett-skjema');
    window.__vetPasientSkjemaAktiv = 'eier';
    side.innerHTML = `
      <h2>Ny dyreeier</h2>
      <p class="lite">Dyreeieren lagres på aktiv/valgt klinikk.</p>
      <input id="dyreeierId" type="hidden">
      <div class="rad">
        <div><label for="dyreeierNavn">Navn</label><input id="dyreeierNavn" autocomplete="off"></div>
        <div><label for="dyreeierTelefon">Telefon</label><input id="dyreeierTelefon" autocomplete="off"></div>
      </div>
      <div class="rad">
        <div><label for="dyreeierEpost">E-post</label><input id="dyreeierEpost" autocomplete="off"></div>
        <div><label for="dyreeierAdresse">Adresse</label><input id="dyreeierAdresse" autocomplete="off"></div>
      </div>
      <input id="dyreeierVelgForDyr" type="hidden">
      <select id="dyreeierDyrValg" style="display:none"><option value="">Ingen dyr ennå</option></select>
      <p id="dyreeierDyrInfo" class="lite"></p>
      <div class="knapper">
        <button id="lagreDyreeierKnapp" type="button">Lagre dyreeier</button>
        <button type="button" class="secondary" onclick="window.vetTilbakePasientliste()">Tilbake til liste</button>
      </div>
      <div id="dyreeierMelding" class="melding"></div>
      <div id="dyreeierListe" style="display:none"></div>`;
    bindOwnerButton();
    setTimeout(function(){ const n=qs('dyreeierNavn'); if(n) n.focus(); }, 0);
  }

  function ownerOptions(selected){
    return '<option value="">Velg eier</option>' + owners().map(function(e){
      const id=String(e.id||''); return `<option value="${esc(id)}" ${String(selected||'')===id?'selected':''}>${esc(e.navn||'Uten navn')}</option>`;
    }).join('');
  }

  async function ensureOwnersThenRenderAnimal(selectedOwner){
    if(!owners().length && typeof window.lastDyreeiere === 'function') {
      try { await window.lastDyreeiere(); } catch(e) { console.warn('Kunne ikke laste dyreeiere', e); }
    }
    renderAnimalForm(selectedOwner);
  }

  function renderAnimalForm(selectedOwner){
    ensureFormCss();
    const side=qs('dyrSide'); if(!side) return;
    side.classList.add('vet-opprett-skjema');
    window.__vetPasientSkjemaAktiv = 'dyr';
    const eierId = selectedOwner || val('dyreeierId') || val('dyreeierVelgForDyr') || val('dyrEierValg') || window.__vetSistValgtDyreeierId || '';
    side.innerHTML = `
      <h2>Nytt dyr / pasient</h2>
      <p class="lite">Dyret lagres på samme klinikk som valgt dyreeier.</p>
      <input id="dyrId" type="hidden">
      <label for="dyrEierValg">Eier</label>
      <select id="dyrEierValg">${ownerOptions(eierId)}</select>
      <div class="rad">
        <div><label for="dyrNavn">Navn</label><input id="dyrNavn" autocomplete="off"></div>
        <div><label for="dyrArt">Art</label><input id="dyrArt" placeholder="Hund, katt, hest ..." autocomplete="off"></div>
        <div><label for="dyrRase">Rase</label><input id="dyrRase" autocomplete="off"></div>
      </div>
      <div class="rad">
        <div><label for="dyrFodselsdato">Fødselsdato</label><input id="dyrFodselsdato" type="date"></div>
        <div><label for="dyrKjonn">Kjønn</label><select id="dyrKjonn"><option value="">Velg</option><option>Hann</option><option>Hunn</option><option>Vallak</option><option>Ukjent</option></select></div>
        <div><label for="dyrIdmerking">ID/chip</label><input id="dyrIdmerking" autocomplete="off"></div>
      </div>
      <div class="knapper">
        <button id="lagreDyrKnapp" type="button">Lagre dyr</button>
        <button type="button" class="secondary" onclick="window.vetTilbakePasientliste()">Tilbake til liste</button>
      </div>
      <div id="dyrMelding" class="melding"></div>
      <div id="dyrListe" style="display:none"></div>`;
    bindAnimalButton();
    if(!owners().length) msg('dyrMelding','Fant ingen dyreeiere på denne klinikken. Opprett dyreeier først.');
    setTimeout(function(){ const n=qs('dyrNavn'); if(n) n.focus(); }, 0);
  }

  window.vetTilbakePasientliste = function(){
    const es=qs('eierSide'); if(es) es.classList.remove('vet-opprett-skjema');
    const ds=qs('dyrSide'); if(ds) ds.classList.remove('vet-opprett-skjema');
    window.__vetPasientSkjemaAktiv = '';
    try { if(typeof window.visVetSide === 'function') window.visVetSide('eierSide'); } catch(e) {}
    setTimeout(function(){ try { if(typeof window.vetTreOppdater === 'function') window.vetTreOppdater(); } catch(e){} }, 80);
  };

  window.vetTreNyDyreeier = window.nyDyreeier = function(e){
    if(e && e.preventDefault) e.preventDefault();
    window.__vetPasientSkjemaAktiv = 'eier';
    try { if(typeof window.__vetTreOriginalVisVetSide === 'function') window.__vetTreOriginalVisVetSide('eierSide'); else if(typeof window.visVetSide === 'function') window.visVetSide('eierSide'); } catch(err) {}
    setTimeout(renderOwnerForm, 60);
    return false;
  };

  window.vetTreNyttDyr = window.nyPasient = window.nyDyr = function(eierId){
    if(eierId && eierId.preventDefault) eierId.preventDefault();
    const valgt = (typeof eierId === 'string' ? eierId : '') || val('dyreeierId') || val('dyreeierVelgForDyr') || window.__vetSistValgtDyreeierId || '';
    window.__vetPasientSkjemaAktiv = 'dyr';
    try { if(typeof window.visVetSide === 'function') window.visVetSide('dyrSide'); } catch(err) {}
    setTimeout(function(){ ensureOwnersThenRenderAnimal(valgt); }, 60);
    return false;
  };

  // Husk sist valgte eier fra treet, slik at "Nytt dyr" kan forhåndsvelge riktig eier.
  const oldVelgEier = window.vetTreVelgEier;
  window.vetTreVelgEier = function(eierId){ window.__vetSistValgtDyreeierId = String(eierId||''); if(typeof oldVelgEier === 'function') return oldVelgEier(eierId); };

  // Hvis andre patcher tegner pasienttreet mens et skjema er aktivt, tegn skjemaet tilbake.
  const oldVis = window.visVetSide;
  if(typeof oldVis === 'function') {
    window.visVetSide = function(sideId){
      const r = oldVis.apply(this, arguments);
      if(sideId === 'eierSide' && window.__vetPasientSkjemaAktiv === 'eier') setTimeout(renderOwnerForm, 80);
      if(sideId === 'dyrSide' && window.__vetPasientSkjemaAktiv === 'dyr') setTimeout(function(){ ensureOwnersThenRenderAnimal(); }, 80);
      return r;
    };
  }

  // Etter lagring: behold skjema synlig, men oppdater lister/selects så ny eier straks kan brukes til nytt dyr.
  const oldSaveOwner = window.lagreDyreeier;
  if(typeof oldSaveOwner === 'function') {
    window.lagreDyreeier = async function(e){
      const r = await oldSaveOwner.apply(this, arguments);
      const lagret = val('dyreeierId') || val('dyreeierVelgForDyr');
      window.__vetSistValgtDyreeierId = lagret;
      if(window.__vetPasientSkjemaAktiv === 'eier') {
        setTimeout(function(){ msg('dyreeierMelding','Dyreeier lagret. Du kan nå trykke «Nytt dyr».'); }, 120);
      }
      return r;
    };
  }

  const oldSaveAnimal = window.lagreDyr;
  if(typeof oldSaveAnimal === 'function') {
    window.lagreDyr = async function(e){
      const r = await oldSaveAnimal.apply(this, arguments);
      window.__vetPasientSkjemaAktiv = '';
      setTimeout(function(){ try { if(typeof window.visVetSide === 'function') window.visVetSide('eierSide'); } catch(err){} }, 150);
      return r;
    };
  }
})();
