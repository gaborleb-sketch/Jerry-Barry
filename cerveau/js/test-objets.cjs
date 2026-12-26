// OBJETS, première série (14 décembre) : règles de chaque objet, les 4 cas prioritaires, puis des parties au hasard
// avec des objets, rejouées par le moteur Rust (même contrôle que js/verifier.cjs).
//   node js/test-objets.cjs [parties=40] [graine=3]
const {execFileSync}=require('node:child_process'),path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
let ok=0,ko=0;const T=(nom,c)=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom)};
const U=id=>E.unit(id),find=f=>E.choices().find(f),choix=f=>E.choices().filter(f);
const P=(x,y)=>({x,y}),A=a=>{const r=E.aiApply(a);return r};
// scène : seules les unités données sont en jeu (pas de caisses sauf celles données), Jerry attaque et joue
function scene(units,{crates=[],turn='J'}={}){
 E.init({budget:750,drill:'combat',level:.5,weapon:'Assaut'});
 const s=E.s;Object.assign(s,{crates:[...crates],effects:[],pending:[],drops:[],pieges:[],posees:[],bomb:null});
 for(const u of s.units)Object.assign(u,{hp:0,x:-1,y:-1,inv:[],watch:null,cad:0,loaded:true,armor:0,blind:0,shield:0,dope:0,dopeHp:0,tase:0,taseMove:false,w:u.dog?'Chien':'Pistolet'});
 for(const [id,x,y,o] of units){let u=s.units.find(v=>v.id===id);if(!u){u={id,t:id[0],dog:/c\d/.test(id),inv:[]};s.units.push(u)}
  Object.assign(u,{x,y,hp:u.dog?1:2,armor:0,w:u.dog?'Chien':'Pistolet',inv:[],loaded:true,cad:0,watch:null,shield:0,blind:0,dope:0,dopeHp:0,tase:0,taseMove:false},o||{})}
 Object.assign(s,{stage:'play',ap:2,turn,attack:'J',brief:false,round:2,walk:null});
 return s}
const fin=()=>{const a=find(x=>x.op==='end');return a&&A(a)};

console.log('— Dopant');
scene([['J1',8,6,{inv:['Dopant'],w:'Assaut'}],['B1',8,7,{armor:1}],['B2',2,14]]);
T('activation : +1 PV temporaire',A({op:'item',id:'J1',k:'Dopant',p:P(8,6)})&&U('J1').hp===3&&U('J1').dope===3&&!U('J1').inv.length);
T('dopé : ni tir, ni couteau, ni surveillance',!choix(x=>x.id==='J1'&&(x.op==='watch'||x.op==='attack'&&x.k!=='poing')).length);
T('dopé : coup de poing proposé',!!find(x=>x.id==='J1'&&x.op==='attack'&&x.k==='poing'));
A({op:'attack',id:'J1',p:P(8,7),k:'poing'});
T('poing : 2 dégâts, l’armure en absorbe 1',U('B1').hp===1&&U('B1').armor===0&&E.s.turn==='B');
T('fin du tour d’activation : il compte pas (reste 2 tours)',U('J1').dope===2&&U('J1').hp===3);
A(find(x=>x.op==='move'&&x.id==='B2'));A(find(x=>x.op==='move'&&x.id==='B2'));
A(find(x=>x.op==='move'&&x.id==='J1'));A(find(x=>x.op==='move'&&x.id==='J1'));
T('après le 1er tour suivant : toujours dopé',U('J1').dope===1&&U('J1').hp===3);
A(find(x=>x.op==='move'&&x.id==='B2'));A(find(x=>x.op==='move'&&x.id==='B2'));
A(find(x=>x.op==='move'&&x.id==='J1'));A(find(x=>x.op==='move'&&x.id==='J1'));
T('après le 2e tour suivant : effet terminé, PV normaux',U('J1').dope===0&&U('J1').hp===2&&U('J1').dopeHp===0);
scene([['J1',8,6,{inv:['Dopant']}],['B1',8,9,{w:'Pompe'}]]);
A({op:'item',id:'J1',k:'Dopant',p:P(8,6)});A(find(x=>x.op==='move'&&x.id==='J1'&&x.path.length===1&&x.path[0].y===7));
A({op:'attack',id:'B1',p:P(8,7),k:'shoot'});
T('le PV temporaire part en premier (2 dégâts : reste 1 PV, et rien à retirer à la fin)',U('J1').hp===1&&U('J1').dopeHp===0);

