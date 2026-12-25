// Campagne RPG : contenus, agents, règles de combat, conséquences, économie, sauvegardes et parties complètes.
//   node tests/rpg.mjs [partie]      partie : contenu | combat | campagne | longues (toutes par défaut)
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => readFileSync(path.join(site, f), 'utf8');
const source = `'use strict';${lire('regles/regles.js')}
function noteCause(){}function onKill(){}function onToss(){}function onObjet(){}function render(){}schedule=()=>{};
${JSON.parse(lire('campagne/ordre.json')).donnees.map(f => lire('campagne/' + f + '.js')).join('\n')}
return {Missions,Campagne,IaCampagne,W,Agents,Rpg,Equilibrage,Effets,TRAITS,APTITUDES,FAMILLES,IMPLANTS,MODIFS,ARCHETYPES,Archetypes,Demonstration,simulerRecrues,ENNEMIS,ennemi,EVENEMENTS_QG,ACTIVITES,RELATIONS,OBJETS,ARMURES,
 get s(){return s},set s(v){s=v},lancerMission,nextDeploy,endTurn,live,humans,unit,solid,move,spend,fresh,pvMax,paUnite,coutAction,porteeLancer,watchCells,activateWatch,
 man,attack,canAttack,throwGrenade,pickup,damage,routeDistances,key,mobility,statsArme,inside,enemy,kill,check,tourIA,abandon,paths,canStartWalk,actionCell,select:id=>{selected=id},setMode:(m,i)=>{mode=m;item=i},
 avec(etat,f){const garde=[s,selected,mode,fx];s=structuredClone(etat);try{return f()}finally{[s,selected,mode,fx]=garde}}}`;
const charger = () => new Function(source)();
const partie = process.argv[2];
let ok = 0, ko = 0;
const test = (nom, f) => {
  try { f(); ok++; console.log('  ok  ' + nom); } catch (e) { ko++; console.log('  ÉCHEC  ' + nom + '\n      ' + (e.stack || e).split('\n').slice(0, 9).join('\n      ')); }
};
const stockage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) }; };
const TOUT = o => ({ ...Object.fromEntries(Object.keys(charger().Equilibrage.OPTIONS).map(k => [k, true])), ennemisATerre: false, ...o });
// terrain nu : a = agents, b = ennemis ; chacun { x, y, w, t, a, i… }
function scene(E, a, b, { o = TOUT(), mission = {}, camp = 'J' } = {}) {
  const u = l => l.map(({ x, y, w = 'Pistolet', armor = 0, inv = [], wm, am, stress = 0, agent, elite, ...r }, i) => ({ x, y, w, armor, inv, wm, am, agent: agent ?? undefined, rpg: { t: [], a: [], act: [], i: [], ...r, stress, ...(elite ? { elite } : {}) } }));
  const d = E.Equilibrage.DEFAUTS;
  E.lancerMission({
    id: 'essai', nom: 'Essai', carte: { w: 14, h: 11, segments: [], caisses: [], vehicules: [] }, zones: { joueur: [{ x: 0, y: 0, w: 2, h: 11 }], ennemi: [{ x: 12, y: 0, w: 2, h: 11 }] },
    ennemis: u(b).map(x => ({ ...x, rpg: { ...x.rpg, stress: undefined } })), renforts: [], victoire: [{ type: 'ennemis éliminés' }], defaite: [{ type: 'escouade éliminée' }], recompense: 100, ...mission,
    rpg: E.Campagne.reglesRpg(d, o)
  }, { camp, escouade: u(a).map((x, i) => ({ ...x, agent: x.agent ?? 'a' + (i + 1) })) });
  E.nextDeploy();
  return { J: i => E.unit('J' + i), B: i => E.unit('B' + i) };
}
const tour = E => { E.endTurn(); E.endTurn(); };

if (!partie || partie === 'contenu') {
  console.log('Contenus');
  const E = charger(), { TRAITS, APTITUDES, IMPLANTS, MODIFS, Agents, Effets, Equilibrage } = E;
  test('catalogue valide : chaque effet est connu du moteur', () => assert.deepEqual(Effets.valider(), []));
  test('volumes demandés', () => {
    const n = { traits: Object.keys(TRAITS).length, aptitudes: Object.keys(APTITUDES).length, implants: Object.keys(IMPLANTS).length, modifs: Object.keys(MODIFS).length };
    console.log('      ' + JSON.stringify(n));
    assert.ok(n.traits >= 80 && n.aptitudes >= 40 && n.implants >= 30);
  });
  test('deux traits n’ont jamais exactement les mêmes effets, et chaque effet a un texte', () => {
    const vus = new Map();
    for (const t of Object.values(TRAITS)) {
      const k = JSON.stringify(t.effets);
      assert.ok(!vus.has(k), `${t.nom} = ${vus.get(k)}`);
      vus.set(k, t.nom);
      for (const x of Effets.texte(t)) assert.ok(x && !/undefined|NaN/.test(x), t.nom + ' : ' + x);
    }
    for (const d of [...Object.values(APTITUDES), ...Object.values(IMPLANTS), ...Object.values(MODIFS)]) for (const x of Effets.texte(d)) assert.ok(x && !/undefined|NaN/.test(x), d.nom + ' : ' + x);
  });
  test('10 000 recrues : raretés proches des 60/27/11/2, traits compatibles et dans les bornes', () => {
    const r = Agents.alea({ graine: 7 }), compte = {}, vus = new Set();
    for (let i = 0; i < 10000; i++) {
      const a = Agents.generer(r);
      compte[a.rarete] = (compte[a.rarete] || 0) + 1;
      const [min, max] = Equilibrage.DEFAUTS.nombreTraits[a.rarete];
      assert.ok(a.traits.length >= min && a.traits.length <= max, a.rarete + ' ' + a.traits.length);
      for (const t of a.traits) { vus.add(t); for (const x of TRAITS[t].incompatibles) assert.ok(!a.traits.includes(x), t + ' + ' + x); assert.notEqual(TRAITS[t].rarete, 'acquis'); }
      if (a.rarete === 'legendaire') assert.equal(a.traits.filter(t => TRAITS[t].rarete === 'legendaire').length, 1);
    }
    console.log('      ' + JSON.stringify(compte) + ', traits vus : ' + vus.size);
    for (const [k, p] of Object.entries({ commun: 60, rare: 27, epique: 11, legendaire: 2 })) assert.ok(Math.abs(compte[k] / 100 - p) < 1.5, k);
    assert.equal(vus.size, Object.values(TRAITS).filter(t => t.rarete !== 'acquis').length, 'tous les traits peuvent sortir');
  });
  test('systèmes coupés : aucun trait sans effet n’est tiré', () => {
    const o = E.Equilibrage.PREREGLAGES.tactique.options, r = Agents.alea({ graine: 3 });
    for (let i = 0; i < 3000; i++) for (const t of Agents.generer(r, { o }).traits) for (const e of TRAITS[t].effets) assert.ok(Effets.utile(e, o), t);
  });
  test('niveau 30 : 29 points d’aptitude et 6 d’amélioration, jamais plus', () => {
    const a = Agents.generer(Agents.alea({ graine: 1 }), { rarete: 'commun', traits: [] });
    Agents.gagnerXp(a, 1e6);
    assert.equal(a.niveau, 30); assert.deepEqual(Agents.points(a), { aptitudes: 29, plus: 6 });
    Agents.gagnerXp(a, 1e6); assert.equal(a.niveau, 30);
  });
  test('toutes les aptitudes sont atteignables au niveau 30', () => {
    for (const id of Object.keys(APTITUDES)) {
      const a = Agents.generer(Agents.alea({ graine: 1 }), { rarete: 'commun', traits: [] }); a.niveau = 30;
      const prendre = k => { APTITUDES[k].prerequis.forEach(prendre); if (!a.aptitudes.includes(k)) assert.ok(Agents.apprendre(a, k, Equilibrage.DEFAUTS, TOUT()), k); };
      prendre(id);
    }
  });
  test('fiche : base + sources = total (mobilité 3 + jambes 1 + amélioration 1 = 5)', () => {
    const a = Agents.generer(Agents.alea({ graine: 1 }), { rarete: 'commun', traits: [] });
    a.implants.jambes = 'bioniques'; a.plus.mobilite = 1;
    const d = Agents.detail(a, 'mobilite');
    assert.deepEqual([d.lignes.map(l => l.v), d.total], [[3, 1, 1], 5]);
  });
  test('réglages : bornes, import partiel, valeurs inconnues ignorées', () => {
    const q = Equilibrage;
    assert.deepEqual(q.valider({}), []);
    assert.ok(q.valider({ economie: { vente: 5 } }).length && q.valider({ raretes: { commun: 0, rare: 0, epique: 0, legendaire: 0 } }).length);
    const f = q.fusion(q.DEFAUTS, { xp: { elimination: 50, inconnu: 1 }, zut: 3, raretes: { commun: 'x' } });
    assert.equal(f.xp.elimination, 50); assert.equal(f.raretes.commun, 60); assert.equal(f.zut, undefined);
    assert.deepEqual(q.differences(q.DEFAUTS, f), { xp: { elimination: 50 } });
  });
  test('missions générées : 1 500 tirages valides, cartes reliées, effectif de 3 à 15', () => {
    const r = Agents.alea({ graine: 11 }), o = TOUT(), types = {};
    for (let i = 0; i < 1500; i++) {
      const m = E.Missions.generer(r, { difficulte: i % 5, unique: i % 3 === 0 });
      types[m.type] = (types[m.type] || 0) + 1;
      const n = m.ennemis.length + m.renforts.reduce((n, v) => n + v.unites.length, 0);
      assert.ok(n >= 3 && n <= 15, m.type + ' ' + n);
      if (i % 5 > 1 || i % 7 === 0) {
        E.lancerMission({ ...m, id: 'x', rpg: E.Campagne.reglesRpg(Equilibrage.DEFAUTS, o) }, { escouade: Array(5).fill({ w: 'Pistolet', rpg: { t: [], a: [], i: [], act: [] } }) });
        const d = E.routeDistances([E.unit('J1')]);
        for (const p of [...m.points, ...E.s.units, ...(m.sortie || []), ...(m.zone ? [m.zone] : [])]) assert.ok(d.has(E.key(p.x, p.y)), `${m.type} ${m.carteId} ${p.x},${p.y}`);
      }
    }
    assert.equal(Object.keys(types).length, 8);
  });
}

