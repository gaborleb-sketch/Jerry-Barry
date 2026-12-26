// Poser mines, barbelés et caisses pendant le placement (en test, site/regles/regles.js) : règles, sur toutes les cartes.
import { game } from '../lib/engine.js';
let ok=0,ko=0;const T=(n,v,d='')=>{v?ok++:ko++;console.log(v?'  ok ':'ÉCHEC',n,v?'':d)};
const non=f=>{try{f();return false}catch{return true}};
for(const carte of [undefined,'terrain1','place13','place11','carrefour12','carrefour10','voies12','voies10']){
 const g=game(null,carte?{carte}:null),nom=carte||'Hangar';
 g.get().money.J=g.get().money.B=2000;
 for(const k of ['Mine','Caisse'])g.apply('J',{op:'buy',id:'J2',k});
 g.apply('J',{op:'buy',id:'J3',k:'Barbelés'});g.apply('J',{op:'shopDone'});g.apply('B',{op:'buy',id:'B2',k:'Mine'});g.apply('B',{op:'shopDone'});
 T(nom+' : placement de Jerry',g.get().stage==='deploy'&&g.get().shopTeam==='J');
 // toutes les cases essayées sur une copie de la partie
 const libres=(t,id,k)=>{const l=[],etat=JSON.stringify(g.get());for(let y=0;y<17;y++)for(let x=0;x<17;x++){const c=game(JSON.parse(etat));if(!non(()=>c.apply(t,{op:'poseDepart',id,k,x,y})))l.push(x+','+y)}return l};
 const J=libres('J','J2','Mine'),C=libres('J','J2','Caisse');
 T(nom+' : de la place pour les pièges et les caisses',J.length>=20&&C.length>=15,J.length+' '+C.length);
 const [x,y]=J[J.length>>1].split(',').map(Number);
 g.apply('J',{op:'poseDepart',id:'J2',k:'Mine',x,y});const s=g.get();
 T(nom+' : mine posée, déjà armée, sortie du sac',s.pieges.length===1&&s.pieges[0].arme&&!s.units.find(u=>u.id==='J2').inv.includes('Mine'));
 T(nom+' : pas deux objets sur la même case',non(()=>g.apply('J',{op:'poseDepart',id:'J3',k:'Barbelés',x,y})));
 g.apply('J',{op:'reprendreDepart',x,y});T(nom+' : reprise, elle revient à son agent',!g.get().pieges.length&&g.get().units.find(u=>u.id==='J2').inv.includes('Mine')&&!('posesDepart' in g.get()));
 g.apply('J',{op:'poseDepart',id:'J2',k:'Mine',x,y});g.apply('J',{op:'deployDone'});
 const B=libres('B','B2','Mine');T(nom+' : les deux moitiés ne se touchent pas',B.length>=20&&!B.some(k=>J.includes(k)),B.filter(k=>J.includes(k)).join(' '));
 T(nom+' : on ne reprend pas l’objet de l’autre camp',non(()=>g.apply('B',{op:'reprendreDepart',x,y})));
 g.apply('B',{op:'deployDone'});T(nom+' : la manche commence avec la mine en place',g.get().stage==='play'&&g.get().pieges.length===1&&!('posesDepart' in g.get()));
 T(nom+' : plus de pose gratuite pendant la manche',non(()=>g.apply('J',{op:'poseDepart',id:'J2',k:'Caisse',x:8,y:8})));
}
// des caisses ne peuvent pas fermer le terrain : on en pose autant que possible
{const g=game(null,{carte:'terrain1'}),s=g.get();for(let i=1;i<=5;i++)s.units.find(u=>u.id==='J'+i).inv=['Caisse','Caisse'];g.apply('J',{op:'shopDone'});g.apply('B',{op:'shopDone'});
 let n=0,refus=0;for(const [x,y] of [[4,13],[4,14],[4,15],[3,13],[2,13],[1,13],[12,13],[12,14],[12,15],[13,13]])for(let i=1;i<=5;i++){if(!g.get().units.find(u=>u.id==='J'+i).inv.length)continue;if(non(()=>g.apply('J',{op:'poseDepart',id:'J'+i,k:'Caisse',x,y}))){refus++;break}n++;break}
 T('caisses : la dernière qui enferme un départ est refusée',n>0&&refus>0,n+' '+refus)}
console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0);
