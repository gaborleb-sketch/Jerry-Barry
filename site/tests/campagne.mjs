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
${JSON.parse(lire('campagne/ordre.json')).donnees.map(f => lire('campagne/' + f + '.js')).join('\n')}
return {Missions,Campagne,IaCampagne,W,Agents,Rpg,Equilibrage,Effets,TRAITS,APTITUDES,IMPLANTS,MODIFS,ENNEMIS,ennemi,get s(){return s},set s(v){s=v},lancerMission,nextDeploy,endTurn,abandon,live,humans,unit,solid,move,spend,fresh,
 actionCell,enCalme,casesVues,cheminEquipe,pasEquipe,avancerEquipe,attack,spend,routeDistances,at,blocked,portesSalle,passerPorte,key,mobility,statsArme,spawn,inside,enemy,kill,check,tourIA,select:id=>{selected=id},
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
    E.IaCampagne.jouer(a, (u, p) => { E.IaCampagne.pas(u, p); });
    const cases = new Set();
    for (const u of E.s.units.filter(u => u.hp > 0 && !u.evacue)) {
      assert.ok(E.inside(u.x, u.y) && !E.solid(u.x, u.y), u.id + ' hors de la carte ou dans un obstacle');
      assert.ok(!cases.has(E.key(u.x, u.y)), 'deux unités sur la même case');
      cases.add(E.key(u.x, u.y));
    }
    assert.ok(E.s.ap >= 0 && E.s.ap <= 2);
    assert.ok(E.humans(E.s.mission.ia).filter(u => u.hp > 0).length <= 15, 'plus de 15 ennemis');
  }
  return { trace: trace.join('\n'), actions, pire, tour: E.s.mission.tour, victoire: E.s.mission.resultat.victoire };
}

