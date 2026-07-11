(function(){
  function b64urlJson(str){
    try{
      var s = String(str || '').replace(/-/g,'+').replace(/_/g,'/');
      while(s.length % 4) s += '=';
      return JSON.parse(atob(s));
    }catch(e){ return null; }
  }
  function projectRef(url){
    var m = String(url || '').match(/^https?:\/\/([^.]+)/); return m ? m[1] : 'local';
  }
  function makeStorageKey(url){ return 'sb-' + projectRef(url) + '-auth-token'; }
  function createClient(url, anonKey){
    var storageKey = makeStorageKey(url);
    var legacyKey = 'supabase.auth.token';
    function readSession(){
      try{
        var raw = localStorage.getItem(storageKey) || localStorage.getItem(legacyKey);
        if(!raw) return null;
        var parsed = JSON.parse(raw);
        if(parsed && parsed.currentSession) return parsed.currentSession;
        if(parsed && parsed.access_token) return parsed;
      }catch(e){}
      return null;
    }
    function saveSession(session){
      try{
        var payload = { currentSession: session, expiresAt: session && session.expires_at };
        localStorage.setItem(storageKey, JSON.stringify(payload));
        localStorage.setItem(legacyKey, JSON.stringify(session));
      }catch(e){}
    }
    function clearSession(){ try{ localStorage.removeItem(storageKey); localStorage.removeItem(legacyKey); }catch(e){} }
    function headers(extra){
      var h = { apikey: anonKey, Authorization: 'Bearer ' + anonKey, 'Content-Type':'application/json' };
      var s = readSession(); if(s && s.access_token) h.Authorization = 'Bearer ' + s.access_token;
      if(extra) Object.assign(h, extra); return h;
    }
    async function jsonFetch(path, opts){
      var r = await fetch(url + path, opts || {});
      var text = await r.text(); var body = null;
      try{ body = text ? JSON.parse(text) : null; }catch(e){ body = text; }
      if(!r.ok){ var msg = (body && (body.msg || body.message || body.error_description || body.error)) || r.statusText || ('HTTP '+r.status); return { data:null, error:{ message: msg, status:r.status, details:body } }; }
      return { data: body, error: null };
    }
    var auth = {
      async signInWithPassword(creds){
        var res = await jsonFetch('/auth/v1/token?grant_type=password', { method:'POST', headers:headers(), body:JSON.stringify({ email:creds.email, password:creds.password }) });
        if(!res.error && res.data) saveSession(res.data);
        return res;
      },
      async getSession(){ return { data:{ session: readSession() }, error:null }; },
      async getUser(){
        var s = readSession();
        if(!s || !s.access_token) return { data:{ user:null }, error:null };
        var res = await jsonFetch('/auth/v1/user', { method:'GET', headers:headers() });
        return { data:{ user: res.data }, error: res.error };
      },
      async signOut(){ clearSession(); return { error:null }; },
      async resetPasswordForEmail(email, opts){
        return jsonFetch('/auth/v1/recover', { method:'POST', headers:headers(), body:JSON.stringify({ email:email, gotrue_meta_security:{}, redirect_to: opts && opts.redirectTo }) });
      },
      async updateUser(attrs){ return jsonFetch('/auth/v1/user', { method:'PUT', headers:headers(), body:JSON.stringify(attrs || {}) }); },
      async setSession(tokens){
        if(!tokens || !tokens.access_token) return { data:null, error:{ message:'Mangler access_token i passordlenke.' } };
        var claims = b64urlJson(String(tokens.access_token).split('.')[1]);
        var session = Object.assign({}, tokens, { token_type:'bearer', user: claims || null, expires_at: claims && claims.exp });
        saveSession(session); return { data:{ session:session }, error:null };
      },
      async exchangeCodeForSession(code){
        var res = await jsonFetch('/auth/v1/token?grant_type=pkce', { method:'POST', headers:headers(), body:JSON.stringify({ auth_code: code }) });
        if(!res.error && res.data) saveSession(res.data);
        return res;
      },
      onAuthStateChange(cb){ return { data:{ subscription:{ unsubscribe:function(){} } }, error:null }; }
    };
    function Builder(table){ this.table=table; this.params=[]; this.method='GET'; this.body=null; this.wantSingle=false; this.wantMaybe=false; }
    Builder.prototype._param=function(k,v){ this.params.push(k+'='+encodeURIComponent(v)); return this; };
    Builder.prototype.select=function(cols){ this._param('select', cols || '*'); return this; };
    Builder.prototype.eq=function(k,v){ return this._param(k, 'eq.'+v); };
    Builder.prototype.neq=function(k,v){ return this._param(k, 'neq.'+v); };
    Builder.prototype.gt=function(k,v){ return this._param(k, 'gt.'+v); };
    Builder.prototype.gte=function(k,v){ return this._param(k, 'gte.'+v); };
    Builder.prototype.lt=function(k,v){ return this._param(k, 'lt.'+v); };
    Builder.prototype.lte=function(k,v){ return this._param(k, 'lte.'+v); };
    Builder.prototype.is=function(k,v){ return this._param(k, 'is.'+v); };
    Builder.prototype.like=function(k,v){ return this._param(k, 'like.'+v); };
    Builder.prototype.ilike=function(k,v){ return this._param(k, 'ilike.'+v); };
    Builder.prototype.or=function(v){ return this._param('or', '('+v+')'); };
    Builder.prototype.in=function(k,arr){ return this._param(k, 'in.('+(arr||[]).join(',')+')'); };
    Builder.prototype.order=function(k,opt){ return this._param('order', k+'.'+((opt&&opt.ascending===false)?'desc':'asc')); };
    Builder.prototype.limit=function(n){ return this._param('limit', n); };
    Builder.prototype.single=function(){ this.wantSingle=true; return this; };
    Builder.prototype.maybeSingle=function(){ this.wantMaybe=true; return this; };
    Builder.prototype.insert=function(row){ this.method='POST'; this.body=row; return this; };
    Builder.prototype.upsert=function(row,opt){ this.method='POST'; this.body=row; if(opt && opt.onConflict) this._param('on_conflict', opt.onConflict); this.preferUpsert=true; return this; };
    Builder.prototype.update=function(row){ this.method='PATCH'; this.body=row; return this; };
    Builder.prototype.delete=function(){ this.method='DELETE'; return this; };
    Builder.prototype.match=function(obj){ for(var k in (obj||{})) this.eq(k,obj[k]); return this; };
    Builder.prototype.then=function(resolve,reject){ return this.exec().then(resolve,reject); };
    Builder.prototype.exec=async function(){
      var path = '/rest/v1/' + encodeURIComponent(this.table) + (this.params.length ? '?' + this.params.join('&') : '');
      var h = headers({ Prefer: this.preferUpsert ? 'resolution=merge-duplicates,return=representation' : 'return=representation' });
      var res = await jsonFetch(path, { method:this.method, headers:h, body:this.body==null?undefined:JSON.stringify(this.body) });
      if(res.error) return res;
      var data = res.data;
      if(this.wantSingle || this.wantMaybe) data = Array.isArray(data) ? (data[0] || null) : data;
      return { data:data, error:null };
    };
    return {
      auth: auth,
      from:function(table){ return new Builder(table); },
      rpc: async function(name,args){ return jsonFetch('/rest/v1/rpc/'+encodeURIComponent(name), { method:'POST', headers:headers(), body:JSON.stringify(args||{}) }); },
      functions:{ invoke: async function(name, opts){ return jsonFetch('/functions/v1/'+encodeURIComponent(name), { method:'POST', headers:headers(), body:JSON.stringify((opts&&opts.body)||{}) }); } },
      storage:{ from:function(bucket){ return { upload: async function(){ return { data:null, error:{ message:'Storage upload krever Supabase CDN-klienten.' } }; }, getPublicUrl:function(path){ return { data:{ publicUrl:url+'/storage/v1/object/public/'+bucket+'/'+path } }; } }; } }
    };
  }
  window.createLocalSupabaseClient = createClient;
})();