console.log('— Trousse de soins');
scene([['J1',8,6,{inv:['Trousse de soins']}],['J2',9,7,{hp:1}],['J3',7,6],['B1',2,14]]);
T('seul l’allié blessé est une cible',choix(x=>x.op==='item'&&x.id==='J1').length===1);
T('soigne 1 PV',A({op:'item',id:'J1',k:'Trousse de soins',p:P(9,7)})&&U('J2').hp===2);

console.log('— Lasso');
scene([['J1',8,6,{inv:['Lasso']}],['B1',8,9],['B2',2,14]]);
T('cible à 3 cases en ligne dégagée',!!find(x=>x.op==='item'&&x.k==='Lasso'&&x.p.y===9));
T('trajet libre, y compris vers le lanceur',!!find(x=>x.op==='item'&&x.k==='Lasso'&&x.chemin.length===2&&x.chemin[1].y===7));
T('trajet qui tourne',!!find(x=>x.op==='item'&&x.k==='Lasso'&&x.chemin.length===3&&x.chemin[0].x===9&&x.chemin[1].y===10));
T('refus : trajet qui traverse le lanceur',!A({op:'item',id:'J1',k:'Lasso',p:P(8,9),chemin:[P(8,8),P(8,7),P(8,6)]}));

console.log('— CAS 1 : lasso sur une mine armée');
scene([['J1',9,6,{inv:['Lasso','Mine']}],['J2',2,9],['B1',9,9],['B2',2,14]]);
T('mine posée sur une case voisine',A({op:'item',id:'J1',k:'Mine',p:P(9,7)})&&E.s.pieges.length===1&&!E.s.pieges[0].arme);
A(find(x=>x.op==='move'&&x.id==='J2'));
T('la mine s’arme à la fin du tour de pose',E.s.pieges[0].arme===true&&E.s.turn==='B');
A(find(x=>x.op==='move'&&x.id==='B2'));A(find(x=>x.op==='move'&&x.id==='B2'));
const b1=U('B1');Object.assign(b1,{armor:2});
T('lasso : B1 tiré sur la mine puis plus loin',A({op:'item',id:'J1',k:'Lasso',p:P(9,9),chemin:[P(9,8),P(9,7),P(10,7)]}));
T('la mine explose (2 dégâts, absorbés par l’armure) et disparaît',E.s.pieges.length===0&&b1.armor===0&&b1.hp===2);
T('B1 survit et finit le trajet',b1.x===10&&b1.y===7);
T('le lanceur voisin de la mine est touché aussi',U('J1').hp===0||U('J1').hp<2);

console.log('— CAS 2 : jetpack puis une action avec le point restant');
scene([['J1',6,9,{inv:['Jetpack'],w:'Assaut'}],['B1',8,11],['B2',2,14]],{crates:['7,9','6,10']});
T('atterrissage derrière une caisse (vole au-dessus)',!!find(x=>x.op==='item'&&x.k==='Jetpack'&&x.p.x===8&&x.p.y===9));
T('jetpack utilisé (1 action)',A({op:'item',id:'J1',k:'Jetpack',p:P(8,9)})&&U('J1').x===8&&E.s.ap===1&&E.s.turn==='J');
T('tir avec le point restant',A({op:'attack',id:'J1',p:P(8,11),k:'shoot'})&&U('B1').hp===1&&E.s.turn==='B');

