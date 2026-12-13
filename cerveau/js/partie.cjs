// Une partie BO5 entre deux joueurs, avec les règles du jeu (moteur JS construit depuis site/regles/regles.js).
// Un joueur est soit Omega (l'IA du navigateur), soit un cerveau Rust (`cerveau serve <niveau>`).
// Le cerveau ne voit jamais les achats en cours ni le placement de l'adversaire, comme dans le vrai jeu.
const path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
globalThis.REGLAGES=globalThis.REGLAGES||{molotov:'4_cases',prix_roquettes:500};globalThis.nb=globalThis.nb||0;
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
const EXE=process.env.CERVEAU_EXE||path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));

/** Lance un cerveau Rust du niveau voulu. `reflexion` : [largeur, candidats, riposte, cœurs]. */
function cerveau(niveau,reflexion){
 const p=spawn(EXE,['serve',niveau],{stdio:['pipe','pipe','pipe']});
 const rl=readline.createInterface({input:p.stdout});const waiting=[];rl.on('line',l=>waiting.shift()(l));
 p.stderr.on('data',d=>{if(process.env.VERBOSE)process.stderr.write(d)});
 return {type:'cerveau',niveau,reflexion,ask:q=>new Promise(r=>{waiting.push(r);p.stdin.write(q+'\n')}),close:()=>p.kill()}
}
const OMEGA={type:'omega',niveau:'omega',close(){}};

const hideShop=(s,me)=>{const x=E.aiCopy(s),k=E.known;for(const u of x.units)if(u.t!==me&&!u.dog){const z=k.units.find(v=>v.id===u.id);if(z)Object.assign(u,{w:z.w,armor:z.armor,inv:z.inv.slice()})}x.money[me==='J'?'B':'J']=k.money[me==='J'?'B':'J'];return x};
const hideDeploy=(s,me)=>{const x=hideShop(s,me);for(const u of x.units)if(u.t!==me){u.x=-1;u.y=-1}return x};

/**
 * Joue une partie complète. joueurs = {J, B} ; graine : rend la partie reproductible côté cerveau.
 * argent : argent de départ (500, 750 ou 1000). Renvoie le score, le vainqueur et le détail des manches.
 */
async function jouer(joueurs,{graine=1,argent=500}={}){
 for(const t of ['J','B']){const b=joueurs[t];if(b.type==='cerveau'){await b.ask('NEW');await b.ask('SEED '+graine);await b.ask('BUDGET '+b.reflexion.join(' '))}}
 E.init({budget:argent});
 let hist=[],plan=[],steps=0,ms={J:0,B:0},refus=0;
 while(E.s.stage!=='matchEnd'&&steps++<5000){
  const s=E.s;
  if(s.stage==='shop'){const t=s.shopTeam,b=joueurs[t];
   if(b.type==='omega')E.om410Shop(t,E.OM410_PROFILE);
   else{const r=await b.ask(`SHOP ${t==='J'?0:1} `+C.ser(hideShop(s,t)));
    for(const z of r.split('#')[0].split(';').filter(Boolean)){const [u,k]=z.split(' ').map(Number);E.shopBuy(s.units[u],E.goods[k])}}
   E.playAction({op:'finishShop'});continue}
  if(s.stage==='deploy'){const t=s.shopTeam,b=joueurs[t];
   if(b.type==='cerveau'){const r=await b.ask(`DEPLOY ${t==='J'?0:1} `+C.ser(hideDeploy(s,t)));
    const att=t===s.attack,used=new Set();
    for(const z of r.split(';').filter(Boolean)){const [u,c,d]=z.split(' ').map(Number),x=c%17,y=Math.floor(c/17),v=s.units[u];
     if(!v||v.t!==t||!E.spawn(att,x,y)||used.has(c))throw Error('placement refusé '+z);used.add(c);
     const other=s.units.find(w=>w!==v&&w.t===t&&w.x===x&&w.y===y);if(other){other.x=v.x;other.y=v.y}v.x=x;v.y=y;v.shield=d}}
   E.playAction({op:'deployDone'});continue}
  const t=s.turn,b=joueurs[t];
  if(b.type==='omega'){
   const t0=Date.now();
   if(!plan.length)plan=E.om410Choose(s,E.OM410_PROFILE,hist.slice(-20)).plan;
   const a=plan.shift()||{op:'end'};hist.push(E.v2Position(s));E.playAction(a);
   ms[t]+=Date.now()-t0;
   if(E.s.stage!=='play'||E.s.turn!==t)plan=[];continue}
  plan=[];
  const t0=Date.now();
  const r=(await b.ask('PLAY '+C.ser(s))).split('#')[0];
  ms[t]+=Date.now()-t0;
  const round=s.round;
  for(const z of r.split(';').filter(Boolean)){
   if(E.s.stage!=='play'||E.s.turn!==t||E.s.round!==round)break;
   try{E.playAction(C.parseAct(E.s,z))}catch(e){refus++;if(E.s.stage==='play'&&E.s.turn===t)E.playAction({op:'end'});break}
  }
 }
 const sc=E.s.score;
 return {score:{J:sc.J,B:sc.B},vainqueur:E.s.winner||null,manches:E.rounds.map(r=>({attaque:r.attack,vainqueur:r.winner,raison:r.reason})),ms,refus,fini:E.s.stage==='matchEnd'}
}
module.exports={jouer,cerveau,OMEGA};
