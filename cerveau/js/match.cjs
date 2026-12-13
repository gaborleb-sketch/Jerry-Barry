// Matchs BO5 : cerveau Rust contre Omega (ou contre lui-même), avec les règles de l'entraînement.
// node match.cjs <parties> [budget beam,cands,reply,threads] [graine]
const {spawn}=require('node:child_process'),readline=require('node:readline');
const games=+process.argv[2]||2, bud=(process.argv[3]||`60,32,30,${require('node:os').cpus().length}`).split(',').join(' '), seed0=+process.argv[4]||1, foe=process.argv[5]||'omega';
const set=globalThis.REGLAGES={molotov:'4_cases',prix_roquettes:500};
globalThis.nb=0;const E=require('./engine.cjs'),C=require('./common.cjs')(E);
// TRANSCRIPT=fichier : enregistre chaque demande (> ...) et réponse (< ...) du cerveau, pour js/empreinte.cjs.
const TR=process.env.TRANSCRIPT,fs=require('node:fs');if(TR)fs.writeFileSync(TR,'');
function brain(){
 const p=spawn(__dirname+'/../target/release/cerveau'+(process.platform==='win32'?'.exe':''),['serve'],{stdio:['pipe','pipe','pipe']});
 const rl=readline.createInterface({input:p.stdout});const waiting=[];rl.on('line',l=>waiting.shift()(l));
 p.stderr.on('data',d=>{if(process.env.VERBOSE)process.stderr.write(d)});
 return {ask:q=>new Promise(r=>{waiting.push(a=>{if(TR)fs.appendFileSync(TR,'> '+q+'\n< '+a+'\n');r(a)});p.stdin.write(q+'\n')}),close:()=>p.kill()}
}
const hideShop=(s,me)=>{const x=E.aiCopy(s),k=E.known;for(const u of x.units)if(u.t!==me&&!u.dog){const z=k.units.find(v=>v.id===u.id);if(z)Object.assign(u,{w:z.w,armor:z.armor,inv:z.inv.slice()})}x.money[me==='J'?'B':'J']=k.money[me==='J'?'B':'J'];return x};
const hideDeploy=(s,me)=>{const x=hideShop(s,me);for(const u of x.units)if(u.t!==me){u.x=-1;u.y=-1}return x};
async function main(){
 const bots={};
 const sides=foe==='self'?['J','B']:['R'];
 for(const k of sides)bots[k]=brain();
 let wins=0,rw=0,rt=0,t0=Date.now();const log=[];
 for(let g=0;g<games;g++){
  const rust=g%2?'B':'J', other=rust==='J'?'B':'J';
  const bot=t=>foe==='self'?bots[t]:(t===rust?bots.R:null);
  for(const b of Object.values(bots)){await b.ask('NEW');await b.ask('SEED '+(seed0*1000+g));await b.ask('BUDGET '+bud)}
  E.init({budget:[500,750,1000][g%3]});
  let hist=[],plan=[],steps=0;
  let lastRound=1;
  while(E.s.stage!=='matchEnd'&&steps++<5000){
   const s=E.s;
   if(s.round!==lastRound||0){}
   if(s.stage==='shop'){const t=s.shopTeam,b=bot(t);
    if(!b){E.om410Shop(t,E.OM410_PROFILE)}else{
     const r=await b.ask(`SHOP ${t==='J'?0:1} `+C.ser(hideShop(s,t)));
     const [buys,whyS]=r.split('#');if(process.env.WHY)console.log(`[${t} achats] ${whyS}`);
     for(const z of buys.split(';').filter(Boolean)){const [u,k]=z.split(' ').map(Number);E.shopBuy(s.units[u],E.goods[k])}}
    if(process.env.VERBOSE&&t===s.shopTeam&&s.shopTeam==='B')console.log('achats round',s.round,'attaque',s.attack,JSON.stringify(s.units.filter(u=>!u.dog).map(u=>u.id+':'+u.w+'/'+u.armor+'/'+u.inv.join('+'))),'argent',s.money);
    E.playAction({op:'finishShop'});continue}
   if(s.stage==='deploy'){const t=s.shopTeam,b=bot(t);
    if(b){const r=await b.ask(`DEPLOY ${t==='J'?0:1} `+C.ser(hideDeploy(s,t)));
     const att=t===s.attack,used=new Set();
     for(const z of r.split(';').filter(Boolean)){const [u,c,d]=z.split(' ').map(Number),x=c%17,y=Math.floor(c/17),v=s.units[u];
      if(!v||v.t!==t||!E.spawn(att,x,y)||used.has(c))throw Error('placement refusé '+z);used.add(c);
      const other=s.units.find(w=>w!==v&&w.t===t&&w.x===x&&w.y===y);if(other){other.x=v.x;other.y=v.y}v.x=x;v.y=y;v.shield=d}}
    E.playAction({op:'deployDone'});continue}
   const t=s.turn,b=bot(t);
   const before=s.round;setTimeout;
   const report=()=>{if(0&&(E.s.round!==before||E.s.stage==='matchEnd')){const why=E.s.logs.find(l=>l.includes('gagnent'));const alive=k=>s.units.filter(u=>u.t===k&&!u.dog&&u.hp>0).length;console.log(`  round ${before} (attaque ${s.attack==='J'?'J':'B'}, cerveau ${rust}) : ${why} · survivants J ${alive('J')} B ${alive('B')} · chrono ${s.clock.attack}/${s.clock.defuse}`)}};
   if(!b){
    if(!plan.length)plan=E.om410Choose(s,E.OM410_PROFILE,hist.slice(-20)).plan;
    {const a=plan.shift()||{op:'end'};if(process.env.TRACE&&s.round==+process.env.TRACE)console.log('O',t,JSON.stringify(a),'| ap',s.ap);hist.push(E.v2Position(s));E.playAction(a);}
    if(E.s.stage!=='play'||E.s.turn!==t)plan=[];report();continue}
   plan=[];
   if(process.env.BOARD&&s.round==+process.env.TRACE&&(++globalThis.nb%3===1))console.log(require('./board.cjs')(E,s));
   if(process.env.TRACE&&s.round==+process.env.TRACE)console.log('--- tour',t,'bombe',JSON.stringify(s.bomb),'chrono',s.clock.attack,s.clock.defuse,'|',s.units.filter(u=>u.hp>0).map(u=>u.id+'@'+u.x+','+u.y+':'+u.hp+'+'+u.armor+(u.watch!=null?'w'+u.watch:'')).join(' '));
   const [r,why]=(await b.ask('PLAY '+C.ser(s))).split('#');if(process.env.WHY)console.log(`[${t} r${s.round} ${s.clock.attack}s] ${why}`);
   const round=s.round;
   for(const z of r.split(';').filter(Boolean)){
    if(E.s.stage!=='play'||E.s.turn!==t||E.s.round!==round)break;
    let a;try{a=C.parseAct(E.s,z);const ss=E.s;if(process.env.TRACE&&ss.round==+process.env.TRACE)console.log('R',t,JSON.stringify(a));E.playAction(a);if(E.s.round!==round||E.s.stage==='matchEnd'){const why=E.s.logs.find(l=>l.includes('gagnent'));}}catch(e){console.error('action refusée',z,e.message);if(E.s.stage==='play'&&E.s.turn===t)E.playAction({op:'end'});break}
   }
  }
  if(process.env.VERBOSE)for(const [i,r] of E.rounds.entries())console.log(`  round ${i+1} : cerveau en ${r.attack===rust?'ATTAQUE':'défense '} · ${r.winner===rust?'GAGNÉ':'perdu'} · ${r.reason}`);
  const sc=E.s.score;
  if(foe==='self'){log.push(`${sc.J}-${sc.B}`);console.log(`partie ${g+1} : J ${sc.J}-${sc.B} B`);continue}
  wins+=E.s.winner===rust;rw+=sc[rust];rt+=sc.J+sc.B;
  console.log(`partie ${g+1} (cerveau = ${rust}) : ${sc[rust]}-${sc[other]} · total ${wins}/${g+1} matchs, ${rw}/${rt} manches · ${((Date.now()-t0)/1000/(g+1)).toFixed(0)} s/partie`);
 }
 for(const b of Object.values(bots))b.close();
}
main().catch(e=>{console.error(e);process.exit(1)});
