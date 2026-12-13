// Empreinte du niveau normal : le niveau normal est GELÉ, il sert de référence pour mesurer le niveau difficile.
// On rejoue une partie enregistrée (toutes les demandes faites au cerveau) et on vérifie que chaque réponse
// (achats, placement, coups, explications) est exactement la même qu'au moment du gel.
//   node js/empreinte.cjs verifier            → 0 différence attendue
//   node js/empreinte.cjs generer             → refait l'empreinte (seulement après un changement de RÈGLES du jeu)
// CERVEAU_EXE=chemin : vérifier un autre exécutable (par exemple une ancienne version).
// NIVEAU=difficile : comparer le niveau difficile à l'empreinte du normal (utile pour une accélération qui ne doit rien changer).
const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process'),readline=require('node:readline');
const ICI=path.join(__dirname,'..'),FICHIER=path.join(ICI,'tests','empreinte-normal.txt');
const EXE=process.env.CERVEAU_EXE||path.join(ICI,'target','release','cerveau'+(process.platform==='win32'?'.exe':''));
const mode=process.argv[2]||'verifier';
if(mode==='generer'){
 fs.mkdirSync(path.dirname(FICHIER),{recursive:true});
 // 4 parties contre Omega, réflexion réduite pour que la vérification reste rapide (le code exécuté est le même).
 execFileSync(process.execPath,[path.join(__dirname,'match.cjs'),'4','20,12,10,4','7'],{stdio:'inherit',env:{...process.env,TRANSCRIPT:FICHIER}});
 const n=fs.readFileSync(FICHIER,'utf8').split('\n').filter(l=>l.startsWith('>')).length;
 console.log(`Empreinte écrite : ${n} demandes dans ${path.relative(process.cwd(),FICHIER)}`);
}else if(mode==='verifier'){
 const lignes=fs.readFileSync(FICHIER,'utf8').split(/\r?\n/).filter(Boolean);
 const paires=[];for(let i=0;i<lignes.length;i+=2)paires.push([lignes[i].slice(2),lignes[i+1].slice(2)]);
 const p=spawn(EXE,['serve',process.env.NIVEAU||'normal'],{stdio:['pipe','pipe','ignore']});
 const rl=readline.createInterface({input:p.stdout});let i=0,diff=0;const t0=Date.now();
 rl.on('line',l=>{const [q,att]=paires[i];
  if(l!==att){diff++;if(diff<=3)console.log(`DIFFÉRENCE demande ${i+1} : ${q.slice(0,60)}…\n  attendu ${att.slice(0,200)}\n  obtenu  ${l.slice(0,200)}`)}
  if(++i===paires.length){p.stdin.end();
   console.log(`${paires.length} réponses comparées · différences ${diff} · ${((Date.now()-t0)/1000).toFixed(1)} s`);
   if(diff){console.log("Le niveau normal a changé : il est gelé (voir src/normal/mod.rs).");process.exit(1)}
   console.log('Niveau normal identique au gel.')}});
 for(const [q] of paires)p.stdin.write(q+'\n');
}else{console.error('usage : node js/empreinte.cjs verifier | generer');process.exit(2)}
