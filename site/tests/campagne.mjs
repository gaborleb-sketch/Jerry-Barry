// Mode campagne « Guerre secrète » : moteur de missions, données de campagne, sauvegardes et IA.
//   node tests/campagne.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => readFileSync(path.join(site, f), 'utf8');
const source = `'use strict';${lire('regles/regles.js')}
function noteCause(){}function onKill(){}function onToss(){}function onObjet(){}function render(){}schedule=()=>{};
${lire('campagne/missions.js')}${lire('campagne/campagne.js')}${lire('campagne/ia.js')}
return {Missions,Campagne,IaCampagne,W,get s(){return s},set s(v){s=v},lancerMission,nextDeploy,endTurn,abandon,live,humans,unit,solid,move,spend,fresh,
 actionCell,routeDistances,key,mobility,statsArme,spawn,inside,enemy,kill,check,tourIA,select:id=>{selected=id},
 avec(etat,f){const garde=[s,selected,mode,fx];s=structuredClone(etat);try{return f()}finally{[s,selected,mode,fx]=garde}}}`;
const charger = () => new Function(source)();
let ok = 0, ko = 0;
const test = (nom, f) => {
  try { f(); ok++; console.log('  ok  ' + nom); } catch (e) { ko++; console.log('  ÉCHEC  ' + nom + '\n      ' + (e.stack || e)); }
};
const stockage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) }; };
const escouade = n => Array.from({ length: n }, (_, i) => ({ agent: 'a' + (i + 1), w: 'Pistolet' }));
// joue une mission entière, IA contre IA, en contrôlant l'état à chaque action
function simuler(E, niveaux, max = 1200) {
  const trace = [];
  let actions = 0, pire = 0;
  while (E.s.stage === 'play') {
    assert.ok(actions++ < max, 'la mission ne finit pas');
    const t = E.s.turn, avant = JSON.stringify(E.s), t0 = performance.now();
    const a = E.IaCampagne.choisir(t === E.s.mission.camp ? niveaux[0] : niveaux[1], E.avec);
    pire = Math.max(pire, performance.now() - t0);
    assert.equal(JSON.stringify(E.s), avant, 'réfléchir ne doit rien changer');
    trace.push(JSON.stringify(a));
    E.IaCampagne.jouer(a, (u, p) => { E.move(u, p); E.spend(); });
    const cases = new Set();
    for (const u of E.s.units.filter(u => u.hp > 0)) {
      assert.ok(E.inside(u.x, u.y) && !E.solid(u.x, u.y), u.id + ' hors de la carte ou dans un obstacle');
      assert.ok(!cases.has(E.key(u.x, u.y)), 'deux unités sur la même case');
      cases.add(E.key(u.x, u.y));
    }
    assert.ok(E.s.ap >= 0 && E.s.ap <= 2);
    assert.ok(E.humans(E.s.mission.ia).filter(u => u.hp > 0).length <= 15, 'plus de 15 ennemis');
  }
  return { trace: trace.join('\n'), actions, pire, tour: E.s.mission.tour, victoire: E.s.mission.resultat.victoire };
}

console.log('Cartes et missions');
{
  const E = charger();
  for (const id of Object.keys(E.Missions.FORMATS))
    test(`${id} : carte valide, zones assez grandes et reliées`, () => {
      E.lancerMission(E.Missions.construire(id), { escouade: escouade(5) });
      const { w, h } = E.s.mission.carte;
      for (const k of E.s.crates) { const [x, y] = k.split(',').map(Number); assert.ok(x >= 0 && y >= 0 && x < w && y < h, k); }
      const d = E.routeDistances([E.unit('J1')]);
      for (const u of E.s.units) assert.ok(d.has(E.key(u.x, u.y)), u.id + ' inaccessible');
      for (const u of E.humans('J')) assert.ok(E.spawn(true, u.x, u.y));
      for (const u of E.humans('B')) assert.ok(E.spawn(false, u.x, u.y));
    });
  test('les cartes ont des dimensions différentes', () =>
    assert.deepEqual(Object.values(E.Missions.CARTES).map(c => [c.w, c.h]), [[14, 11], [22, 16]]));
  test('grande carte : les agents se répartissent sur les deux zones', () => {
    E.lancerMission(E.Missions.construire('demo10'), { escouade: escouade(4) });
    assert.equal(E.humans('J').filter(u => u.y < 8).length, 2);
  });
  test('placement libre dans les zones, refusé en dehors', () => {
    E.lancerMission(E.Missions.construire('demo3'), { escouade: escouade(1) });
    const u = E.unit('J1');
    E.select('J1'); E.actionCell(1, 3); assert.deepEqual([u.x, u.y], [1, 3]);
    E.actionCell(4, 5); assert.deepEqual([u.x, u.y], [1, 3]);
  });
  test('effectifs refusés : 0 ou 6 agents, 16 ennemis, condition inconnue', () => {
    const m = E.Missions.construire('demo3');
    for (const n of [0, 6]) assert.throws(() => E.lancerMission(m, { escouade: escouade(n) }));
    assert.throws(() => E.lancerMission({ ...m, ennemis: Array(16).fill({}) }, { escouade: escouade(1) }));
    assert.throws(() => E.lancerMission({ ...m, victoire: [{ type: 'x' }] }, { escouade: escouade(1) }));
  });
}

