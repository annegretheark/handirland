/* Rett i Lomma - sikker Storage-backup og firma-restore */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const firmaId=()=>String(window.aktivFirmaId||localStorage.getItem('aktivFirmaId')||localStorage.getItem('firmaId')||localStorage.getItem('firma_id')||'');
  const rolle=()=>String(window.innloggetRolle||localStorage.getItem('handInnloggetRolle')||'').toLowerCase();
  const erSys=()=>window.erSystemadmin===true||['sysadm','sysadmin','systemadmin'].includes(rolle());
  let authListenerBound=false;
  let bindTimer=0;
  let listeKjorer=false;

  function melding(id,text,error){
    const e=$(id);
    if(e){
      e.textContent=text||'';
      e.style.color=error?'#fca5a5':'#86efac';
    }
  }

  async function client(){
    if(window.supabaseClient?.auth) return window.supabaseClient;
    if(typeof window.handVentPaSupabaseKlient==='function'){
      try{ await window.handVentPaSupabaseKlient(); }catch(_){ }
    }
    for(let i=0;i<50;i++){
      if(window.supabaseClient?.auth) return window.supabaseClient;
      await sleep(100);
    }
    throw new Error('Supabase-klienten er ikke klar. Last siden på nytt.');
  }

  async function token(){
    const c=await client();
    // Session gjenopprettes asynkront ved sideinnlasting. Vent i stedet for å feile for tidlig.
    for(let i=0;i<40;i++){
      try{
        const r=await c.auth.getSession();
        const session=r?.data?.session||r?.session||null;
        if(session?.access_token) return session.access_token;
      }catch(_){ }
      await sleep(150);
    }
    // Forsøk én refresh dersom lagret refresh-token finnes, men session ikke er ferdig restaurert.
    try{
      const rr=await c.auth.refreshSession();
      const refreshed=rr?.data?.session?.access_token||'';
      if(refreshed) return refreshed;
    }catch(_){ }
    throw new Error('Innloggingen er ikke klar. Logg ut og inn igjen dersom feilen fortsetter.');
  }

  async function edge(name,body){
    const c=await client();
    const t=await token();
    const base=String(window.SUPABASE_URL||'').replace(/\/$/,'');
    if(!base) throw new Error('SUPABASE_URL mangler.');
    const r=await fetch(base+'/functions/v1/'+name,{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':'Bearer '+t,
        'apikey':String(window.SUPABASE_ANON_KEY||'')
      },
      body:JSON.stringify(body||{})
    });
    const data=await r.json().catch(()=>({}));
    if(r.status===401){
      // Token kan ha rukket å utløpe mellom getSession og fetch. Refresh og prøv én gang til.
      try{
        const rr=await c.auth.refreshSession();
        const fresh=rr?.data?.session?.access_token||'';
        if(fresh && fresh!==t){
          const retry=await fetch(base+'/functions/v1/'+name,{
            method:'POST',
            headers:{'Content-Type':'application/json','Authorization':'Bearer '+fresh,'apikey':String(window.SUPABASE_ANON_KEY||'')},
            body:JSON.stringify(body||{})
          });
          const retryData=await retry.json().catch(()=>({}));
          if(!retry.ok||retryData.error) throw new Error(retryData.error||('HTTP '+retry.status));
          return retryData;
        }
      }catch(e){
        if(e?.message) throw e;
      }
    }
    if(!r.ok||data.error) throw new Error(data.error||('HTTP '+r.status));
    return data;
  }

  async function hentFirmaer(){
    const c=await client();
    const r=await c.from('hand_firma').select('id,navn,firma_navn,firmanavn').order('navn',{ascending:true});
    return r.error?[]:(r.data||[]);
  }
  const navn=f=>f?.navn||f?.firma_navn||f?.firmanavn||f?.id||'Firma';

  async function fyllFirma(){
    const s=$('sysadmBackupFirmaValg');
    if(!s||!erSys()) return;
    const old=s.value;
    s.innerHTML='<option value="">Velg firma</option>';
    (await hentFirmaer()).forEach(f=>s.insertAdjacentHTML('beforeend','<option value="'+esc(f.id)+'">'+esc(navn(f))+'</option>'));
    if([...s.options].some(o=>o.value===old)) s.value=old;
  }

  function size(n){
    if(!n)return '–';
    const u=['B','KB','MB','GB']; let i=0,v=Number(n);
    while(v>=1024&&i<u.length-1){v/=1024;i++;}
    return v.toFixed(i?1:0)+' '+u[i];
  }

  async function lastBackupListe(){
    if(listeKjorer) return;
    const sys=erSys(), target=$(sys?'sysadmBackupListe':'backupListe'), mid=sys?'sysadmBackupMelding':'backupMelding';
    if(!target) return;
    listeKjorer=true;
    try{
      melding(mid,'Henter backup-liste...');
      const selected=sys?String($('sysadmBackupFirmaValg')?.value||''):firmaId();
      const data=await edge('list-handverker-backups',{firma_id:selected});
      const rows=data.backups||[];
      target.innerHTML='<div style="overflow:auto"><table class="bil-tabell" style="width:100%;border-collapse:collapse"><thead><tr><th>Dato</th><th>Type</th><th>Størrelse</th><th>Handling</th></tr></thead><tbody>'+(
        rows.map(x=>'<tr><td>'+esc(new Date(x.created_at).toLocaleString('no-NO'))+'</td><td>'+esc(x.type||'backup')+'</td><td>'+esc(size(x.size))+'</td><td><button type="button" class="secondary" data-safe-restore="'+esc(x.path)+'">Restore firma</button></td></tr>').join('')||'<tr><td colspan="4">Ingen backuper funnet.</td></tr>'
      )+'</tbody></table></div>';
      melding(mid,'');
    }catch(e){
      melding(mid,'Kunne ikke hente backup-liste: '+e.message,true);
    }finally{
      listeKjorer=false;
    }
  }

  async function lagBackup(){
    const sys=erSys(), mid=sys?'sysadmBackupMelding':'backupMelding';
    try{
      melding(mid,'Tar full backup av alle firmaer...');
      const d=await edge('auto-handverker-backup',{source:'manual'});
      melding(mid,'Backup lagret: '+d.path);
      await lastBackupListe();
    }catch(e){ melding(mid,'Backup feilet: '+e.message,true); }
  }

  async function restore(path){
    const selected=erSys()?String($('sysadmBackupFirmaValg')?.value||''):firmaId();
    if(!selected){ alert('Velg firma først.'); return; }
    const text=prompt('Restore legger tilbake data for valgt firma. Andre firma berøres ikke.\n\nSkriv: RESTORE '+selected);
    if(text!=='RESTORE '+selected) return;
    const mid=erSys()?'sysadmBackupMelding':'backupMelding';
    try{
      melding(mid,'Restore pågår. Ikke lukk siden...');
      const d=await edge('restore-handverker-backup',{path:path,firma_id:selected,confirm:text});
      melding(mid,'Restore ferdig. Pre-restore-logg: '+(d.pre_restore_path||'opprettet'));
      alert('Restore ferdig for valgt firma.');
    }catch(e){ melding(mid,'Restore feilet: '+e.message,true); }
  }

  function bindAuthRetry(){
    if(authListenerBound) return;
    const c=window.supabaseClient;
    if(!c?.auth?.onAuthStateChange) return;
    authListenerBound=true;
    c.auth.onAuthStateChange((event,session)=>{
      if(session?.access_token && ['SIGNED_IN','TOKEN_REFRESHED','INITIAL_SESSION'].includes(event)){
        clearTimeout(bindTimer);
        bindTimer=setTimeout(()=>{ bind().catch(()=>{}); },150);
      }
    });
  }

  async function bind(){
    const c=await client().catch(()=>null);
    if(!c) return;
    bindAuthRetry();
    if($('backupKnapp')) $('backupKnapp').onclick=lagBackup;
    if($('sysadmKjorBackupKnapp')) $('sysadmKjorBackupKnapp').onclick=lagBackup;
    if($('sysadmOppdaterBackupListeKnapp')) $('sysadmOppdaterBackupListeKnapp').onclick=lastBackupListe;
    if($('sysadmBackupFirmaValg')) $('sysadmBackupFirmaValg').onchange=lastBackupListe;
    await fyllFirma();
    await lastBackupListe();
  }

  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-safe-restore]');
    if(b){ e.preventDefault(); restore(b.dataset.safeRestore); }
  });
  document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>bind().catch(()=>{}),300));
  document.addEventListener('handPartialerLastet',()=>setTimeout(()=>bind().catch(()=>{}),300));
  window.addEventListener('focus',()=>{
    if($('backupListe')||$('sysadmBackupListe')) setTimeout(()=>lastBackupListe(),200);
  });
  window.handSysadmLastBackupListe=lastBackupListe;
})();
