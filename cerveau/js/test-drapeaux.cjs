// Drapeaux et armure du milieu (réglages en test, site/regles/regles.js) : chaque règle, sur Terrain 1.
const E=require('./engine.cjs');let ok=0,ko=0;const T=(n,v,d='')=>{v?ok++:ko++;console.log(v?'  ok ':'ÉCHEC',n,v?'':d)};
const init=(test,carte='terrain1')=>{E.init({carte,budget:500,test});for(let i=0;i<20&&E.s.stage!=='play';i++){const l=E.choices();E.playAction(l.find(a=>a.op==='finishShop'||a.op==='deployDone')||l[0])}E.s.turn='J';E.s.ap=2;for(const u of E.s.units)u.watch=null;return E.s};
const A=()=>E.s.attack,D=()=>A()==='J'?'B':'J',u=id=>E.unit(id),va=(v,x,y)=>Object.assign(v,{x,y});
// pose l'unité sur une case libre voisine du but, puis la fait marcher dessus
const entre=(id,x,y)=>{const v=u(id),p=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>({x:x+a,y:y+b})).find(p=>!E.solid(p.x,p.y)&&!E.blocked(p.x,p.y,x,y)&&!E.s.units.some(w=>w!==v&&w.hp>0&&w.x===p.x&&w.y===p.y));va(v,p.x,p.y);E.s.turn=v.t;E.s.ap=2;E.s.walk=null;E.playAction({op:'move',id,path:[{x,y}]})};
const vide=()=>{for(const v of E.s.units){const i=+v.id[1]-1;va(v,v.t==='J'?6+i:6+i,v.t==='J'?15:1)}};// tout le monde hors des départs

let s=init('');T('sans réglage : rien dans l’état',!('test' in s)&&!('drapeaux' in s)&&!('armureMilieu' in s)&&s.brief===true);
s=init('da');T('avec : deux drapeaux, l’armure à la place de la mallette',!!s.drapeaux.J&&!!s.drapeaux.B&&s.armureMilieu===0&&s.brief===false);
for(const t of ['J','B']){const d=s.drapeaux[t];T(`drapeau de ${t} dans un de ses départs, sur une case libre`,E.spawn(t===s.attack,d.x,d.y)&&!E.solid(d.x,d.y)&&d.p===null)}
T('les deux drapeaux sont à l’opposé',E.dist(s.drapeaux.J,s.drapeaux.B)>=10,JSON.stringify(s.drapeaux));

const v=A()+'2',g=D()+'2';let d;
s=init('d');vide();d=E.s.drapeaux[D()];entre(v,d.x,d.y);T('passer sur le drapeau adverse le prend',E.s.drapeaux[D()].p===v&&E.s.stage==='play');
s=init('d');vide();d=E.s.drapeaux[A()];entre(v,d.x,d.y);T('passer sur le sien à sa base ne fait rien',E.s.drapeaux[A()].p===null&&E.s.stage==='play');
s=init('d');vide();d=E.s.drapeaux[D()];u(v).dog=true;entre(v,d.x,d.y);T('un chien ne le prend pas',E.s.drapeaux[D()].p===null);
// il le ramène
const maison=t=>{const z=E.deployZones[t===E.s.attack?'attack':'defense'];for(const q of z)for(let y=q.y;y<q.y+q.h;y++)for(let x=q.x;x<q.x+q.w;x++)if(!E.solid(x,y)&&!(E.s.drapeaux[t].x===x&&E.s.drapeaux[t].y===y)&&!E.s.units.some(w=>w.hp>0&&w.x===x&&w.y===y))return [x,y]};
for(const [qui,camp] of [[v,'l’attaque'],[g,'la défense']]){init('d');vide();const t=qui[0],e=t==='J'?'B':'J';d=E.s.drapeaux[e];entre(qui,d.x,d.y);entre(qui,...maison(t));T(`rapporté dans son départ : ${camp} gagne la manche`,E.s.score[t]===1&&/drapeau rapporté/.test(E.rounds.at(-1)?.reason||E.s.logs.join()),JSON.stringify(E.s.score))}
// il meurt en route
init('d');vide();d=E.s.drapeaux[D()];const base=[d.bx,d.by];entre(v,d.x,d.y);entre(v,8,12);d=E.s.drapeaux[D()];T('le drapeau suit son porteur',d.x===8&&d.y===12);
E.damage(u(v),9,u(g));d=E.s.drapeaux[D()];T('porteur mort : le drapeau reste à terre',d.p===null&&d.x===8&&d.y===12);
 entre(g,8,12);d=E.s.drapeaux[D()];T('son camp le renvoie à sa base en passant dessus',d.x===base[0]&&d.y===base[1]&&d.p===null);

const M=E.CASH,arm=x=>E.choices().some(a=>a.op==='cash');
init('a');vide();T('armure seule : pas de drapeaux',!E.s.drapeaux);va(u(v),M.x,M.y);E.s.turn=v[0];E.s.ap=1;const argent=E.s.money[v[0]];T('1 action suffit',arm());E.playAction({op:'cash',id:v});T('armure lourde, pas d’argent',u(v).armor===2&&E.s.money[v[0]]===argent);
T('elle n’est plus là',E.s.armureMilieu>0);let n=0;while(E.s.armureMilieu>0&&n<20){for(const w of E.s.units)w.tase=0;E.s.ap=0;E.endTurn();n++}T('elle revient au bout de 3 tours de chaque camp',n===6||n===5,n);
E.s.turn=v[0];E.s.ap=2;va(u(v),M.x,M.y);T('pas de deuxième armure par-dessus',!arm());u(v).armor=1;T('une armure légère peut être remplacée',arm());
T('le match suivant garde le réglage',(()=>{init('da');E.fresh(false);return !!E.s.test?.drapeau&&!!E.s.test?.armure})());
console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0);
