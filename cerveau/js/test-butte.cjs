// Terrain en hauteur (en test, « TERRAIN EN HAUTEUR » dans site/regles/regles.js), sur la carte butte1.
//   node js/test-butte.cjs
// La butte : cases 7 à 9 en x et en y ; rampes en 8,6 et 8,10.
const E=require('./engine.cjs');
let ok=0,ko=0;const T=(nom,c,d='')=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom+(c?'':'  '+d))};
const scene=l=>{E.init({carte:'butte1',budget:500});for(let i=0;i<20&&E.s.stage!=='play';i++){const c=E.choices();E.playAction(c.find(a=>a.op==='finishShop'||a.op==='deployDone')||c[0])}
 E.s.turn='J';E.s.ap=2;E.s.walk=null;E.s.crates=[];E.s.units.forEach((u,i)=>Object.assign(u,{x:1+i%5,y:u.t==='J'?15:1,watch:null,loaded:true}));for(const [id,x,y,w] of l)Object.assign(E.unit(id),{x,y,...(w?{w}:{})})};
const tirs=id=>E.choices().filter(a=>a.op==='attack'&&a.id===id&&a.k==='shoot').map(a=>a.p.x+','+a.p.y),va=id=>E.choices().filter(a=>a.op==='move'&&a.id===id).map(a=>{const p=a.path.at(-1);return p.x+','+p.y});
const P=(x,y)=>({x,y});
scene([['J1',6,8]]);T('on ne monte pas par le côté',!va('J1').includes('7,8'),va('J1').join(' '));
scene([['J1',8,11]]);T('on monte par la rampe',va('J1').includes('8,10')&&va('J1').includes('8,9'),va('J1').join(' '));
scene([['J1',7,8]]);T('on ne saute pas en bas',!va('J1').includes('6,8')&&va('J1').includes('8,8'));
scene([['J1',7,8],['B1',3,8]]);T('d’en haut, le pistolet porte à 4 cases',tirs('J1').includes('3,8'),tirs('J1').join(' '));
scene([['J1',7,8],['B1',2,8]]);T('mais pas à 5',!tirs('J1').includes('2,8'));
scene([['J1',5,12],['B1',1,12]]);T('en bas, il porte à 3',!tirs('J1').includes('1,12'));
scene([['J1',8,10],['B1',4,10]]);T('la rampe est une case basse',!tirs('J1').includes('4,10'));
scene([['J1',7,8,'Flammes'],['B1',3,8]]);T('pas de bonus au lance-flammes',!tirs('J1').includes('3,8'));
scene([['J1',6,8,'AWP'],['B1',10,8]]);T('la butte cache entre deux cases basses',!tirs('J1').includes('10,8')&&!E.ray(P(6,8),P(10,8)));
scene([['J1',6,8],['B1',8,8]]);T('d’en bas, on tire sur la butte',tirs('J1').includes('8,8'));
scene([['J1',5,4,'AWP'],['B1',10,4]]);T('ailleurs, le tir ne change pas',tirs('J1').includes('10,4'));
T('la mallette est en haut et reste accessible',E.CASH.x===8&&E.CASH.y===8&&E.routeDistances([E.CASH]).has('1,15'));
console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0);
