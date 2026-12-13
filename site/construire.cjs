// Construit le site à partir de la source unique des règles.
//   regles/regles.js  +  gabarits/*  ->  public/index.html, public/omega-410-worker.js, lib/engine.js
// Lancé par Vercel (vercel.json) et en local : node construire.cjs
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const ici = __dirname, MARQUEUR = '/*@@REGLES@@*/';

// Insère les règles dans un gabarit (texte). Utilisé aussi par cerveau/js/jouer.cjs.
const WEB_CERVEAU = '/*@@CERVEAU_WEB@@*/';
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

for (const [gabarit, sortie] of sorties) {
  let resultat = assembler(fs.readFileSync(path.join(ici, gabarit), 'utf8'), gabarit);
  if (sortie.endsWith('/index.html')) {
    resultat = resultat.replace(WEB_CERVEAU, () => fs.readFileSync(path.join(ici, 'gabarits/cerveau-web.js'), 'utf8'));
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
