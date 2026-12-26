// Tests du mode « Compteur de tours » (moteur du serveur, lib/engine.js, construit depuis regles/regles.js).
//   node tests/compteur-tours.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const ici = path.dirname(fileURLToPath(import.meta.url));
const { game } = await import(pathToFileURL(path.join(ici, '../lib/engine.js')).href);

let ok = 0, ko = 0;
const T = (nom, c) => { c ? ok++ : ko++; console.log((c ? '  ok  ' : ' ECHEC ') + nom); };
const clone = x => JSON.parse(JSON.stringify(x));

// Partie en cours de jeu : seules les unités données sont vivantes. Round 1 : Jerry attaque, Barry joue en premier.
function partie(options, unites, reglages = {}) {
  const st = clone(game(null, options).get());
  for (const u of st.units) Object.assign(u, { hp: 0, x: -1, y: -1, inv: [], watch: null });
  for (const [id, x, y, o] of unites) Object.assign(st.units.find(u => u.id === id), { x, y, hp: 2, loaded: true }, o || {});
  Object.assign(st, { stage: 'play', ap: 2, turn: 'B', brief: false, walk: null }, reglages);
  return game(st);
}
// Petit plateau 15 × 15 : une rangée retirée tout autour, le reste ne bouge pas.
{
  const petit = game(null, { taille: 15 }).get(), grand = game(null, null).get();
  T('plateau 15 : état marqué, 17 par défaut sans marque', petit.bord === 1 && grand.bord === undefined);
  T('plateau 15 : mêmes murs, seules les caisses du bord disparaissent', petit.walls.join() === grand.walls.join() && grand.crates.filter(k => !petit.crates.includes(k)).join(' ') === '0,3 16,2 0,16');
  const chemins = o => partie(o, [['J1', 1, 7], ['B1', 15, 7]]).legalPaths('B1').map(p => p.at(-1));
  T('plateau 15 : on ne marche pas sur le bord retiré', chemins({ taille: 15 }).every(p => p.x <= 15) && chemins(null).some(p => p.x === 16));
}
// Cartes d'essai (dessin vérifié par cerveau/js/test-cartes.cjs) : le serveur des salons les joue aussi.
for (const [carte, bord, taille] of [['carrefour12', 2, 12], ['carrefour10', 3, 10], ['voies12', 2, 12], ['voies10', 3, 10], ['place13', 2, 13], ['place11', 3, 11], ['terrain1', 1, 15]]) {
  const st = game(null, { carte }).get(), dedans = p => [p.x, p.y].every(v => v >= bord && v < bord + taille);
  T(`${carte} : la partie retient sa carte et ses agents sont dessus`, st.carte === carte && st.units.every(u => u.x < 0 || dedans(u)));
  T(`${carte} : on ne sort pas du plateau`, partie({ carte }, [['J1', bord, 9], ['B1', bord + taille - 1, 9]]).legalPaths('B1').every(p => p.every(dedans)));
}
{
  const da = game(null, { carte: 'terrain1', drapeau: true, armure: true }).get(), sans = game(null, { carte: 'terrain1' }).get();
  T('drapeaux et armure (en test) : posés par le serveur', !!da.drapeaux?.J && !!da.drapeaux?.B && da.armureMilieu === 0 && da.brief === false);
  T('sans ces réglages : aucune trace dans la partie', !sans.test && !sans.drapeaux && !('armureMilieu' in sans) && sans.brief === true);
  T('réglage mal écrit : ignoré', !game(null, { drapeau: 'oui', armure: 1 }).get().test);
}
T('carte inconnue : le Hangar', game(null, { carte: 'toString' }).get().carte === undefined);
// Un vrai tour : deux déplacements d'une case (aucune action spéciale).
function tour(g) {
  const t = g.get().turn;
  for (let k = 0; k < 2 && g.get().stage === 'play' && g.get().turn === t; k++) {
    const s = g.get();
    const u = s.units.find(u => u.t === t && u.hp > 0 && g.legalPaths(u.id).length);
    const p = g.legalPaths(u.id)[0][0];
    g.apply(t, { op: 'move', id: u.id, x: p.x, y: p.y });
    if (g.get().walk) g.apply(t, { op: 'walkDone' });
  }
}
const base = [['J1', 8, 5], ['J2', 8, 3], ['B1', 8, 12], ['B2', 2, 10]];

// 1. Mode chrono : rien ne change
{
  const g = game();
  T('mode chrono par défaut : ni compteur ni mode dans l’état', g.get().mode === undefined && g.get().tours === undefined);
  const g2 = partie(undefined, base, { turn: 'J' });
  const c = g2.get().clock.attack;
  g2.advance(5);
  T('mode chrono : le chronomètre de l’attaque tourne (temps réel)', g2.get().clock.attack === c - 5);
}

// 2. Compteur avant la pose : baisse seulement à la fin du tour des attaquants
{
  const g = partie({ mode: 'tours' }, base);
  const s = () => g.get();
  T('départ à 40 tours, mode enregistré dans l’état', s().mode === 'tours' && s().tours === 40 && s().toursMax.avant === 40 && s().toursMax.apres === 40);
  tour(g); T('fin du tour des défenseurs : 40', s().tours === 40 && s().turn === 'J');
  tour(g); T('fin du tour des attaquants : 39', s().tours === 39 && s().turn === 'B');
  tour(g); T('fin du tour des défenseurs : 39', s().tours === 39);
  tour(g); T('fin du tour des attaquants : 38', s().tours === 38);
  const c = s().clock.attack;
  T('le temps réel ne compte pas (advance sans effet)', g.advance(500) === false && s().clock.attack === c && s().stage === 'play');
}

