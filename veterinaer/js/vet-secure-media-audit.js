/* Sikker media, audit og CSP-stotte
   - Bruker private Supabase-buckets og signed URLs i stedet for public URLs.
   - Logger klienthendelser som innlogging, utlogging, utskrift/eksport og bildevisning.
*/
(function(){
  'use strict';
  const DEFAULT_SIGNED_SECONDS = 60 * 60;
  const signedCache = new Map();

  function client(){ return window.supabaseClient || null; }
  function bucketBilde(){ return (typeof window.VET_BILDE_BUCKET !== 'undefined' && window.VET_BILDE_BUCKET) || (typeof VET_BILDE_BUCKET !== 'undefined' && VET_BILDE_BUCKET) || 'vet-bilder'; }
  function bucketLogo(){ return (typeof window.VET_LOGO_BUCKET !== 'undefined' && window.VET_LOGO_BUCKET) || (typeof VET_LOGO_BUCKET !== 'undefined' && VET_LOGO_BUCKET) || 'vet-logoer'; }
  function klinikkId(){ return window.vetAktivKlinikkId || window.vetAktivKlinikk?.id || localStorage.getItem('vetAktivKlinikkId') || 'ukjent-klinikk'; }
  function safePart(v){ return String(v || '').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 120) || 'fil'; }
  function fileExt(name, fallback){ return safePart(String(name||'').split('.').pop() || fallback || 'jpg').toLowerCase(); }

  function makePrivatePath(category, ownerId, fileName){
    const ext = fileExt(fileName, 'jpg');
    const base = safePart(fileName || ('bilde.' + ext));
    return [safePart(klinikkId()), safePart(category || 'media'), safePart(ownerId || 'ukjent'), Date.now() + '_' + Math.random().toString(16).slice(2) + '_' + base].join('/');
  }

  function parseStorageUrl(url){
    try {
      const u = new URL(String(url || ''), window.location.href);
      const m = u.pathname.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+)$/);
      if (!m) return null;
      return { bucket: decodeURIComponent(m[1]), path: decodeURIComponent(m[2]) };
    } catch(e){ return null; }
  }

  async function signedUrl(bucket, path, seconds){
    bucket = bucket || bucketBilde(); path = String(path || '').replace(/^\/+/, '');
    if (!bucket || !path) return '';
    const key = bucket + '|' + path;
    const cached = signedCache.get(key);
    if (cached && cached.expiresAt > Date.now() + 30000) return cached.url;
    const c = client();
    if (!c?.storage?.from) return '';
    const res = await c.storage.from(bucket).createSignedUrl(path, seconds || DEFAULT_SIGNED_SECONDS);
    if (res.error) { console.warn('Kunne ikke lage signed URL:', res.error.message || res.error); return ''; }
    const url = res.data?.signedUrl || '';
    if (url) signedCache.set(key, { url, expiresAt: Date.now() + ((seconds || DEFAULT_SIGNED_SECONDS) * 1000) });
    return url;
  }

  async function uploadPrivate(bucket, path, file, options){
    const c = client();
    if (!c?.storage?.from) throw new Error('Supabase storage er ikke lastet.');
    const up = await c.storage.from(bucket).upload(path, file, Object.assign({ cacheControl:'3600', upsert:false }, options || {}));
    if (up.error) throw up.error;
    const url = await signedUrl(bucket, path);
    return { bucket, path, signedUrl: url };
  }

  async function audit(action, details){
    try {
      if (window.VetAudit && typeof window.VetAudit.log === 'function') {
        return window.VetAudit.log({
          event_type: String(action || 'CLIENT_EVENT'),
          action: String(action || 'CLIENT_EVENT'),
          resource_type: 'client',
          row_pk: details && details.row_pk ? String(details.row_pk) : null,
          details: details || {}
        });
      }
      const c = client();
      if (!c?.rpc) return;
      await c.rpc('vet_logg_audit_hendelse', {
        p_event_type: String(action || 'CLIENT_EVENT'),
        p_action: String(action || 'CLIENT_EVENT'),
        p_resource_type: 'client',
        p_resource_id: null,
        p_table_name: 'client',
        p_row_pk: details && details.row_pk ? String(details.row_pk) : null,
        p_klinikk_id: window.vetAktivKlinikkId || null,
        p_status: 'ok',
        p_severity: 'info',
        p_details: Object.assign({ page: location.pathname, user_agent: navigator.userAgent, ts: new Date().toISOString() }, details || {})
      });
    } catch(e) { /* audit skal aldri stoppe arbeidsflyt */ }
  }

  async function refreshMediaElement(el){
    if (!el || el.__vetSigning) return;
    const attr = el.tagName === 'A' ? 'href' : 'src';
    let bucket = el.getAttribute('data-vet-storage-bucket') || '';
    let path = el.getAttribute('data-vet-storage-path') || '';
    if (!path) {
      const parsed = parseStorageUrl(el.getAttribute(attr));
      if (parsed) { bucket = bucket || parsed.bucket; path = parsed.path; }
    }
    if (!path) return;
    el.__vetSigning = true;
    const url = await signedUrl(bucket || bucketBilde(), path);
    if (url) el.setAttribute(attr, url);
    el.__vetSigning = false;
  }

  function scanMedia(root){
    try {
      (root || document).querySelectorAll('img[src],a[href],[data-vet-storage-path]').forEach(refreshMediaElement);
    } catch(e) {}
  }

  window.VetSecureMedia = {
    bucketBilde, bucketLogo, makePrivatePath, signedUrl, uploadPrivate, audit, scanMedia, parseStorageUrl
  };
  window.vetLagreAudit = audit;

  const oldPrint = window.print;
  window.print = function(){ audit('PRINT', { title: document.title }); return oldPrint.apply(window, arguments); };
  const oldOpen = window.open;
  window.open = function(){ audit('OPEN_PRINT_OR_EXPORT_WINDOW', { target: arguments[1] || '', url_present: !!arguments[0] }); return oldOpen.apply(window, arguments); };

  document.addEventListener('click', function(ev){
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    const b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    const txt = String((b && b.textContent) || (a && a.textContent) || '').toLowerCase();
    if (/skriv ut|pdf|eksport|export|last ned|download/.test(txt)) audit('EXPORT_OR_PRINT_CLICK', { text: txt.slice(0,120) });
  }, true);

  document.addEventListener('DOMContentLoaded', function(){
    scanMedia(document);
    try {
      const mo = new MutationObserver(function(muts){
        for (const m of muts) for (const n of m.addedNodes || []) if (n.nodeType === 1) scanMedia(n);
      });
      mo.observe(document.documentElement, { childList:true, subtree:true });
    } catch(e) {}
  });
})();