console.log('Moteur de mission');
{
  const E = charger();
  const demarrer = (mission, n = 3, camp = 'J') => {
    E.lancerMission(mission, { escouade: escouade(n), camp });
    E.nextDeploy();
    assert.equal(E.s.stage, 'play');
  };
  const attendre = n => { for (let i = 0; i < n * 2; i++) E.endTurn(); };
  test('Barry : le joueur commence et Jerry est joué par l’IA', () => {
    demarrer(E.Missions.construire('demo3'), 3, 'B');
    assert.equal(E.s.turn, 'B');
    assert.ok(E.tourIA('J') && !E.tourIA('B'));
  });
  test('éliminer tous les ennemis = victoire, sans manche ni argent d’escarmouche', () => {
    demarrer(E.Missions.construire('demo3'));
    for (const u of E.humans('B')) E.kill(u, E.unit('J1'));
    E.check();
    assert.equal(E.s.stage, 'missionEnd');
    assert.ok(E.s.mission.resultat.victoire);
    assert.deepEqual([E.s.score, E.s.money], [{ J: 0, B: 0 }, { J: 0, B: 0 }]);
  });
  test('escouade éliminée = défaite ; abandon = défaite', () => {
    demarrer(E.Missions.construire('demo3'));
    for (const u of E.humans('J')) E.kill(u, E.unit('B1'));
    E.check();
    assert.equal(E.s.mission.resultat.victoire, false);
    demarrer(E.Missions.construire('demo3'));
    assert.ok(E.abandon('J'));
    assert.equal(E.s.mission.resultat.victoire, false);
  });
  test('renforts : arrivent au tour prévu, dans leur zone', () => {
    demarrer(E.Missions.construire('renforts'));
    attendre(2); assert.equal(E.live('B').length, 4);
    attendre(1); assert.equal(E.s.mission.tour, 4); assert.equal(E.live('B').length, 7);
    for (const id of ['B5', 'B6', 'B7']) { const u = E.unit(id); assert.ok(u.x >= 12 && u.y <= 2); }
  });
  test('renforts : pas de victoire avant eux ; terrain vide = vague suivante tout de suite', () => {
    demarrer(E.Missions.construire('renforts'));
    for (const u of E.humans('B')) E.kill(u, E.unit('J1'));
    E.check(); assert.equal(E.s.stage, 'play');
    attendre(1); assert.equal(E.s.mission.tour, 2); assert.equal(E.live('B').length, 3);
  });
  test('renforts : jamais plus de 15 ennemis, le surplus attend', () => {
    const m = E.Missions.construire('demo15');
    m.renforts = [{ tour: 2, unites: [{}, {}] }];
    demarrer(m); E.kill(E.unit('B1'), null);
    attendre(1); assert.equal(E.live('B').length, 15); assert.equal(E.s.mission.renforts[0].unites.length, 1);
    E.kill(E.unit('B2'), null);
    attendre(1); assert.equal(E.live('B').length, 15); assert.equal(E.s.mission.renforts.length, 0);
  });
  test('conditions configurables : tenir 3 tours, ou perdre au temps', () => {
    const m = E.Missions.construire('demo3');
    demarrer({ ...m, victoire: [{ type: 'tenir', tours: 3 }] });
    attendre(2); assert.equal(E.s.stage, 'play');
    attendre(1); assert.ok(E.s.mission.resultat.victoire);
    demarrer({ ...m, defaite: [...m.defaite, { type: 'temps écoulé', tours: 2 }] });
    attendre(2); assert.equal(E.s.mission.resultat.victoire, false);
  });
  test('caractéristiques modifiables par unité (futurs implants), sans toucher aux autres', () => {
    E.lancerMission(E.Missions.construire('demo3'), { escouade: [{ w: 'Pistolet', mods: { m: 2, r: 1, pv: 1 } }, { w: 'Pistolet' }] });
    const [a, b] = E.humans('J');
    assert.deepEqual([E.mobility(a), E.statsArme(a).r, a.hp], [5, 4, 3]);
    assert.deepEqual([E.mobility(b), E.statsArme(b).r, b.hp], [3, 3, 2]);
  });
  test('retour en escarmouche : plateau 17 × 17, rien ne reste de la mission', () => {
    demarrer(E.Missions.construire('demo15'));
    E.fresh(false);
    assert.ok(E.inside(16, 16) && !E.inside(17, 0));
    assert.equal(E.s.mission, undefined);
    assert.equal(E.s.units.length, 10);
  });
}

