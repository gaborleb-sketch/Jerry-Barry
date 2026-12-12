// Vérifie que le moteur Rust donne exactement les mêmes coups que le moteur JavaScript.
const {execFileSync}=require('node:child_process'),path=require('node:path'),os=require('node:os');
const exe=path.join(__dirname,'..','target','release','cerveau'+(process.platform==='win32'?'.exe':''));
for(const [m,p] of [[0,500],[1,500],[2,500],[2,700]]){
 const f=path.join(os.tmpdir(),`jb-verif-${m}-${p}.txt`);
 execFileSync(process.execPath,[path.join(__dirname,'gen.cjs'),m,p,60,7,f],{maxBuffer:1e9});
 process.stdout.write(`Molotov ${['actuel','fin_de_tour','4_cases'][m]}, roquettes ${p} € : `+execFileSync(exe,['verif',f]).toString());
}
