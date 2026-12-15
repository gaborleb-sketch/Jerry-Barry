// RÉGLAGE AUTOMATIQUE des poids d'évaluation du niveau difficile (méthode SPSA).
// À chaque essai, deux variantes des poids (θ + c·Δ et θ − c·Δ, Δ = ±1 au hasard pour chaque poids) jouent une paire
// de parties (même graine, camps échangés) ; les poids avancent un peu vers la variante qui a gagné le plus de manches.
//
//   node js/reglage.cjs [--essais 400] [--reflexion 30,16,15] [--paralleles 8] [--depart arene/reglage.json]
//                       [--fichier arene/reglage-objets.json] [--seulement obj_soins,obj_controle]  (ne fait varier que ces poids)
//
// Les poids sont enregistrés dans arene/reglage.json (hors dépôt) au fil de l'eau ; on peut arrêter et reprendre.
// Ensuite : mesurer les nouveaux poids contre le niveau normal avec js/arene.cjs --params arene/reglage.json.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{fork}=require('node:child_process');
const DIR=path.join(__dirname,'..','arene');let FICHIER=path.join(DIR,'reglage.json');
const NOMS=["materiel","frappe","menace","tours_pose","attaquants","defenseurs","pose","tours_kit","retake","garde",
 "chrono","surveille","argent","equip","groupe","corps","pv","armure","objets","escorte","couverture","verrou","surveille_def",
 "obj_soins","obj_controle","obj_pieges","obj_mobilite"];
const DEFAUT=[1.1,0.9,0.25,0.35,0.01,0.025,1.0,0.12,0.02,0.012,3.0,0.1,0.004,0.5,0.05,1.0,0.45,0.22,1.0,0.5,0.35,4.0,0.12,0.10,0.12,0.06,0.10];

if(process.argv[2]==='--travailleur'){
 const {jouer,cerveau}=require('./partie.cjs');
 const p={J:null,B:null};
 process.on('message',async m=>{
  if(m.fin){for(const b of Object.values(p))b&&b.close();process.exit(0)}
  for(const c of ['J','B'])if(!p[c])p[c]=cerveau('difficile',[...m.reflexion.slice(0,3),1,...m.reflexion.slice(3)]);
  // deux parties : plus en J puis en B
  const out=[];
  for(const [cp,cm] of [['J','B'],['B','J']]){
   const r1=await p[cp].ask('PARAMS '+m.plus.join(' ')),r2=await p[cm].ask('PARAMS '+m.moins.join(' '));
   if(r1!=='ok'||r2!=='ok'){process.send({erreur:'PARAMS refusé'});return}
   const r=await jouer({J:p.J,B:p.B},{graine:m.graine,argent:m.argent});
   out.push({plus:r.score[cp],moins:r.score[cm],gagne:r.vainqueur===cp?1:r.vainqueur===cm?-1:0})
  }
  process.send({id:m.id,delta:m.delta,out})
 });
 return
}

function options(argv){
 const o={essais:400,reflexion:[30,16,15],paralleles:os.cpus().length,depart:null,a:0.04,c:0.15};
 for(let i=0;i<argv.length;i++){const a=argv[i],v=()=>argv[++i];
  if(a==='--essais')o.essais=+v();else if(a==='--reflexion')o.reflexion=v().split(',').map(Number);
  else if(a==='--paralleles')o.paralleles=+v();else if(a==='--depart')o.depart=v();
  else if(a==='--fichier')FICHIER=path.resolve(v());else if(a==='--seulement')o.seulement=v().split(',');else if(a==='--pas')o.a=+v();else if(a==='--ecart')o.c=+v();else throw Error('option inconnue '+a)}
 return o
}
async function main(){
 const o=options(process.argv.slice(2));
 fs.mkdirSync(DIR,{recursive:true});
 let etat={theta:DEFAUT.slice(),essais:0,historique:[]};
 const dep=o.depart||(fs.existsSync(FICHIER)?FICHIER:null);
 if(dep){etat=JSON.parse(fs.readFileSync(dep,'utf8'));console.log('Reprise depuis',dep,':',etat.essais,'essais déjà faits')}
 const echelle=DEFAUT.map(x=>Math.max(Math.abs(x),1e-3)); // taille naturelle de chaque poids
 let rng=12345+etat.essais*7919;const rand=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296};
 const t0=Date.now();let lance=0,fini=0,id=0;
 console.log(`Réglage : ${o.essais} essais (2 parties chacun), réflexion ${o.reflexion.join(',')}, ${o.paralleles} en parallèle`);
 const proposer=()=>{
  const k=etat.essais+lance,ck=o.c/Math.pow(1+k/50,0.101);
  const delta=NOMS.map(n=>o.seulement&&!o.seulement.includes(n)?0:rand()<.5?-1:1);
  const plus=etat.theta.map((t,i)=>t+ck*echelle[i]*delta[i]),moins=etat.theta.map((t,i)=>t-ck*echelle[i]*delta[i]);
  const g=etat.essais+lance;lance++;
  return {id:id++,delta,plus,moins,reflexion:o.reflexion,graine:900000+g,argent:[500,750,1000][g%3]}
 };
 await new Promise(ok=>{
  const nb=Math.min(o.paralleles,o.essais);let actifs=nb;
  for(let w=0;w<nb;w++){
   const p=fork(__filename,['--travailleur'],{stdio:['ignore','inherit','inherit','ipc']});
   const donner=()=>{if(lance<o.essais)p.send(proposer());else{p.send({fin:true});if(--actifs===0)ok()}};
   p.on('message',r=>{
    if(r.erreur){console.error(r.erreur);process.exit(1)}
    // signal : manches gagnées en plus par la variante +, plus un bonus pour les matchs gagnés
    const s=r.out.reduce((a,x)=>a+(x.plus-x.moins)+x.gagne,0)/8;
    const k=etat.essais,ak=o.a/Math.pow(1+k/50,0.602);
    etat.theta=etat.theta.map((t,i)=>t+ak*s*echelle[i]*r.delta[i]);
    etat.essais++;fini++;
    etat.historique.push(s);
    fs.writeFileSync(FICHIER,JSON.stringify(etat,null,1));
    if(fini%8===0||fini===o.essais){
     const el=(Date.now()-t0)/1000,moy=etat.historique.slice(-50).reduce((a,x)=>a+Math.abs(x),0)/Math.min(50,etat.historique.length);
     const chg=NOMS.map((n,i)=>[n,etat.theta[i]/DEFAULT_OR(i)]).filter(([,x])=>Math.abs(x-1)>0.15).map(([n,x])=>`${n} ×${x.toFixed(2)}`).join(', ');
     console.log(`essai ${etat.essais} · ${(el/fini).toFixed(0)} s/essai · encore ~${Math.ceil(el/fini*(o.essais-fini)/60)} min · |signal| ${moy.toFixed(2)} · changements notables : ${chg||'aucun'}`)}
    donner()});
   donner()}
 });
 console.log('Poids réglés :\n'+NOMS.map((n,i)=>`  ${n.padEnd(14)} ${DEFAUT[i]} → ${etat.theta[i].toFixed(4)}`).join('\n'));
}
const DEFAULT_OR=i=>DEFAUT[i]||1e-9;
main().catch(e=>{console.error(e);process.exit(1)});