console.log('Campagne et quartier général');
{
  const E = charger(), C = E.Campagne;
  test('départ : 3 agents au pistolet, 1 000 €, identifiants uniques', () => {
    for (const faction of ['J', 'B']) {
      const c = C.creer({ faction, difficulte: 'difficile', ironman: true });
      assert.equal(c.budget, 1000);
      assert.ok(c.agents.every(a => a.w === 'Pistolet' && !a.armor && !a.inv.length));
      assert.equal(new Set(c.agents.map(a => a.id)).size, 3);
      assert.deepEqual([c.faction, c.difficulte, c.parametres.ironman, c.etape], [faction, 'difficile', true, 'mission1']);
    }
    assert.throws(() => C.creer({ faction: 'X' }));
  });
  test('armurerie : prix du jeu, ancien matériel au stock, refus', () => {
    const c = C.creer({ sansTutoriel: true });
    assert.ok(C.acheter(c, 'Assaut', 'a1')); assert.equal(c.budget, 1000 - E.W.Assaut.p); assert.equal(C.agent(c, 'a1').w, 'Assaut');
    assert.ok(C.acheter(c, 'Pompe', 'a1')); assert.deepEqual(c.stock, ['Assaut']);
    assert.ok(C.equiper(c, 'a2', 0)); assert.equal(C.agent(c, 'a2').w, 'Assaut'); assert.equal(c.stock.length, 0);
    assert.ok(C.acheter(c, 'Lourde', 'a3')); assert.equal(c.budget, 100);
    for (const k of ['AWP', 'Nonos', 'Kit']) assert.ok(!C.acheter(c, k, 'a1'));
    assert.ok(C.ranger(c, 'a3', 'armure')); assert.deepEqual(c.stock, ['Lourde']); assert.ok(!C.ranger(c, 'a3', 'arme'));
  });
  test('troisième accessoire : part au stock', () => {
    const c = C.creer({ sansTutoriel: true });
    for (let i = 0; i < 3; i++) assert.ok(C.acheter(c, 'Explosive', 'a1'));
    assert.equal(C.agent(c, 'a1').inv.length, 2);
    assert.equal(c.stock.length, 1);
  });
  test('recrutement : fermé pendant l’introduction, 5 en escouade, limite configurable', () => {
    const c = C.creer();
    assert.equal(C.recruter(c), null);
    c.etape = 'libre'; c.budget = 5000;
    for (let i = 0; i < 4; i++) assert.ok(C.recruter(c));
    assert.equal(c.agents.length, 7); assert.equal(c.escouade.length, 5);
    assert.ok(!C.basculerEscouade(c, 'a7'));
    assert.ok(C.basculerEscouade(c, 'a1') && C.basculerEscouade(c, 'a7'));
    c.agentsMax = 7; assert.equal(C.recruter(c), null);
  });
  test('parcours : mission 1 → armurerie → mission 2 → campagne libre ; une défaite fait recommencer', () => {
    const c = C.creer();
    const finir = gagne => {
      E.nextDeploy();
      if (!gagne) E.abandon(c.faction);
      else { for (const u of E.humans(E.enemy(c.faction))) E.kill(u, null); E.check(); }
      return C.conclure(c, E.s);
    };
    assert.ok(!C.armurerieOuverte(c)); assert.deepEqual(C.missionsOuvertes(c), ['demo3']);
    assert.ok(!C.partir(c, 'demo15')); assert.ok(C.partir(c, 'demo3')); assert.ok(!C.partir(c, 'demo3'));
    assert.equal(finir(false).gain, 0); assert.equal(c.etape, 'mission1');
    C.partir(c, 'demo3'); finir(true);
    assert.equal(c.budget, 1300); assert.ok(C.armurerieOuverte(c) && !C.recrutementOuvert(c));
    C.partir(c, 'demo5'); finir(true);
    assert.equal(c.etape, 'libre'); assert.ok(C.recrutementOuvert(c));
    assert.equal(C.missionsOuvertes(c).length, 5); assert.equal(C.conclure(c), null);
  });
  test('après la mission : survivants gardent leur équipement, éliminés reviennent au pistolet', () => {
    const c = C.creer({ sansTutoriel: true });
    C.acheter(c, 'Assaut', 'a1'); C.acheter(c, 'Pompe', 'a2'); C.acheter(c, 'Légère', 'a1');
    C.partir(c, 'demo3'); E.nextDeploy();
    E.kill(E.unit('J2'), null);
    for (const u of E.humans('B')) E.kill(u, null);
    E.check();
    assert.deepEqual(C.conclure(c, E.s).pertes, ['a2']);
    assert.deepEqual([C.agent(c, 'a1').w, C.agent(c, 'a1').armor, C.agent(c, 'a2').w], ['Assaut', 1, 'Pistolet']);
    assert.equal(c.agents.length, 3);
  });
  test('sauvegarde : campagne et combat en cours retrouvés à l’identique, plusieurs parties, suppression', () => {
    const st = stockage(), M = C.magasin(st), c = C.creer({ faction: 'B' }, 1000), d = C.creer({}, 2000);
    C.partir(c, 'demo3'); E.nextDeploy(); c.combat = E.s;
    assert.ok(M.enregistrer(d, 10) && M.enregistrer(c, 20));
    const r = C.magasin(st).derniere();
    assert.deepEqual(r, JSON.parse(JSON.stringify(c)));
    E.s = r.combat;
    simuler(E, ['normal', 'normal']);
    assert.ok(C.conclure(r, E.s));
    assert.deepEqual(M.liste().map(x => x.id), [c.id, d.id]);
    M.supprimer(c.id);
    assert.equal(M.derniere().id, d.id);
  });
  test('sauvegarde : données abîmées ou version future ignorées, stockage plein signalé', () => {
    const st = stockage(), M = C.magasin(st);
    st.setItem(C.CLE, '{abc');
    assert.deepEqual(M.liste(), []); assert.equal(M.derniere(), null);
    M.enregistrer({ ...C.creer(), version: 99 });
    assert.deepEqual(M.liste(), []);
    assert.equal(C.magasin({ getItem: () => null, setItem() { throw new Error('plein'); } }).enregistrer(C.creer()), false);
  });
}

