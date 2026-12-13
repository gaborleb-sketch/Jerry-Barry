// ARÈNE : fait jouer des centaines de parties BO5 entre niveaux du cerveau et Omega, en parallèle, et calcule un score Elo.
//
//   node js/arene.cjs                                    → difficile contre normal, 100 parties
//   node js/arene.cjs --parties 200 --joueurs difficile,normal,omega
//   node js/arene.cjs --reflexion difficile=80,40,40     (largeur, candidats, riposte ; défaut 60,32,30 comme JOUER.bat)
//   node js/arene.cjs --rapport                          → refait le tableau à partir des résultats enregistrés
//
// Chaque paire de joueurs joue des parties par deux : même graine et même argent de départ, camps échangés.
// Les résultats sont ajoutés à arene/resultats.jsonl (hors dépôt) avec une étiquette (--etiquette, sinon la date).
// Elo : le niveau normal sert de référence (1500). ±… = intervalle de confiance à 95 %.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{fork}=require('node:child_process');
const DIR=path.join(__dirname,'..','arene'),SORTIE=path.join(DIR,'resultats.jsonl');
const REFLEXION_DEFAUT=[60,32,30];

function options(argv){
 const o={parties:100,joueurs:['difficile','normal'],paralleles:os.cpus().length,graine:1,etiquette:null,reflexion:{},rapport:false};
 for(let i=0;i<argv.length;i++){const a=argv[i],v=()=>argv[++i];
  if(a==='--parties')o.parties=+v();else if(a==='--joueurs')o.joueurs=v().split(',');else if(a==='--paralleles')o.paralleles=+v();
  else if(a==='--graine')o.graine=+v();else if(a==='--etiquette')o.etiquette=v();else if(a==='--rapport')o.rapport=true;
  else if(a==='--reflexion'){const [n,r]=v().split('=');o.reflexion[n]=r.split(',').map(Number)}
  else throw Error('option inconnue '+a)}
 return o
}

// ---------- travailleur : joue les parties qu'on lui envoie ----------
if(process.argv[2]==='--travailleur'){
 const {jouer,cerveau,OMEGA}=require('./partie.cjs');
 const procs={};
 const joueur=(nom,camp,refl)=>{if(nom==='omega')return OMEGA;const k=nom+camp+refl.join(',');return procs[k]||(procs[k]=cerveau(nom,[...refl,1]))};
 process.on('message',async m=>{
  if(m.fin){for(const p of Object.values(procs))p.close();process.exit(0)}
  const t0=Date.now();
  try{
   const r=await jouer({J:joueur(m.J,'J',m.reflexion[m.J]),B:joueur(m.B,'B',m.reflexion[m.B])},{graine:m.graine,argent:m.argent});
   process.send({...m,...r,duree:Date.now()-t0})
  }catch(e){process.send({...m,erreur:String(e.stack||e),duree:Date.now()-t0})}
 });
 return
}

// ---------- calculs ----------
const elo=p=>400*Math.log10(p/(1-p));
function pairStats(res,a,b){
 // du point de vue de a : matchs gagnés, manches gagnées
 let n=0,w=0,rn=0,rw=0;
 for(const r of res){if(r.erreur||!r.fini)continue;const ca=r.J===a&&r.B===b?'J':r.J===b&&r.B===a?'B':null;if(!ca)continue;
  n++;if(r.vainqueur===ca)w++;rn+=r.score.J+r.score.B;rw+=r.score[ca]}
 return {n,w,rn,rw}
}
function intervalle(w,n){
 // score avec un demi-point fictif de chaque côté (évite ±infini à 100 %), erreur type binomiale
 const p=(w+.5)/(n+1),se=Math.sqrt(p*(1-p)/(n+1)),lo=Math.max(1e-3,p-1.96*se),hi=Math.min(1-1e-3,p+1.96*se);
 return {elo:elo(p),moins:elo(p)-elo(lo),plus:elo(hi)-elo(p)}
}
/** Classement Bradley-Terry sur les matchs, référence normal = 1500 (ou le premier joueur). */
function classement(res,noms){
 const g=Object.fromEntries(noms.map(n=>[n,1]));
 for(let it=0;it<500;it++){
  for(const a of noms){let W=.5,D=0;for(const b of noms){if(a===b)continue;const s=pairStats(res,a,b);if(!s.n)continue;W+=s.w;D+=(s.n+1)/(g[a]+g[b])}
   if(D>0)g[a]=W/D}
 }
 const ref=noms.includes('normal')?'normal':noms[0];
 return Object.fromEntries(noms.map(n=>[n,Math.round(1500+400*Math.log10(g[n]/g[ref]))]))
}
function rapport(res,noms,titre){
 const L=[];const pct=x=>(100*x).toFixed(0)+' %';
 L.push(`\n=== ${titre} : ${res.filter(r=>!r.erreur).length} parties${res.some(r=>r.erreur)?` (${res.filter(r=>r.erreur).length} en erreur)`:''} ===`);
 for(let i=0;i<noms.length;i++)for(let j=i+1;j<noms.length;j++){
  const [a,b]=[noms[i],noms[j]],s=pairStats(res,a,b);if(!s.n)continue;const e=intervalle(s.w,s.n);
  L.push(`${a.padEnd(10)} contre ${b.padEnd(10)} : ${s.w}/${s.n} matchs (${pct(s.w/s.n)}), ${s.rw}/${s.rn} manches (${pct(s.rw/s.rn)}) · écart Elo ${e.elo>=0?'+':''}${e.elo.toFixed(0)} (−${e.moins.toFixed(0)} / +${e.plus.toFixed(0)})`)}
 const c=classement(res,noms);
 L.push('Classement Elo : '+Object.entries(c).sort((x,y)=>y[1]-x[1]).map(([n,v])=>`${n} ${v}`).join(' · '));
 const t=res.filter(r=>!r.erreur);if(t.length){
  const temps={};for(const r of t)for(const c of ['J','B']){const n=r[c];temps[n]=temps[n]||{ms:0,n:0};temps[n].ms+=r.ms[c];temps[n].n++}
  L.push('Réflexion moyenne par partie : '+Object.entries(temps).map(([n,v])=>`${n} ${(v.ms/v.n/1000).toFixed(1)} s`).join(' · '))}
 const refus=t.reduce((a,r)=>a+(r.refus||0),0);if(refus)L.push(`Attention : ${refus} actions refusées par le moteur.`);
 return L.join('\n')
}