if (!partie || partie === 'combat') {
  console.log('Règles RPG du combat');
  const E = charger();
  test('aucun effet : un agent sans rien se comporte comme en escarmouche', () => {
    const S = scene(E, [{ x: 2, y: 5 }], [{ x: 5, y: 5 }]);
    assert.deepEqual([E.mobility(S.J(1)), E.statsArme(S.J(1)).r, E.pvMax(S.J(1)), E.porteeLancer(S.J(1)), E.paUnite(S.J(1))], [3, 3, 2, 4, 2]);
    assert.ok(E.attack(S.J(1), S.B(1), 'shoot')); assert.equal(S.B(1).hp, 1);
  });
  test('caractéristiques : PV, mobilité, portée, lancer, plafonds', () => {
    const S = scene(E, [{ x: 2, y: 5, t: ['pistolero', 'grenadier'], i: ['artificiel', 'bioniques', 'lanceur'], plus: { pv: 2, mobilite: 2, lancer: 2 } }], [{ x: 12, y: 5 }]), u = S.J(1);
    assert.deepEqual([u.hp, E.pvMax(u), E.mobility(u), E.statsArme(u).r, E.porteeLancer(u)], [5, 5, 6, 4, 7]);
  });
  test('action personnelle : dépensée avant celles de l’équipe, perdue en fin de tour', () => {
    const S = scene(E, [{ x: 2, y: 5, plus: { action: 1 } }, { x: 2, y: 7 }], [{ x: 12, y: 5 }]);
    tour(E);
    assert.deepEqual([S.J(1).pa, E.s.ap, E.paUnite(S.J(1)), E.paUnite(S.J(2))], [1, 2, 3, 2]);
    E.spend(1, S.J(1)); assert.deepEqual([S.J(1).pa, E.s.ap], [0, 2]);
    E.spend(1, S.J(2)); E.spend(1, S.J(2)); assert.equal(E.s.turn, 'B'); assert.equal(S.J(1).pa, 0);
  });
  test('le tour ne finit pas tant qu’un agent a une action à lui', () => {
    const S = scene(E, [{ x: 2, y: 5, plus: { action: 1 } }, { x: 2, y: 7 }], [{ x: 12, y: 5 }]);
    tour(E); E.spend(2, S.J(2)); assert.equal(E.s.turn, 'J'); E.spend(1, S.J(1)); assert.equal(E.s.turn, 'B');
  });
  test('dégâts bonus : limités par mission, jamais gaspillés sur un coup déjà mortel', () => {
    const S = scene(E, [{ x: 2, y: 5, t: ['precision'] }], [{ x: 5, y: 5, armor: 2 }, { x: 5, y: 2 }]);
    E.damage(S.B(2), 1, null); assert.equal(S.B(2).hp, 1);
    E.attack(S.J(1), S.B(2), 'shoot'); assert.equal(S.B(2).hp, 0);
    E.attack(S.J(1), S.B(1), 'shoot'); assert.equal(S.B(1).armor, 0, 'bonus encore disponible');
    E.attack(S.J(1), S.B(1), 'shoot'); assert.equal(S.B(1).hp, 1, 'bonus épuisé');
  });
  test('prévision = résultat, sur des centaines de combinaisons', () => {
    const tr = Object.keys(E.TRAITS), ap = Object.keys(E.APTITUDES), im = Object.keys(E.IMPLANTS), armes = ['Pistolet', 'Pompe', 'Assaut', 'AWP', 'Minigun', 'Double'];
    let n = 0;
    for (let i = 0; i < 600; i++) {
      const S = scene(E, [{ x: 4, y: 5, w: armes[i % 6], t: [tr[i % tr.length]], a: [ap[(i * 7) % ap.length]], i: [im[(i * 3) % im.length]] }], [{ x: 5, y: 5, armor: i % 3, t: [tr[(i * 5) % tr.length]] }]);
      for (const k of ['shoot', 'knife']) {
        const u = S.J(1), v = S.B(1);
        if (v.hp <= 0 || u.hp <= 0 || E.s.stage !== 'play' || !E.canAttack(u, v, k) || v.rpg.t.includes('survie')) continue;
        const p = E.Rpg.apercu(u, v, k), survie = E.Rpg.regle(v, 'survie');
        E.attack(u, v, k); n++;
        assert.equal(v.hp, survie && p.pv === 0 ? 1 : p.pv, JSON.stringify([i, k, u.rpg.t, u.rpg.a, u.rpg.i, v.rpg.t]));
      }
    }
    assert.ok(n > 700, String(n));
  });
  test('surveillance : esquive, angle élargi, second tir', () => {
    let S = scene(E, [{ x: 2, y: 5, t: ['insaisissable'] }], [{ x: 6, y: 2, w: 'Assaut' }]);
    S.B(1).watch = 4; E.move(S.J(1), [{ x: 3, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }]); assert.equal(S.J(1).hp, 2); assert.equal(S.B(1).watch, null);
    S = scene(E, [{ x: 5, y: 5, w: 'Assaut', a: ['guet', 'doubleGuet'] }], [{ x: 12, y: 5 }]);
    const large = E.watchCells(S.J(1), 2).length; S.J(1).rpg.a = []; assert.ok(large > E.watchCells(S.J(1), 2).length);
    S.J(1).rpg.a = ['guet', 'doubleGuet']; S.J(1).watch = 2; E.endTurn();
    Object.assign(S.B(1), { x: 10, y: 5 }); E.move(S.B(1), [{ x: 9, y: 5 }, { x: 8, y: 5 }]); assert.equal(S.B(1).hp, 0);
  });
  test('riposte : une fois, sans boucle entre deux riposteurs', () => {
    const S = scene(E, [{ x: 4, y: 5, a: ['riposte'], plus: { pv: 2 } }], [{ x: 6, y: 5, a: ['riposte'], t: ['riposteur'], i: ['reflexesN'], plus: { pv: 2 } }]);
    E.attack(S.J(1), S.B(1), 'shoot');
    assert.ok(S.J(1).hp <= 3 && S.B(1).hp >= 2);
  });
  test('à terre : 3 tours alliés complets, secours à 1 PV, agit au tour suivant, une seule fois', () => {
    const S = scene(E, [{ x: 4, y: 5 }, { x: 6, y: 5 }], [{ x: 12, y: 5 }]), u = S.J(1);
    E.endTurn(); E.kill(u, S.B(1)); assert.equal(u.hp, 0); assert.equal(u.aTerre.reste, 3); E.endTurn();
    assert.ok(!E.Rpg.cible(S.J(2), 'relever', u), 'pas voisin');
    Object.assign(S.J(2), { x: 5 }); assert.ok(E.Rpg.activer(S.J(2), 'relever', { x: 4, y: 5 }));
    assert.deepEqual([u.hp, u.aTerre, u.epuise, E.s.ap], [1, null, true, 1]); assert.ok(!E.canStartWalk(u));
    E.endTurn(); E.endTurn(); assert.ok(E.canStartWalk(u));
    E.kill(u, S.B(1)); assert.ok(!u.aTerre && u.mort, 'seconde chute mortelle');
  });
  test('à terre : mort à l’expiration ; en diagonale ou derrière un mur, pas de secours', () => {
    const S = scene(E, [{ x: 4, y: 5 }, { x: 5, y: 4 }], [{ x: 12, y: 5 }]), u = S.J(1);
    E.endTurn(); E.kill(u, S.B(1)); E.endTurn();
    assert.ok(!E.Rpg.cible(S.J(2), 'relever', u));
    Object.assign(S.J(2), { x: 5, y: 5 }); E.s.walls = E.s.walls.concat(['4,5|5,5']);
    assert.ok(!E.Rpg.cible(S.J(2), 'relever', u));
    E.endTurn(); assert.equal(u.aTerre.reste, 2); tour(E); assert.equal(u.aTerre.reste, 1); E.endTurn(); assert.ok(u.aTerre); E.endTurn(); assert.ok(!u.aTerre && u.mort);
  });
  test('tomber pendant son propre tour laisse quand même 3 tours alliés', () => {
    const S = scene(E, [{ x: 4, y: 5 }, { x: 5, y: 5 }], [{ x: 12, y: 5 }]), u = S.J(1);
    E.kill(u, S.B(1)); tour(E); assert.equal(u.aTerre.reste, 3); tour(E); assert.equal(u.aTerre.reste, 2); tour(E); assert.equal(u.aTerre.reste, 1); E.endTurn(); assert.ok(u.mort);
  });
  test('ennemis ordinaires : mort immédiate ; option coupée : pas de mise à terre', () => {
    let S = scene(E, [{ x: 4, y: 5 }, { x: 4, y: 7 }], [{ x: 6, y: 5 }, { x: 9, y: 9 }]);
    E.kill(S.B(1), S.J(1)); assert.ok(!S.B(1).aTerre);
    S = scene(E, [{ x: 4, y: 5 }, { x: 4, y: 7 }], [{ x: 6, y: 5 }], { o: TOUT({ aTerre: false }) });
    E.kill(S.J(1), S.B(1)); assert.ok(!S.J(1).aTerre && S.J(1).mort);
  });
  test('stress : barème, seuil, craquage annoncé puis exécuté une seule fois', () => {
    const S = scene(E, [{ x: 4, y: 5, stress: 80, t: ['lache'] }, { x: 5, y: 5 }], [{ x: 7, y: 5 }]);
    E.endTurn(); E.damage(S.J(2), 1, S.B(1)); assert.deepEqual([S.J(2).rpg.stress, S.J(1).rpg.stress], [15, 85]);
    E.damage(S.J(1), 1, S.B(1)); assert.equal(S.J(1).rpg.stress, 100); assert.equal(S.J(1).rpg.craque, 'repli');
    const x = S.J(1).x; S.B(1).x = 6; E.endTurn(); assert.ok(E.man(S.J(1), S.B(1)) > 2, 'il recule'); assert.deepEqual([E.s.ap, S.J(1).rpg.craque, S.J(1).rpg.stress], [1, undefined, 60]);
  });
  test('chaque type de craquage joue une action légale et ne bloque pas la partie', () => {
    for (const type of Object.keys(E.Effets.CRAQUAGES)) {
      const S = scene(E, [{ x: 4, y: 5, stress: 50 }, { x: 5, y: 5 }], [{ x: 7, y: 5 }, { x: 12, y: 1 }]);
      E.endTurn(); S.J(1).rpg.craque = type; E.endTurn();
      assert.equal(E.s.turn, 'J', type); assert.ok(E.s.ap >= 1, type); assert.ok(E.inside(S.J(1).x, S.J(1).y));
    }
  });
  test('gain d’actions : plafonné, sans boucle (soif + finisseur + berserker + double frappe)', () => {
    const S = scene(E, [{ x: 6, y: 5, w: 'Assaut', t: ['finisseur', 'berserker'], a: ['soif', 'enchainement', 'doubleFrappe'], act: [] }], [[8, 5], [6, 2], [4, 5], [6, 8], [8, 7], [13, 10]].map(([x, y]) => ({ x, y })));
    for (let i = 1; i <= 5; i++) { S.B(i).hp = 1; }
    let n = 0;
    while (E.s.turn === 'J' && n < 20) { const v = [1, 2, 3, 4, 5].map(S.B).find(v => v.hp > 0 && E.canAttack(S.J(1), v)); if (!v) break; E.attack(S.J(1), v, 'shoot'); E.spend(1, S.J(1)); n++; }
    assert.ok(n <= 4, 'attaques : ' + n);
  });
  test('aptitudes actives : toutes utilisables, coût exact, limites respectées', () => {
    for (const [id, d] of Object.entries(E.APTITUDES).filter(([, d]) => d.actif)) {
      const S = scene(E, [{ x: 4, y: 5, a: [id], act: [id], stress: 50 }, { x: 5, y: 5, w: 'AWP', armor: 1, stress: 50, plus: { pv: 2 } }, { x: 7, y: 5 }], [{ x: 4, y: 8, w: 'AWP' }, { x: 13, y: 0 }]), u = S.J(1);
      S.J(2).armorMax = 2; S.J(2).hp = 1; S.B(1).hp = 2;
      if (d.actif.cible === 'à terre') { E.kill(d.actif.faire.ramener ? S.J(3) : S.J(2), S.B(1)); if (d.actif.faire.ramener) S.J(2).x = 9; }
      const c = E.Rpg.cibles(u, id)[0], ap = E.paUnite(u);
      assert.ok(c, id + ' : aucune cible'); assert.ok(E.Rpg.activer(u, id, c), id);
      assert.equal(E.paUnite(u), ap - d.actif.cout + (d.actif.faire.pa && d.actif.cible === 'soi' ? d.actif.faire.pa : 0), id);
      if (d.actif.tour === 1 || d.actif.mission === 1) assert.ok(!E.Rpg.pret(u, id), id + ' : limite');
    }
  });
  test('objectifs : terminal, dossier perdu à la mort du porteur, évacuation', () => {
    const point = (genre, x, y) => ({ genre, nom: genre, x, y, fait: false, cout: 1 });
    let S = scene(E, [{ x: 4, y: 5 }], [{ x: 12, y: 5 }], { mission: { points: [point('terminal', 5, 5)], victoire: [{ type: 'objectifs remplis' }] } });
    assert.ok(E.Rpg.activer(S.J(1), 'interagir', { x: 5, y: 5 })); assert.ok(E.s.mission.resultat.victoire);
    S = scene(E, [{ x: 4, y: 5 }, { x: 0, y: 5 }], [{ x: 12, y: 5 }], { mission: { points: [point('dossier', 5, 5)], victoire: [], extraction: true, sortie: [{ x: 0, y: 4, w: 1, h: 3 }] } });
    E.Rpg.activer(S.J(1), 'interagir', { x: 5, y: 5 }); assert.ok(E.s.mission.points[0].fait);
    tour(E); E.kill(S.J(1), S.B(1)); assert.ok(!E.s.mission.points[0].fait); assert.deepEqual([E.s.mission.points[0].x, E.s.mission.points[0].porteur], [4, null]);
    assert.ok(E.Rpg.activer(S.J(2), 'evacuer', { x: 0, y: 5 })); assert.deepEqual(E.s.mission.resultat, { victoire: false, raison: 'repli' });
  });
  test('otage : suit l’escouade, évacué = réussite, perdu = échec', () => {
    const mission = { points: [{ genre: 'otage', nom: 'Otage', x: 2, y: 5, fait: false, cout: 1 }], victoire: [], defaite: [{ type: 'escouade éliminée' }, { type: 'otage perdu' }], extraction: true, sortie: [{ x: 0, y: 3, w: 2, h: 5 }] };
    for (const vivant of [true, false]) {
      const S = scene(E, [{ x: 1, y: 5 }], [{ x: 12, y: 5 }], { mission: structuredClone(mission) });
      E.Rpg.activer(S.J(1), 'interagir', { x: 2, y: 5 }); const o = E.unit(E.s.mission.points[0].unite); assert.ok(o.vip && !E.canAttack(o, S.B(1)));
      tour(E);
      if (!vivant) { E.kill(o, S.B(1)); E.check(); assert.equal(E.s.mission.resultat.raison, 'otage perdu'); continue; }
      Object.assign(o, { x: 1, y: 4 }); assert.ok(E.Rpg.activer(o, 'evacuer', o)); assert.equal(E.s.stage, 'play'); assert.ok(E.Rpg.activer(S.J(1), 'evacuer', S.J(1))); assert.deepEqual(E.s.mission.resultat, { victoire: true, raison: 'évacuation' });
    }
  });
  test('zone : tenue 2 tours = victoire ; perdue 2 tours = défaite', () => {
    const zone = { x: 5, y: 4, w: 3, h: 3 };
    scene(E, [{ x: 6, y: 5 }], [{ x: 12, y: 5 }], { mission: { zone, victoire: [{ type: 'zone tenue', tours: 2 }] } }); tour(E); assert.equal(E.s.stage, 'play'); tour(E); assert.ok(E.s.mission.resultat.victoire);
    scene(E, [{ x: 0, y: 5 }], [{ x: 6, y: 5 }], { mission: { zone, victoire: [{ type: 'tenir', tours: 6 }], defaite: [{ type: 'zone perdue' }] } }); tour(E); tour(E); assert.equal(E.s.mission.resultat.victoire, false);
  });
  test('modification d’arme : suit l’arme au sol et ne s’applique qu’à elle', () => {
    const S = scene(E, [{ x: 4, y: 5, wm: 'lunette' }], [{ x: 12, y: 5 }]), u = S.J(1);
    assert.equal(E.statsArme(u).r, 4); E.s.drops.push({ x: 4, y: 5, k: 'Pompe' }); assert.ok(E.pickup(u, 'Pompe'));
    assert.equal(E.statsArme(u).r, 2); assert.equal(E.s.drops[0].mod, 'lunette'); E.pickup(u, 'Pistolet'); assert.equal(u.wm, 'lunette');
  });
  test('liens en combat : secours gratuit, 2 PV, action du frère d’armes, élan du rival, tension', () => {
    const E = charger(), L = (id, ...t) => ({ [id]: t });
    let S = scene(E, [{ x: 1, y: 1, liens: { ...L('a2', 'frere', 'dette', 'protege') } }, { x: 1, y: 2, liens: L('a1', 'frere', 'creancier') }, { x: 0, y: 8 }], [{ x: 12, y: 5 }]);
    E.s.turn = 'J'; E.s.ap = 2; const pa = S.J(1).pa || 0;
    E.kill(S.J(2), S.B(1)); assert.ok(S.J(2).aTerre); assert.equal(S.J(1).pa - pa, 1, 'une action pour le frère d’armes');
    assert.equal(E.Rpg.coutActif(S.J(1), 'relever'), 0); const ap = [E.s.ap, S.J(1).pa]; assert.ok(E.Rpg.activer(S.J(1), 'relever', { x: 1, y: 2 })); assert.deepEqual([E.s.ap, S.J(1).pa, S.J(2).hp], [...ap, 2]);
    S = scene(E, [{ x: 1, y: 1 }, { x: 1, y: 2 }], [{ x: 12, y: 5 }]); E.s.turn = 'J'; E.kill(S.J(2), S.B(1)); assert.equal(E.Rpg.coutActif(S.J(1), 'relever'), 1); assert.ok(!S.J(1).pa);
    S = scene(E, [{ x: 1, y: 1, liens: L('a2', 'rival') }, { x: 1, y: 2, liens: L('a1', 'rival') }], [{ x: 12, y: 5 }, { x: 12, y: 7 }, { x: 12, y: 9 }]); E.s.turn = 'J';
    const m = E.Rpg.mobilite(S.J(2)); E.kill(S.B(1), S.J(1)); assert.equal(E.Rpg.mobilite(S.J(2)), m + 1); E.kill(S.B(2), S.J(1)); assert.equal(E.Rpg.mobilite(S.J(2)), m + 1, 'une fois par tour');
    S.J(1).rpg.stress = 0; E.Rpg.stresser(S.J(1), 20); assert.equal(S.J(1).rpg.stress, 22);
  });
}