console.log('Combats complets, IA contre IA');
const formats = [
  ['3 contre 3', 'demo3', 3], ['3 contre 5', 'demo5', 3], ['5 contre 10', 'demo10', 5], ['5 contre 15', 'demo15', 5],
  ['sous-effectif : 1 contre 3', 'demo3', 1], ['sous-effectif : 2 contre 15', 'demo15', 2], ['3 contre 4 + 3 renforts', 'renforts', 3]
];
for (const [nom, id, n] of formats)
  for (const camp of ['J', 'B'])
    test(`${nom}, joueur ${camp === 'J' ? 'Jerry' : 'Barry'}, trois difficultés, deux fois le même déroulement`, () => {
      for (const niveau of ['facile', 'normal', 'difficile']) {
        const jouer = () => {
          const E = charger();
          E.lancerMission(E.Missions.construire(id), { escouade: escouade(n), camp, niveau });
          E.nextDeploy();
          return simuler(E, ['normal', niveau]);
        };
        const a = jouer();
        assert.equal(a.trace, jouer().trace, 'le combat doit être déterministe');
        console.log(`      ${niveau} : ${a.victoire ? 'victoire' : 'défaite'} du joueur, ${a.tour} tours, ${a.actions} actions, décision la plus longue ${Math.round(a.pire)} ms`);
      }
    });
test('toutes les armes et tous les objets de l’armurerie sont portés en mission', () => {
  const E = charger(), cat = E.Campagne.catalogue(), prendre = g => cat.filter(o => o.genre === g).map(o => o.k);
  const armes = prendre('arme'), objets = prendre('objet');
  for (let i = 0; i < 18; i++) {
    const eq = j => ({ w: armes[(i + j) % armes.length], armor: (i + j) % 3, inv: [objets[(i + 2 * j) % objets.length], objets[(i + 2 * j + 1) % objets.length]] });
    const m = E.Missions.construire(i % 2 ? 'demo10' : 'demo5');
    m.ennemis = m.ennemis.map((_, j) => eq(j + 3));
    E.lancerMission(m, { escouade: [0, 1, 2, 3, 4].map(eq) });
    E.nextDeploy();
    simuler(E, ['difficile', 'normal']);
  }
});
console.log(`\n${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
