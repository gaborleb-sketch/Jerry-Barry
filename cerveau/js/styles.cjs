// Banc d'essai des styles d'armes : cerveau joue contre lui-même, chaque camp avec un style imposé.
// node js\styles.cjs [parties par paire=2] [parallèle=coeurs/2] [largeur,candidats,riposte=8,6,6] [coeurs par cerveau=1]
// Reprend où il s'est arrêté (bench\resultats.jsonl). Écrit styles.txt (poids attaque / défense) utilisé ensuite par cerveau.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const G=+process.argv[2]||2,P=+process.argv[3]||Math.max(1,Math.floor(os.cpus().length/2)),BUD=process.argv[4]||'8,6,6',THR=+process.argv[5]||1;
const NAMES=['equilibre','pompe','assaut','awp','chiens','double','minigun','roquettes','blindage','pistolets_et_grenades'];
const DIR=path.join(__dirname,'..','bench');fs.mkdirSync(DIR,{recursive:true});const RES=path.join(DIR,'resultats.jsonl');
const done=new Set();let rows=[];
if(fs.existsSync(RES))for(const l of fs.readFileSync(RES,'utf8').split('\n').filter(Boolean)){const r=JSON.parse(l);rows.push(r);done.add(r.id)}
const jobs=[];let n=0;
for(let g=0;g<G;g++)for(let i=0;i<NAMES.length;i++)for(let j=i+1;j<NAMES.length;j++){const [a,b]=g%2?[NAMES[j],NAMES[i]]:[NAMES[i],NAMES[j]];jobs.push({id:`${a}|${b}|${g}|${BUD}`,a,b,seed:1000+n++,bi:g})}
const todo=jobs.filter(j=>!done.has(j.id));
console.log(`${jobs.length} parties au total, ${todo.length} à jouer, ${P} en parallèle.`);
function report(){
 const st={};for(const k of NAMES)st[k]={aw:0,an:0,dw:0,dn:0,mw:0,mn:0,to:0};
 for(const r of rows){for(const [side,name] of [['J',r.sJ],['B',r.sB]]){const z=st[name];if(!z)continue;z.mn++;if(r.winner===side)z.mw++;
  for(const x of r.rounds){if(x.attack===side){z.an++;if(x.winner===side)z.aw++}else{z.dn++;if(x.winner===side)z.dw++}}}}
 const lines=[];console.log('\nstyle                    matchs   attaque   défense');
 for(const k of NAMES){const z=st[k],a=z.an?z.aw/z.an:.5,d=z.dn?z.dw/z.dn:.5;lines.push(`${k} ${a.toFixed(3)} ${d.toFixed(3)}`);
  console.log(k.padEnd(24),`${z.mw}/${z.mn}`.padEnd(8),`${(a*100).toFixed(0)} % (${z.an})`.padEnd(12),`${(d*100).toFixed(0)} % (${z.dn})`)}
 fs.writeFileSync(path.join(__dirname,'..','styles.txt'),lines.join('\n')+'\n');console.log('\nstyles.txt écrit.');
}
let running=0,idx=0;
function next(){
 if(idx>=todo.length&&running===0){report();return}
 while(running<P&&idx<todo.length){const j=todo[idx++];running++;
  const p=spawn(process.execPath,[path.join(__dirname,'selfgame.cjs'),j.a,j.b,j.seed,j.bi,THR,BUD],{stdio:['ignore','pipe','inherit']});let out='';p.stdout.on('data',d=>out+=d);
  p.on('close',()=>{running--;try{const r=JSON.parse(out.trim().split('\n').pop());r.id=j.id;rows.push(r);fs.appendFileSync(RES,JSON.stringify(r)+'\n');console.log(`[${rows.length}/${jobs.length}] ${j.a} (J) ${r.j}-${r.b} ${j.b} (B)`)}catch(e){console.error('partie ratée',j.id)}next()})}
}
next();