console.log('— CAS 3 : taser en 1 contre 1, repli possible');
scene([['J1',8,6,{inv:['Taser']}],['B1',8,7,{w:'Assaut',watch:4}]]);
T('taser sur l’ennemi voisin : surveillance coupée',A({op:'item',id:'J1',k:'Taser',p:P(8,7)})&&U('B1').tase===1&&U('B1').watch===null);
A(find(x=>x.op==='move'&&x.id==='J1'&&x.path.length===2));
T('tour de Barry : B1 ne peut que se déplacer',E.s.turn==='B'&&choix(x=>x.id==='B1').every(x=>x.op==='move')&&choix(x=>x.id==='B1').length>0);
T('pas de fin de tour avant le déplacement',!find(x=>x.op==='end'));
T('B1 se replie (1 action)',A(find(x=>x.op==='move'&&x.id==='B1'&&x.path.length===3))&&E.s.ap===1);
T('plus aucune action : fin de tour permise',E.choices().length===1&&!!find(x=>x.op==='end'));
fin();
T('au tour suivant, B1 est libéré',E.s.turn==='J'&&!U('B1').tase);
scene([['J1',8,6,{inv:['Taser']}],['B1',8,7,{w:'Bouclier',shield:0}]]);
A({op:'item',id:'J1',k:'Taser',p:P(8,7)});
T('le bouclier de face bloque le taser (objet utilisé)',!U('B1').tase&&!U('J1').inv.length);

scene([['J1',8,6,{inv:['Lasso']}],['B1',8,8,{w:'Bouclier',shield:0}]]);
T('lasso sur un bouclier tourné vers le lanceur : bloqué (objet utilisé)',A({op:'item',id:'J1',k:'Lasso',p:P(8,8),chemin:[P(9,8)]})&&U('B1').x===8&&!U('J1').inv.length);
scene([['J1',8,6,{inv:['Lasso']}],['B1',8,8,{w:'Bouclier',shield:4}]]);
T('lasso sur un bouclier tourné ailleurs : tiré',A({op:'item',id:'J1',k:'Lasso',p:P(8,8),chemin:[P(9,8)]})&&U('B1').x===9);

console.log('— CAS 4 : tir mortel sur un porteur de ceinture entouré d’alliés');
scene([['J1',8,6,{w:'Assaut'}],['B1',8,9,{inv:['Ceinture explosive']}],['B2',7,9],['B3',9,10,{armor:1}],['B4',8,11],['J2',9,8]]);
T('tir mortel (rafale)',A({op:'attack',id:'J1',p:P(8,9),k:'burst'})&&U('B1').hp===0);
T('la ceinture explose : alliés voisins touchés',U('B2').hp===0&&U('B3').hp===1&&U('B3').armor===0);
T('l’ennemi voisin aussi',U('J2').hp===0);
T('hors zone : pas touché',U('B4').hp===2);
scene([['J1',8,8,{w:'Pistolet'}],['B1',8,9,{inv:['Ceinture explosive'],hp:1}],['B2',7,9]]);
A({op:'attack',id:'J1',p:P(8,9),k:'knife'});
T('élimination au couteau : la ceinture n’explose pas',U('B1').hp===0&&U('B2').hp===2);
scene([['J1',8,8,{w:'Pistolet',dope:2}],['B1',8,9,{inv:['Ceinture explosive'],hp:1}],['B2',7,9]]);
A({op:'attack',id:'J1',p:P(8,9),k:'poing'});
T('coup de poing mortel : la ceinture explose aussi',U('B1').hp===0&&U('B2').hp===0&&U('J1').hp===0);
scene([['J1',8,6,{w:'Roquettes'}],['B1',8,9,{inv:['Ceinture explosive'],hp:1}],['B2',7,10,{armor:2}]]);
A({op:'attack',id:'J1',p:P(8,9),k:'shoot'});
T('roquette mortelle : la ceinture explose (B2 blindé achevé par la ceinture)',U('B1').hp===0&&U('B2').hp===0);
scene([['J1',8,8,{inv:['Ceinture explosive'],armor:2}],['J2',8,7],['B1',9,9],['B2',12,12]]);
A({op:'item',id:'J1',k:'Ceinture explosive',p:P(8,8)});
T('activation volontaire : le porteur meurt malgré l’armure',U('J1').hp===0&&U('B1').hp===0&&U('J2').hp===0);

