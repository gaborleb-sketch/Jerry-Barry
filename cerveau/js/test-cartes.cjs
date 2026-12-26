// Cartes d'essai de l'escarmouche (CARTES dans site/regles/regles.js) : chaque carte respecte les règles de dessin.
//   node js/test-cartes.cjs
// (le moteur Rust, lui, est comparé aux règles sur chaque carte par js/verifier.cjs)
const E=require('./engine.cjs');
let ok=0,ko=0;const T=(nom,c,detail='')=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom+(c?'':'  '+detail))};
const k=E.key,cases=(x0,y0,n)=>Array.from({length:n*n},(_,i)=>({x:x0+i%n,y:y0+(i/n|0)}));
E.fresh(false);const hangar=E.s.walls.join();
E.fresh(false,{carte:'toString'});T('carte inconnue : le Hangar',!E.s.carte&&E.s.walls.join()===hangar);
T('neuf cartes',Object.keys(E.CARTES).length===9);
for(const [cle,c] of Object.entries(E.CARTES)){
 E.fresh(false,{carte:cle});E.prepareRound(true);
 const N=c.taille,tout=cases(c.bord,c.bord,N),t=(nom,v,d)=>T(`${cle} : ${nom}`,v,d);
 const zone=z=>tout.filter(p=>E.inZone(z,p.x,p.y)&&!E.solid(p.x,p.y)),att=c.zones.attack.map(zone),def=c.zones.defense.map(zone);
 const site=n=>tout.filter(p=>E.site(p.x,p.y)===n&&!E.solid(p.x,p.y)),A=site('A'),B=site('B');
 const loin=(de,l)=>{const d=E.routeDistances(de);return Math.min(...l.map(p=>d.get(k(p.x,p.y))??999))};
 t('la partie retient sa carte',E.s.carte===cle);
 E.init({carte:cle,budget:500});for(let i=0;i<20&&E.s.stage!=='play';i++){const l=E.choices();E.playAction(l.find(a=>a.op==='finishShop'||a.op==='deployDone')||l[0])}
 t('agents placés sur le plateau, un par case',E.s.units.every(u=>!E.solid(u.x,u.y))&&new Set(E.s.units.map(u=>k(u.x,u.y))).size===10);
 t('au moins 4 places libres par zone de départ, 2 zones par camp',[...att,...def].every(z=>z.length>=4)&&att.length===2&&def.length===2);
 t('sites entiers et de même taille',A.length===B.length&&A.length>=4);
 const libres=tout.filter(p=>!E.plein(p.x,p.y)),d=E.routeDistances([E.CASH]);
 t('aucune case enfermée',libres.every(p=>d.has(k(p.x,p.y))),libres.filter(p=>!d.has(k(p.x,p.y))).map(p=>k(p.x,p.y)).join(' '));
 const vus=[];for(const a of att.flat())for(const q of def.flat())if(E.ray(a,q,{empty:true,through:true}))vus.push(k(a.x,a.y)+'>'+k(q.x,q.y));
 t('les départs ne se voient pas',!vus.length,vus.join(' '));
 t('au moins 6 pas entre les deux camps',att.every(z=>loin(z,def.flat())>=6));
 t('la défense arrive au site avant l’attaque',['A','B'].every((n,i)=>loin(def.flat(),[A,B][i])+2<=loin(att.flat(),[A,B][i])));
 const eq=[[att.flat(),A],[att.flat(),B]].map(x=>loin(...x)),eqd=[[def.flat(),A],[def.flat(),B]].map(x=>loin(...x));
 // Terrain 1 est le dessin de Gabin, gardé tel quel : un pas d'écart entre ses deux sites
 const ecart=['terrain1','butte1','gouffre1'].includes(cle)?1:0;t('A et B à la même distance',Math.abs(eq[0]-eq[1])<=ecart&&Math.abs(eqd[0]-eqd[1])<=ecart,eq+' / '+eqd);
 const m=[loin(att.flat(),[E.CASH]),loin(def.flat(),[E.CASH])];t('mallette à égale distance, à 3 pas près',Math.abs(m[0]-m[1])<=3,m.join());
}
// ---------- terrains dessinés par les joueurs ----------
const BASE={nom:'Essai',taille:12,murs:[[4,4,8,4]],caisses:['5,5'],vehicules:[['camion',4,7]],A:[9,1,2,2],B:[1,1,2,2],attaque:[[1,10,3,2],[8,10,3,2]],defense:[[3,0,3,2],[6,0,3,2]],mallette:[6,5]};
const avec=o=>({...JSON.parse(JSON.stringify(BASE)),...o}),texte=o=>JSON.stringify(avec(o)),refuse=(nom,o,mot)=>T('terrain : '+nom,!E.carteDe(texte(o))&&E.problemesTerrain(avec(o)).some(p=>p.includes(mot)),E.problemesTerrain(avec(o)).join(' '));
T('terrain : un plan correct est accepté',!!E.carteDe(texte({})),E.problemesTerrain(BASE).join(' '));
for(const n of [10,11,12,13,15,17])T(`terrain : taille ${n}`,!!E.carteDe(texte({taille:n,vehicules:[],murs:[],caisses:[],A:[8,2,2,2],B:[0,2,2,2],attaque:[[0,8,3,2],[7,8,3,2]],mallette:[5,5]})));
refuse('site sous une caisse',{caisses:['9,1']},'obstacle');
refuse('sites l’un sur l’autre',{B:[9,2,2,2]},'chevauche');
refuse('site muré',{murs:[[0,3,3,3],[3,0,3,3]]},'coupé');
refuse('taille inconnue',{taille:14},'illisible');
refuse('mur hors du plateau',{murs:[[4,4,40,4]]},'illisible');
refuse('mur sur le bord',{murs:[[0,0,4,0]]},'illisible');
refuse('caisse hors du plateau',{caisses:['12,3']},'illisible');
refuse('caisse mal écrite',{caisses:['01,3']},'illisible');
refuse('nom trop long',{nom:'x'.repeat(25)},'illisible');
refuse('véhicule inconnu',{vehicules:[['toString',1,4]]},'illisible');
refuse('un seul départ',{attaque:[[1,10,3,2]]},'illisible');
for(const c of ['{','{}','null',null,5,{},['a'],'{"taille":12}'])T('terrain : refusé sans erreur, '+JSON.stringify(c),E.carteDe(c)===null);
E.fresh(false,{carte:texte({})});E.prepareRound(true);
T('terrain : murs, caisses et véhicule en place',E.blocked(6,5,6,6)&&E.solid(7,7)&&E.solid(6,9)&&E.solid(8,9)&&!E.solid(9,9));
T('terrain : chaque départ regarde le site le plus proche',E.deployZones.attack.map(z=>z.site).join('')==='BA'&&E.deployZones.defense.map(z=>z.site).join('')==='BA');
console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0);