console.log('Bâtiment en salles');
for (const cote of [12, 10]) {
  const partir = () => {
    const E = charger();
    E.lancerMission(E.Missions.batiment(cote), { camp: 'J', escouade: escouade(5) });
    E.nextDeploy();
    return E;
  };
  const vider = E => {
    for (const u of E.live('B')) u.hp = 0;
    E.check();
  };
  const aller = (E, nom) => E.passerPorte(E.portesSalle().find(d => E.s.mission.salles[d.vers].nom === nom));
  test(`${cote} × ${cote} : chaque salle, par chaque porte : tout le monde a sa case, rien n’est bloqué`, () => {
    let portes = 0;
    for (const [i, salle] of partir().s.mission.salles.entries())
      for (const [v, voisine] of partir().s.mission.salles.entries()) {
        if (Math.abs(salle.x - voisine.x) + Math.abs(salle.y - voisine.y) !== 1) continue;
        const E = partir(), m = E.s.mission;
        m.ici = v;
        assert.ok(E.passerPorte(E.portesSalle().find(d => d.vers === i)));
        portes++;
        const J = E.live('J'), B = E.live('B'), r = E.routeDistances([J[0]]);
        assert.equal(J.length, 5);
        assert.equal(B.length, salle.ennemis.length);
        assert.equal(new Set([...J, ...B].map(u => E.key(u.x, u.y))).size, J.length + B.length);
        for (const u of [...J, ...B, ...m.points.filter(p => p.salle === i).map(p => p.site || p)]) assert.ok(!E.solid(u.x, u.y) && r.has(E.key(u.x, u.y)), salle.nom);
        for (const d of E.portesSalle()) for (const c of d.cases) assert.ok(r.has(E.key(c.x, c.y)), 'porte bloquée : ' + salle.nom);
        for (const b of B) assert.ok(J.every(a => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 4), 'garde trop près : ' + salle.nom);
        assert.equal(E.enCalme(), !B.length);
        assert.ok(E.s.turn === 'J' && E.s.ap === 2);
      }
    assert.equal(portes, 14);
  });
  test(`${cote} × ${cote} : porte fermée pendant le combat, blessures gardées, salle laissée en l’état`, () => {
    const E = partir();
    assert.ok(E.enCalme());
    assert.equal(aller(E, 'Infirmerie'), false, 'pas de porte directe');
    assert.ok(aller(E, 'Hall'));
    assert.equal(aller(E, 'Cour'), false, 'porte fermée tant qu’il reste un garde');
    const u = E.humans('J')[1];
    u.hp = 1;
    E.s.crates.pop();
    const caisses = JSON.stringify(E.s.crates);
    vider(E);
    assert.ok(E.enCalme());
    u.aTerre = { reste: 2 };
    assert.equal(aller(E, 'Cour'), false, 'on ne laisse pas un agent à terre');
    delete u.aTerre;
    assert.ok(aller(E, 'Cour') && aller(E, 'Hall'));
    assert.equal(E.humans('J')[1].hp, 1);
    assert.equal(JSON.stringify(E.s.crates), caisses);
    assert.ok(E.enCalme() && E.humans('B').length === 5, 'gardes toujours à terre');
  });
  test(`${cote} × ${cote} : règles de conception : deux chemins séparés au moins, pas de longue ligne droite à découvert`, () => {
    const orth = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (const [i, salle] of partir().s.mission.salles.entries()) {
      const E = partir(), m = E.s.mission;
      if (i !== m.ici) {
        m.ici = m.salles.findIndex(q => Math.abs(q.x - salle.x) + Math.abs(q.y - salle.y) === 1);
        E.passerPorte(E.portesSalle().find(d => d.vers === i));
      }
      const libre = (x, y) => E.inside(x, y) && !E.solid(x, y), passe = (x, y, a, b) => libre(a, b) && !E.blocked(x, y, a, b);
      // aucune case ne suffit à couper une porte d'une autre, ni une porte de l'objectif
      const point = m.points.find(p => p.salle === i),
        buts = [...E.portesSalle().map(d => d.cases), ...(point ? [point.site ? [0, 1, 2, 3].map(k => ({ x: point.site.x + (k % 2), y: point.site.y + (k >> 1) })) : [{ x: point.x, y: point.y }]] : [])];
      const exempts = new Set(buts.flat().map(p => E.key(p.x, p.y)));
      for (let c = 0; c < cote * cote; c++) {
        const bx = c % cote, by = (c / cote) | 0;
        if (!libre(bx, by) || exempts.has(E.key(bx, by))) continue;
        const vu = new Set([E.key(buts[0][0].x, buts[0][0].y)]), file = [buts[0][0]];
        for (const p of file) for (const [dx, dy] of orth) {
          const x = p.x + dx, y = p.y + dy, k = E.key(x, y);
          if (!vu.has(k) && !(x === bx && y === by) && passe(p.x, p.y, x, y)) vu.add(k), file.push({ x, y });
        }
        for (const l of buts) assert.ok(l.some(p => vu.has(E.key(p.x, p.y))), `${salle.nom} : tout passe par ${bx},${by}`);
      }
      for (let y = 0; y < cote; y++) for (let x = 0; x < cote; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
        let n = libre(x, y) ? 1 : 0, a = x, b = y;
        while (n && passe(a, b, a + dx, b + dy)) a += dx, b += dy, n++;
        assert.ok(n <= (cote === 12 ? 8 : 6), `${salle.nom} : ${n} cases à découvert`);
      }
    }
  });
  // l'équipe dans la salle des serveurs, vidée, J1 sur le site
  const auSite = () => {
    const E = partir();
    for (const nom of ['Hall', 'Serveurs']) {
      assert.ok(aller(E, nom));
      vider(E);
    }
    const u = E.humans('J')[0], q = E.s.mission.points.find(p => p.genre === 'bombe');
    Object.assign(u, { x: q.site.x, y: q.site.y });
    E.s.mission.rpg = structuredClone(E.Equilibrage.DEFAUTS);
    return { E, u, q, m: E.s.mission };
  };
  const tour = E => { E.endTurn(); E.endTurn(); };
  test(`${cote} × ${cote} : la bombe se pose sur le site seulement, réveille les renforts, et saute trois tours plus tard`, () => {
    const { E, u, m } = auSite(), ici = { x: u.x, y: u.y };
    assert.equal(E.s.stage, 'play', 'vider la salle ne suffit pas');
    Object.assign(u, { x: 0, y: cote / 2 });
    assert.equal(E.Rpg.activer(u, 'interagir', { x: u.x, y: u.y }), false, 'pas hors du site');
    Object.assign(u, ici);
    assert.ok(E.Rpg.activer(u, 'interagir', ici));
    assert.ok(m.bombe.reste === 3 && !E.enCalme() && E.s.turn === 'J' && E.s.ap === 2);
    assert.equal(E.live('B').length, 2);
    for (const b of E.live('B')) assert.ok(E.live('J').every(a => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 3), 'un renfort surgit dans l’équipe');
    for (const reste of [2, 1]) {
      tour(E);
      assert.equal(m.bombe.reste, reste);
      assert.equal(E.s.stage, 'play');
    }
    assert.equal(E.live('B').length, 6);
    tour(E);
    assert.ok(m.resultat.victoire);
  });
  test(`${cote} × ${cote} : un garde seul près de la bombe la désamorce, et on peut la reposer`, () => {
    const { E, u, q, m } = auSite(), ici = { x: u.x, y: u.y };
    E.Rpg.activer(u, 'interagir', ici);
    const b = E.live('B')[0];
    E.live('J').forEach((v, i) => Object.assign(v, { x: 0, y: i }));
    Object.assign(b, ici);
    tour(E);
    assert.ok(!m.bombe && !q.fait && E.s.stage === 'play');
    b.hp = 0;
    Object.assign(u, ici);
    assert.ok(E.Rpg.activer(u, 'interagir', ici));
    assert.equal(m.bombe.reste, 3);
  });
  test(`${cote} × ${cote} : soins, gilets et alarme servent à toute l’équipe`, () => {
    const { E, u, m } = auSite();
    assert.ok(aller(E, 'Sécurité'));
    const prendre = genre => {
      vider(E);
      const p = m.points.find(p => p.genre === genre);
      Object.assign(u, { x: p.x, y: p.y });
      assert.ok(E.Rpg.activer(u, 'interagir', { x: p.x, y: p.y }), genre);
    };
    prendre('alarme');
    assert.equal(m.vagues.length, 1, 'un seul groupe de renforts');
    aller(E, 'Infirmerie');
    for (const v of E.humans('J')) v.hp = 1;
    prendre('soins');
    assert.ok(E.humans('J').every(v => v.hp === 2));
    aller(E, 'Réserve');
    for (const v of E.humans('J')) v.armor = 0;
    prendre('gilets');
    assert.ok(E.humans('J').every(v => v.armor === 1));
  });
  test(`${cote} × ${cote} : au calme, personne ne reste sur la case d’un agent à terre`, () => {
    const { E, u } = auSite(), v = E.humans('J')[1];
    Object.assign(v, { hp: 0, x: u.x + 1, y: u.y, aTerre: { reste: 3 } });
    const w = E.humans('J')[2];
    Object.assign(w, { x: v.x, y: v.y });
    E.avancerEquipe([]);
    assert.ok(!E.at(v.x, v.y));
    assert.ok(E.Rpg.cibles(u, 'relever').length === 1);
  });
}