console.log('— Barbelés, caisse, outil de brèche');
scene([['J1',8,6,{inv:['Barbelés','Caisse']}],['J2',8,9],['B1',2,14]]);
T('barbelés posés',A({op:'item',id:'J1',k:'Barbelés',p:P(8,7)})&&E.s.pieges[0].k==='Barbelés');
T('caisse posée',A({op:'item',id:'J1',k:'Caisse',p:P(7,6)})&&E.s.crates.includes('7,6')&&E.s.turn==='B');
A(find(x=>x.op==='move'&&x.id==='B1'));A(find(x=>x.op==='move'&&x.id==='B1'));
T('démonter la caisse sans outil : 2 actions',A({op:'demonter',id:'J1',p:P(7,6)})&&!E.s.crates.includes('7,6')&&E.s.turn==='B');
A(find(x=>x.op==='move'&&x.id==='B1'));A(find(x=>x.op==='move'&&x.id==='B1'));
A({op:'move',id:'J2',path:[P(8,8),P(8,7),P(9,7)]});
T('traverser ses propres barbelés : aucun dégât, ils restent',U('J2').hp===2&&U('J2').x===9&&E.s.pieges.length===1);
E.s.pieges[0].owner='B';E.s.ap=2;E.s.turn='J';A({op:'move',id:'J2',path:[P(8,7),P(8,8)]});
T('ceux d’en face : 1 dégât, le déplacement continue, ils restent',U('J2').hp===1&&U('J2').y===8&&E.s.pieges.length===1);
scene([['J1',8,6],['J2',2,2],['B1',2,14]]);E.s.pieges.push({k:'Mine',x:8,y:7,owner:'J',source:'J2',arme:true});A({op:'move',id:'J1',path:[P(8,7),P(8,8)]});
T('sa propre mine ne se déclenche pas',U('J1').hp===2&&E.s.pieges.length===1);
scene([['J1',8,6,{inv:['Outil de brèche']}],['J2',3,6,{inv:['Outil de brèche']}],['B1',2,14]],{crates:['9,6','2,7','3,7','4,7']});
const J2has=()=>U('J2').inv.includes('Outil de brèche');
T('outil : ouvre une caisse jaune (1 action)',A({op:'item',id:'J1',k:'Outil de brèche',p:P(9,6)})&&!E.s.crates.includes('9,6')&&E.s.ap===1);
T('outil sur la camionnette : refusé, le véhicule reste',!A({op:'item',id:'J2',k:'Outil de brèche',p:P(3,7)})&&['2,7','3,7','4,7'].every(k=>E.s.crates.includes(k))&&J2has());
scene([['J1',8,6,{inv:['Outil de brèche']}],['B1',2,14]]);E.s.pieges.push({k:'Mine',x:9,y:6,owner:'B',source:'B1',arme:true});
T('outil : désamorce une mine',A({op:'item',id:'J1',k:'Outil de brèche',p:P(9,6)})&&!E.s.pieges.length);

console.log('— Jetpack et surveillance');
scene([['J1',8,2,{watch:4}],['B1',6,5,{inv:['Jetpack']}],['B2',2,14]],{turn:'B'});
A({op:'item',id:'B1',k:'Jetpack',p:P(8,4)});
T('atterrir dans une ligne surveillée déclenche le tir (1 fois)',U('B1').hp===1&&U('J1').watch===null);
scene([['J1',4,4,{inv:['Jetpack'],watch:2}],['B1',12,12],['B2',2,14]]);
A({op:'item',id:'J1',k:'Jetpack',p:P(5,6)});
T('utiliser le jetpack coupe sa propre surveillance',U('J1').watch===null);
T('second vol avec le même jetpack',A({op:'item',id:'J1',k:'Jetpack',p:P(4,4)})&&U('J1').inv.includes('Jetpack')&&E.s.turn==='B');
{let n=0,mauvais=0;
 for(let y=1;y<16&&n<40;y++)for(let x=1;x<16&&n<40;x++){
  scene([['J1',x,y,{w:'Double'}],['B1',x,y+2],['B2',2,14]]);
  if(!E.choices().some(a=>a.op==='attack'&&a.id==='J1'))continue;
  n++;if(E.choices().some(a=>a.op==='watch'&&a.id==='J1'&&a.d===4)||A({op:'watch',id:'J1',d:4}))mauvais++}
 T('double pistolet : pas de surveillance vers un ennemi déjà touchable ('+n+' positions)',n===40&&!mauvais)}

