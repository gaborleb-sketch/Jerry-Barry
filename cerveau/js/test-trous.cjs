// Trous et boue (en test, « TROUS ET BOUE » dans site/regles/regles.js), sur la carte gouffre1.
//   node js/test-trous.cjs
// Trous en 6,7 7,7 9,7 10,7 et 6,9 7,9 9,9 10,9 ; boue en 8,6 8,10 ; mallette en 8,8.
const E=require('./engine.cjs');
let ok=0,ko=0;const T=(nom,c,d='')=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom+(c?'':'  '+d))};
const scene=(l,carte='gouffre1')=>{E.init({carte,budget:500});for(let i=0;i<20&&E.s.stage!=='play';i++){const c=E.choices();E.playAction(c.find(a=>a.op==='finishShop'||a.op==='deployDone')||c[0])}
 E.s.turn='J';E.s.ap=2;E.s.walk=null;E.s.crates=[];E.s.units.forEach((u,i)=>Object.assign(u,{x:1+i%5,y:u.t==='J'?15:1,watch:null,loaded:true,inv:[]}));for(const [id,x,y,w,inv] of l)Object.assign(E.unit(id),{x,y,...(w?{w}:{}),...(inv?{inv}:{})})};
const P=(x,y)=>({x,y}),k=p=>p.x+','+p.y,les=(id,op)=>E.choices().filter(a=>a.id===id&&a.op===op);
const refuse=a=>{try{return !E.playAction(a)}catch{return true}};
const va=id=>les(id,'move').map(a=>k(a.path.at(-1))),tirs=id=>les(id,'attack').filter(a=>a.k==='shoot').map(a=>k(a.p));
scene([['J1',6,10]]);T('on n’entre pas dans un trou',!va('J1').includes('6,9')&&refuse({op:'move',id:'J1',path:[P(6,9)]}),va('J1').join(' '));
scene([['J1',6,10,'AWP'],['B1',6,6]]);T('on tire par-dessus un trou',tirs('J1').includes('6,6'),tirs('J1').join(' '));
scene([['J1',8,12]]);T('une case ordinaire puis la boue : 3 pas',va('J1').includes('8,10')&&!va('J1').includes('8,9'),va('J1').join(' '));
scene([['J1',8,11]]);T('la boue puis une case ordinaire : 3 pas',va('J1').includes('8,9')&&!va('J1').includes('8,8'));
scene([['J1',8,11,'AWP']]);T('avec 2 de déplacement, on entre dans la boue',va('J1').includes('8,10')&&!va('J1').includes('8,9'));
scene([['J1',8,11]]);E.playAction({op:'move',id:'J1',path:[P(8,10)]});T('entré dans la boue : 1 action dépensée',E.unit('J1').y===10&&E.s.ap===1);
scene([['J1',8,10]]);T('sortir de la boue compte 1',va('J1').includes('8,7'),va('J1').join(' '));
scene([['J1',6,10,null,['Explosive','Mine','Jetpack']]]);
T('pas de grenade dans un trou',!les('J1','grenade').some(a=>k(a.p)==='6,9')&&les('J1','grenade').some(a=>k(a.p)==='6,8'));
T('pas de mine dans un trou',!les('J1','item').some(a=>a.k==='Mine'&&k(a.p)==='6,9')&&les('J1','item').some(a=>a.k==='Mine'&&k(a.p)==='5,10'));
T('le jetpack passe au-dessus du trou, sans s’y poser',les('J1','item').some(a=>a.k==='Jetpack'&&k(a.p)==='7,8')&&!les('J1','item').some(a=>a.k==='Jetpack'&&k(a.p)==='7,9'));
scene([['J1',8,12,null,['Lasso']],['B1',8,9]]);{const l=les('J1','item').filter(a=>a.k==='Lasso');T('le lasso traverse la boue, jamais un trou',l.some(a=>a.chemin.length===2&&k(a.chemin[0])==='8,10'&&k(a.chemin[1])==='8,11')&&!l.some(a=>a.chemin.some(q=>E.trou(q.x,q.y))),String(l.length))}
scene([['J1',5,10,null,['Explosive']]]);E.playAction(les('J1','grenade').find(a=>k(a.p)==='6,10'));for(let i=0;i<8&&E.s.pending.length;i++)E.playAction(E.choices().find(a=>a.op==='move'));T('une explosion ne change rien au trou',!E.s.pending.length&&E.trou(6,9)&&E.plein(6,9)&&!E.solid(6,9));
{scene([]);const d=E.routeDistances([P(8,8)]);T('distances : la boue compte 2 en y entrant',d.get('8,10')===2&&d.get('8,11')===4&&d.get('4,8')===4&&!d.has('6,9'),[d.get('8,10'),d.get('8,11'),d.get('4,8')].join())}
// terrain de joueur
const plan=o=>({nom:'Essai',taille:12,murs:[],caisses:[],vehicules:[],A:[9,1,2,2],B:[1,1,2,2],attaque:[[1,10,3,2],[8,10,3,2]],defense:[[3,0,3,2],[6,0,3,2]],mallette:[6,5],trous:['5,5','0,6'],boues:['6,6','6,5'],...o}),pb=o=>E.problemesTerrain(plan(o)).join(' ');
T('terrain de joueur avec trous et boue accepté',E.carteDe(JSON.stringify(plan({})))?.trous.size===2,pb({}));
scene([['J1',8,9]],JSON.stringify(plan({})));T('deux cases de boue de suite : refusé',va('J1').includes('8,8')&&!va('J1').includes('8,7')&&refuse({op:'move',id:'J1',path:[P(8,8),P(8,7)]}),va('J1').join(' '));
scene([['J1',8,12,null,['Jetpack']]]);T('la boue ne gêne pas le jetpack',les('J1','item').some(a=>a.k==='Jetpack'&&k(a.p)==='8,9'));
T('un plan sans trou ni boue n’en garde pas trace',!E.carteSpeciale(E.carteDe(JSON.stringify(plan({trous:undefined,boues:undefined})))));
T('mallette entourée de trous : refusé',/mallette est coupée/.test(pb({trous:['5,5','7,5','6,4','6,6'],boues:[]})));
T('trou sous un départ : refusé',/départ de l’attaque est sur un trou/.test(pb({trous:['2,10']})),pb({trous:['2,10']}));
T('trou sous une caisse : refusé',/trou est sous autre chose/.test(pb({caisses:['5,5']})));
T('trou hors du plateau : refusé',/illisible/.test(pb({trous:['12,5']})));
console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0);