// 3. Expiration avant la pose : les défenseurs gagnent ; pas de double baisse
{
  const g = partie({ mode: 'tours', avant: 2, apres: 3 }, base);
  tour(g); tour(g); T('réglage personnalisé : 2 → 1 après un tour attaquant', g.get().tours === 1);
  tour(g); T('tour défenseur : toujours 1', g.get().tours === 1 && g.get().stage === 'play');
  tour(g);
  T('compteur à 0 sans pose : Barry (défense) gagne la manche', g.get().stage === 'roundEnd' && g.get().roundWinner === 'B' && g.get().tours === 0 && g.get().score.B === 1);
}

// 4. Pose pendant le dernier tour attaquant : acceptée, compteur remis à `apres` immédiatement, sans baisse
{
  const g = partie({ mode: 'tours', avant: 1, apres: 3 }, [['J1', 14, 4, { inv: ['Bombe'] }], ['J2', 8, 3], ['B1', 8, 12, { inv: ['Kit'] }], ['B2', 2, 10]], { turn: 'J' });
  g.apply('J', { op: 'plant', id: 'J1' });
  const s = g.get();
  T('pose au dernier tour : manche continue, compteur à 3 (après la pose), tour aux défenseurs', s.stage === 'play' && !!s.bomb && s.tours === 3 && s.turn === 'B');
  tour(g); T('après la pose, fin du tour des défenseurs : 2', g.get().tours === 2);
  tour(g); T('après la pose, fin du tour des attaquants : 2', g.get().tours === 2);
  tour(g); tour(g); T('défenseurs : 1', g.get().tours === 1 && g.get().stage === 'play');
  tour(g);
  T('compteur à 0, bombe active : elle explose, Jerry (attaque) gagne', g.get().stage === 'roundEnd' && g.get().roundWinner === 'J');
}

// 5. Désamorçage pendant le dernier tour défenseur : accepté
{
  const g = partie({ mode: 'tours', avant: 5, apres: 5 }, [['J1', 8, 5], ['B1', 14, 4, { inv: ['Kit'] }]], { bomb: { x: 14, y: 4 }, tours: 1 });
  g.apply('B', { op: 'defuse', id: 'B1' });
  T('désamorçage au dernier tour défenseur : Barry gagne', g.get().stage === 'roundEnd' && g.get().roundWinner === 'B');
}

// 6. Élimination avant / après la pose : prioritaire sur l'expiration
{
  const g = partie({ mode: 'tours', avant: 1 }, [['J1', 8, 5, { w: 'Pompe' }], ['J2', 8, 3], ['B1', 8, 7]], { turn: 'J' });
  g.apply('J', { op: 'attack', id: 'J1', x: 8, y: 7, k: 'shoot' });
  T('élimination de la défense au dernier tour attaquant : Jerry gagne (élimination)', g.get().roundWinner === 'J');
  const g2 = partie({ mode: 'tours', apres: 1 }, [['J1', 8, 7], ['B1', 8, 5, { w: 'Pompe', inv: ['Kit'] }]], { bomb: { x: 14, y: 4 }, tours: 1 });
  g2.apply('B', { op: 'attack', id: 'B1', x: 8, y: 7, k: 'shoot' });
  T('après la pose, attaque éliminée : la manche continue (il faut désamorcer)', g2.get().stage === 'play' && g2.get().tours === 1);
}

// 7. Nouvelle manche (changement de camp) et nouveau match : compteur remis, mode conservé
{
  const g = partie({ mode: 'tours', avant: 2, apres: 7 }, base);
  tour(g); tour(g); tour(g); tour(g);
  T('manche 1 terminée par le compteur', g.get().stage === 'roundEnd');
  g.resetRound();
  const s = g.get();
  T('manche 2 : compteur remis à 2, mode conservé, Barry attaque', s.round === 2 && s.mode === 'tours' && s.tours === 2 && s.attack === 'B' && s.stage === 'shop');
  const st = clone(s);
  Object.assign(st, { stage: 'matchEnd', winner: 'J' });
  const g3 = game(st); g3.resetRound();
  T('nouveau match : mode et réglages conservés (salon en ligne)', g3.get().round === 1 && g3.get().mode === 'tours' && g3.get().toursMax.apres === 7 && g3.get().tours === 2);
}

// 8. Après un changement de camp, la pression suit les rôles
{
  const g = partie({ mode: 'tours', avant: 3 }, base, { round: 2, attack: 'B', turn: 'J' });
  tour(g); T('manche 2 (Barry attaque) : fin du tour de Jerry (défense) : 3', g.get().tours === 3);
  tour(g); T('fin du tour de Barry (attaque) : 2', g.get().tours === 2);
}

// 9. Les actions, réactions et tirs de surveillance ne font pas baisser le compteur
{
  const g = partie({ mode: 'tours' }, [['J1', 8, 3, { w: 'Double' }], ['J2', 2, 3], ['B1', 8, 9]], { turn: 'J' });
  g.apply('J', { op: 'watch', id: 'J1', d: 4 });
  T('surveillance posée (1 action) : toujours 40', g.get().tours === 40 && g.get().turn === 'J');
  g.apply('J', { op: 'move', id: 'J2', x: 3, y: 3 }); g.apply('J', { op: 'walkDone' });
  T('fin du tour attaquant : 39', g.get().tours === 39 && g.get().turn === 'B');
  g.apply('B', { op: 'move', id: 'B1', x: 8, y: 8 });
  T('tir de surveillance pendant le tour défenseur : toujours 39', g.get().tours === 39);
}

// 10. Réglages invalides : valeurs par défaut
{
  const g = game(null, { mode: 'tours', avant: 'abc', apres: 500 });
  T('réglages invalides remplacés par 40 / 40', g.get().toursMax.avant === 40 && g.get().toursMax.apres === 40);
}

console.log(`\n${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