// ---------- chef d'orchestre ----------
async function main(){
 const o=options(process.argv.slice(2));
 if(o.rapport){
  const res=fs.readFileSync(SORTIE,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
  const tags=[...new Set(res.map(r=>r.etiquette))];
  for(const tg of (o.etiquette?[o.etiquette]:tags)){const rr=res.filter(r=>r.etiquette===tg);const noms=[...new Set(rr.flatMap(r=>[r.J,r.B]))];console.log(rapport(rr,noms,tg))}
  return}
 const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
 if(!fs.existsSync(exe)){console.error("cerveau n'est pas compilé : cargo build --release");process.exit(1)}
 const etiquette=o.etiquette||new Date().toISOString().slice(0,16).replace('T',' ');
 const reflexion=Object.fromEntries(o.joueurs.map(n=>[n,o.reflexion[n]||REFLEXION_DEFAUT]));
 // file des parties : paires de parties avec camps échangés
 const file=[];
 for(let i=0;i<o.joueurs.length;i++)for(let j=i+1;j<o.joueurs.length;j++){
  const [a,b]=[o.joueurs[i],o.joueurs[j]];if(a==='omega'&&b==='omega')continue;
  for(let g=0;g<o.parties;g++){const k=Math.floor(g/2),graine=o.graine*100000+k*7+1;file.push({J:g%2?b:a,B:g%2?a:b,graine,argent:[500,750,1000][k%3]})}}
 fs.mkdirSync(DIR,{recursive:true});
 console.log(`Arène « ${etiquette} » : ${file.length} parties, ${o.paralleles} en parallèle · réflexion ${Object.entries(reflexion).filter(([n])=>n!=='omega').map(([n,r])=>n+' '+r.join(',')).join(' · ')}`);
 const res=[],t0=Date.now();let suivant=0,fini=0;
 await new Promise(ok=>{
  const nb=Math.min(o.paralleles,file.length);let actifs=nb;
  for(let w=0;w<nb;w++){
   const p=fork(__filename,['--travailleur'],{stdio:['ignore','inherit','inherit','ipc']});
   const donner=()=>{if(suivant<file.length)p.send({...file[suivant++],reflexion,etiquette});else{p.send({fin:true});if(--actifs===0)ok()}};
   p.on('message',r=>{
    res.push(r);fs.appendFileSync(SORTIE,JSON.stringify({etiquette,J:r.J,B:r.B,graine:r.graine,argent:r.argent,score:r.score,vainqueur:r.vainqueur,fini:r.fini,ms:r.ms,refus:r.refus,erreur:r.erreur})+'\n');
    fini++;
    const el=(Date.now()-t0)/1000,reste=el/fini*(file.length-fini);
    if(r.erreur)console.log(`partie ${fini}/${file.length} : ERREUR ${r.J} contre ${r.B} : ${r.erreur.split('\n')[0]}`);
    else console.log(`partie ${fini}/${file.length} : J ${r.J} ${r.score.J}-${r.score.B} B ${r.B} · ${(r.duree/1000).toFixed(0)} s · encore ~${Math.ceil(reste/60)} min`);
    if(fini%20===0&&fini<file.length)console.log(rapport(res,o.joueurs,etiquette+' (en cours)'));
    donner()});
   donner()}
 });
 console.log(rapport(res,o.joueurs,etiquette));
 console.log(`Durée : ${((Date.now()-t0)/60000).toFixed(1)} min · résultats dans ${path.relative(process.cwd(),SORTIE)}`);
}
main().catch(e=>{console.error(e);process.exit(1)});
