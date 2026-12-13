// Serveur local : le site Jerry contre Barry, avec cerveau (Rust) dans le rôle de Barry.
// node js\jouer.cjs [largeur,candidats,riposte,coeurs]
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
const bud=(process.argv[2]||`60,32,30,${os.cpus().length}`).split(',').join(' ');
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
if(!fs.existsSync(exe)){console.error("cerveau n'est pas compilé. Lance d'abord : cargo build --release");process.exit(1)}
const p=spawn(exe,['serve'],{stdio:['pipe','pipe','inherit']});
const rl=readline.createInterface({input:p.stdout}),waiting=[];rl.on('line',l=>waiting.shift()?.(l));
let chain=Promise.resolve();
const ask=q=>chain=chain.then(()=>new Promise(r=>{waiting.push(r);p.stdin.write(q+'\n')}));
ask('BUDGET '+bud);ask('SEED '+Date.now()%100000);
const SEC=+process.env.CHRONO_ACTION||8;
// enregistrement de chaque partie (pour l'analyser ensuite) : dossier parties/
const DIR=path.join(__dirname,'..','parties');fs.mkdirSync(DIR,{recursive:true});let LOG=null;
const rec=o=>{try{if(!LOG)LOG=path.join(DIR,'partie-'+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+'.jsonl');fs.appendFileSync(LOG,JSON.stringify(o)+'\n')}catch(e){}};
const handlers = require('./adaptateur.cjs')(ask, C, E.goods, SEC, rec);
const newGame = handlers.new;
handlers.new = async () => { LOG = null; return newGame(); };
handlers.log = async frame => { rec(frame); return {ok: true}; };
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
}).listen(PORT,'127.0.0.1',()=>{const u='http://localhost:'+PORT;console.log('Jerry contre Barry avec cerveau : ouvre '+u+'\nRéflexion (largeur,candidats,riposte,coeurs) : '+bud.split(' ').join(',')+'\nCtrl+C pour arrêter.');
 if(process.platform==='win32'&&!process.env.NO_OPEN)spawn('cmd',['/c','start','',u],{stdio:'ignore'})});
