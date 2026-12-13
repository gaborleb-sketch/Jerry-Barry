// Compile le même Cerveau Rust que le programme local pour le navigateur.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const cerveau = path.resolve(__dirname, '../cerveau');
const output = path.join(__dirname, 'public');
const target = 'wasm32-unknown-unknown';
const build = path.join(cerveau, 'target');
execFileSync('cargo', ['build', '--locked', '--release', '--lib', '--target', target, '--target-dir', build], {
  cwd: cerveau, stdio: 'inherit'
});
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(path.join(build, target, 'release/cerveau.wasm'), path.join(output, 'cerveau.wasm'));
const source = fs.readFileSync(path.join(__dirname, 'gabarits/cerveau-worker.js'), 'utf8')
  .replace('/*@@CODEC@@*/', () => fs.readFileSync(path.join(cerveau, 'js/common.cjs'), 'utf8'))
  .replace('/*@@ADAPTATEUR@@*/', () => fs.readFileSync(path.join(cerveau, 'js/adaptateur.cjs'), 'utf8'));
fs.writeFileSync(path.join(output, 'cerveau-worker.js'), source);
