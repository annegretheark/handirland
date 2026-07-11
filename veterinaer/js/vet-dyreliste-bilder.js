(function () {
  'use strict';

  const VERSION = '20260711-all-dyr-list';
  window.VET_DYRELISTE_BILDER_VERSION = VERSION;

  function esc(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function ownerName(dyr) {
    if (dyr && dyr.vet_dyreeiere && dyr.vet_dyreeiere.navn) return dyr.vet_dyreeiere.navn;
    const owners = Array.isArray(window.vetDyreeiere) ? window.vetDyreeiere : [];
    const owner = owners.find((item) => String(item.id) === String(dyr.dyreeier_id || dyr.eier_id || ''));
    return owner ? owner.navn || '' : '';
  }

  function getImagePath(dyr) {
    return String(dyr?.bilde_path || dyr?.profilbilde_path || dyr?.storage_path || '').replace(/^\/+/, '');
  }

  function getImageBucket(dyr) {
    return String(dyr?.storage_bucket || dyr?.bilde_bucket || 'vet-bilder');
  }

  async function resolveImageUrl(dyr) {
    const direct = String(dyr?.bilde_url || dyr?.profilbilde_url || dyr?.image_url || '').trim();
    const path = getImagePath(dyr);
    const client = window.supabaseClient;

    if (path && client?.storage) {
      try {
        const result = await client.storage.from(getImageBucket(dyr)).createSignedUrl(path, 3600);
        const signed = result?.data?.signedUrl || result?.data?.signedURL || '';
        if (signed) return signed;
      } catch (error) {
        console.warn('Kunne ikke signere dyrebilde', dyr?.id, error);
      }
    }
    return direct;
  }

  function ensureStyles() {
    if (document.getElementById('vetAlleDyrListeStyle')) return;
    const style = document.createElement('style');
    style.id = 'vetAlleDyrListeStyle';
    style.textContent = `
      #vetAlleDyrPanel{margin:10px 0 14px;border:1px solid #39434b;border-radius:8px;overflow:hidden;background:#151a1e}
      #vetAlleDyrPanel .vet-alle-dyr-topp{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:9px 10px;background:#20272d;border-bottom:1px solid #39434b}
      #vetAlleDyrPanel .vet-alle-dyr-topp h3{margin:0;font-size:16px}
      #vetAlleDyrSok{max-width:300px;margin:0;padding:7px 9px}
      #vetAlleDyrListe{display:grid}
      .vet-alle-dyr-rad{display:grid;grid-template-columns:58px minmax(120px,1.1fr) minmax(130px,1fr) minmax(150px,1.2fr) auto;gap:10px;align-items:center;width:100%;padding:7px 10px;margin:0;border:0;border-bottom:1px solid #303940;border-radius:0;background:#171d21;color:inherit;text-align:left;cursor:pointer}
      .vet-alle-dyr-rad:hover,.vet-alle-dyr-rad:focus{background:#222b31;outline:1px solid #4b8ecb;outline-offset:-1px}
      .vet-alle-dyr-rad:last-child{border-bottom:0}
      .vet-alle-dyr-bilde{width:52px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #56616a;background:#0f1316}
      .vet-alle-dyr-placeholder{width:52px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:6px;border:1px solid #56616a;background:#0f1316;font-size:20px}
      .vet-alle-dyr-navn{font-weight:700}
      .vet-alle-dyr-meta{font-size:13px;opacity:.86}
      .vet-apne-bilde{white-space:nowrap;padding:6px 9px!important;margin:0!important;font-size:13px!important}
      @media(max-width:760px){.vet-alle-dyr-rad{grid-template-columns:54px 1fr auto}.vet-alle-dyr-art,.vet-alle-dyr-eier{grid-column:2}.vet-apne-bilde{grid-column:3;grid-row:1 / span 3}}
    `;
    document.head.appendChild(style);
  }

  function ensurePanel() {
    const side = document.getElementById('eierSide');
    if (!side) return null;
    let panel = document.getElementById('vetAlleDyrPanel');
    if (panel) return panel;

    panel = document.createElement('section');
    panel.id = 'vetAlleDyrPanel';
    panel.innerHTML = `
      <div class="vet-alle-dyr-topp">
        <h3>Alle dyr</h3>
        <input id="vetAlleDyrSok" type="search" placeholder="Søk dyr eller eier" autocomplete="off">
      </div>
      <div id="vetAlleDyrListe"><p class="lite" style="padding:10px">Laster dyr …</p></div>`;

    const heading = side.querySelector('h2');
    if (heading?.nextSibling) heading.parentNode.insertBefore(panel, heading.nextSibling);
    else side.prepend(panel);

    panel.querySelector('#vetAlleDyrSok')?.addEventListener('input', render);
    return panel;
  }

  function openAnimal(id) {
    if (typeof window.redigerDyr === 'function') {
      window.redigerDyr(id);
      return;
    }
    if (typeof window.vetVelgDyrFraEierListe === 'function') {
      window.vetVelgDyrFraEierListe(id);
    }
  }

  function openImage(event, id) {
    event.preventDefault();
    event.stopPropagation();
    const img = document.querySelector(`.vet-alle-dyr-rad[data-dyr-id="${CSS.escape(String(id))}"] img[data-full-url]`);
    const url = img?.dataset.fullUrl || img?.src || '';
    if (!url) {
      alert('Dette dyret har ikke et tilgjengelig bilde.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function hydrateImages(dyrList) {
    await Promise.all(dyrList.map(async (dyr) => {
      const row = document.querySelector(`.vet-alle-dyr-rad[data-dyr-id="${CSS.escape(String(dyr.id))}"]`);
      if (!row) return;
      const url = await resolveImageUrl(dyr);
      const holder = row.querySelector('[data-image-holder]');
      const button = row.querySelector('.vet-apne-bilde');
      if (!holder) return;
      if (!url) {
        holder.innerHTML = '<span class="vet-alle-dyr-placeholder" aria-label="Ingen bilde">📷</span>';
        if (button) button.disabled = true;
        return;
      }
      holder.innerHTML = `<img class="vet-alle-dyr-bilde" src="${esc(url)}" data-full-url="${esc(url)}" alt="Bilde av ${esc(dyr.navn || 'dyr')}" loading="lazy">`;
      if (button) button.disabled = false;
    }));
  }

  function uniqueAnimals(list) {
    const seen = new Set();
    return (list || []).filter((dyr) => {
      const key = String(dyr?.id || '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function render() {
    ensureStyles();
    const panel = ensurePanel();
    const listEl = panel?.querySelector('#vetAlleDyrListe');
    if (!listEl) return;

    const query = String(panel.querySelector('#vetAlleDyrSok')?.value || '').trim().toLowerCase();
    const animals = uniqueAnimals(Array.isArray(window.vetDyr) ? window.vetDyr : [])
      .filter((dyr) => {
        const text = [dyr.navn, dyr.art, dyr.rase, ownerName(dyr)].join(' ').toLowerCase();
        return !query || text.includes(query);
      })
      .sort((a, b) => String(a.navn || '').localeCompare(String(b.navn || ''), 'nb'));

    if (!animals.length) {
      listEl.innerHTML = '<p class="lite" style="padding:10px">Ingen dyr funnet.</p>';
      return;
    }

    listEl.innerHTML = animals.map((dyr) => {
      const id = String(dyr.id || '');
      const artRase = [dyr.art, dyr.rase].filter(Boolean).join(' / ') || 'Art/rase ikke registrert';
      return `
        <div class="vet-alle-dyr-rad" data-dyr-id="${esc(id)}" role="button" tabindex="0" aria-label="Åpne ${esc(dyr.navn || 'dyr')}">
          <span data-image-holder><span class="vet-alle-dyr-placeholder">📷</span></span>
          <span><span class="vet-alle-dyr-navn">${esc(dyr.navn || 'Uten navn')}</span></span>
          <span class="vet-alle-dyr-art vet-alle-dyr-meta">${esc(artRase)}</span>
          <span class="vet-alle-dyr-eier vet-alle-dyr-meta">Eier: ${esc(ownerName(dyr) || 'Ikke registrert')}</span>
          <span><button type="button" class="secondary vet-apne-bilde" disabled>Åpne bilde</button></span>
        </div>`;
    }).join('');

    listEl.querySelectorAll('.vet-alle-dyr-rad').forEach((row) => {
      const id = row.dataset.dyrId;
      row.addEventListener('click', (event) => {
        if (event.target.closest('.vet-apne-bilde')) return;
        openAnimal(id);
      });
      row.querySelector('.vet-apne-bilde')?.addEventListener('click', (event) => openImage(event, id));
    });

    hydrateImages(animals);
  }

  function installHooks() {
    const oldLastDyr = window.lastDyr;
    if (typeof oldLastDyr === 'function' && !oldLastDyr.__vetAllDyrWrapped) {
      const wrapped = async function () {
        const result = await oldLastDyr.apply(this, arguments);
        render();
        return result;
      };
      wrapped.__vetAllDyrWrapped = true;
      window.lastDyr = wrapped;
      try { lastDyr = wrapped; } catch (_) {}
    }

    const oldShow = window.visVetSide;
    if (typeof oldShow === 'function' && !oldShow.__vetAllDyrWrapped) {
      const wrappedShow = function (id) {
        const result = oldShow.apply(this, arguments);
        if (id === 'eierSide') setTimeout(render, 50);
        return result;
      };
      wrappedShow.__vetAllDyrWrapped = true;
      window.visVetSide = wrappedShow;
    }
  }

  function start() {
    ensureStyles();
    ensurePanel();
    installHooks();
    render();
    setTimeout(render, 500);
    setTimeout(render, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
