// Une partie BO5 cerveau contre cerveau avec un style d'achat imposé à chaque camp. Affiche une ligne JSON.
// node selfgame.cjs <styleJ> <styleB> <graine> <budget 0|1|2> <coeurs> [largeur,candidats,riposte]
const {spawn}=require('node:child_process'),readline=require('node:readline');
const [sJ,sB,seed,bi,thr,bud0]=[process.argv[2],process.argv[3],+process.argv[4]||1,+process.argv[5]||0,+process.argv[6]||1,process.argv[7]||'24,12,12'];
globalThis.REGLAGES={molotov:'4_cases',prix_roquettes:500};globalThis.nb=0;
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
const exe=__dirname+'/../target/release/cerveau'+(process.platform==='win32'?'.exe':'');
function brain(){const p=spawn(exe,['serve'],{stdio:['pipe','pipe','ignore']});const rl=readline.createInterface({input:p.stdout});const w=[];rl.on('line',l=>w.shift()(l));
 return {ask:q=>new Promise(r=>{w.push(r);p.stdin.write(q+'\n')}),close:()=>p.kill()}}
const hideShop=(s,me)=>{const x=E.aiCopy(s),k=E.known;for(const u of x.units)if(u.t!==me&&!u.dog){const z=k.units.find(v=>v.id===u.id);if(z)Object.assign(u,{w:z.w,armor:z.armor,inv:z.inv.slice()})}x.money[me==='J'?'B':'J']=k.money[me==='J'?'B':'J'];return x};
const hideDeploy=(s,me)=>{const x=hideShop(s,me);for(const u of x.units)if(u.t!==me){u.x=-1;u.y=-1}return x};
(async()=>{
 const bots={J:brain(),B:brain()};
 for(const t of ['J','B']){const b=bots[t];await b.ask('NEW');await b.ask('SEED '+(seed*7+(t==='J'?1:2)));await b.ask(`BUDGET ${bud0.split(',').join(' ')} ${thr}`);await b.ask(`STYLE ${t==='J'?0:1} ${t==='J'?sJ:sB}`)}
 E.init({budget:[500,750,1000][bi%3]});let steps=0;
 while(E.s.stage!=='matchEnd'&&steps++<5000){
  const s=E.s;
  if(s.stage==='shop'){const t=s.shopTeam,b=bots[t];const [buys]=(await b.ask(`SHOP ${t==='J'?0:1} `+C.ser(hideShop(s,t)))).split('#');
   for(const z of buys.split(';').filter(Boolean)){const [u,k]=z.split(' ').map(Number);E.shopBuy(s.units[u],E.goods[k])}E.playAction({op:'finishShop'});continue}
  if(s.stage==='deploy'){const t=s.shopTeam,b=bots[t];const r=await b.ask(`DEPLOY ${t==='J'?0:1} `+C.ser(hideDeploy(s,t)));const att=t===s.attack,used=new Set();
   for(const z of r.split(';').filter(Boolean)){const [u,c,d]=z.split(' ').map(Number),x=c%17,y=Math.floor(c/17),v=s.units[u];if(!v||v.t!==t||!E.spawn(att,x,y)||used.has(c))throw Error('placement refusé');used.add(c);
    const o=s.units.find(w=>w!==v&&w.t===t&&w.x===x&&w.y===y);if(o){o.x=v.x;o.y=v.y}v.x=x;v.y=y;v.shield=d}E.playAction({op:'deployDone'});continue}
  const t=s.turn,b=bots[t],round=s.round;const [r]=(await b.ask('PLAY '+C.ser(s))).split('#');
  for(const z of r.split(';').filter(Boolean)){if(E.s.stage!=='play'||E.s.turn!==t||E.s.round!==round)break;
   try{E.playAction(C.parseAct(E.s,z))}catch(e){if(E.s.stage==='play'&&E.s.turn===t)E.playAction({op:'end'});break}}
 }
 for(const b of Object.values(bots))b.close();
 console.log(JSON.stringify({sJ,sB,j:E.s.score.J,b:E.s.score.B,winner:E.s.winner,rounds:E.rounds.map(r=>({attack:r.attack,winner:r.winner,timer:!!r.timer}))}));
})().catch(e=>{console.error(e);process.exit(1)});
