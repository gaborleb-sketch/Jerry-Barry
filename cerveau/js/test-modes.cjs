// RYTHME et MODE RÉALISTE (15 décembre, phase de test) : règles, puis des parties au hasard en mode réaliste,
// rejouées par le moteur Rust (même contrôle que js/verifier.cjs).
//   node js/test-modes.cjs [parties=40] [graine=5]
const {execFileSync}=require('node:child_process'),path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
let ok=0,ko=0;const T=(nom,c)=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom)};
const U=id=>E.unit(id),find=f=>E.choices().find(f);
const P=(x,y)=>({x,y}),A=a=>E.aiApply(a);
function scene(units,{crates=[],turn='J',realiste=true}={}){
 E.init({budget:750,drill:'combat',level:.5,weapon:'Assaut'});
 const s=E.s;Object.assign(s,{crates:[...crates],effects:[],pending:[],drops:[],pieges:[],posees:[],bomb:null});
 if(realiste)s.realiste=true;else delete s.realiste;
 for(const u of s.units)Object.assign(u,{hp:0,x:-1,y:-1,inv:[],watch:null,cad:0,loaded:true,armor:0,blind:0,shield:0,dope:0,dopeHp:0,tase:0,taseMove:false,w:u.dog?'Chien':'Pistolet'});
 for(const [id,x,y,o] of units){const u=s.units.find(v=>v.id===id);
  Object.assign(u,{x,y,hp:2,armor:0,w:'Pistolet',inv:[],loaded:true,cad:0,watch:null,shield:0,blind:0,dope:0,dopeHp:0,tase:0,taseMove:false},o||{})}
 Object.assign(s,{stage:'play',ap:2,turn,attack:'J',brief:false,round:2,walk:null});
 return s}
const tir=(id,x,y,k='shoot')=>find(a=>a.op==='attack'&&a.id===id&&a.k===k&&a.p.x===x&&a.p.y===y);

console.log('— Rythme');
const depart=o=>{E.fresh(false,o);E.prepareRound();return E.s};
let s=depart({mode:'chrono',rythme:'rapide'});
T('chrono rapide : 3 min pour poser, 3 min pour désamorcer',s.clock.attack===180&&s.clock.defuse===180&&s.rythme==='rapide');
s=depart({mode:'chrono',rythme:'moyen'});
T('chrono moyen : 5 min / 5 min',s.clock.attack===300&&s.clock.defuse===300);
s=depart({mode:'chrono',rythme:'lent'});
T('chrono lent : 10 min / 10 min, rien d’enregistré (comme avant)',s.clock.attack===600&&s.clock.defuse===600&&!('rythme' in s)&&!('realiste' in s)&&s.mode!=='tours');
s=depart(null);
T('sans choix : 10 min (comme avant)',s.clock.attack===600&&!('rythme' in s));
s=depart({mode:'tours',rythme:'rapide'});
T('compteur rapide : 20 tours / 20 tours',s.mode==='tours'&&s.tours===20&&s.toursMax.avant===20&&s.toursMax.apres===20);
s=depart({mode:'tours',rythme:'moyen'});
T('compteur moyen : 30 / 30',s.tours===30&&s.toursMax.apres===30);
s=depart({mode:'tours',rythme:'lent'});
T('compteur lent : 40 / 40',s.tours===40&&s.toursMax.apres===40);
s=depart({mode:'tours',rythme:'rapide',avant:7});
T('paramètres avancés gardés : 7 avant, 20 après',s.tours===7&&s.toursMax.apres===20);
s=depart({mode:'chrono',rythme:'n’importe quoi',realiste:'oui'});
T('réglages invalides : lent, tir classique',s.clock.attack===600&&!s.realiste);
E.fresh(false,{mode:'chrono',rythme:'moyen',realiste:true});E.s.round=3;E.fresh(false);E.prepareRound();
T('nouveau match : rythme et mode réaliste conservés',E.s.rythme==='moyen'&&E.s.realiste===true&&E.s.clock.attack===300);
E.fresh(false,{mode:'chrono',rythme:'rapide'});E.s.clock.attack=0;E.s.round=2;E.prepareRound();
T('nouvelle manche : chrono remis à 3 min',E.s.clock.attack===180);

