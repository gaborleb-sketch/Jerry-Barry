// Compile le Cerveau Rust pour le navigateur (WebAssembly) : public/cerveau.wasm et public/cerveau-worker.js.
// Mêmes sources que le programme du PC (cerveau/src) ; lancé par construire-vercel.sh, ou à la main : node construire-cerveau.cjs
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const cerveau = path.resolve(__dirname, '../cerveau'), sortie = path.join(__dirname, 'public');
const cible = 'wasm32-unknown-unknown', dossier = path.join(cerveau, 'target');
execFileSync('cargo', ['build', '--locked', '--release', '--lib', '--target', cible, '--target-dir', dossier], { cwd: cerveau, stdio: 'inherit' });
fs.mkdirSync(sortie, { recursive: true });
fs.copyFileSync(path.join(dossier, cible, 'release/cerveau_web.wasm'), path.join(sortie, 'cerveau.wasm'));
fs.copyFileSync(path.join(__dirname, 'gabarits/cerveau-worker.js'), path.join(sortie, 'cerveau-worker.js'));
console.log('OK public/cerveau.wasm, public/cerveau-worker.js');