console.log('Très grande carte');
{
  const partir = () => {
    const E = charger(), m = E.Missions.grande();
    E.lancerMission(m, { camp: 'J', escouade: escouade(5) });
    E.nextDeploy();
    return E;
  };
  const poserEn = (E, id, x, y) => Object.assign(E.s.units.find(u => u.id === id), { x, y });
  test('carte valide, ennemis en 5 groupes qui dorment, départ hors de vue', () => {
    const E = partir(), r = E.routeDistances([{ x: 0, y: 12 }]), vues = E.casesVues();
    for (const p of [...E.s.units, ...E.s.mission.points]) assert.ok(r.has(E.key(p.x, p.y)), JSON.stringify(p));
    assert.equal(new Set(E.humans('B').map(u => u.groupe)).size, 5);
    assert.ok(E.humans('B').every(u => u.dort) && E.enCalme());
    assert.ok(E.humans('J').every(u => !vues.has(E.key(u.x, u.y))));
  });
  test('hors de vue, l’équipe marche sans dépenser d’action et s’arrête avant d’être vue', () => {
    const E = partir(), u = E.humans('J')[0], vues = E.casesVues(), { chemin } = E.cheminEquipe(u, { x: 11, y: 12 }, vues);
    assert.ok(chemin.length > 5 && chemin.every(p => !vues.has(E.key(p.x, p.y))));
    for (const q of chemin) {
      E.avancerEquipe(E.pasEquipe(u, q, vues));
      const ici = E.live('J').map(v => E.key(v.x, v.y));
      assert.equal(new Set(ici).size, 5, 'deux agents sur la même case');
      assert.ok(E.live('J').every(v => !E.solid(v.x, v.y)));
    }
    assert.ok(E.enCalme() && E.s.ap === 2 && E.s.mission.tour === 1);
    // une case hors de vue mais derrière un passage gardé : on s'arrête juste avant
    let bloquees = 0;
    for (let y = 0; y < 30; y++) for (let x = 0; x < 36; x++) if (!E.solid(x, y) && !vues.has(E.key(x, y))) {
      const r = E.cheminEquipe(u, { x, y }, vues);
      assert.ok(r.chemin.every(p => !vues.has(E.key(p.x, p.y))));
      bloquees += r.arret;
    }
    assert.ok(bloquees > 0);
    assert.ok(E.cheminEquipe(u, E.s.mission.points[0], vues).chemin.some(p => vues.has(E.key(p.x, p.y))), 'une case rouge touchée exprès est atteinte');
    const d = E.routeDistances([u]);
    assert.ok(E.live('J').every(v => d.get(E.key(v.x, v.y)) <= 6), 'l’équipe suit');
  });
  test('vu : tout le groupe se réveille, lui seul, et le joueur a un tour complet', () => {
    const E = partir(), g = E.humans('B').find(u => u.groupe === 3);
    E.s.ap = 1;
    poserEn(E, 'J1', g.x - 3, g.y);
    E.avancerEquipe([]);
    assert.ok(!E.enCalme() && E.s.ap === 2 && E.s.turn === 'J');
    for (const u of E.humans('B')) assert.equal(!!u.dort, u.groupe !== 3, u.id);
  });
  test('un tir s’entend, et le calme revient quand le groupe est éliminé', () => {
    const E = partir(), [a, b] = E.humans('B').filter(u => u.groupe === 1);
    b.hp = 0;
    a.hp = 1;
    poserEn(E, 'J1', a.x - 2, a.y);
    const j = E.humans('J')[0];
    assert.ok(E.attack(j, { x: a.x, y: a.y }, 'shoot'));
    E.check();
    assert.ok(a.hp <= 0 && E.enCalme());
    E.spend(1, j);
    assert.ok(E.s.turn === 'J' && E.s.ap === 2 && E.s.mission.calme);
  });
  test('un groupe qui dort ne joue pas', () => {
    const E = partir(), avant = JSON.stringify(E.humans('B').map(u => [u.x, u.y]));
    E.endTurn();
    assert.equal(E.IaCampagne.choisir('normal', E.avec).op, 'end');
    E.endTurn();
    assert.equal(JSON.stringify(E.humans('B').map(u => [u.x, u.y])), avant);
  });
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
    assert.deepEqual(Object.values(E.Missions.CARTES).map(c => [c.w, c.h]), [[14, 11], [22, 16], [17, 12], [18, 14], [20, 11]]));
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
    const c = C.creer({ sansTutoriel: true, options: { traits: false } });
    assert.ok(C.acheter(c, 'Assaut', 'a1')); assert.equal(c.budget, 1000 - E.W.Assaut.p); assert.equal(C.agent(c, 'a1').w, 'Assaut');
    assert.ok(C.acheter(c, 'Pompe', 'a1')); assert.deepEqual(c.stock, [{ k: 'Assaut' }]);
    assert.ok(C.equiper(c, 'a2', 0)); assert.equal(C.agent(c, 'a2').w, 'Assaut'); assert.equal(c.stock.length, 0);
    assert.ok(C.acheter(c, 'Lourde', 'a3')); assert.equal(c.budget, 100);
    for (const k of ['AWP', 'Nonos', 'Kit']) assert.ok(!C.acheter(c, k, 'a1'));
    assert.ok(C.ranger(c, 'a3', 'armure')); assert.deepEqual(c.stock, [{ k: 'Lourde' }]); assert.ok(!C.ranger(c, 'a3', 'arme'));
  });
  test('troisième accessoire : part au stock', () => {
    const c = C.creer({ sansTutoriel: true, options: { traits: false } });
    for (let i = 0; i < 3; i++) assert.ok(C.acheter(c, 'Explosive', 'a1'));
    assert.equal(C.agent(c, 'a1').inv.length, 2);
    assert.equal(c.stock.length, 1);
  });
  test('recrutement : fermé pendant l’introduction, 5 en escouade, 10 au total', () => {
    const c = C.creer();
    assert.equal(C.recruter(c, c.candidats[0].cle), null);
    c.etape = 'libre'; c.budget = 90000;
    for (let i = 0; i < 7; i++) { if (!c.candidats.length) C.renouvelerCandidats(c); assert.ok(C.recruter(c, c.candidats[0].cle)); }
    assert.equal(c.agents.length, 10); assert.equal(c.escouade.length, 5);
    C.renouvelerCandidats(c); assert.equal(C.recruter(c, c.candidats[0].cle), null, 'jamais plus de 10');
    assert.ok(!C.basculerEscouade(c, 'a7'));
    assert.ok(C.basculerEscouade(c, 'a1') && C.basculerEscouade(c, 'a7'));
  });
  test('parcours : mission 1 → armurerie → mission 2 → campagne libre ; une défaite fait recommencer', () => {
    const c = C.creer({ preset: 'classique' });
    const finir = gagne => {
      E.nextDeploy();
      E.unit(c.faction + '1').sansSecours = true;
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
    assert.equal(C.missionsOuvertes(c).length, 5); assert.equal(C.conclure(c, E.s), null, 'une récompense ne se touche qu’une fois'); assert.equal(c.budget, 1800);
  });
  test('sauvegarde : campagne et combat en cours retrouvés à l’identique, plusieurs parties, suppression', () => {
    const st = stockage(), M = C.magasin(st), c = C.creer({ faction: 'B' }, 1000), d = C.creer({}, 2000);
    assert.ok(C.partir(c, 'demo3')); E.nextDeploy(); c.combat = E.s;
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
