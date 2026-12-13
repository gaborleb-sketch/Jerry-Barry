// Serveur local : le site Jerry contre Barry, avec cerveau (Rust) dans le rôle de Barry.
// node js\jouer.cjs [largeur,candidats,riposte,coeurs[,approfondis,ripostes,suite]]
// NIVEAU=difficile node js\jouer.cjs : Barry joue au niveau difficile (JOUER-DIFFICILE.bat).
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),readline=require('node:readline');
globalThis.REGLAGES={molotov:'4_cases',prix_roquettes:500};globalThis.nb=0;
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
const PORT=+process.env.PORT||8787, SITE=path.join(__dirname,'..','..','site','public'), LIVE='https://jerry-contre-barry-online.vercel.app';
// La page et le worker sont assemblés depuis le site (gabarits + règles uniques site/regles/regles.js),
// puis le bloc CERVEAU (site/cerveau.js) est ajouté à la page.
const construire=require(path.join(__dirname,'..','..','site','construire.cjs'));
function pages(){
 const cv=fs.readFileSync(path.join(__dirname,'..','site','cerveau.js'),'utf8'),html=construire.gabarit('index.html'),fin='\nmenu();\n</script>',i=html.lastIndexOf(fin);
 if(i<0)throw Error('point d\'insertion du bloc CERVEAU introuvable dans la page');
 return {'/index.html':html.slice(0,i)+'\n'+cv+html.slice(i),'/omega-410-worker.js':construire.gabarit('omega-410-worker.js')}}
const NIVEAU=process.env.NIVEAU||'normal';
// réflexion par défaut : celle du niveau normal (référence) ; le difficile réfléchit plus loin
const REFLEXION={normal:`60,32,30,${os.cpus().length}`,difficile:`60,32,30,${os.cpus().length},8,4,12`};
const bud=(process.argv[2]||REFLEXION[NIVEAU]||REFLEXION.normal).split(',').join(' ');
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
if(!fs.existsSync(exe)){console.error("cerveau n'est pas compilé. Lance d'abord : cargo build --release");process.exit(1)}
const p=spawn(exe,['serve',NIVEAU],{stdio:['pipe','pipe','inherit']});
const rl=readline.createInterface({input:p.stdout}),waiting=[];rl.on('line',l=>waiting.shift()?.(l));
let chain=Promise.resolve();
const ask=q=>chain=chain.then(()=>new Promise(r=>{waiting.push(r);p.stdin.write(q+'\n')}));
ask('BUDGET '+bud);ask('SEED '+Date.now()%100000);
const SEC=+process.env.CHRONO_ACTION||8;let phase=null;
const T=t=>t==='J'?0:1;
// enregistrement de chaque partie (pour l'analyser ensuite) : dossier parties/
const DIR=path.join(__dirname,'..','parties');fs.mkdirSync(DIR,{recursive:true});let LOG=null;
const rec=o=>{try{if(!LOG)LOG=path.join(DIR,'partie-'+(NIVEAU==='normal'?'':NIVEAU+'-')+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+'.jsonl');fs.appendFileSync(LOG,JSON.stringify(o)+'\n')}catch(e){}};
// ce que cerveau a le droit de savoir : équipement et argent de départ du round, jamais les achats en cours ni le placement
function view(st,me,known,stage){
 const s=JSON.parse(JSON.stringify(st)),keep=[];s.units=s.units.filter((u,i)=>{const hide=u.t!==me&&u.dog;if(!hide)keep.push(i);return !hide});
 if(known){for(const u of s.units)if(u.t!==me&&!u.dog){const z=known.units.find(v=>v.id===u.id);if(z)Object.assign(u,{w:z.w,armor:z.armor,inv:z.inv.slice()})}s.money[me==='J'?'B':'J']=known.money[me==='J'?'B':'J']}
 if(stage==='deploy')for(const u of s.units)if(u.t!==me){u.x=-1;u.y=-1}
 s.stage=stage;return {s,keep}}
function fixEffects(s){for(const e of s.effects||[]){const u=s.units.find(v=>v.id===e.source);e.molotov=e.type==='fire'&&!e.flame}}
const handlers={
 async log(b){rec(b);return {ok:true}},
 async new(){LOG=null;phase=null;await ask('NEW');return {ok:true}},
 async shop(b){const {s,keep}=view(b.state,b.team,b.known,'shop');const r=await ask(`SHOP ${T(b.team)} `+C.ser(s));const [buys,why]=r.split('#');
  const out={buys:buys.split(';').filter(Boolean).map(z=>{const [u,k]=z.split(' ').map(Number);return [keep[u],E.goods[k]]}),why};rec({t:'shop',state:b.state,out});return out},
 async deploy(b){const {s,keep}=view(b.state,b.team,b.known,'deploy');const r=await ask(`DEPLOY ${T(b.team)} `+C.ser(s));
  const out={place:r.split(';').filter(Boolean).map(z=>{const [u,c,d]=z.split(' ').map(Number);return [keep[u],c,d]})};rec({t:'deploy',state:b.state,out});return out},
 async play(b){const real=JSON.parse(JSON.stringify(b.state)),s=b.state;s.stage='play';fixEffects(s);
  // chrono virtuel : l'IA voit un chrono qui baisse d'au moins SEC secondes par action de son camp pressé (comme à l'entraînement)
  const key=s.round+':'+(s.bomb?1:0);if(!phase||phase.key!==key)phase={key,turns:0};
  const cl=s.bomb?'defuse':'attack';s.clock[cl]=Math.min(s.clock[cl],600-SEC*2*phase.turns);phase.turns++;const r=await ask('PLAY '+C.ser(s));const [acts,why]=r.split('#');
  const out={actions:acts.split(';').filter(Boolean).map(z=>C.parseAct(s,z)),why};rec({t:'play',state:real,virtualClock:s.clock,out});return out}
};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
async function asset(url,res){
 const name=decodeURIComponent(url.split('?')[0]);if(name.includes('..')){res.writeHead(400).end();return}
 const f=path.join(SITE,name==='/'?'index.html':name);
 const page=pages()[name==='/'?'/index.html':name];
 if(page){res.writeHead(200,{'Content-Type':name.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(page);return}
 try{if(!fs.existsSync(f)){ // image du site en ligne : on la télécharge une fois
   const r=await fetch(LIVE+name);if(!r.ok)throw Error(r.status);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()))}
  res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(f))}
 catch(e){res.writeHead(404).end('introuvable : '+name)}}
http.createServer((req,res)=>{
 if(req.method==='POST'&&req.url.startsWith('/ai/')){let d='';req.on('data',c=>d+=c);req.on('end',async()=>{
  try{const h=handlers[req.url.slice(4)];if(!h)throw Error('inconnu');const out=await h(JSON.parse(d||'{}'));res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(out))}
  catch(e){console.error('erreur',e.message);res.writeHead(500).end(String(e.message))}});return}
 asset(req.url,res)
}).listen(PORT,'127.0.0.1',()=>{const u='http://localhost:'+PORT;console.log('Jerry contre Barry avec cerveau (niveau '+NIVEAU+') : ouvre '+u+'\nRéflexion (largeur,candidats,riposte,coeurs) : '+bud.split(' ').join(',')+'\nCtrl+C pour arrêter.');
 if(process.platform==='win32'&&!process.env.NO_OPEN)spawn('cmd',['/c','start','',u],{stdio:'ignore'})});