console.log('— Mode réaliste');
scene([['J1',8,8],['B1',10,9],['B2',2,14]]);
T('pistolet (portée 3) : tir hors alignement (2 à droite, 1 en bas)',!!tir('J1',10,9));
A(tir('J1',10,9));
T('le tir touche',U('B1').hp===1);
scene([['J1',8,8],['B1',10,9],['B2',2,14]],{realiste:false});
T('tir classique : refusé hors alignement',!tir('J1',10,9));
// sur le vrai plateau des murs coupent certaines lignes ; on vérifie la forme du cercle case par case
const dansCercle=(r)=>{let n=0;for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)if((dx||dy)&&dx*dx+dy*dy<=r*r)n++;return n};
// cases réellement visables par le jeu, plateau vidé (sans murs ni véhicules gênants : cible déplacée case par case)
const visables=arme=>{let n=0;for(let x=0;x<17;x++)for(let y=0;y<17;y++){if(x===8&&y===8)continue;
 scene([['J1',8,8,{w:arme}],['B1',x,y],['B2',x===0&&y===16?1:0,16]]);E.s.walls=[];if(tir('J1',x,y))n++}return n};
T('cercle sur plateau vide : assaut (4) → 48 cases, pistolet (3) → 28, pompe (2) → 12',visables('Assaut')===48&&visables('Pistolet')===28&&visables('Pompe')===12);
const essai=(arme,dx,dy)=>{scene([['J1',8,8,{w:arme}],['B1',8+dx,8+dy],['B2',0,16]]);return !!tir('J1',8+dx,8+dy)};
T('pistolet (3) : 3 tout droit, 2 en diagonale, 2+1 de côté',essai('Pistolet',3,0)&&essai('Pistolet',2,2)&&essai('Pistolet',2,1));
T('pistolet (3) : 3 en diagonale et 3+1 de côté refusés (hors du cercle)',!essai('Pistolet',3,3)&&!essai('Pistolet',3,1));
T('assaut (4) : 4 tout droit, 3+2 de côté',essai('Assaut',4,0)&&essai('Assaut',3,2));
T('assaut (4) : 3 en diagonale et 4+1 de côté refusés',!essai('Assaut',3,3)&&!essai('Assaut',4,1));
scene([['J1',8,8,{w:'Pistolet'}],['B1',11,11],['B2',0,16]],{realiste:false});
T('tir classique : 3 en diagonale toujours permis (inchangé)',!!tir('J1',11,11));
scene([['J1',8,8],['B1',10,9],['B2',2,14]],{crates:['9,8','9,9']});
T('caisses sur la ligne : tir bloqué',!tir('J1',10,9));
scene([['J1',8,8],['B1',10,9],['B3',9,8],['B2',2,14]]);
T('ennemi sur la ligne : tir bloqué (comme en ligne droite)',!tir('J1',10,9));
scene([['J1',8,8],['J2',9,8],['B1',10,9],['B2',2,14]]);
T('allié sur la ligne : il ne bloque pas (comme en ligne droite)',!!tir('J1',10,9));
scene([['J1',8,8],['B1',10,9],['B2',2,14]]);E.s.effects=[{type:'smoke',cells:['9,8'],owner:'B',left:2}];
T('fumée sur la ligne : tir bloqué',!tir('J1',10,9));
T('lance-flammes (3) sur plateau vide : 28 cases, comme le cercle',visables('Flammes')===28);
T('lance-flammes : 2 en diagonale oui, 3 en diagonale non',essai('Flammes',2,2)&&!essai('Flammes',3,3));
scene([['J1',8,8,{w:'Flammes'}],['B3',9,8],['B1',10,9],['B2',0,16]]);E.s.walls=[];
A(tir('J1',10,9));
const feu=E.s.effects.find(e=>e.flame);
T('lance-flammes hors alignement : brûle la ligne 9,8 → 9,9 → 10,9 et touche les 2 ennemis',
 !!feu&&feu.cells.join(' ')==='9,8 9,9 10,9'&&U('B3').hp===1&&U('B1').hp===1);
