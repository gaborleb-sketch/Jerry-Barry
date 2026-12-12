// Vérifie que le moteur Rust donne exactement les mêmes coups que les règles du jeu
// (site/regles/regles.js, chargées par js/engine.cjs). Sortie non nulle en cas d'écart.
const {execFileSync}=require('node:child_process'),path=require('node:path'),os=require('node:os');
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
const E=require('./engine.cjs');
const parties=+process.argv[2]||60,graines=(process.argv[3]||'7,11').split(',').map(Number);
let ecart=false;
for(const g of graines){
 const f=path.join(os.tmpdir(),`jb-verif-${g}.txt`);
 execFileSync(process.execPath,[path.join(__dirname,'gen.cjs'),2,E.W.Roquettes.p,parties,g,f],{maxBuffer:1e9});
 const r=execFileSync(exe,['verif',f]).toString();
 process.stdout.write(`Graine ${g} : `+r);
 const m=r.match(/choix différents (\d+) · résultats différents (\d+)/);
 if(!m||+m[1]||+m[2])ecart=true;
}
if(ecart){console.error('ÉCART entre le moteur Rust et les règles du jeu.');process.exit(1)}
console.log('Moteur Rust conforme aux règles du jeu.');
