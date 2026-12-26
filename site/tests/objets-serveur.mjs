// Objets (série 1) côté serveur des salons : achat et actions validées par lib/engine.js.
//   node tests/objets-serveur.mjs
import { game } from '../lib/engine.js';
let ok = 0, ko = 0;
const T = (nom, c) => { c ? ok++ : ko++; console.log((c ? '  ok  ' : ' ECHEC ') + nom); };
const refuse = f => { try { f(); return false } catch (e) { return true } };

const g = game();
const s = () => g.get();
const u = id => s().units.find(v => v.id === id);

// Achats : chaque objet de la série est accepté en boutique
g.apply('J', { op: 'buy', id: 'J2', k: 'Lasso' });
g.apply('J', { op: 'buy', id: 'J2', k: 'Mine' });
T('achat de deux objets', u('J2').inv.includes('Lasso') && u('J2').inv.includes('Mine'));
T('objet inconnu refusé', refuse(() => g.apply('J', { op: 'buy', id: 'J3', k: 'Bazooka' })));
g.apply('J', { op: 'shopDone' }); g.apply('B', { op: 'shopDone' });
g.apply('J', { op: 'garder' }); // la mine reste dans le sac : elle est posée plus bas, pendant la manche
g.apply('J', { op: 'deployDone' }); g.apply('B', { op: 'deployDone' });

// Mise en scène au milieu de la carte, tour de Jerry
const st = s();
const place = (id, x, y, inv) => Object.assign(u(id), { x, y, hp: 2, armor: 0, watch: null, inv: inv ?? u(id).inv });
st.turn = 'J'; st.ap = 2; st.walk = null;
st.units.forEach((v, i) => place(v.id, 1 + i, 15));
place('J1', 5, 7, ['Lasso', 'Mine']);
place('J2', 3, 8, ['Dopant', 'Taser']);
place('B1', 5, 6, []);
place('B2', 4, 8, []);

g.apply('J', { op: 'item', id: 'J1', k: 'Mine', x: 6, y: 6 });
T('mine posée par le serveur', st.pieges.length === 1 && st.ap === 1);
st.pieges[0].arme = true;
T('lasso sans trajet refusé', refuse(() => g.apply('J', { op: 'item', id: 'J1', k: 'Lasso', x: 5, y: 6 })));
T('lasso au trajet trop long refusé', refuse(() => g.apply('J', { op: 'item', id: 'J1', k: 'Lasso', x: 5, y: 6, chemin: [{ x: 6, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }] })));
g.apply('J', { op: 'item', id: 'J1', k: 'Lasso', x: 5, y: 6, chemin: [{ x: 6, y: 6 }] });
T('lasso sur la mine armée : B1 éliminé, mine partie', u('B1').hp === 0 && st.pieges.length === 0);
T('le tour passe à Barry', st.turn === 'B');

st.turn = 'J'; st.ap = 2;
g.apply('J', { op: 'item', id: 'J2', k: 'Taser', x: 4, y: 8 });
T('taser sur B2', u('B2').tase > 0);
g.apply('J', { op: 'item', id: 'J2', k: 'Dopant', x: 3, y: 8 });
T('dopant : 3 PV', u('J2').hp === 3 && st.turn === 'B');
T('B2 tasé ne peut pas tirer', refuse(() => g.apply('B', { op: 'attack', id: 'B2', x: 3, y: 8, k: 'shoot' })));
st.turn = 'J'; st.ap = 2;
T('dopé : tir refusé', refuse(() => g.apply('J', { op: 'attack', id: 'J2', x: 4, y: 8, k: 'shoot' })));
g.apply('J', { op: 'attack', id: 'J2', x: 4, y: 8, k: 'poing' });
T('coup de poing : 2 dégâts', u('B2').hp === 0);
T('démontage sans caisse posée refusé', refuse(() => g.apply('J', { op: 'demonter', id: 'J1', x: 5, y: 9 })));

st.turn = 'J'; st.ap = 2;
place('J1', 5, 7, ['Jetpack']);
for (const x of [6, 5]) {
  g.apply('J', { op: 'item', id: 'J1', k: 'Jetpack', x, y: 7 });
  T('vol vers ' + x + ' sans consommation', u('J1').x === x && u('J1').inv.join() === 'Jetpack');
  T('une action par vol', x === 6 ? st.turn === 'J' && st.ap === 1 : st.turn === 'B');
}
// Se rendre (15 décembre) : seulement à son tour ; l'adversaire gagne la manche, les survivants gardent leur équipement
{
  const h = game();
  h.apply('J', { op: 'buy', id: 'J2', k: 'Lasso' });
  h.apply('J', { op: 'shopDone' }); h.apply('B', { op: 'shopDone' });
  h.apply('J', { op: 'deployDone' }); h.apply('B', { op: 'deployDone' });
  const qui = h.get().turn, autre = qui === 'J' ? 'B' : 'J';
  T('abandon refusé hors de son tour', refuse(() => h.apply(autre, { op: 'surrender' })));
  h.apply(qui, { op: 'surrender' });
  const z = h.get();
  T('abandon : l’adversaire gagne la manche', z.score[autre] === 1 && z.score[qui] === 0);
  T('abandon : J2 garde son lasso pour la manche suivante', z.units.find(v => v.id === 'J2').inv.includes('Lasso'));
}
console.log(`\n${ok} ok, ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
