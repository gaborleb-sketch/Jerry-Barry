// Pose des objets avant la manche, à tour de rôle (en test, site/regles/regles.js) : règles, sur toutes les cartes.
//   node tests/placement.mjs
import { game } from '../lib/engine.js';
let ok = 0, ko = 0;
const T = (n, v, d = '') => { v ? ok++ : ko++; console.log(v ? '  ok ' : 'ÉCHEC', n, v ? '' : d); };
const non = f => { try { f(); return false; } catch { return true; } };
const partie = (carte, J, B) => {
  const g = game(null, carte ? { carte } : null), s = g.get();
  s.money.J = s.money.B = 2000;
  for (const [id, k] of J) g.apply('J', { op: 'buy', id, k });
  g.apply('J', { op: 'shopDone' });
  for (const [id, k] of B) g.apply('B', { op: 'buy', id, k });
  g.apply('B', { op: 'shopDone' });
  return g;
};
// toutes les cases acceptées, essayées sur des copies de la partie
const libres = (g, t, k) => {
  const l = [], etat = JSON.stringify(g.get());
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) if (!non(() => game(JSON.parse(etat)).apply(t, { op: 'poser', k, x, y }))) l.push([x, y]);
  return l;
};
const poser = (g, t, k, i = 0) => { const l = libres(g, t, k), [x, y] = l[(l.length >> 1) + i]; g.apply(t, { op: 'poser', k, x, y }); return [x, y]; };
const tour = g => g.get().stage + ' ' + g.get().shopTeam;

for (const carte of [undefined, 'terrain1', 'place13', 'place11', 'carrefour12', 'carrefour10', 'voies12', 'voies10', 'butte1']) {
  const nom = carte || 'Hangar', g = partie(carte, [['J2', 'Mine'], ['J2', 'Caisse'], ['J3', 'Barbelés']], [['B2', 'Mine']]);
  T(nom + ' : l’attaque pose en premier', tour(g) === 'pose J', tour(g));
  const J = libres(g, 'J', 'Mine'), C = libres(g, 'J', 'Caisse');
  T(nom + ' : assez de place', J.length >= 20 && C.length >= 15, J.length + ' ' + C.length);
  T(nom + ' : l’autre camp attend son tour', non(() => g.apply('B', { op: 'poser', k: 'Mine', x: 8, y: 3 })) && non(() => g.apply('B', { op: 'garder' })));
  const [x, y] = poser(g, 'J', 'Mine'), s = g.get();
  T(nom + ' : mine posée, armée, sortie du sac', s.pieges.length === 1 && s.pieges[0].arme && !s.units.find(u => u.id === 'J2').inv.includes('Mine'));
  T(nom + ' : au tour de Barry, qui la voit', tour(g) === 'pose B' && s.pose.derniere.x === x && s.pose.derniere.y === y);
  const B = libres(g, 'B', 'Mine');
  T(nom + ' : assez de place aussi pour Barry', B.length >= 20, B.length);
  if (carte === 'terrain1' || carte === 'butte1') {
    // plateau de 15 lignes, de 1 à 15 : partout sauf les 5 premières de l'adversaire
    T(nom + ' : Jerry pose de la ligne 6 à la 15', Math.min(...J.map(c => c[1])) === 6 && Math.max(...J.map(c => c[1])) === 15);
    T(nom + ' : Barry pose de la ligne 1 à la 10', Math.min(...B.map(c => c[1])) === 1 && Math.max(...B.map(c => c[1])) === 10);
  }
  poser(g, 'B', 'Mine');
  T(nom + ' : retour à Jerry', tour(g) === 'pose J');
  T(nom + ' : une case occupée est refusée', non(() => g.apply('J', { op: 'poser', k: 'Barbelés', x, y })));
  poser(g, 'J', 'Caisse');
  T(nom + ' : Barry n’a plus rien, Jerry continue', tour(g) === 'pose J');
  g.apply('J', { op: 'garder' });
  T(nom + ' : garder le reste finit la pose', tour(g) === 'deploy J' && !('pose' in g.get()) && g.get().units.find(u => u.id === 'J3').inv.includes('Barbelés'));
  g.apply('J', { op: 'deployDone' });
  g.apply('B', { op: 'deployDone' });
  T(nom + ' : la manche commence avec tout en place', g.get().stage === 'play' && g.get().pieges.length === 2 && g.get().posees.length === 1);
  T(nom + ' : plus de pose gratuite ensuite', non(() => g.apply('J', { op: 'poser', k: 'Barbelés', x: 8, y: 11 })));
}
T('personne n’a rien à poser : étape sautée', tour(partie('terrain1', [], [])) === 'deploy J');
T('seule la défense a un objet : elle pose', tour(partie('terrain1', [], [['B1', 'Caisse']])) === 'pose B');
{
  const g = partie('terrain1', [['J2', 'Mine']], [['B2', 'Mine'], ['B3', 'Mine']]);
  g.apply('J', { op: 'garder' });
  T('Jerry garde tout, Barry pose encore', tour(g) === 'pose B');
  poser(g, 'B', 'Mine');
  T('Barry finit seul', tour(g) === 'pose B');
  poser(g, 'B', 'Mine');
  T('puis les agents se placent', tour(g) === 'deploy J' && g.get().pieges.length === 2);
}
{
  // des caisses devant un départ : la dernière, qui l'enfermerait, est refusée
  const g = game(null, { carte: 'terrain1' });
  for (let i = 1; i <= 5; i++) g.get().units.find(u => u.id === 'J' + i).inv = ['Caisse', 'Caisse'];
  g.apply('J', { op: 'shopDone' });
  g.apply('B', { op: 'shopDone' });
  let mises = 0, refus = 0;
  for (const [x, y] of [[4, 14], [4, 15]]) non(() => g.apply('J', { op: 'poser', k: 'Caisse', x, y })) ? refus++ : mises++;
  T('caisses : la dernière qui enferme un départ est refusée', mises === 1 && refus === 1, mises + ' ' + refus);
}
console.log(`\n${ok} ok, ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
