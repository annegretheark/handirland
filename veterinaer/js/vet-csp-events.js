(function(){
  'use strict';
  if (window.__vetCspEventsInstalled) return;
  window.__vetCspEventsInstalled = true;

  function unquote(v){
    v = String(v == null ? '' : v).trim();
    if ((v[0] === '"' && v[v.length-1] === '"') || (v[0] === "'" && v[v.length-1] === "'")) {
      return v.slice(1,-1).replace(/\\'/g,"'").replace(/\\"/g,'"');
    }
    if (v === 'event') return { __event: true };
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  }

  function splitArgs(s){
    const out=[]; let cur='', quote=null, esc=false;
    for (let i=0;i<s.length;i++){
      const ch=s[i];
      if (esc){ cur += ch; esc=false; continue; }
      if (ch === '\\'){ cur += ch; esc=true; continue; }
      if (quote){ cur += ch; if (ch === quote) quote=null; continue; }
      if (ch === '"' || ch === "'"){ quote=ch; cur += ch; continue; }
      if (ch === ','){ out.push(cur.trim()); cur=''; continue; }
      cur += ch;
    }
    if (cur.trim() || s.trim()) out.push(cur.trim());
    return out;
  }

  function runStaticHandler(code, ev){
    code = String(code || '').trim().replace(/^return\s+/, '');
    if (!code) return;
    if (code === 'window.print()' || code === 'print()') { window.print(); return; }
    if (code === 'window.close()') { window.close(); return; }
    const calls = code.split(';').map(s => s.trim()).filter(Boolean);
    for (const call of calls) {
      const m = call.match(/^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\((.*)\)$/);
      if (!m) { console.warn('Blokkert inline-handler etter CSP:', call); continue; }
      const path = m[1].split('.');
      let fn = window;
      for (const p of path) fn = fn && fn[p];
      if (typeof fn !== 'function') { console.warn('Fant ikke handler:', m[1]); continue; }
      const args = splitArgs(m[2]).map(a => { const v = unquote(a); return v && v.__event ? ev : v; });
      const res = fn.apply(window, args);
      if (res === false && ev) ev.preventDefault();
    }
  }

  function applyStaticStyles(root){
    try {
      (root || document).querySelectorAll('[data-vet-style]').forEach(el => {
        const css = el.getAttribute('data-vet-style') || '';
        if (/expression\s*\(|javascript\s*:|url\s*\(\s*['\"]?\s*javascript:/i.test(css)) return;
        el.setAttribute('style', css);
        el.removeAttribute('data-vet-style');
      });
    } catch(e) {}
  }

  document.addEventListener('click', function(ev){
    const el = ev.target && ev.target.closest ? ev.target.closest('[data-vet-onclick]') : null;
    if (!el) return;
    runStaticHandler(el.getAttribute('data-vet-onclick'), ev);
  }, true);
  ['change','input','submit'].forEach(type => {
    document.addEventListener(type, function(ev){
      const attr = 'data-vet-on' + type;
      const el = ev.target && ev.target.closest ? ev.target.closest('[' + attr + ']') : null;
      if (!el) return;
      runStaticHandler(el.getAttribute(attr), ev);
    }, true);
  });
  document.addEventListener('DOMContentLoaded', function(){
    applyStaticStyles(document);
    try { new MutationObserver(muts => muts.forEach(m => (m.addedNodes||[]).forEach(n => { if (n.nodeType===1) applyStaticStyles(n); }))).observe(document.documentElement,{childList:true,subtree:true}); } catch(e) {}
  });
  window.vetRunStaticHandler = runStaticHandler;
})();
