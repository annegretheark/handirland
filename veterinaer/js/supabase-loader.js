(function(){
  var CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  var TIMEOUT_MS = 3500;
  function createFromCdn(){
    if(window.supabaseClient && window.supabaseClient.auth) return true;
    if(window.supabase && typeof window.supabase.createClient === 'function') {
      window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      window.vetSupabaseMode = 'cdn';
      return true;
    }
    return false;
  }
  function createFallback(){
    if(window.supabaseClient && window.supabaseClient.auth) return true;
    if(typeof window.createLocalSupabaseClient === 'function') {
      window.supabaseClient = window.createLocalSupabaseClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      window.vetSupabaseMode = 'local-fallback';
      console.warn('Supabase CDN ble ikke lastet raskt nok. Bruker lokal REST-fallback.');
      return true;
    }
    return false;
  }
  window.vetSupabaseReady = new Promise(function(resolve){
    if(createFromCdn()) return resolve(window.supabaseClient);
    var done = false;
    function finish(useFallback){
      if(done) return;
      if(createFromCdn()) { done = true; return resolve(window.supabaseClient); }
      if(useFallback) { done = true; createFallback(); return resolve(window.supabaseClient || null); }
    }
    var s = document.createElement('script');
    s.src = CDN;
    s.async = true;
    s.onload = function(){ finish(false); };
    s.onerror = function(){ finish(true); };
    document.head.appendChild(s);
    setTimeout(function(){ finish(true); }, TIMEOUT_MS);
  });
})();
