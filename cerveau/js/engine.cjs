// Moteur JavaScript du cerveau (entraînement, matchs contre Omega, vérification du Rust).
// Assemblé à chaque chargement : gabarit-moteur.cjs + les règles uniques du jeu (site/regles/regles.js).
// Ne pas écrire de règles ici : les changer dans site/regles/regles.js.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const REGLES = path.join(__dirname, '..', '..', 'site', 'regles', 'regles.js');
if (!fs.existsSync(REGLES)) throw new Error('Règles introuvables : ' + REGLES + '\nLe dossier cerveau doit rester dans le dépôt Jerry-Barry (à côté du dossier site).');
const gabarit = fs.readFileSync(path.join(__dirname, 'gabarit-moteur.cjs'), 'utf8');
if (gabarit.split('/*@@REGLES@@*/').length !== 2) throw new Error('gabarit-moteur.cjs : marqueur des règles absent ou en double');
const source = gabarit.replace('/*@@REGLES@@*/', () => fs.readFileSync(REGLES, 'utf8'));
const m = new Module(__filename, module);
m.filename = __filename;
m.paths = module.paths;
m._compile(source, __filename);
module.exports = m.exports;
