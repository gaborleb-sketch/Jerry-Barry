// Parties au hasard : écrit état, choix, action et résultat pour la vérification Rust
const [mode,price,games,seed]=process.argv.slice(2).map(Number);
globalThis.REGLAGES={molotov:['actuel','fin_de_tour','4_cases'][mode],prix_roquettes:price};
let r=seed||1;Math.random=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
const out=[];out.push(`SET ${mode} ${price}`);
const pick=a=>a[Math.floor(Math.random()*a.length)];
for(let g=0;g<games;g++){
 const type=pick([null,null,'combat','plant','retake','arme']);
 const weapon=pick(Object.keys(E.W).filter(k=>!['Pistolet','Chien'].includes(k)));
 E.init({budget:pick([500,750,2000,4000]),drill:type,level:Math.random(),weapon});
 for(let k=0;k<400;k++){
  let s=E.s;
  if(s.stage==='matchEnd'||type&&s.stage==='roundEnd')break;
  if(s.stage!=='play'){const l=E.choices();E.playAction(Math.random()<.75&&l.length>1?pick(l.filter(a=>a.op!=='finishShop'))||l[0]:l.find(a=>a.op==='finishShop'||a.op==='deployDone')||pick(l));continue}
  const l=E.choices();
  // de temps en temps on surveille au hasard pour tester les réactions
  let a=Math.random()<.35?pick(l.filter(x=>['attack','grenade','watch','pickup','hand','plant','defuse','cash'].includes(x.op))||l)||pick(l):pick(l);
  if(!a)a=pick(l);
  const before=C.ser(s),cs=l.map(x=>C.actText(s,x)).sort().join('|'),at=C.actText(s,a);
  C.playRaw(a);
  out.push('S '+before,'C '+cs,'A '+at,'R '+C.ser(E.s));
  if(E.s.stage==='roundEnd'){E.s.round++;E.prepareRound();E.openShop()}
 }
}
const file=process.argv[6];if(file)require('node:fs').writeFileSync(file,out.join('\n')+'\n');else process.stdout.write(out.join('\n')+'\n');