if (!partie || partie === 'campagne') {
  console.log('Campagne');
  const E = charger(), C = E.Campagne, { Agents, IMPLANTS } = E;
  const libre = (o = {}) => { const c = C.creer({ sansTutoriel: true, graine: 5, ...o }); c.budget = 20000; return c; };
  const neutre = a => { a.traits = []; a.acquis = []; return a; };
  // joue la mission à la main : f(état) puis victoire ou abandon
  const jouer = (c, f = () => {}, gagne = true, id = null) => {
    id ||= c.tableau.find(m => ['elimination', 'survie', 'sabotage', 'assaut'].includes(m.type))?.id;
    if (!id) { c.tableau[0] = { ...E.Missions.generer(Agents.alea({ graine: 1 }), { difficulte: 0, type: 'elimination' }), id: 'mx' }; id = 'mx'; }
    const m = c.tableau.find(x => x.id === id); Object.assign(m, { victoire: [{ type: 'ennemis éliminés' }], renforts: [] });
    assert.ok(C.partir(c, id)); E.nextDeploy(); f(E.s);
    if (E.s.stage === 'play') { if (gagne) { for (const u of E.humans(E.enemy(c.faction))) E.kill(u, null); E.check(); } else E.abandon(c.faction); }
    return C.conclure(c, E.s);
  };
  test('difficulté : ordres ennemis, PV des agents, effectif selon le réglage', () => {
    const actions = [];
    for (let d = 0; d < 5; d++) {
      const c = libre(); c.tableau[0] = { ...E.Missions.generer(Agents.alea({ graine: 3 }), { difficulte: d, type: 'elimination' }), id: 'mx' };
      c.agents.forEach(neutre); assert.ok(C.partir(c, 'mx')); E.nextDeploy();
      assert.equal(E.s.ap, 2, 'le joueur garde 2 actions'); assert.ok(E.live('J').every(u => u.hp === 3 && E.pvMax(u) === 3));
      assert.equal(Agents.detail(c.agents[0], 'pv', C.cfg(c), c.options).total, 3, 'la fiche dit la même chose que le combat');
      E.endTurn(); actions.push(E.s.ap); assert.equal(E.s.turn, 'B');
    }
    assert.deepEqual(actions, [2, 2, 3, 4, 5]);
    const force = d => { let n = 0; for (let g = 0; g < 60; g++) { const c = C.creer({ sansTutoriel: true, graine: g, difficulte: d }); for (const m of c.tableau) for (const u of [...m.ennemis, ...m.renforts.flatMap(v => v.unites)]) n += E.ENNEMIS[u.type].d; } return n; };
    const [f, n, x] = ['facile', 'normal', 'difficile'].map(force); assert.ok(f < n * 0.92 && x > n * 1.1, [f, n, x].join(' '));
  });
  test('défense : l’escouade part sur la zone, l’ennemi du fond, sur toutes les cartes', () => {
    for (const carte of Object.keys(E.Missions.ZONES)) for (let d = 0; d < 5; d++) {
      const m = E.Missions.generer(Agents.alea({ graine: d }), { difficulte: d, type: 'defense', carte });
      E.lancerMission({ ...m, id: 'x' }, { escouade: Array.from({ length: 5 }, () => ({ w: 'Pistolet' })) });
      const z = m.zone, dans = E.live('J').filter(u => u.x >= z.x && u.x < z.x + z.w && u.y >= z.y && u.y < z.y + z.h).length;
      assert.ok(dans >= 3, `${carte} : ${dans} dans la zone`);
      for (const u of E.live('J')) { const r = E.routeDistances([u]); for (const e of E.live('B')) assert.ok((r.get(E.key(e.x, e.y)) ?? 99) >= 6, carte + ' : ennemi trop près'); }
    }
  });
  test('l’IA anticipe quelle que soit la difficulté choisie, et sort quand le combat est gagné', () => {
    const N = E.IaCampagne.NIVEAUX; for (const d of Object.keys(C.DIFFICULTES)) assert.ok(N[d].plans >= 6, d);
    const c = libre(); c.agents.forEach(neutre); c.tableau[0] = { ...E.Missions.generer(Agents.alea({ graine: 4 }), { difficulte: 0, type: 'recuperation' }), id: 'mx' };
    assert.ok(C.partir(c, 'mx')); E.nextDeploy(); E.s.mission.points.forEach(p => (p.fait = true)); E.s.mission.renforts = []; for (const u of E.live('B')) E.kill(u, null);
    for (let i = 0; i < 40 && E.s.stage === 'play'; i++) E.IaCampagne.jouer(E.IaCampagne.choisir('normal', E.avec), E.IaCampagne.pas);
    assert.deepEqual([E.s.stage === 'play', E.s.mission.resultat?.victoire], [false, true]);
  });
  test('création : 3 agents uniques, 5 missions, 4 candidats ; même graine = même partie', () => {
    const c = C.creer({ graine: 9, sansTutoriel: true }, 1000), d = C.creer({ graine: 9, sansTutoriel: true }, 1000);
    assert.deepEqual(c, d); assert.deepEqual([c.agents.length, c.tableau.length, c.candidats.length], [3, 5, 4]);
    assert.ok(c.agents.every(a => /^J-\d{3}$/.test(a.matricule) && a.look.cheveux));
    assert.equal(c.tableau[0].difficulte, 0);
  });
  test('candidats : enregistrés avant la révélation, recharger ne change rien', () => {
    const st = stockage(), M = C.magasin(st), c = libre(); M.enregistrer(c);
    const r = M.charger(c.id); assert.deepEqual(r.candidats, JSON.parse(JSON.stringify(c.candidats)));
    C.reveler(r, r.candidats[0].cle); M.enregistrer(r); assert.deepEqual(M.charger(c.id).candidatsVus, [r.candidats[0].cle]);
    C.attendre(r); assert.deepEqual(r.candidats.map(x => x.cle), c.candidats.map(x => x.cle), 'attendre ne renouvelle pas');
  });
  test('introduction perdue : on peut toujours repartir (blessés ou morts)', () => {
    const c = C.creer({ graine: 9 }, 1000); assert.equal(c.etape, 'mission1');
    assert.equal(C.attendre(c), null, 'pas d’attente gratuite quand un agent peut partir'); assert.equal(C.secours(c), null);
    for (const a of c.agents) Object.assign(a, { indispo: 1, blessure: 'blesse' });
    assert.ok(C.attendre(c)); assert.ok(c.agents.every(C.disponible)); assert.equal(C.attendre(c), null);
    c.agents = []; c.escouade = []; assert.equal(C.attendre(c), null);
    for (let i = 0; i < 3; i++) assert.ok(C.secours(c)); assert.equal(C.secours(c), null); assert.equal(c.escouade.length, 3);
    assert.ok(C.partir(c, C.missionsOuvertes(c)[0]));
  });
  test('recruter, renvoyer : le matériel revient, aucun profit possible', () => {
    const c = libre(), k = c.candidats[0], argent = c.budget;
    const a = C.recruter(c, k.cle); assert.equal(c.budget, argent - C.cfg(c).prixRecrues[k.rarete]); assert.equal(C.recruter(c, k.cle), null);
    C.acheter(c, 'Assaut', a.id); C.acheter(c, 'Lourde', a.id); C.renvoyer(c, a.id);
    assert.deepEqual(c.stock.map(p => p.k), ['Assaut', 'Lourde']); while (c.stock.length) C.vendre(c, 0); assert.ok(c.budget < argent);
    const b = C.recruter(c, c.candidats[0].cle), avant = c.budget; C.renvoyer(c, b.id); assert.deepEqual([c.stock.length, c.budget], [0, avant], 'le pistolet de base ne se revend pas');
  });
  test('acheter puis revendre perd toujours de l’argent, même avec un négociateur', () => {
    const c = libre(); neutre(c.agents[0]).traits = ['negociateur'];
    for (const o of C.catalogue(c)) { const avant = c.budget; C.acheter(c, o.k); C.vendre(c, c.stock.length - 1); assert.ok(c.budget < avant, o.k); }
  });
  test('implants : niveau, capacité, prix, remplacement repris à 30 %', () => {
    const c = libre(), a = neutre(c.agents[0]);
    assert.ok(!C.implanter(c, a.id, 'bioniques', 'jambes'), 'niveau'); a.niveau = 30;
    assert.ok(!C.implanter(c, a.id, 'bioniques', 'yeux'), 'emplacement');
    const b = c.budget; assert.ok(C.implanter(c, a.id, 'bioniques', 'jambes')); assert.equal(c.budget, b - 800); assert.ok(C.implanter(c, a.id, 'artificiel', 'coeur')); assert.ok(!C.implanter(c, a.id, 'filtre', 'yeux'), 'capacité 10');
    const d = c.budget; assert.ok(C.implanter(c, a.id, 'propulseurs', 'jambes')); assert.equal(c.budget, d - 450 + 240);
    assert.ok(C.implanter(c, a.id, 'manipulateur', 'brasG')); assert.ok(!C.implanter(c, a.id, 'manipulateur', 'brasD'), 'déjà posé');
  });
  test('recycler les aptitudes : refusé si les implants en dépendent', () => {
    const c = libre(), a = neutre(c.agents[0]); a.niveau = 30; C.apprendre(c, a.id, 'optimisation');
    C.implanter(c, a.id, 'synaptique', 'nerfs'); C.implanter(c, a.id, 'artificiel', 'coeur'); assert.equal(Agents.capacite(a, C.cfg(c), c.options).prise, 11);
    assert.ok(!C.recycler(c, a.id)); a.implants = {}; assert.ok(C.recycler(c, a.id)); assert.equal(Agents.points(a).aptitudes, 29);
  });
  test('victoire : XP détaillée, blessures 1 et 2 missions, une seule fois', () => {
    const c = libre(); c.agents.forEach(neutre);
    const r = jouer(c, () => { E.endTurn(); E.damage(E.unit('J1'), 1, E.unit('B1')); E.kill(E.unit('J2'), E.unit('B1')); E.kill(E.unit('B1'), E.unit('J3')); });
    assert.ok(r.victoire); assert.equal(C.conclure(c, E.s), null);
    const [a, b, d] = ['a1', 'a2', 'a3'].map(id => C.agent(c, id));
    assert.deepEqual([a.indispo, a.blessure, b.indispo, b.blessure, d.indispo], [1, 'blesse', 2, 'grave', 0]);
    assert.ok(d.stats.elim === 1 && r.agents[2].xp >= 110); assert.deepEqual(c.escouade, ['a3']); assert.ok(!C.basculerEscouade(c, 'a1'));
    C.attendre(c); assert.equal(a.indispo, 0); assert.equal(b.indispo, 1); const p = c.budget; assert.ok(C.soigner(c, 'a2')); assert.equal(c.budget, p - 80); assert.ok(C.disponible(b));
  });
  test('mort : fiche au mémorial, matériel et implants perdus, jamais de retour après rechargement', () => {
    const st = stockage(), M = C.magasin(st), c = libre({ ironman: true }); c.agents.forEach(neutre);
    const a = C.agent(c, 'a2'); a.niveau = 12; C.implanter(c, 'a2', 'maintien', 'coeur'); a.chirurgie = 0; if (!c.escouade.includes('a2')) C.basculerEscouade(c, 'a2'); C.acheter(c, 'AWP', 'a2');
    const r = jouer(c, () => { const u = E.unit(E.humans('J').find(u => u.agent === 'a2').id); u.rpg.rea = 9; E.kill(u, E.unit('B1')); });
    assert.deepEqual(r.pertes, ['a2']); assert.ok(!c.stock.some(p => p.k === 'AWP')); assert.ok(!C.agent(c, 'a2'));
    assert.deepEqual([c.memorial[0].agent.niveau, c.memorial[0].agent.w, c.memorial[0].agent.implants.coeur], [12, 'AWP', 'maintien']); assert.ok(c.memorial[0].epitaphe && c.memorial[0].cause);
    M.enregistrer(c); const d = M.charger(c.id); assert.ok(!d.agents.some(x => x.id === 'a2')); assert.equal(d.memorial.length, 1);
  });
  test('évacuation : un agent laissé au sol est perdu ; mort désactivée : il revient blessé', () => {
    for (const mortPermanente of [true, false]) {
      const c = libre({ options: { mortPermanente } }); c.agents.forEach(neutre);
      const r = jouer(c, () => { E.kill(E.unit('J1'), E.unit('B1')); for (const i of [2, 3]) Object.assign(E.unit('J' + i), { evacue: true, x: -1, y: -1 }); E.check(); });
      assert.ok(!r.victoire); assert.equal(!!C.agent(c, 'a1'), !mortPermanente); if (!mortPermanente) assert.equal(C.agent(c, 'a1').indispo, 2);
    }
  });
  test('stress conservé, repos, amitié et traits acquis', () => {
    const c = libre(); c.agents.forEach(neutre); C.agent(c, 'a1').stats.missions = 9;
    const r = jouer(c, () => { E.unit('J1').rpg.stress = 70; }); assert.ok(C.agent(c, 'a1').stress >= 40); assert.ok(C.agent(c, 'a1').acquis.includes('endurci')); assert.ok(r.agents[0].acquis.length);
    C.basculerEscouade(c, 'a1'); const s0 = C.agent(c, 'a1').stress; C.choisirActivite(c, 'a1', 'consultation'); C.attendre(c); assert.ok(C.agent(c, 'a1').stress < s0 - 30 || C.agent(c, 'a1').stress === 0);
    assert.equal(C.lien(c, 'a1', 'a2'), 2, 'une victoire ensemble'); C.rapprocher(c, 'a1', 'a2', 3); assert.deepEqual(C.amis(c, 'a1'), ['a2']);
  });
  test('atelier : réparation, modification, objet unique protégé', () => {
    const c = libre(), a = neutre(c.agents[0]); c.agents.forEach(neutre);
    C.acheter(c, 'Lourde', a.id); a.armor = 0; let b = c.budget; assert.ok(C.reparer(c, a.id)); assert.deepEqual([c.budget, a.armor], [b - 80, 2]); assert.ok(!C.reparer(c, a.id));
    assert.ok(C.modifier(c, a.id, 'lunette')); assert.ok(!C.modifier(c, a.id, 'choke')); assert.ok(C.ranger(c, a.id, 'arme')); assert.deepEqual(c.stock[0], { k: 'Pistolet', mod: 'lunette' }); assert.equal(C.prixVente(c, c.stock[0]), 0);
    c.stock = [{ k: 'Pistolet', mod: 'sifflet' }]; C.equiper(c, a.id, 0); assert.ok(!C.modifier(c, a.id, 'lunette'));
  });
  test('impasse impossible : plus d’agent ni d’argent = recrues de secours, jusqu’à trois', () => {
    const c = libre(); assert.equal(C.secours(c), null); c.agents = []; c.escouade = []; c.budget = 0;
    for (let i = 0; i < 3; i++) assert.ok(C.secours(c)); assert.equal(C.secours(c), null); assert.ok(c.budget === 150 && c.escouade.length === 3); c.budget = 5000; c.agents.pop(); assert.equal(C.secours(c), null);
  });
  test('événements : conséquence annoncée, une réponse, jamais de dette', () => {
    const c = libre(); c.evenement = 'chaudiere'; c.budget = 10; assert.ok(!C.repondreEvenement(c, 0)); assert.ok(C.repondreEvenement(c, 1)); assert.ok(!C.repondreEvenement(c, 1));
    for (const e of E.EVENEMENTS_QG) for (const x of e.choix) assert.ok(!x.faire.objet || x.faire.objet in { ...E.OBJETS, Explosive: 1 }, e.id);
  });
  test('conversion d’une partie de la phase 1, avec copie de secours', () => {
    const st = stockage(), M = C.magasin(st);
    const v1 = { version: 1, id: 'cv1', creee: 5, modifiee: 6, faction: 'B', difficulte: 'normal', parametres: { ironman: false, sansTutoriel: false }, etape: 'libre', aidesVues: [], budget: 777, prochainAgent: 4, agents: [1, 2, 3].map(n => ({ id: 'a' + n, nom: 'Agent 0' + n, w: n === 1 ? 'AWP' : 'Pistolet', armor: n - 1, inv: ['Mine'], mods: {}, missions: 4 })), escouade: ['a1', 'a2'], agentsMax: 12, stock: ['Pompe', 'Lourde'], bilan: { victoires: 3, defaites: 1 }, dernierResultat: null, combat: null };
    st.setItem(C.CLE, JSON.stringify({ derniere: 'cv1', parties: { cv1: v1 } }));
    const c = M.derniere(); assert.deepEqual([c.version, c.budget, c.agents.length, c.agents[0].w, c.agents[2].armure, c.stock], [2, 777, 3, 'AWP', 'Lourde', [{ k: 'Pompe' }, { k: 'Lourde' }]]);
    assert.ok(c.tableau.length && c.candidats.length); assert.deepEqual(M.derniere(), c, 'conversion stable');
    M.enregistrer(c); assert.deepEqual(JSON.parse(st.getItem(C.CLE_SECOURS)).cv1, v1);
  });
  test('quatre préréglages : une mission jouée et conclue sans erreur', () => {
    for (const preset of Object.keys(E.Equilibrage.PREREGLAGES)) { const c = libre({ preset }); assert.ok(jouer(c).victoire, preset); assert.ok(jouer(c, undefined, false) || c.escouade.length === 0); }
  });
  test('les 13 archétypes sont légaux : construits avec les seules règles de la campagne, sans refus', () => {
    const E = charger();
    const c = E.Campagne.creer({ sansTutoriel: true, graine: 3 }, 1);
    for (const id of Object.keys(E.ARCHETYPES)) {
      const { agent: a, refus } = E.Archetypes.construire(c, id);
      assert.deepEqual(refus, [], id);
      const p = E.Agents.points(a, E.Equilibrage.DEFAUTS, c.options), cap = E.Agents.capacite(a, E.Equilibrage.DEFAUTS, c.options);
      assert.ok(p.aptitudes >= 0 && p.plus >= 0 && cap.prise <= cap.max, id);
      for (const m of [a.wm, a.am].filter(Boolean)) assert.ok(E.MODIFS[m].pour.includes(m === a.wm ? a.w : a.armure), id + ' ' + m);
      for (const t of a.traits) for (const x of E.TRAITS[t].incompatibles || []) assert.ok(!a.traits.includes(x), `${id} : ${t} et ${x}`);
    }
  });
  test('la démonstration se sauvegarde, se recharge et part en mission', () => {
    const E = charger();
    const c = E.Demonstration.creer(5), m = E.Campagne.magasin(stockage());
    assert.ok(m.enregistrer(c, 6));
    const d = m.charger ? m.charger(c.id) : m.liste().find(x => x.id === c.id);
    assert.equal(d.agents.length, 9);
    assert.equal(d.demo, true);
    assert.ok(E.Campagne.partir(d, d.tableau[0].id));
  });
  test('une mission comptée ne peut plus jamais l’être une deuxième fois', () => {
    const E = charger();
    const c = E.Demonstration.creer(5);
    E.Campagne.partir(c, c.tableau[0].id);
    E.nextDeploy();
    E.s.turn = E.enemy(c.faction);
    E.abandon(E.s.turn);
    const etat = E.s, avant = c.budget;
    assert.ok(E.Campagne.conclure(c, etat));
    const apres = JSON.stringify([c.budget, c.agents.map(a => a.xp)]);
    assert.ok(c.budget > avant);
    c.combat = etat; // ce que ferait une sauvegarde prise au mauvais moment
    assert.equal(E.Campagne.conclure(c, etat), null);
    assert.equal(JSON.stringify([c.budget, c.agents.map(a => a.xp)]), apres);
  });
  const duoNeutre = (E, n = {}) => { const c = E.Campagne.creer({ sansTutoriel: true, graine: 11 }, 1); c.agents.forEach((a, i) => { neutre(a); a.niveau = n[a.id] || 1; }); return c; };
  // une mission gagnée d'avance, avec ce que chacun est censé y avoir fait
  const mission = (E, c, f, victoire = true, dure = 0) => {
    E.Campagne.partir(c, c.tableau[0].id); E.s.mission.difficulte = dure; E.nextDeploy(); f?.(id => E.s.units.find(u => u.agent === id));
    if (!E.s.mission.resultat) { E.s.turn = victoire ? E.enemy('J') : 'J'; E.abandon(E.s.turn); }
    const r = E.Campagne.conclure(c, E.s); assert.ok(r); for (const a of c.agents) Object.assign(a, { indispo: 0, blessure: null, stress: 0 }); return r;
  };
  test('dette de vie, remboursement, frères d’armes, protecteur', () => {
    const E = charger(), C = E.Campagne, c = duoNeutre(E);
    let r = mission(E, c, u => (u('a1').rpg.stats.sauves = ['a2']));
    assert.deepEqual([C.liens(c, 'a2', 'a1').includes('dette'), C.liens(c, 'a1', 'a2').includes('creancier')], [true, true]); assert.ok(r.liens.some(l => l.type === 'dette' && l.a === 'a2'));
    r = mission(E, c, u => (u('a2').rpg.stats.sauves = ['a1']));
    assert.ok(C.liens(c, 'a1', 'a2').includes('frere') && C.liens(c, 'a2', 'a1').includes('frere')); assert.ok(!C.liens(c, 'a2', 'a1').includes('dette')); assert.ok(C.amis(c, 'a1').includes('a2'));
    for (let i = 0; i < 2; i++) mission(E, c, u => (u('a1').rpg.stats.sauves = ['a3']));
    assert.ok(C.liens(c, 'a1', 'a3').includes('protege') && C.liens(c, 'a3', 'a1').includes('protecteur'));
  });
  test('rivalité au coude à coude, puis réconciliation', () => {
    const E = charger(), C = E.Campagne, c = duoNeutre(E);
    const duel = u => { u('a1').rpg.stats.elim = 2; u('a2').rpg.stats.elim = 3; };
    mission(E, c, u => { duel(u); u('a3').rpg.stats.elim = 2; }); assert.ok(!C.liens(c, 'a1', 'a2').includes('rival'), 'pas de duel à trois'); mission(E, c, duel); assert.ok(C.liens(c, 'a1', 'a2').includes('rival'));
    const n = C.lien(c, 'a1', 'a2'); mission(E, c); assert.equal(C.lien(c, 'a1', 'a2'), n, 'les missions ne rapprochent plus des rivaux');
    const d = structuredClone(c); assert.ok(C.evenementsPossibles(c).some(e => e.id === 'scores'));
    mission(E, c, u => (u('a2').rpg.stats.sauves = ['a1'])); assert.ok(!C.liens(c, 'a1', 'a2').includes('rival'));
    d.evenement = 'scores'; C.repondreEvenement(d, 0); d.evenement = 'scores'; C.repondreEvenement(d, 0); assert.deepEqual(C.liens(d, 'a1', 'a2'), ['ami']);
  });
  test('mentorat : leçons, XP en plus, héritage, fin des leçons ; dette jamais payée', () => {
    const E = charger(), C = E.Campagne, c = duoNeutre(E, { a1: 12 });
    for (let i = 0; i < 2; i++) mission(E, c); assert.equal(C.mentorDe(c, 'a2')?.id, 'a1'); assert.equal(C.mentorDe(c, 'a3'), null, 'un seul élève');
    c.agents[1].niveau = 1; const fin = structuredClone(c), mort = structuredClone(c);
    C.partir(c, c.tableau[0].id); E.nextDeploy(); E.s.turn = 'B'; E.abandon('B'); const x = C.bilanMission(c, E.s).agents.find(a => a.id === 'a2'); const base = x.lignes.filter(l => /^(Mission|Élim|Sauv|Object)/.test(l.nom)).reduce((n, l) => n + l.v, 0); assert.ok(base >= 100); assert.equal(x.lignes.find(l => l.nom.startsWith('Leçons')).v, Math.round(base * 0.2));
    fin.agents[1].niveau = 11; mission(E, fin); assert.equal(C.mentorDe(fin, 'a2'), null);
    C.duo(mort, 'a1', 'a2').dette = 'a2';
    const r = mission(E, mort, u => { const v = u('a1'); v.rpg.rea = 9; E.kill(v, E.live('B')[0]); }); assert.deepEqual(r.liens.filter(l => l.b === null).map(l => l.type).sort(), ['dette', 'mentor']);
    assert.ok(!Object.keys(mort.attaches).some(k => k.includes('a1'))); assert.ok(C.liens(mort, 'a2', 'a3') && mort.memorial[0].proches);
  });
  test('liens : épreuves, interrupteur, anciennes parties, démonstration', () => {
    const E = charger(), C = E.Campagne, c = duoNeutre(E); C.rapprocher(c, 'a1', 'a2', 5);
    mission(E, c, null, true, 3); mission(E, c, null, true, 3); assert.ok(C.liens(c, 'a1', 'a2').includes('frere'));
    c.options.relations = false; assert.deepEqual([C.liens(c, 'a1', 'a2'), C.amis(c, 'a1'), mission(E, c).liens], [[], [], []]);
    delete c.attaches; assert.deepEqual(C.migrer(c).attaches, {});
    const d = E.Demonstration.creer(5), vus = new Set(d.agents.flatMap(a => Object.values(C.tousLiens(d, a.id)).flat())); for (const t of ['ami', 'frere', 'rival', 'mentor', 'eleve', 'dette', 'creancier', 'protege', 'protecteur']) assert.ok(vus.has(t), t);
    for (const t of Object.values(E.RELATIONS)) for (const o of [TOUT(), {}]) assert.ok(t.nom && !/undefined|NaN/.test(t.ne(E.Equilibrage.DEFAUTS) + t.effet(E.Equilibrage.DEFAUTS, o)), t.nom);
  });
}

