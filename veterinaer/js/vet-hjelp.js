/* Rett i Lomma Veterinaer - komplett hjelpfunksjon og pene rolleknapper */
(function(){
  'use strict';
  if(window.__vetHjelpKomplett20260709) return;
  window.__vetHjelpKomplett20260709 = true;

  var HJELP = {
    dashboardSide: { tittel:'Hjelp - Dashboard', tags:'start oversikt', punkter:[
      'Dashboard gir rask oversikt over dagens arbeid, journaler, pasienter og økonomi.',
      'Bruk menyen øverst for å gå til pasienter, journal, lager, faktura, admin og backup.',
      'På mobil ligger samme funksjoner under større trykkflater og vertikal visning.'
    ]},
    journalSide: { tittel:'Hjelp - Journal', tags:'journal behandling vaksine medisin resept pris', punkter:[
      'Velg dyreeier og dyr før journal lagres.',
      'Skriv journalnotat, diagnose, behandling og eventuell medisin/resept.',
      'Legg inn behandlinger fra prislisten for riktig fakturagrunnlag.',
      'Varer og medisiner som brukes, kan trekkes fra lager eller bil-lager.',
      'Trykk Lagre journal før du går videre til faktura.'
    ]},
    eierSide: { tittel:'Hjelp - Dyreeiere og pasienter', tags:'dyreeier pasient dyr kunde eier', punkter:[
      'Opprett dyreeier først med navn, telefon og e-post.',
      'Deretter registrerer du dyr/pasient på riktig dyreeier.',
      'Bruk søk for å finne dyreeier eller dyr raskt.',
      'Trykk Ny behandling på et dyr for å åpne journal direkte.'
    ]},
    dyrSide: { tittel:'Hjelp - Dyr', tags:'dyr pasient art rase chip', punkter:[
      'Velg dyreeier før du lagrer dyr.',
      'Fyll inn navn, art, rase, kjønn, fødselsdato og chipnummer der det er aktuelt.',
      'Et dyr må være koblet til dyreeier for at journal og faktura skal bli riktig.'
    ]},
    timebokSide: { tittel:'Hjelp - Timebok', tags:'time kalender avtale booking', punkter:[
      'Bruk timebok for å registrere avtaler og planlagte behandlinger.',
      'Velg dyreeier, dyr, tidspunkt og ansvarlig veterinær.',
      'Kontroller at riktig klinikk er valgt før du lagrer time.'
    ]},
    lagerSide: { tittel:'Hjelp - Lager og bil', tags:'lager bil vare medisin bestilling beholdning logg', punkter:[
      'Hovedlager brukes av admin for varer, medisiner, beholdning og priser.',
      'Min bil brukes av veterinær for varer som ligger på egen bil.',
      'Send bestilling til admin når bilen trenger påfyll.',
      'Når varer godkjennes og legges på bil, skal beholdning og lagerlogg oppdateres.',
      'Lagerloggen viser dato, vare, antall og hvem som hentet eller la varen på bil.'
    ]},
    okonomiSide: { tittel:'Hjelp - Økonomi og fakturagrunnlag', tags:'økonomi faktura grunnlag betaling', punkter:[
      'Her vises journaler, behandlinger, varer og utlegg som kan faktureres.',
      'Kontroller dyreeier, dyr, behandlingslinjer og beløp før faktura lages.',
      'Bruk oppdatering dersom nye journaler ikke vises med en gang.'
    ]},
    fakturaSide: { tittel:'Hjelp - Faktura', tags:'faktura kreditnota pdf utskrift mva', punkter:[
      'Velg fakturagrunnlag før du lager faktura.',
      'Kontroller avsender, MVA, kontonummer, dyreeier og beløp.',
      'Skriv ut eller lagre faktura når alt er kontrollert.',
      'Kreditnota brukes bare ved feil på allerede laget faktura.'
    ]},
    klinikkSide: { tittel:'Hjelp - Admin', tags:'admin klinikk bruker ansatt rolle', punkter:[
      'Admin brukes til klinikkinnstillinger, ansatte, roller og tilgang.',
      'Bruk riktig rolle: Bruker, Klinikkadmin eller Systemadmin.',
      'E-post i brukeroppsettet må være samme som personen logger inn med.',
      'Klinikkadmin skal normalt bare se og endre egen klinikk.'
    ]},
    sysadminSide: { tittel:'Hjelp - Systemadmin', tags:'systemadmin sysadm lisens sikkerhet global', punkter:[
      'Systemadmin brukes til globale innstillinger, klinikker, lisenser og sikkerhet.',
      'Denne menyen skal bare være synlig for systemansvarlige.',
      'Ta backup før store endringer eller import.'
    ]},
    prisSide: { tittel:'Hjelp - Prisliste', tags:'pris prisliste behandling vare', punkter:[
      'Registrer standard behandlinger og priser.',
      'Prislisten kan brukes direkte i journalen.',
      'Hold prislisten oppdatert for riktig fakturagrunnlag.'
    ]},
    backupSide: { tittel:'Hjelp - Backup og import', tags:'backup import restore gjenopprett', punkter:[
      'Ta backup før import eller større endringer.',
      'Backup-historikk viser tidligere backupjobber.',
      'Gjenoppretting skal bare brukes når du er sikker på hva som skal tilbakeføres.'
    ]},
    rettilommaProfilSide: { tittel:'Hjelp - Fakturaprofil', tags:'fakturaprofil logo brevhode konto mva', punkter:[
      'Her settes avsender, logo, kontonummer, MVA og fakturatekster.',
      'Profilen brukes på fakturaer fra veterinærmodulen.'
    ]}
  };

  var ALIAS = {
    pasientSide:'eierSide', pasienterSide:'eierSide', dyreeierSide:'eierSide',
    journal:'journalSide', lager:'lagerSide', faktura:'fakturaSide', adminSide:'klinikkSide',
    vetAdminSide:'klinikkSide', vetSysadminSide:'sysadminSide', backup:'backupSide'
  };

  function $(id){ return document.getElementById(id); }
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function txt(v){ return String(v==null?'':v).trim(); }

  function synligSideId(){
    var ids = Object.keys(HJELP).concat(Object.keys(ALIAS));
    for(var i=0;i<ids.length;i++){
      var el = $(ids[i]);
      if(!el) continue;
      var st = window.getComputedStyle ? getComputedStyle(el) : null;
      var synlig = !el.hidden && !el.classList.contains('skjult') && !el.classList.contains('hidden') && el.style.display !== 'none' && (!st || st.display !== 'none');
      if(synlig) return ALIAS[ids[i]] || ids[i];
    }
    var overskrift = txt(document.querySelector('h1,h2') && document.querySelector('h1,h2').textContent).toLowerCase();
    if(overskrift.includes('journal')) return 'journalSide';
    if(overskrift.includes('pasient') || overskrift.includes('dyreeier')) return 'eierSide';
    if(overskrift.includes('lager') || overskrift.includes('bil')) return 'lagerSide';
    if(overskrift.includes('faktura')) return 'fakturaSide';
    if(overskrift.includes('backup')) return 'backupSide';
    if(overskrift.includes('systemadmin')) return 'sysadminSide';
    if(overskrift.includes('admin')) return 'klinikkSide';
    return 'journalSide';
  }

  function css(){
    if($('vetHjelpStyle')) return;
    var s = document.createElement('style');
    s.id = 'vetHjelpStyle';
    s.textContent = `
      #vetHjelpKnapp{position:fixed;right:16px;bottom:16px;z-index:2147483600;background:linear-gradient(135deg,#0f766e,#14b8a6);color:white;border:0;border-radius:999px;padding:13px 18px;font-weight:800;font-family:inherit;box-shadow:0 8px 24px rgba(0,0,0,.35);cursor:pointer;min-height:48px;min-width:92px}
      #vetHjelpKnapp:hover{filter:brightness(1.08);transform:translateY(-1px)}
      #vetHjelpModal{display:none;position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.62);padding:18px;overflow:auto}
      .vet-hjelp-kort{max-width:840px;margin:36px auto;background:#111827;color:#f8fafc;border:1px solid #334155;border-radius:18px;padding:20px;box-shadow:0 12px 42px rgba(0,0,0,.45);font-family:inherit}
      .vet-hjelp-top{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:12px}
      .vet-hjelp-top h2{margin:0;color:#fff;font-size:1.35rem}
      #vetHjelpLukk{background:#334155;color:white;border:0;border-radius:10px;padding:10px 14px;font-weight:700;cursor:pointer}
      #vetHjelpSok{width:100%;box-sizing:border-box;border:1px solid #475569;border-radius:12px;background:#020617;color:#fff;padding:12px;margin:8px 0 14px;font-size:16px}
      #vetHjelpInnhold{line-height:1.55}.vet-hjelp-liste li{margin:9px 0}.vet-hjelp-chip{display:inline-block;border:1px solid #475569;border-radius:999px;padding:6px 10px;margin:4px;background:#0f172a;color:#cbd5e1;cursor:pointer}
      .vet-hjelp-full{color:#93c5fd;font-weight:700;text-decoration:none}.vet-hjelp-full:hover{text-decoration:underline}
      #vetSysadmKnapp,#vetOppsettKnapp,.vet-systemadmin-nav,.vet-oppsett-nav{letter-spacing:0!important;text-transform:none!important;min-width:96px}
      @media(max-width:640px){#vetHjelpKnapp{right:12px;bottom:12px;padding:12px 15px;min-width:82px}.vet-hjelp-kort{margin:12px auto;padding:16px;border-radius:14px}.vet-hjelp-top{align-items:flex-start}.vet-hjelp-top h2{font-size:1.15rem}}
    `;
    document.head.appendChild(s);
  }

  function lagModal(){
    css();
    var m = $('vetHjelpModal');
    if(m) return m;
    m = document.createElement('div');
    m.id = 'vetHjelpModal';
    m.innerHTML = '<div class="vet-hjelp-kort" role="dialog" aria-modal="true" aria-labelledby="vetHjelpTittel"><div class="vet-hjelp-top"><h2 id="vetHjelpTittel">Hjelp</h2><button type="button" id="vetHjelpLukk">Lukk</button></div><input id="vetHjelpSok" type="search" placeholder="Søk i hjelp: journal, vaksine, faktura, lager ..."><div id="vetHjelpChips"></div><div id="vetHjelpInnhold"></div><p style="margin-top:16px"><a class="vet-hjelp-full" href="brukerveiledning.html" target="_blank">Åpne full brukerveiledning</a></p></div>';
    document.body.appendChild(m);
    $('vetHjelpLukk').onclick = function(){ m.style.display='none'; };
    m.addEventListener('click', function(e){ if(e.target === m) m.style.display='none'; });
    $('vetHjelpSok').addEventListener('input', function(){ renderSok(this.value); });
    return m;
  }

  function renderSide(id){
    var h = HJELP[id] || HJELP.journalSide;
    $('vetHjelpTittel').textContent = h.tittel;
    $('vetHjelpInnhold').innerHTML = '<ul class="vet-hjelp-liste">' + h.punkter.map(function(p){ return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    var chips = ['Journal','Pasienter','Lager','Faktura','Admin','Systemadmin','Backup'];
    $('vetHjelpChips').innerHTML = chips.map(function(c){ return '<button type="button" class="vet-hjelp-chip" data-hjelp-sok="'+esc(c)+'">'+esc(c)+'</button>'; }).join('');
    $('vetHjelpChips').querySelectorAll('[data-hjelp-sok]').forEach(function(b){ b.onclick=function(){ $('vetHjelpSok').value=b.dataset.hjelpSok; renderSok(b.dataset.hjelpSok); }; });
  }

  function renderSok(q){
    q = txt(q).toLowerCase();
    if(!q){ renderSide(synligSideId()); return; }
    var treff = Object.keys(HJELP).filter(function(id){ var h=HJELP[id]; return (h.tittel+' '+h.tags+' '+h.punkter.join(' ')).toLowerCase().includes(q); });
    $('vetHjelpTittel').textContent = 'Søkeresultat';
    if(!treff.length){ $('vetHjelpInnhold').innerHTML = '<p>Fant ingen treff. Prøv for eksempel journal, lager, vaksine, faktura eller admin.</p>'; return; }
    $('vetHjelpInnhold').innerHTML = treff.map(function(id){ var h=HJELP[id]; return '<section style="border-top:1px solid #334155;padding-top:10px;margin-top:10px"><h3 style="margin:0 0 6px">'+esc(h.tittel)+'</h3><ul class="vet-hjelp-liste">'+h.punkter.map(function(p){return '<li>'+esc(p)+'</li>';}).join('')+'</ul></section>'; }).join('');
  }

  function apneHjelp(sideId){
    var m = lagModal();
    var id = ALIAS[sideId] || sideId || synligSideId();
    var sok = $('vetHjelpSok');
    if(sok) sok.value='';
    renderSide(id);
    m.style.display='block';
    setTimeout(function(){ try{ $('vetHjelpSok').focus(); }catch(e){} }, 60);
  }

  function lagKnapp(){
    css();
    if($('vetHjelpKnapp')) return;
    var b = document.createElement('button');
    b.id = 'vetHjelpKnapp';
    b.type = 'button';
    b.textContent = '? Hjelp';
    b.title = 'Hjelp for denne siden';
    b.onclick = function(e){ e.preventDefault(); apneHjelp(); };
    document.body.appendChild(b);
  }

  function normaliserRolleknapper(){
    var sys = $('vetSysadmKnapp');
    var adm = $('vetOppsettKnapp');
    if(sys) sys.textContent = 'Systemadmin';
    if(adm) adm.textContent = 'Admin';
    document.querySelectorAll('button,a,option,span,div').forEach(function(el){
      var t = txt(el.textContent);
      if(t === 'SYSADM') el.textContent = 'Systemadmin';
      if(t === 'ADM') el.textContent = 'Admin';
    });
  }

  window.vetApneHjelp = apneHjelp;
  window.vetNormaliserRolleknapper = normaliserRolleknapper;
  function start(){ lagKnapp(); normaliserRolleknapper(); setTimeout(normaliserRolleknapper,300); setTimeout(normaliserRolleknapper,1000); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('load', start);
  document.addEventListener('click', function(){ setTimeout(normaliserRolleknapper,50); }, true);
  try{ new MutationObserver(function(){ clearTimeout(window.__vetRolleNormT); window.__vetRolleNormT=setTimeout(normaliserRolleknapper,80); }).observe(document.documentElement,{childList:true,subtree:true,characterData:true}); }catch(e){}
})();
