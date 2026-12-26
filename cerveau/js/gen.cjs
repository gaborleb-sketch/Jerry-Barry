// Parties au hasard : écrit état, choix, action et résultat pour la vérification Rust
const [mode,price,games,seed]=process.argv.slice(2).map(Number);
globalThis.REGLAGES={molotov:['actuel','fin_de_tour','4_cases'][mode],prix_roquettes:price};
let r=seed||1;Math.random=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
const out=[];out.push(`SET ${mode} ${price}`);
const pick=a=>a[Math.floor(Math.random()*a.length)];
// drapeaux et armure (en test) : au hasard on n'y arrive presque jamais, on y amène donc une unité de temps en temps
const vus={pris:0,tombé:0,renvoyé:0,rapporté:0,armure:0};
function noter(av,arm,s){
 for(const t of ['J','B']){const a=av[t],d=s.drapeaux[t];if(!a.p&&d.p)vus.pris++;if(a.p&&!d.p&&s.stage==='play')vus.tombé++;if(!a.p&&!d.p&&(a.x!==a.bx||a.y!==a.by)&&d.x===d.bx&&d.y===d.by)vus.renvoyé++}
 if(s.stage!=='play'&&/rapporté/.test(s.logs.join()))vus.rapporté++;if(arm===0&&s.armureMilieu>0)vus.armure++
}
function rapprocher(s){
 if(Math.random()>.12)return;
 const u=pick(s.units.filter(u=>u.hp>0&&!u.dog)),e=u.t==='J'?'B':'J',d=s.drapeaux[e],m=s.drapeaux[u.t],z=E.deployZones[u.t===s.attack?'attack':'defense'][0];
 const but=d.p===u.id?{x:z.x,y:z.y}:Math.random()<.3?E.CASH:(m.x!==m.bx||m.y!==m.by)&&!m.p?m:d;
 const c=pick([[-1,0],[1,0],[0,-1],[0,1],[0,0],[2,0],[0,2]].map(([i,j])=>({x:but.x+i,y:but.y+j})).filter(p=>!E.solid(p.x,p.y)&&!s.units.some(v=>v.hp>0&&v.x===p.x&&v.y===p.y)&&(p.x!==d.x||p.y!==d.y)&&(p.x!==m.x||p.y!==m.y)));
 if(!c)return;u.x=c.x;u.y=c.y;if(d.p===u.id){d.x=c.x;d.y=c.y}
}
for(let g=0;g<games;g++){
 const type=pick([null,null,'combat','plant','retake','arme']);
 const weapon=pick(Object.keys(E.W).filter(k=>!['Pistolet','Chien'].includes(k)));
 E.init({budget:pick([500,750,2000,4000]),drill:type,level:Math.random(),weapon});
 for(let k=0;k<400;k++){
  let s=E.s;
  if(s.stage==='matchEnd'||type&&s.stage==='roundEnd')break;
  if(s.stage!=='play'){const l=E.choices();E.playAction(Math.random()<.75&&l.length>1?pick(l.filter(a=>a.op!=='finishShop'))||l[0]:l.find(a=>a.op==='finishShop'||a.op==='deployDone')||pick(l));continue}
  if(process.env.JB_TEST)rapprocher(s);
  const l=E.choices();
  // de temps en temps on surveille au hasard pour tester les réactions
  let a=Math.random()<.35?pick(l.filter(x=>['attack','grenade','watch','pickup','hand','plant','defuse','cash'].includes(x.op))||l)||pick(l):pick(l);
  if(!a)a=pick(l);
  const before=C.ser(s),cs=l.map(x=>C.actText(s,x)).sort().join('|'),at=C.actText(s,a);
  const avant=s.drapeaux&&JSON.parse(JSON.stringify(s.drapeaux)),arm=s.armureMilieu;
  C.playRaw(a);
  if(avant)noter(avant,arm,E.s);
  out.push('S '+before,'C '+cs,'A '+at,'R '+C.ser(E.s));
  if(E.s.stage==='roundEnd'){E.s.round++;E.prepareRound();E.openShop()}
 }
}
const file=process.argv[6];if(file)require('node:fs').writeFileSync(file,out.join('\n')+'\n');else process.stdout.write(out.join('\n')+'\n');
if(process.env.JB_TEST)console.error(Object.entries(vus).map(([k,v])=>k+' '+v).join(', '));
