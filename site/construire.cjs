// Construit le site à partir de la source unique des règles.
//   regles/regles.js  +  gabarits/*  ->  public/index.html, public/omega-410-worker.js, lib/engine.js
// Lancé par Vercel (vercel.json) et en local : node construire.cjs
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const ici = __dirname, MARQUEUR = '/*@@REGLES@@*/';

// Insère les règles dans un gabarit (texte). Utilisé aussi par cerveau/js/jouer.cjs.
function assembler(texte, nom = 'gabarit') {
  if (texte.split(MARQUEUR).length !== 2) throw new Error(`${nom} : il faut exactement un marqueur ${MARQUEUR}`);
  const regles = fs.readFileSync(path.join(ici, 'regles/regles.js'), 'utf8');
  return texte.replace(MARQUEUR, () => regles);
}
module.exports = { assembler, gabarit: nom => assembler(fs.readFileSync(path.join(ici, 'gabarits', nom), 'utf8'), nom) };
if (require.main !== module) return;
const sorties = [
  ['gabarits/index.html', 'public/index.html'],
  ['gabarits/omega-410-worker.js', 'public/omega-410-worker.js'],
  ['gabarits/engine.js', 'lib/engine.js'],
];

// Bloc Cerveau Rust de la page (site/gabarits/cerveau-web.js), avec les fichiers JavaScript qu'il partage avec cerveau/js.
function cerveauWeb() {
  const lire = f => fs.readFileSync(path.join(ici, f), 'utf8');
  let bloc = lire('gabarits/cerveau-web.js');
  for (const [marque, f] of [['CODEC', '../cerveau/js/common.cjs'], ['ADAPTATEUR', '../cerveau/js/adaptateur.cjs'], ['PARTAGE', '../cerveau/js/partage.cjs']]) {
    if (bloc.split(`/*@@${marque}@@*/`).length !== 2) throw new Error(`cerveau-web.js : marqueur ${marque} manquant`);
    bloc = bloc.replace(`/*@@${marque}@@*/`, () => lire(f));
  }
  return bloc;
}

for (const [gabarit, sortie] of sorties) {
  let resultat = assembler(fs.readFileSync(path.join(ici, gabarit), 'utf8'), gabarit);
  if (sortie === 'public/index.html') {
    // Identifiant commun à la page, aux ressources visuelles et à la vérification manuelle.
    const version = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    resultat = resultat.replace('@@VERSION@@', version)
      .replace(/((?:src|href)="\/[a-z0-9-]+\.(?:js|css))"/g, '$1?v=' + version + '"');
    fs.writeFileSync(path.join(ici, 'public/version.json'), JSON.stringify({ version }));
    if (resultat.split('/*@@CERVEAU_WEB@@*/').length !== 2) throw new Error('index.html : marqueur CERVEAU_WEB manquant');
    resultat = resultat.replace('/*@@CERVEAU_WEB@@*/', () => cerveauWeb());
    if (resultat.split('/*@@COMPTEUR_TOURS@@*/').length !== 2) throw new Error('index.html : marqueur COMPTEUR_TOURS manquant');
    resultat = resultat.replace('/*@@COMPTEUR_TOURS@@*/', () => fs.readFileSync(path.join(ici, 'gabarits/compteur-tours.js'), 'utf8'));
  }
  fs.mkdirSync(path.dirname(path.join(ici, sortie)), { recursive: true });
  fs.writeFileSync(path.join(ici, sortie), resultat);
  if (sortie.endsWith('.js')) {
    // Contrôle de syntaxe (le moteur serveur est un module ES).
    const tmp = path.join(require('os').tmpdir(), 'jb-' + process.pid + (sortie.endsWith('engine.js') ? '.mjs' : '.js'));
    fs.writeFileSync(tmp, resultat);
    try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'inherit' }); } finally { fs.unlinkSync(tmp); }
  }
  console.log(`OK ${sortie}`);
}

// Bac à sable graphique autonome. Expose uniquement les lectures du moteur du salon.
const sourceQuai = fs.readFileSync(path.join(ici,'lib/engine.js'),'utf8');
const hookQuai = 'return {get:()=>s,apply,';
if (!sourceQuai.includes(hookQuai)) throw Error('Vérifier la liaison du prototype Quai 17');
fs.writeFileSync(path.join(ici,'public/quai/moteur.js'),sourceQuai.replace(hookQuai,
  'return {N,W,ARMURES,accessories,OBJETS,free,dist,gene,objetDuCamp,solid,man,cibleObjet,cheminLasso,peutDemonter,peutAbandonner,dirs,site,spawn,vehicles,vehicleCells,CASH,canStartWalk,canAttack,shotRange,ray,canWatch,watchCells,canWatchDirection,direction,at,unit,canPass,peutRecharger,carry,collectCash,legal:walkPaths,movementLeft,get:()=>s,apply,'));