scene([['J1',8,8,{w:'Flammes'}],['B1',9,8],['B2',0,16]]);E.s.walls=[];
A(tir('J1',9,8));
T('lance-flammes vers une case voisine : la ligne continue jusqu’au bord du cercle (3 cases)',E.s.effects.find(e=>e.flame)?.cells.join(' ')==='9,8 10,8 11,8');
scene([['J1',8,8,{w:'Flammes'}],['B1',9,10],['B2',0,16]],{realiste:false});
T('tir classique : lance-flammes toujours en ligne droite',!tir('J1',9,10));
const lasso=(x,y)=>find(a=>a.op==='item'&&a.k==='Lasso'&&a.p.x===x&&a.p.y===y);
scene([['J1',8,8,{inv:['Lasso']}],['B1',10,9],['B2',0,16]]);
T('lasso : cible hors alignement attrapée (2 à droite, 1 en bas)',!!lasso(10,9));
scene([['J1',8,8,{inv:['Lasso']}],['B1',11,11],['B2',0,16]]);
T('lasso : 3 en diagonale hors du cercle',!lasso(11,11));
scene([['J1',8,8,{inv:['Lasso']}],['B1',10,9],['B2',0,16]],{realiste:false});
T('tir classique : lasso toujours en ligne droite',!lasso(10,9));
scene([['J1',8,8,{inv:['Taser']}],['B1',9,9],['B2',0,16]]);
T('taser : case voisine en diagonale (déjà dans toutes les directions)',!!find(a=>a.op==='item'&&a.k==='Taser'&&a.p.x===9&&a.p.y===9));
scene([['J1',8,8,{w:'Assaut'}],['B1',10,9],['B2',2,14]]);
T('assaut : rafale proposée hors alignement',!!tir('J1',10,9,'burst'));
scene([['J1',8,8,{w:'Roquettes'}],['B1',10,9],['B2',2,14]]);
T('roquettes : tir hors alignement sur une unité',!!tir('J1',10,9));
const mv=(id,x,y)=>find(a=>a.op==='move'&&a.id===id&&a.path.at(-1).x===x&&a.path.at(-1).y===y);
scene([['J1',8,8,{watch:3}],['B1',10,8],['B2',2,14]],{turn:'B'});
A(mv('B1',11,9));
T('surveillance SE : pas de tir sur une case hors de la diagonale',U('B1').hp===2&&U('J1').watch===3);
A(mv('B1',10,10)||mv('B1',11,10));
T('surveillance SE : tir sur la diagonale (comme avant)',U('B1').x===10&&U('B1').y===10&&U('B1').hp<2);

// ---------- parties au hasard en mode réaliste, rejouées par le moteur Rust ----------
const parties=+process.argv[2]||40,graine=+process.argv[3]||5;
let r=graine;Math.random=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const out=['SET 2 '+E.W.Roquettes.p];
for(let g=0;g<parties;g++){
 E.init({budget:pick([750,2000,4000]),drill:pick([null,'combat','plant']),level:Math.random(),weapon:pick(['Assaut','Pompe','Double','AWP','Roquettes','Minigun','Bouclier','Flammes','Flammes'])});
 E.s.realiste=true;let donne=-1;
 for(let k=0;k<400;k++){
  const s=E.s;if(s.stage==='matchEnd')break;
  if(s.stage!=='play'){const l=E.choices();E.playAction(l.find(a=>a.op==='finishShop'||a.op==='deployDone')||pick(l));continue}
  if(donne!==s.round){donne=s.round;for(const u of s.units)if(!u.dog&&u.inv.length<2&&Math.random()<.5)u.inv.push(pick(['Lasso','Taser']))}
  const l=E.choices();
  const a=Math.random()<.5&&pick(l.filter(x=>x.op==='attack'||x.op==='watch'||x.op==='item'))||pick(l);
  const before=C.ser(s),cs=l.map(x=>C.actText(s,x)).sort().join('|'),at=C.actText(s,a);
  C.playRaw(a);
  out.push('S '+before,'C '+cs,'A '+at,'R '+C.ser(E.s));
  if(E.s.stage==='roundEnd'){E.s.round++;E.prepareRound();E.openShop()}
 }
}
const f=path.join(os.tmpdir(),'jb-modes.txt');fs.writeFileSync(f,out.join('\n')+'\n');
// tirs hors alignement joués : action « at u p 0|2 » dont la case n'est pas alignée avec le tireur
let horsLigne=0;
for(let i=0;i<out.length;i++)if(out[i].startsWith('A at ')){const [,,u,p,k]=out[i].split(' ');if(k!=='0'&&k!=='2')continue;
 const st=out[i-2].slice(2).split(' ').map(Number);let j=16;j+=1+st[j];const nu=st[j++];let ux,uy;
 for(let q=0;q<nu;q++){const x=st[j+3],y=st[j+4],ninv=st[j+13];if(q===+u){ux=x;uy=y}j+=14+ninv;j+=1+st[j];j+=1+st[j]}
 const px=+p%17,py=Math.floor(+p/17);if(!(ux===px||uy===py||Math.abs(ux-px)===Math.abs(uy-py)))horsLigne++}
const n=out.filter(l=>l.startsWith('A ')).length;
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
const rep=execFileSync(exe,['verif',f]).toString().trim();
const m=rep.match(/choix différents (\d+) · résultats différents (\d+)/);
const lassos=out.filter(l=>/^A ob \d+ 23 /.test(l)).length;
T(`moteur Rust identique au jeu en mode réaliste sur ${n} coups dont ${horsLigne} tirs hors alignement et ${lassos} lassos (${rep})`,!!m&&!+m[1]&&!+m[2]&&horsLigne>50);
console.log(`\n${ok} réussis, ${ko} échecs`);
if(ko)process.exit(1);
