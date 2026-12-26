// Salon en ligne en mode « Compteur de tours » : création, synchronisation, temps réel sans effet, reconnexion.
//   node --import ./tests/faux/chargeur.mjs tests/salon-tours.mjs
import { roomCall } from '../lib/bridge.js';
let ok = 0, ko = 0;
const T = (nom, c) => { c ? ok++ : ko++; console.log((c ? '  ok  ' : ' ECHEC ') + nom); };
const call = async b => { const r = await roomCall(b); if (r.status !== 200) throw new Error(r.status + ' ' + JSON.stringify(r.data)); return r.data; };

// Mode chrono par défaut (ancien client sans options)
const c0 = await call({ op: 'create' });
T('salon sans option : mode chrono (inchangé)', c0.state.mode === undefined && c0.state.clock.attack === 600);
const c1 = await call({ op: 'create', options: { mode: 'chrono', rythme: 'rapide', realiste: true } });
T('salon chrono rapide en tir réaliste : 3 min, mode réaliste', c1.state.clock.attack === 180 && c1.state.clock.defuse === 180 && c1.state.realiste === true);
const c2 = await call({ op: 'create', options: { mode: 'tours', rythme: 'moyen' } });
T('salon compteur moyen : 30 tours', c2.state.tours === 30 && c2.state.toursMax.apres === 30 && !c2.state.realiste);

// Terrain dessiné par un joueur : le salon le garde ; un terrain injouable est remplacé par le Hangar
const plan = { nom: 'Essai', taille: 12, murs: [[4, 4, 8, 4]], caisses: ['5,5'], vehicules: [], A: [9, 1, 2, 2], B: [1, 1, 2, 2], attaque: [[1, 10, 3, 2], [8, 10, 3, 2]], defense: [[3, 0, 3, 2], [6, 0, 3, 2]], mallette: [6, 5] };
const c3 = await call({ op: 'create', options: { mode: 'chrono', carte: JSON.stringify(plan) } }), c4 = await call({ op: 'create', options: { mode: 'chrono', carte: JSON.stringify({ ...plan, caisses: ['9,1'] }) } });
T('salon sur un terrain dessiné', c3.state.carte === JSON.stringify(plan) && c3.state.crates.join() === '7,7');
T('salon : terrain injouable refusé', !c4.state.carte);
const j = await call({ op: 'create', options: { mode: 'tours', avant: 3, apres: 4 } });
const b = await call({ op: 'join', code: j.code });
T('salon créé en mode compteur (3 / 4)', j.state.mode === 'tours' && j.state.tours === 3 && b.state.toursMax.apres === 4);
let v = (await call({ op: 'poll', code: j.code, token: j.token })).version;
const act = async (who, action) => { const r = await call({ op: 'act', code: j.code, token: who.token, version: v, since: v, action }); if (r.conflict) throw new Error('conflit'); v = r.version; return r; };
let r = await act(j, { op: 'shopDone' });
r = await act(b, { op: 'shopDone' });
r = await act(j, { op: 'deployDone' });
r = await act(b, { op: 'deployDone' });
T('phase de jeu atteinte, Barry (défense) commence', r.state.stage === 'play' && r.state.turn === 'B');
const seat = t => (t === 'J' ? j : b);
async function tour() {
  const t = r.state.turn;
  for (let k = 0; k < 2 && r.state.turn === t && r.state.stage === 'play'; k++) {
    const u = r.state.units.find(u => u.t === t && u.hp > 0 && !u.dog && !r.state.walk);
    // case voisine libre : on essaie les 4 directions
    let fait = false;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      try { r = await act(seat(t), { op: 'move', id: u.id, x: u.x + dx, y: u.y + dy }); fait = true; break; } catch (e) {}
    }
    if (!fait) throw new Error('aucun déplacement pour ' + u.id);
    if (r.state.walk) r = await act(seat(t), { op: 'walkDone' });
  }
}
await tour(); T('fin du tour de Barry (défense) : 3', r.state.tours === 3 && r.state.turn === 'J');
await tour(); T('fin du tour de Jerry (attaque) : 2', r.state.tours === 2);
// Temps réel : on vieillit l'horloge du salon de 10 minutes, rien ne doit bouger
const { _db } = await import('./faux/blob.mjs');
for (const [k, e] of _db) if (k.includes(j.code)) { const room = JSON.parse(e.body); room.clockAt -= 600000; e.body = JSON.stringify(room); }
let p = await call({ op: 'poll', code: j.code, token: b.token });
T('10 minutes de temps réel plus tard : toujours 2, manche en cours', p.state.tours === 2 && p.state.stage === 'play');
// Reconnexion : un poll avec le jeton renvoie le même état
const re = await call({ op: 'poll', code: j.code, token: j.token });
T('reconnexion de Jerry : même compteur et même version', re.state.tours === 2 && re.version === v);
await tour(); await tour(); T('après 2 tours de plus : 1', r.state.tours === 1);
await tour(); await tour();
T('compteur épuisé : Barry (défense) gagne la manche', r.state.stage === 'roundEnd' && r.state.roundWinner === 'B');
r = await act(j, { op: 'next' }); r = await act(b, { op: 'next' });
T('manche 2 : compteur remis à 3, mode conservé, Barry attaque', r.state.round === 2 && r.state.mode === 'tours' && r.state.tours === 3 && r.state.attack === 'B');
// Objets posés pendant le placement : l'autre joueur ne les reçoit qu'au début de la manche
{
  const a = await call({ op: 'create', options: { mode: 'chrono', carte: 'terrain1' } }), z = await call({ op: 'join', code: a.code });
  let n = (await call({ op: 'poll', code: a.code, token: a.token })).version;
  const joue = async (qui, action) => { const x = await call({ op: 'act', code: a.code, token: qui.token, version: n, since: n, action }); n = x.version; return x; };
  const voir = async qui => (await call({ op: 'poll', code: a.code, token: qui.token })).state;
  await joue(a, { op: 'buy', id: 'J2', k: 'Mine' });
  await joue(a, { op: 'buy', id: 'J3', k: 'Caisse' });
  await joue(a, { op: 'shopDone' });
  await joue(z, { op: 'shopDone' });
  await joue(a, { op: 'poseDepart', id: 'J2', k: 'Mine', x: 8, y: 11 });
  await joue(a, { op: 'poseDepart', id: 'J3', k: 'Caisse', x: 7, y: 11 });
  const moi = await voir(a), lui = await voir(z);
  T('placement : je vois ma mine et ma caisse', moi.pieges.length === 1 && moi.crates.includes('7,11') && moi.posesDepart.length === 2);
  T('placement : l’autre joueur ne reçoit rien', !lui.pieges.length && !lui.crates.includes('7,11') && !lui.posees.length && !JSON.stringify(lui).includes('posesDepart'));
  await joue(a, { op: 'deployDone' });
  T('placement de l’autre : toujours rien', !(await voir(z)).pieges.length);
  await joue(z, { op: 'deployDone' });
  const fin = await voir(z);
  T('début de manche : tout est visible', fin.stage === 'play' && fin.pieges.length === 1 && fin.crates.includes('7,11') && !fin.posesDepart);
}
console.log(`\n${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
