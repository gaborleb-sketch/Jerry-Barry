// Tests des règles décidées le 12 décembre + fichier de vérification pour le moteur Rust
globalThis.REGLAGES={molotov:'4_cases',prix_roquettes:500};
const E=require('./engine.cjs'),C=require('./common.cjs')(E);
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const out=['SET 2 500'];let ok=0,ko=0;
const T=(nom,c)=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom)};
function scene(units){ // units: [id,x,y,{w,hp,armor,shield,watch,inv,cad}]
 E.init({budget:750,drill:'combat',level:.5,weapon:'Assaut'});
 const s=E.s;s.crates=[];s.effects=[];s.pending=[];s.drops=[];s.bomb=null;
 for(const u of s.units){u.hp=0;u.x=-1;u.y=-1;u.inv=[];u.watch=null;u.cad=0;u.loaded=true;u.armor=0;u.blind=0;u.shield=0;u.w=u.dog?'Chien':'Pistolet'}
 units=[...units,['J5',16,16,{w:'Pistolet'}],['B5',0,0,{w:'Pistolet'}]];
 for(const [id,x,y,o] of units){let u=s.units.find(v=>v.id===id);if(!u){u={id,t:id[0],dog:/c\d/.test(id),x,y,hp:2,armor:0,w:'Pistolet',inv:[],loaded:true,cad:0,watch:null,shield:0,blind:0};s.units.push(u)}
  Object.assign(u,{x,y,hp:u.dog?1:2},o||{})}
 s.stage='play';s.ap=2;s.turn='J';s.attack='J';s.brief=false;s.round=2;s.walk=null;
 return s}
