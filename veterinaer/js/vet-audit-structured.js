(function(){
  'use strict';
  if (window.__vetStructuredAuditInstalled) return;
  window.__vetStructuredAuditInstalled = true;

  const queue = [];
  function client(){ return window.supabaseClient || window.supabase || null; }
  function activeKlinikkId(){ return window.vetAktivKlinikkId || window.vetAktivKlinikk?.id || localStorage.getItem('vetAktivKlinikkId') || null; }
  function safeDetails(details){
    const d = Object.assign({}, details || {});
    d.page = location.pathname;
    d.title = document.title;
    d.user_agent = navigator.userAgent;
    d.client_ts = new Date().toISOString();
    return d;
  }
  async function flushOne(evt){
    const c = client();
    if (!c || !c.rpc) return false;
    const payload = {
      p_event_type: String(evt.event_type || evt.action || 'CLIENT_EVENT').slice(0,80),
      p_action: String(evt.action || evt.event_type || 'CLIENT_EVENT').slice(0,120),
      p_resource_type: evt.resource_type ? String(evt.resource_type).slice(0,80) : null,
      p_resource_id: evt.resource_id ? String(evt.resource_id).slice(0,160) : null,
      p_table_name: evt.table_name ? String(evt.table_name).slice(0,120) : null,
      p_row_pk: evt.row_pk ? String(evt.row_pk).slice(0,160) : null,
      p_klinikk_id: evt.klinikk_id || activeKlinikkId(),
      p_status: String(evt.status || 'ok').slice(0,40),
      p_severity: String(evt.severity || 'info').slice(0,20),
      p_details: safeDetails(evt.details || {})
    };
    const res = await c.rpc('vet_logg_audit_hendelse', payload);
    if (res && res.error) throw res.error;
    return true;
  }
  async function log(evt, details){
    const item = typeof evt === 'string' ? { event_type: evt, action: evt, details: details || {} } : Object.assign({}, evt || {});
    try { if (!(await flushOne(item))) queue.push(item); }
    catch(e){ queue.push(item); }
  }
  async function flush(){
    let tries = queue.length;
    while (tries-- > 0 && queue.length) {
      const item = queue.shift();
      try { if (!(await flushOne(item))) { queue.unshift(item); break; } }
      catch(e){ queue.unshift(item); break; }
    }
  }
  setInterval(flush, 5000);
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden') log({event_type:'PAGE_HIDE', action:'PAGE_HIDE'}); });
  window.addEventListener('error', function(e){ log({event_type:'CLIENT_ERROR', action:'JS_ERROR', status:'error', severity:'warning', details:{message:e.message, source:e.filename, line:e.lineno}}); });
  window.addEventListener('unhandledrejection', function(e){ log({event_type:'CLIENT_ERROR', action:'UNHANDLED_REJECTION', status:'error', severity:'warning', details:{reason:String(e.reason && (e.reason.message || e.reason) || '')}}); });
  document.addEventListener('click', function(ev){
    const t = ev.target && ev.target.closest ? ev.target.closest('button,a,input[type="button"],input[type="submit"]') : null;
    if (!t) return;
    const txt = String(t.textContent || t.value || t.getAttribute('aria-label') || '').trim().slice(0,120);
    if (/logg ut|skriv ut|pdf|eksport|last ned|arkiver|slett|backup|gjenopprett/i.test(txt)) {
      log({event_type:'USER_ACTION', action:'CLICK_'+txt.toUpperCase().replace(/[^A-Z0-9]+/g,'_').slice(0,60), resource_type:'ui', details:{text:txt}});
    }
  }, true);
  window.VetAudit = { log, flush };
})();
