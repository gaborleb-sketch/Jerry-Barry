// CAMPAGNE « Guerre secrète » — IA des missions. Les cerveaux d'escarmouche (Rust et Oméga) ne connaissent que la carte
// 17 × 17, cinq unités et la bombe : cette IA-ci joue n'importe quelle carte et n'importe quel effectif.
// Elle réutilise les évaluations du moteur (tactical, attackValue, impact, routeDistances) et ne tire jamais au hasard.
const IaCampagne = (() => {
  // plans : nombre de coups étudiés jusqu'au bout (fin de son tour, riposte adverse, puis bilan)
  // directe : poids du danger immédiat ; large : danger après un déplacement ennemi ; garde : sait surveiller
  const NIVEAUX = {
    facile: { directe: 0, large: 0, garde: false, grenades: false, finesse: false },
    normal: { directe: 0.1, large: 0, garde: true, grenades: true, finesse: true },
    difficile: { directe: 0.15, large: 0.12, garde: true, grenades: true, finesse: true, plans: 14 }
  };
  const FATIGUE = 14; // à partir de ce tour l'IA arrête d'être prudente : une mission ne s'éternise pas

  // cases que chaque ennemi peut toucher après un déplacement, avec les dégâts
  function dangerLarge(foes) {
    const carte = new Map();
    for (const e of foes) {
      if (e.blind || gene(e)) continue;
      const orig = { x: e.x, y: e.y },
        st = statsArme(e),
        vues = new Set();
      for (const p of [orig, ...[...paths(e).values()].map(c => c.at(-1))]) {
        Object.assign(e, p);
        for (let y = p.y - st.r; y <= p.y + st.r; y++)
          for (let x = p.x - st.r; x <= p.x + st.r; x++) {
            const k = key(x, y);
            if (!vues.has(k) && ray(e, { x, y }, { range: st.r, through: true, libre: realiste() })) vues.add(k);
          }
      }
      Object.assign(e, orig);
      for (const k of vues) carte.set(k, (carte.get(k) || 0) + st.d);
    }
    return carte;
  }
  const danger = (u, foes) => foes.reduce((n, e) => n + (e.loaded && !e.blind ? Math.max(0, attackValue(e, u)) : 0), 0);

  function meilleureGrenade(u, garder) {
    for (const k of new Set(u.inv)) {
      if (!['Explosive', 'Molotov', 'Flashbang'].includes(k)) continue;
      for (let x = u.x - 4; x <= u.x + 4; x++)
        for (let y = u.y - 4; y <= u.y + 4; y++) {
          const p = { x, y };
          if (man(u, p) > 4 || man(u, p) === 0 || solid(x, y)) continue;
          const cases = k === 'Molotov' ? molotovArea(p) : area(p);
          let v = 0;
          for (const e of s.units.filter(alive)) {
            const touche =
              k === 'Flashbang' ? man(e, p) <= 4 && (dist(e, p) === 0 || ray(e, p, { range: 4 })) : cases.includes(key(e.x, e.y));
            if (!touche) continue;
            const n = k === 'Explosive' ? impact(u, e, 2) * 0.65 : k === 'Molotov' ? impact(u, e, 1) * 0.7 : e.blind ? 0 : 2;
            v += (e.t === u.t ? -1.6 : 1) * n;
          }
          garder({ op: 'grenade', id: u.id, p, k }, v);
        }
    }
  }

  // Meilleure action du camp qui joue. Ne modifie pas la partie.
  // avec(etat, f) : exécute f sur une copie de l'état, sans affichage, et rend son résultat (niveau difficile)
  function choisir(niveau = s.mission?.niveau, avec = null) {
    const n = NIVEAUX[niveau] || NIVEAUX.normal;
    if (!n.plans || !avec) return evaluer(n);
    // candidats variés : les meilleurs coups de chaque unité et de chaque genre
    const tous = [],
      premier = evaluer(n, tous),
      vus = {},
      choix = [];
    if (premier.op === 'end') return premier;
    tous.sort((a, b) => b.v - a.v);
    for (const a of tous) {
      const c = a.id + a.op;
      if ((vus[c] = (vus[c] || 0) + 1) <= 3) choix.push(a);
      if (choix.length === n.plans) break;
    }
    if (!choix.length) return premier;
    const t = s.turn;
    let best = null;
    for (const a of choix) {
      const v =
        avec(s, () => {
          const simple = NIVEAUX.normal;
          jouer(a, pas);
          for (let i = 0; i < 4 && s.stage === 'play' && s.turn === t; i++) jouer(evaluer(simple), pas);
          for (let i = 0; i < 4 && s.stage === 'play' && s.turn !== t; i++) jouer(evaluer(simple), pas);
          return bilan(t);
        }) +
        a.v * 0.02;
      if (!best || v > best.v + 1e-9) best = { ...a, v };
    }
    return best;
  }
  const pas = (u, chemin) => {
    move(u, chemin);
    spend();
  };
  // valeur d'une position pour le camp t : unités, vie, armure, tirs possibles et distance à l'ennemi
  function bilan(t) {
    if (s.stage !== 'play') return s.roundWinner === t ? 1000 : -1000;
    const force = c => live(c).reduce((n, u) => n + 7 + u.hp * 3 + u.armor * 1.5, 0),
      foes = live(enemy(t)),
      own = live(t);
    let v = force(t) - force(enemy(t));
    if (foes.length && own.length) {
      const routes = routeDistances(foes);
      v -= Math.min(...own.map(u => routes.get(key(u.x, u.y)) ?? 99)) * ((s.mission?.tour ?? 1) > FATIGUE ? 0.6 : 0.12);
      v += Math.min(6, Math.max(...own.map(u => tactical(u).value))) * 0.5;
    }
    return v + own.filter(u => u.watch !== null).length * 0.3;
  }
  // meilleure action d'après la situation immédiate ; `tous` reçoit tous les coups évalués
  function evaluer(n, tous = null) {
    const t = s.turn,
      own = live(t),
      foes = live(enemy(t));
    let best = null;
    const garder = (a, v) => {
      if (tous) tous.push({ ...a, v });
      if (v > 0 && (!best || v > best.v + 1e-9)) best = { ...a, v };
    };
    if (!foes.length || s.ap < 1) return { op: 'end' };
    const prudence = (s.mission?.tour ?? 1) > FATIGUE ? 0 : 1,
      large = n.large && prudence ? dangerLarge(foes) : null,
      routes = routeDistances(foes);
    for (const u of own) {
      const tir = tactical(u);
      // facile : se contente d'un tir possible, sans chercher le meilleur
      if (tir.value > 0)
        garder({ op: 'attack', id: u.id, p: { x: tir.p.x, y: tir.p.y }, k: tir.k }, n.finesse ? tir.value : 1 + tir.value * 0.01);
      if (n.grenades && !u.dog && !gene(u)) meilleureGrenade(u, garder);
      if (peutRecharger(u) && !u.blind)
        garder({ op: 'reload', id: u.id }, foes.some(e => ray(u, e, { range: statsArme(u).r })) ? 4 : 1.2);
      if (!canStartWalk(u)) continue;
      const orig = { x: u.x, y: u.y },
        loin = routes.get(key(u.x, u.y)) ?? 99,
        risque = p => (n.directe ? n.directe * danger(u, foes) : 0) + (large ? n.large * (large.get(key(p.x, p.y)) || 0) : 0),
        avant = prudence * risque(orig);
      for (const chemin of paths(u).values()) {
        const p = chemin.at(-1),
          apres = routes.get(key(p.x, p.y)) ?? 99,
          degats = chemin.filter(q => effect(q.x, q.y, 'fire') || piegeEn(q.x, q.y)).length;
        if (degats >= u.hp) continue;
        Object.assign(u, p);
        const valeur = tactical(u).value,
          suite = n.finesse ? valeur : valeur > 0 ? 1 : 0,
          r = prudence * risque(p);
        Object.assign(u, orig);
        garder(
          { op: 'move', id: u.id, path: chemin },
          (loin - apres) * 0.42 +
            Math.max(0, suite - (n.finesse ? tir.value : 0)) * (s.ap >= 2 ? 0.8 : 0.35) -
            (r - avant) -
            degats * 2
        );
      }
      if (n.garde && canWatch(u) && u.watch === null)
        for (let d = 0; d < 8; d++) {
          if (!canWatchDirection(u, d)) continue;
          // une surveillance vaut par les cases où un ennemi peut arriver
          const utiles = watchCells(u, d).filter(k => {
            const [x, y] = k.split(',').map(Number);
            return foes.some(e => man(e, { x, y }) <= mobility(e));
          }).length;
          garder({ op: 'watch', id: u.id, d }, utiles ? 0.5 + utiles * 0.3 : 0);
        }
    }
    if (best) return best;
    // rien d'utile : interdit de passer son tour si un déplacement est possible
    const u = own.find(u => canStartWalk(u) && walkPaths(u).size);
    return u && !canPass() ? { op: 'move', id: u.id, path: [...paths(u).values()][0] } : { op: 'end' };
  }
  // joue l'action ; `deplacer(u, chemin)` finit par spend() (animé dans la page, immédiat dans les tests)
  function jouer(a, deplacer) {
    const u = a.id && unit(a.id);
    switch (a.op) {
      case 'attack':
        if (!attack(u, a.p, a.k)) throw new Error('Tir refusé.');
        return spend(a.k === 'burst' ? 2 : 1);
      case 'grenade':
        if (!throwGrenade(u, a.p, a.k)) throw new Error('Grenade refusée.');
        return spend();
      case 'reload':
        u.loaded = true;
        u.watch = null;
        return spend();
      case 'watch':
        if (!activateWatch(u, a.d)) throw new Error('Surveillance refusée.');
        return;
      case 'move':
        if (u.tase) u.taseMove = true;
        return deplacer(u, a.path);
      default:
        return endTurn();
    }
  }
  return { NIVEAUX, choisir, jouer };
})();