console.log('— Se rendre');
scene([['J1',8,6,{inv:['Lasso']}],['B1',2,14]]);
{const avant=E.s.score.B;
 T('abandon de Jerry : Barry gagne la manche',A({op:'surrender'})&&E.s.score.B===avant+1&&E.s.stage!=='play');
 T('abandon : J1 reste en vie avec son lasso',U('J1').hp===2&&U('J1').inv.includes('Lasso'))}

console.log('— Chiens en trop');
{E.init({budget:750,drill:'combat',level:.5,weapon:'Assaut'});
 for(const u of E.humans('B'))u.w='Nonos';
 E.deployDefaults('B');const eq=E.s.units.filter(u=>u.t==='B');
 T('5 Nonos : 16 unités au plus, toutes sur la carte',eq.length===16&&eq.every(u=>Number.isInteger(u.x)&&Number.isInteger(u.y)));
 T('5 Nonos : toutes sur des cases différentes',new Set(eq.map(u=>u.x+','+u.y)).size===eq.length)}

// ---------- parties au hasard avec objets, rejouées par le moteur Rust ----------
const parties=+process.argv[2]||40,graine=+process.argv[3]||3;
let r=graine;Math.random=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const NOMS=Object.keys(E.OBJETS),out=['SET 2 '+E.W.Roquettes.p];
for(let g=0;g<parties;g++){
 E.init({budget:pick([750,2000,4000]),drill:pick([null,'combat','plant']),level:Math.random(),weapon:pick(['Assaut','Pompe','Double','AWP','Bouclier','Nonos'])});
 let donne=-1;
 for(let k=0;k<400;k++){
  const s=E.s;if(s.stage==='matchEnd')break;
  if(s.stage!=='play'){const l=E.choices();E.playAction(l.find(a=>a.op==='finishShop'||a.op==='deployDone')||pick(l));continue}
  if(donne!==s.round){donne=s.round;for(const u of s.units)if(!u.dog){u.inv=u.inv.filter(k=>k==='Bombe'||k==='Kit');while(u.inv.length<2)u.inv.push(pick(NOMS))}}
  const l=E.choices();
  let a=Math.random()<.5&&pick(l.filter(x=>['item','demonter'].includes(x.op)||x.op==='attack'&&x.k==='poing'))||pick(l);
  const before=C.ser(s),cs=l.map(x=>C.actText(s,x)).sort().join('|'),at=C.actText(s,a);
  C.playRaw(a);
  out.push('S '+before,'C '+cs,'A '+at,'R '+C.ser(E.s));
  if(E.s.stage==='roundEnd'){E.s.round++;E.prepareRound();E.openShop()}
 }
}
const f=path.join(os.tmpdir(),'jb-objets.txt');fs.writeFileSync(f,out.join('\n')+'\n');
const n=out.filter(l=>l.startsWith('A ')),objets=n.filter(l=>/^A (ob|dm|at \d+ \d+ 3)/.test(l)).length;
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
const rep=execFileSync(exe,['verif',f]).toString().trim();
const m=rep.match(/choix différents (\d+) · résultats différents (\d+)/);
T(`moteur Rust identique au jeu sur ${n.length} coups au hasard dont ${objets} avec objets (${rep})`,!!m&&!+m[1]&&!+m[2]&&objets>200);
console.log(`\n${ok} réussis, ${ko} échecs`);
if(ko)process.exit(1);
