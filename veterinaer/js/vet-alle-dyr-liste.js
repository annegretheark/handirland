(function () {
  'use strict';

  const VERSION = '20260711-all-animals-visible-v1';
  window.VET_ALLE_DYR_LISTE_VERSION = VERSION;

  function esc(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function getAnimals() {
    if (Array.isArray(window.vetDyr)) return window.vetDyr;
    try {
      if (typeof vetDyr !== 'undefined' && Array.isArray(vetDyr)) return vetDyr;
    } catch (_) {}
    return [];
  }

  function getOwners() {
    if (Array.isArray(window.vetDyreeiere)) return window.vetDyreeiere;
    try {
      if (typeof vetDyreeiere !== 'undefined' && Array.isArray(vetDyreeiere)) return vetDyreeiere;
    } catch (_) {}
    return [];
  }

  function ownerName(animal) {
    const embedded = animal?.vet_dyreeiere?.navn || animal?.dyreeier?.navn;
    if (embedded) return embedded;
    const ownerId = animal?.dyreeier_id || animal?.eier_id;
    const owner = getOwners().find(item => String(item.id) === String(ownerId));
    return owner?.navn || '';
  }

  function ensureUi() {
    const page = document.getElementById('eierSide');
    if (!page) return null;

    let host = document.getElementById('vetAlleDyrPanel');
    if (host) return host;

    host = document.createElement('section');
    host.id = 'vetAlleDyrPanel';
    host.className = 'vet-alle-dyr-panel';
    host.innerHTML = `
      <div class="vet-alle-dyr-topp">
        <div>
          <h3>Alle dyr</h3>
          <p id="vetAlleDyrStatus" class="lite">Laster dyreliste …</p>
        </div>
        <input id="vetAlleDyrSok" type="search" placeholder="Søk etter dyr eller eier" autocomplete="off">
      </div>
      <div id="vetAlleDyrListe" class="vet-alle-dyr-liste"></div>
    `;

    const title = page.querySelector('.pasientliste-tittel, h2');
    if (title && title.parentNode) title.insertAdjacentElement('afterend', host);
    else page.prepend(host);

    const style = document.createElement('style');
    style.id = 'vetAlleDyrListeStyle';
    style.textContent = `
      #vetAlleDyrPanel{display:block!important;margin:14px 0 18px;padding:14px;border:1px solid #465365;border-radius:10px;background:#111820}
      #vetAlleDyrPanel h3{margin:0 0 3px;font-size:20px}
      .vet-alle-dyr-topp{display:flex;gap:14px;align-items:end;justify-content:space-between;margin-bottom:10px}
      #vetAlleDyrSok{width:min(360px,100%);margin:0}
      .vet-alle-dyr-liste{display:flex;flex-direction:column;gap:7px}
      .vet-alle-dyr-rad{display:grid;grid-template-columns:64px minmax(120px,1.2fr) minmax(130px,1fr) minmax(150px,1.2fr) auto;gap:12px;align-items:center;width:100%;padding:8px 10px;border:1px solid #4b5563;border-radius:9px;background:#17202a;color:inherit;text-align:left}
      .vet-alle-dyr-rad:hover{border-color:#3b82f6;background:#1d2a38}
      .vet-alle-dyr-thumb{width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid #556170;background:#0b1118}
      .vet-alle-dyr-placeholder{width:56px;height:56px;display:flex;align-items:center;justify-content:center;border-radius:8px;border:1px dashed #64748b;background:#0b1118;font-size:24px}
      .vet-alle-dyr-navn{font-weight:700;font-size:16px}
      .vet-alle-dyr-meta{font-size:14px;color:#cbd5e1}
      .vet-alle-dyr-actions{display:flex;gap:7px;justify-content:flex-end;flex-wrap:wrap}
      .vet-alle-dyr-actions button{white-space:nowrap}
      @media(max-width:760px){.vet-alle-dyr-topp{align-items:stretch;flex-direction:column}.vet-alle-dyr-rad{grid-template-columns:56px 1fr auto}.vet-alle-dyr-art,.vet-alle-dyr-eier{grid-column:2}.vet-alle-dyr-actions{grid-column:2 / -1;justify-content:flex-start}}
    `;
    document.head.appendChild(style);

    document.getElementById('vetAlleDyrSok')?.addEventListener('input', render);
    return host;
  }

  async function imageUrl(animal) {
    const direct = animal?.bilde_url || animal?.profilbilde_url || animal?.foto_url || '';
    const path = animal?.bilde_path || animal?.profilbilde_path || animal?.storage_path || '';
    const bucket = animal?.storage_bucket || animal?.bilde_bucket || 'vet-bilder';

    if (path && window.supabaseClient?.storage) {
      try {
        const result = await window.supabaseClient.storage.from(bucket).createSignedUrl(path, 3600);
        if (!result.error && result.data?.signedUrl) return result.data.signedUrl;
      } catch (_) {}
    }
    return direct;
  }

  function openAnimal(id) {
    if (typeof window.redigerDyr === 'function') {
      window.redigerDyr(id);
      return;
    }
    if (typeof window.vetVelgDyrFraEierListe === 'function') {
      window.vetVelgDyrFraEierListe(id);
      return;
    }
    alert('Kunne ikke åpne dyret.');
  }

  async function hydrateImages(container, animalsById) {
    const images = Array.from(container.querySelectorAll('img[data-dyr-id]'));
    for (const img of images) {
      const animal = animalsById.get(String(img.dataset.dyrId));
      const url = await imageUrl(animal);
      const row = img.closest('.vet-alle-dyr-rad');
      const imageButton = row?.querySelector('[data-action="image"]');
      if (url) {
        img.src = url;
        img.hidden = false;
        const placeholder = row?.querySelector('.vet-alle-dyr-placeholder');
        if (placeholder) placeholder.hidden = true;
        if (imageButton) {
          imageButton.disabled = false;
          imageButton.dataset.url = url;
        }
      } else if (imageButton) {
        imageButton.disabled = true;
      }
    }
  }

  function render() {
    const host = ensureUi();
    if (!host) return;

    const list = document.getElementById('vetAlleDyrListe');
    const status = document.getElementById('vetAlleDyrStatus');
    const query = String(document.getElementById('vetAlleDyrSok')?.value || '').trim().toLowerCase();
    const animals = getAnimals()
      .slice()
      .sort((a, b) => String(a.navn || '').localeCompare(String(b.navn || ''), 'nb'));

    const filtered = animals.filter(animal => {
      const haystack = [animal.navn, animal.art, animal.rase, ownerName(animal)].filter(Boolean).join(' ').toLowerCase();
      return !query || haystack.includes(query);
    });

    if (status) status.textContent = `${filtered.length} av ${animals.length} dyr`;
    if (!animals.length) {
      list.innerHTML = '<p class="lite">Ingen dyr er lastet inn ennå. Trykk Oppdater.</p>';
      return;
    }
    if (!filtered.length) {
      list.innerHTML = '<p class="lite">Ingen dyr passer søket.</p>';
      return;
    }

    const byId = new Map(filtered.map(item => [String(item.id), item]));
    list.innerHTML = filtered.map(animal => {
      const id = esc(animal.id);
      const name = esc(animal.navn || 'Uten navn');
      const species = esc([animal.art, animal.rase].filter(Boolean).join(' • ') || 'Art/rase ikke registrert');
      const owner = esc(ownerName(animal) || 'Eier ikke registrert');
      return `
        <div class="vet-alle-dyr-rad" data-dyr-id="${id}" role="group" aria-label="${name}">
          <div>
            <span class="vet-alle-dyr-placeholder">🐾</span>
            <img class="vet-alle-dyr-thumb" data-dyr-id="${id}" alt="Bilde av ${name}" hidden>
          </div>
          <div class="vet-alle-dyr-navn">${name}</div>
          <div class="vet-alle-dyr-meta vet-alle-dyr-art">${species}</div>
          <div class="vet-alle-dyr-meta vet-alle-dyr-eier">Eier: ${owner}</div>
          <div class="vet-alle-dyr-actions">
            <button type="button" class="secondary" data-action="open" data-id="${id}">Åpne dyr</button>
            <button type="button" class="secondary" data-action="image" data-id="${id}" disabled>Åpne bilde</button>
          </div>
        </div>`;
    }).join('');

    list.onclick = event => {
      const button = event.target.closest('button[data-action]');
      if (button) {
        event.preventDefault();
        event.stopPropagation();
        if (button.dataset.action === 'image') {
          const url = button.dataset.url;
          if (url) window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          openAnimal(button.dataset.id);
        }
        return;
      }
      const row = event.target.closest('.vet-alle-dyr-rad');
      if (row) openAnimal(row.dataset.dyrId);
    };

    hydrateImages(list, byId);
  }

  function installHooks() {
    ensureUi();
    render();

    const originalShow = window.visVetSide;
    if (typeof originalShow === 'function' && !originalShow.__vetAllAnimalsWrapped) {
      const wrapped = function (id) {
        const result = originalShow.apply(this, arguments);
        if (id === 'eierSide') setTimeout(render, 0);
        return result;
      };
      wrapped.__vetAllAnimalsWrapped = true;
      window.visVetSide = wrapped;
      try { visVetSide = wrapped; } catch (_) {}
    }

    const originalLoadAnimals = window.lastDyr;
    if (typeof originalLoadAnimals === 'function' && !originalLoadAnimals.__vetAllAnimalsWrapped) {
      const wrappedLoad = async function () {
        const result = await originalLoadAnimals.apply(this, arguments);
        render();
        return result;
      };
      wrappedLoad.__vetAllAnimalsWrapped = true;
      window.lastDyr = wrappedLoad;
      try { lastDyr = wrappedLoad; } catch (_) {}
    }

    const originalLoadOwners = window.lastDyreeiere;
    if (typeof originalLoadOwners === 'function' && !originalLoadOwners.__vetAllAnimalsWrapped) {
      const wrappedOwners = async function () {
        const result = await originalLoadOwners.apply(this, arguments);
        render();
        return result;
      };
      wrappedOwners.__vetAllAnimalsWrapped = true;
      window.lastDyreeiere = wrappedOwners;
      try { lastDyreeiere = wrappedOwners; } catch (_) {}
    }

    let lastSignature = '';
    setInterval(() => {
      const animals = getAnimals();
      const signature = animals.map(item => `${item.id}:${item.bilde_path || item.bilde_url || ''}`).join('|');
      if (signature !== lastSignature) {
        lastSignature = signature;
        render();
      }
    }, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installHooks, { once: true });
  else installHooks();
})();