if (!partie || partie === 'longues') {
  console.log('Campagnes entières, IA contre IA');
  // campagne jouée par l'IA ; vérifie les invariants à chaque action
  function saison(graine, missions, preset = 'rpg', difficulte = 'normal') {
    const E = charger(), C = E.Campagne, st = stockage(), M = C.magasin(st);
    let c = C.creer({ sansTutoriel: true, graine, preset, difficulte, faction: graine % 2 ? 'J' : 'B' }, 1000 + graine);
    const res = { v: 0, d: 0, morts: 0, tours: 0, types: {} };
    for (let i = 0; i < missions; i++) {
      if (c.evenement) for (let j = 0; j < 3 && c.evenement; j++) C.repondreEvenement(c, j);
      while (C.secours(c));
      for (const x of [...c.candidats].sort((a, b) => C.prixRecrue(c, a) - C.prixRecrue(c, b))) if (c.agents.length < 7) C.recruter(c, x.cle);
      for (const a of c.agents) {
        const cat = Object.keys(E.APTITUDES); for (let k = 0; k < cat.length; k++) C.apprendre(c, a.id, cat[(k * 13 + graine) % cat.length]);
        for (const k of ['action', 'pv', 'mobilite', 'stress']) C.ameliorer(c, a.id, k);
        for (const k of Object.keys(E.IMPLANTS)) if (c.budget > 900) C.implanter(c, a.id, k, E.Agents.placesDe(k)[0]);
        if (a.w === 'Pistolet' && c.budget > 700) C.acheter(c, ['Assaut', 'Pompe', 'AWP', 'Double'][Number(a.id.slice(1)) % 4], a.id);
        if (!a.armure && c.budget > 500) C.acheter(c, 'Légère', a.id);
        if (c.budget > 300) C.reparer(c, a.id);
      }
      for (let k = 0; k < 4 && c.agents.filter(C.disponible).length < Math.min(3, c.agents.length); k++) C.attendre(c);
      for (const a of c.agents) if (!c.escouade.includes(a.id)) C.basculerEscouade(c, a.id);
      const force = c.escouade.reduce((n, id) => n + 1 + C.agent(c, id).niveau / 3, 0), m = c.tableau[force < 5 ? 0 : force < 9 ? 1 : (i % 2) + 2];
      res.types[m.type] = (res.types[m.type] || 0) + 1;
      assert.ok(C.partir(c, m.id)); E.nextDeploy();
      let n = 0;
      while (E.s.stage === 'play') {
        assert.ok(n++ < 1500, `sans fin : ${m.type} ${m.carteId}`);
        const t = E.s.turn;
        if (n % 25 === 0) { const avant = JSON.stringify(E.s); E.IaCampagne.choisir('normal'); assert.equal(JSON.stringify(E.s), avant, 'réfléchir ne change rien'); }
        const a = E.IaCampagne.choisir(t === c.faction ? 'normal' : c.difficulte, n % 60 === 0 ? E.avec : null);
        if (E.s.mission.tour > 40) { E.abandon(c.faction); res.longs = (res.longs || 0) + 1; break; }
        E.IaCampagne.jouer(a, E.IaCampagne.pas);
        const cases = new Set();
        for (const u of E.live('J').concat(E.live('B'))) {
          assert.ok(E.inside(u.x, u.y) && !E.solid(u.x, u.y) && !cases.has(E.key(u.x, u.y)), u.id + ' mal placé'); cases.add(E.key(u.x, u.y));
          assert.ok(u.hp <= E.pvMax(u) + 1 && (u.pa || 0) <= 4 && E.paUnite(u) <= 6, `${u.id} pv ${u.hp} pa ${u.pa}`);
          if (u.rpg?.stress !== undefined) assert.ok(u.rpg.stress >= 0 && u.rpg.stress <= 150);
        }
        assert.ok(E.s.ap >= 0 && E.s.ap <= (E.s.turn === c.faction ? 2 : m.ordres));
        if (n === 12) { c.combat = E.s; M.enregistrer(c); c = M.charger(c.id); E.s = c.combat; } // reprise en plein combat
      }
      const r = C.conclure(c, E.s); assert.ok(r); res[r.victoire ? 'v' : 'd']++; res.morts += r.pertes.length; res.tours += r.tours;
      assert.ok(c.budget >= 0 && Number.isInteger(c.budget), 'budget ' + c.budget); assert.ok(c.agents.length <= 10); assert.equal(new Set(c.agents.map(a => a.id)).size, c.agents.length);
      for (const a of c.agents) { const p = E.Agents.points(a, C.cfg(c), c.options); assert.ok(p.aptitudes >= 0 && p.plus >= 0); assert.ok(a.stress >= 0 && a.stress < 100); assert.ok(a.armor <= (C.NIVEAU_ARMURE[a.armure] || 0)); const q = E.Agents.capacite(a, C.cfg(c), c.options); assert.ok(q.prise <= q.max); }
      M.enregistrer(c); c = M.charger(c.id);
    }
    res.niveau = Math.max(0, ...c.agents.map(a => a.niveau)); res.budget = c.budget; res.c = JSON.stringify(c, (k, v) => (k === 'modifiee' ? 0 : v));
    return res;
  }
  for (const [g, n, p, d] of [[1, 12, 'rpg', 'normal'], [2, 12, 'rpg', 'facile'], [3, 10, 'experimentale', 'normal'], [4, 8, 'tactique', 'normal'], [5, 8, 'classique', 'normal']])
    test(`${n} missions, ${p}, ${d}`, () => { const { c, ...r } = saison(g, n, p, d); console.log('      ' + JSON.stringify(r)); });
  test('même graine, mêmes choix : exactement la même campagne', () => assert.equal(saison(6, 4).c, saison(6, 4).c));
}
console.log(`\n${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
