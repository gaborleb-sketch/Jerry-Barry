// Terrain en hauteur (en test, « TERRAIN EN HAUTEUR » dans site/regles/regles.js), sur la carte butte1.
//   node js/test-butte.cjs
// La butte : cases 7 à 9 en x et en y ; escaliers en 8,6 / 8,10 / 6,8 / 10,8.
const E=require('./engine.cjs');
let ok=0,ko=0;const T=(nom,c,d='')=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom+(c?'':'  '+d))};
const scene=l=>{E.init({carte:'butte1',budget:500});for(let i=0;i<20&&E.s.stage!=='play';i++){const c=E.choices();E.playAction(c.find(a=>a.op==='finishShop'||a.op==='deployDone')||c[0])}
 E.s.turn='J';E.s.ap=2;E.s.walk=null;E.s.crates=[];E.s.units.forEach((u,i)=>Object.assign(u,{x:1+i%5,y:u.t==='J'?15:1,watch:null,loaded:true}));for(const [id,x,y,w] of l)Object.assign(E.unit(id),{x,y,...(w?{w}:{})})};
const tirs=id=>E.choices().filter(a=>a.op==='attack'&&a.id===id&&a.k==='shoot').map(a=>a.p.x+','+a.p.y),va=id=>E.choices().filter(a=>a.op==='move'&&a.id===id).map(a=>{const p=a.path.at(-1);return p.x+','+p.y});
const pas=id=>E.choices().filter(a=>a.op==='move'&&a.id===id&&a.path.length===1).map(a=>a.path[0].x+','+a.path[0].y);
const P=(x,y)=>({x,y});
scene([['J1',6,7]]);T('on ne monte pas sans escalier',!pas('J1').includes('7,7'),pas('J1').join(' '));
scene([['J1',8,11]]);T('on monte par l’escalier',va('J1').includes('8,10')&&va('J1').includes('8,9'),va('J1').join(' '));
scene([['J1',6,8]]);T('escalier du côté gauche',va('J1').includes('7,8'));
scene([['J1',10,8]]);T('escalier du côté droit',va('J1').includes('9,8'));
scene([['J1',7,7]]);T('on ne saute pas en bas',!pas('J1').includes('6,7')&&!pas('J1').includes('7,6')&&pas('J1').includes('8,7'));
scene([['J1',7,8],['B1',3,8]]);T('d’en haut, le pistolet porte à 4 cases',tirs('J1').includes('3,8'),tirs('J1').join(' '));
scene([['J1',7,8],['B1',2,8]]);T('mais pas à 5',!tirs('J1').includes('2,8'));
scene([['J1',5,12],['B1',1,12]]);T('en bas, il porte à 3',!tirs('J1').includes('1,12'));
scene([['J1',8,10],['B1',4,10]]);T('l’escalier est une case basse',!tirs('J1').includes('4,10'));
scene([['J1',7,8,'Flammes'],['B1',3,8]]);T('pas de bonus au lance-flammes',!tirs('J1').includes('3,8'));
scene([['J1',6,8,'AWP'],['B1',10,8]]);T('la butte cache entre deux cases basses',!tirs('J1').includes('10,8')&&!E.ray(P(6,8),P(10,8)));
scene([['J1',6,8],['B1',8,8]]);T('d’en bas, on tire sur la butte',tirs('J1').includes('8,8'));
scene([['J1',5,4,'AWP'],['B1',10,4]]);T('ailleurs, le tir ne change pas',tirs('J1').includes('10,4'));
T('la mallette est en haut et reste accessible',E.CASH.x===8&&E.CASH.y===8&&E.routeDistances([E.CASH]).has('1,15'));
// buttes d'un terrain de joueur
const plan=o=>({nom:'Essai',taille:12,murs:[],caisses:[],vehicules:[],A:[9,1,2,2],B:[1,1,2,2],attaque:[[1,10,3,2],[8,10,3,2]],defense:[[3,0,3,2],[6,0,3,2]],mallette:[6,5],buttes:['5,5','6,5','0,6','0,7'],escaliers:['6,6'],...o}),pb=o=>E.problemesTerrain(plan(o)).join(' ');
T('terrain de joueur avec buttes accepté',E.carteDe(JSON.stringify(plan({})))?.hauteurs.size===4,pb({}));
T('un plan sans butte n’a pas de hauteurs',!('hauteurs' in E.carteDe(JSON.stringify(plan({buttes:undefined,escaliers:undefined})))));
T('mallette en haut sans escalier : refusé',/mallette est coupée/.test(pb({escaliers:[]})),pb({escaliers:[]}));
T('escalier loin d’une butte : refusé',/contre une butte/.test(pb({escaliers:['6,6','9,9']})));
T('escalier sur une butte : refusé',/contre une butte/.test(pb({escaliers:['6,6','5,5']})));
T('véhicule sur une butte : refusé',/véhicule est posé sur une butte/.test(pb({vehicules:[['camion',3,5]]})));
T('butte hors du plateau : refusée',/illisible/.test(pb({buttes:['12,5']})));
console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0);
