// Vérifie que le build Vercel reproduit exactement les fichiers de site/build-reference/.
// Usage : node outils/verifier-build.cjs   (depuis site/)
// Le build est lancé dans un dossier temporaire : les sources du dépôt ne sont pas modifiées.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execSync } = require('child_process');

const site = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-build-'));
const skip = new Set(['node_modules', 'build-reference', '.vercel']);
fs.cpSync(site, tmp, { recursive: true, filter: src => !skip.has(path.basename(src)) });

const { buildCommand } = JSON.parse(fs.readFileSync(path.join(site, 'vercel.json'), 'utf8'));
execSync(buildCommand, { cwd: tmp, stdio: ['ignore', 'ignore', 'inherit'] });

const pairs = [
  ['public/index.html', 'index.html'],
  ['public/omega-410-worker.js', 'omega-410-worker.js'],
  ['lib/engine.js', 'engine.js'],
];
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
let ok = true;
for (const [built, ref] of pairs) {
  const a = fs.readFileSync(path.join(tmp, built)), b = fs.readFileSync(path.join(site, 'build-reference', ref));
  const same = a.equals(b);
  ok &&= same;
  console.log(`${same ? 'IDENTIQUE' : 'DIFFÉRENT'}  ${built}  ${sha(a)}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
if (!ok) { console.error('Le build ne correspond plus à build-reference/.'); process.exit(1); }
console.log('Build conforme à build-reference/.');
