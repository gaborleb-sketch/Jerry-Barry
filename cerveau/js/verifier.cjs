// Vérifie que le moteur Rust donne exactement les mêmes coups que les règles du jeu
// (site/regles/regles.js, chargées par js/engine.cjs). Sortie non nulle en cas d'écart.
const {execFileSync}=require('node:child_process'),path=require('node:path'),os=require('node:os');
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
const E=require('./engine.cjs');
const parties=+process.argv[2]||60,graines=(process.argv[3]||'7,11').split(',').map(Number);
let ecart=false;
// chaque graine sur le Hangar, puis la première, plus courte, sur chaque carte d'essai (JB_CARTE est lu par le moteur)
const series=[...graines.map(g=>[g,'',parties]),...Object.keys(E.CARTES).map(c=>[graines[0],c,Math.ceil(parties/4)]),
 // et sur un terrain dessiné par un joueur, envoyé en entier avec chaque état
 [graines[0],JSON.stringify({nom:'Essai',taille:15,murs:[[4,4,8,4],[8,4,8,9],[3,9,3,12]],caisses:['5,6','9,3','2,8'],vehicules:[['camion',4,7],['voiture',10,8]],A:[11,2,3,3],B:[1,2,2,2],attaque:[[1,13,3,2],[10,12,2,3]],defense:[[4,0,3,2],[8,0,2,3]],mallette:[7,6]}),Math.ceil(parties/4)]];
// le même genre de terrain avec des buttes, dont une contre le bord, en 17 x 17
series.push([graines[0],JSON.stringify({nom:'Buttes',taille:17,murs:[[4,4,8,4]],caisses:['5,6','9,3'],vehicules:[['camion',4,12]],A:[12,2,3,3],B:[1,2,2,2],attaque:[[1,15,3,2],[12,14,2,3]],defense:[[4,0,3,2],[8,0,2,3]],mallette:[8,8],
 buttes:['7,8','8,8','9,8','8,9','0,8','0,9','1,9','16,8','16,9'],escaliers:['8,7','6,8','8,10','2,9','16,10']}),Math.ceil(parties/3)]);
// trous et boue, contre un bord, dans un départ et sous un site, avec une butte
series.push([graines[0],JSON.stringify({nom:'Trous',taille:13,murs:[[4,4,8,4]],caisses:['5,6','9,3'],vehicules:[['voiture',4,9]],A:[9,2,3,3],B:[1,2,2,2],attaque:[[1,11,3,2],[8,10,2,3]],defense:[[4,0,3,2],[8,0,2,2]],mallette:[6,6],
 trous:['0,7','1,7','4,6','7,6','7,7','12,7','11,8','6,9'],boues:['2,7','3,7','5,7','6,7','8,7','9,7','8,8','2,11','2,10','9,3','10,3','5,2','6,4','6,5'],buttes:['9,5','10,5'],escaliers:['9,6']}),Math.ceil(parties/3)]);
// drapeaux et armure du milieu (en test), sur le Hangar, une carte et le terrain de joueur
for(const c of ['','place13',series.at(-3)[1]])series.push([graines[0],c,Math.ceil(parties/3),'da']);
for(const [g,carte,parties,test=''] of series){
 const f=path.join(os.tmpdir(),`jb-verif-${g}${carte[0]==='{'?'terrain':carte}${test}.txt`);
 execFileSync(process.execPath,[path.join(__dirname,'gen.cjs'),2,E.W.Roquettes.p,parties,g,f],{maxBuffer:1e9,env:{...process.env,JB_CARTE:carte,JB_TEST:test}});
 const r=execFileSync(exe,['verif',f]).toString();
 process.stdout.write(`Graine ${g}${carte[0]==='{'?' terrain de joueur':carte&&' '+carte}${test&&' drapeaux et armure'} : `+r);
 const m=r.match(/choix différents (\d+) · résultats différents (\d+)/);
 if(!m||+m[1]||+m[2])ecart=true;
}
if(ecart){console.error('ÉCART entre le moteur Rust et les règles du jeu.');process.exit(1)}
console.log('Moteur Rust conforme aux règles du jeu.');