const U=id=>E.unit(id);
function act(a,rec=true){const s=E.s;const l=E.choices();if(rec)out.push('S '+C.ser(s),'C '+l.map(x=>C.actText(s,x)).sort().join('|'),'A '+C.actText(s,a));C.playRaw(a);if(rec)out.push('R '+C.ser(E.s))}
const find=(f)=>E.choices().find(f);
// 1 bouclier vs tir de face / de dos
// B1 regarde N (0): J1 au nord => face
scene([['J1',8,5,{w:'Assaut'}],['B1',8,8,{w:'Bouclier',shield:0}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot');act(a);T('tir de face: B1 intact',U('B1').hp===2);
// dos
scene([['J1',8,11,{w:'Assaut'}],['B1',8,8,{w:'Bouclier',shield:0}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot');act(a);T('tir de dos: B1 touché',U('B1').hp===1);
// roquette: centre = ennemi de face => bloqué
scene([['J1',8,5,{w:'Roquettes'}],['B1',8,8,{w:'Bouclier',shield:0}]]);a=find(x=>x.op==='attack'&&x.id==='J1');act(a);T('roquette de face bloquée',U('B1').hp===2);
scene([['J1',8,11,{w:'Roquettes'}],['B1',8,8,{w:'Bouclier',shield:0}]]);a=find(x=>x.op==='attack'&&x.id==='J1');act(a);T('roquette de dos touche',U('B1').hp<=1);
// morsure
scene([['J1c1',8,7,{w:'Chien'}],['B1',8,8,{w:'Bouclier',shield:0}],['J1',3,3]]);a=find(x=>x.op==='attack'&&x.id==='J1c1');act(a);T('morsure de face bloquée',U('B1').hp===2);
scene([['J1c1',8,9,{w:'Chien'}],['B1',8,8,{w:'Bouclier',shield:0}],['J1',3,3]]);a=find(x=>x.op==='attack'&&x.id==='J1c1');act(a);T('morsure de dos touche',U('B1').hp===1);
// Nonos
scene([['J1',8,7,{w:'Nonos'}],['B1',8,8,{w:'Bouclier',shield:0}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot');act(a);T('Nonos de face bloqué',U('B1').hp===2);
// lance-flammes de face
scene([['J1',8,6,{w:'Flammes'}],['B1',8,8,{w:'Bouclier',shield:0}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.x===8&&x.p.y===8);act(a);T('flammes de face bloquées',U('B1').hp===2);
// flammes percent l'armure
scene([['J1',8,6,{w:'Flammes'}],['B1',8,8,{w:'Pistolet',armor:2}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.x===8&&x.p.y===8);act(a);T('flammes percent armure (hp 1, armure 2) '+U('B1').hp+'/'+U('B1').armor,U('B1').hp===1&&U('B1').armor===2);
scene([['J1',8,6,{w:'Assaut'}],['B1',8,8,{w:'Pistolet',armor:2}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot');act(a);T('assaut: armure absorbe (hp 2, armure 1)',U('B1').hp===2&&U('B1').armor===1);
// La surveillance ne remplace pas un tir direct sur un ennemi déjà exposé.
scene([['J1',8,6,{w:'Double'}],['B1',8,8,{armor:2}]]);
const watch = {op:'watch',id:'J1',d:4};
T('Double : surveillance refusée vers une cible déjà exposée',
  !find(x=>x.op==='watch'&&x.id==='J1'&&x.d===4)&&!E.aiApply(watch)&&
  E.s.ap===2&&U('J1').watch===null&&U('B1').hp===2&&U('B1').armor===2);
a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot'&&x.p.y===8);act(a);
a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot'&&x.p.y===8);act(a);
T('Double : deux tirs directs retirent 2 armure et aucun PV',U('B1').hp===2&&U('B1').armor===0);
// Double en surveillance: 2 dégâts
scene([['J1',8,6,{w:'Double'}],['B1',8,10,{w:'Pistolet'}]]);a=find(x=>x.op==='watch'&&x.id==='J1'&&x.d===4);act(a);
T('Double surveille S (rien)',U('B1').hp===2);E.s.turn='B';E.s.ap=2;
a=find(x=>x.op==='move'&&x.id==='B1'&&x.path.length===1&&x.path[0].y===9);if(a){act(a);T('Double: entrée dans la surveillance = 2 dégâts',U('B1').hp<=0)}else T('mouvement B1 trouvé',false);
// Minigun
scene([['J1',8,6,{w:'Minigun'}],['B1',8,8,{w:'Pistolet',hp:2,armor:0}],['B2',9,8,{w:'Pistolet'}]]);
a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.x===8);act(a);T('minigun tir1: 1 dégât',U('B1').hp===1);
E.s.ap=2;a=find(x=>x.op==='move'&&x.id==='J1'&&x.path.length===1&&x.path[0].y===7);act(a);T('minigun garde son palier après déplacement',U('J1').cad===1);

// feu persistant: bloqué si le bouclier regarde vers le lanceur, sinon brûle
for(const [dir,att,att_y,exp,nom] of [[0,6,6,1,'face'],[4,6,6,0,'dos']]){
 scene([['J1',8,att_y,{w:'Flammes'}],['B1',8,8,{w:'Bouclier',shield:dir}]]);
 a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.x===8&&x.p.y===8);act(a);
 // interdit de passer son tour : Jerry s'éloigne (2e action), puis Barry reste dans le feu en tournant son bouclier deux fois
 a=find(x=>x.op==='move'&&x.id==='J1'&&x.path.length===1&&x.path[0].y===att_y-1);act(a);
 a=find(x=>x.op==='rotate'&&x.id==='B1'&&x.d!==dir);act(a);
 a=find(x=>x.op==='rotate'&&x.id==='B1'&&x.d===dir);act(a);
 T('feu sous les pieds (brûle toujours), tir de '+nom+' : pv '+U('B1').hp,U('B1').hp===exp);
}
// interdit de passer son tour (13 décembre) : seulement si aucune unité ne peut se déplacer
scene([['J1',8,6],['B1',8,12]]);
T('passer son tour interdit tant qu’une unité peut bouger',!find(x=>x.op==='end')&&!E.aiApply({op:'end'})&&E.s.turn==='J'&&E.s.ap===2);
a=find(x=>x.op==='move'&&x.id==='J1');act(a);
T('après une action, toujours interdit',E.s.ap===1&&!find(x=>x.op==='end'));
a=find(x=>x.op==='move'&&x.id==='J1');act(a);T('les 2 actions jouées : le tour passe',E.s.turn==='B'&&E.s.ap===2);
scene([['B1',8,12]]);U('J5').hp=0;U('J1').hp=0;
T('aucune unité vivante : on peut passer',!!find(x=>x.op==='end'));
a=find(x=>x.op==='end');act(a);
// tir à travers un allié
scene([['J1',8,5,{w:'Assaut'}],['J2',8,6,{w:'Pistolet'}],['B1',8,8,{w:'Pistolet'}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot'&&x.p.y===8);T('on tire à travers un allié',!!a);if(a){act(a);T('l’allié n’est pas touché, l’ennemi oui',U('J2').hp===2&&U('B1').hp===1)}
scene([['J1',8,5,{w:'Assaut'}],['B2',8,6,{w:'Pistolet'}],['B1',8,8,{w:'Pistolet'}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot'&&x.p.y===8);T('un ennemi bloque la ligne',!a);
// chien allié ne bloque pas
scene([['J1',8,5,{w:'Assaut'}],['J1c1',8,6,{w:'Chien'}],['B1',8,8,{w:'Pistolet'}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.k==='shoot'&&x.p.y===8);T('un chien allié ne bloque pas',!!a);
// AWP
scene([['J1',8,5,{w:'AWP'}],['B1',8,8,{w:'Pistolet'}],['B2',9,7,{w:'Pistolet'}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.y===8);T('AWP: ennemi à 2 cases n’empêche plus le tir',!!a);
scene([['J1',8,5,{w:'AWP'}],['B1',8,8,{w:'Pistolet'}],['B2',9,6,{w:'Pistolet'}]]);a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.y===8);T('AWP: ennemi adjacent bloque le tir',!a);
// argent d'un chien
scene([['J1',8,5,{w:'Assaut'}],['B1c1',8,8,{w:'Chien'}],['B1',2,2,{w:'Nonos'}]]);const m0=E.s.money.J;a=find(x=>x.op==='attack'&&x.id==='J1'&&x.p.y===8);act(a);T('tuer un chien ne rapporte rien',E.s.money.J===m0);
// bombe et kit appartiennent à leur camp (13 décembre) : Jerry attaque
scene([['J1',8,5],['J2',4,4],['B1',8,12],['B2',12,12]]);
E.s.drops.push({x:8,y:5,k:'Kit'},{x:8,y:12,k:'Bombe'},{x:4,y:4,k:'Bombe'},{x:12,y:12,k:'Kit'});
T('l’attaque ne peut pas ramasser un kit',!find(x=>x.op==='pickup'&&x.id==='J1')&&!E.aiApply({op:'pickup',id:'J1',k:'Kit'}));
a=find(x=>x.op==='pickup'&&x.id==='J2'&&x.k==='Bombe');T('l’attaque ramasse la bombe',!!a);act(a);
a=find(x=>x.op==='move'&&x.id==='J1');act(a);
T('la défense ne peut pas ramasser la bombe',E.s.turn==='B'&&!find(x=>x.op==='pickup'&&x.id==='B1')&&!E.aiApply({op:'pickup',id:'B1',k:'Bombe'}));
a=find(x=>x.op==='pickup'&&x.id==='B2'&&x.k==='Kit');T('la défense ramasse un kit tombé',!!a);act(a);T('le kit est dans l’inventaire',U('B2').inv.includes('Kit'));
// 3 chiens
E.init({budget:4000,drill:null,level:.5,weapon:'Assaut'});
const s=E.s;s.stage='shop';const h=E.humans('J')[0];h.w='Nonos';E.deployDefaults('J');T('3 chiens par Nonos',s.units.filter(u=>u.dog&&u.t==='J').length===3);
console.log(`\n${ok} réussis, ${ko} échecs`);
fs.writeFileSync(path.join(os.tmpdir(),'jb-regles.txt'),out.join('\n')+'\n');
