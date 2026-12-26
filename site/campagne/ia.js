// CAMPAGNE « Guerre secrète » — IA des missions. Les cerveaux d'escarmouche (Rust et Oméga) ne connaissent que la carte
// 17 × 17, cinq unités et la bombe : cette IA-ci joue n'importe quelle carte et n'importe quel effectif.
// Elle réutilise les évaluations du moteur (tactical, attackValue, impact, routeDistances) et ne tire jamais au hasard.
const IaCampagne = (() => {
  // Le même cerveau pour les trois difficultés : chaque coup retenu est joué jusqu'au bout sur une copie (fin du tour,
  // riposte adverse, bilan). Facile, normal et difficile changent le nombre d'ennemis (Campagne.EFFECTIF), pas leur bon
  // sens. Mesuré : 6, 14 ou 20 coups étudiés se valent ; 8 garde le jeu fluide sur téléphone.
  // `reflexe` joue au coup par coup : il sert seulement à imaginer la suite.
  // directe : poids du danger immédiat ; large : danger après un déplacement ennemi ; garde : sait surveiller
  const ANTICIPE = { directe: 0.15, large: 0.12, garde: true, grenades: true, finesse: true, plans: 8 };
  const NIVEAUX = {
    facile: ANTICIPE,
    normal: ANTICIPE,
    difficile: ANTICIPE,
    reflexe: { directe: 0.1, large: 0, garde: true, grenades: true, finesse: true }
  };
  // comportement d'une unité (u.conduite) : approche = envie d'avancer, risque = peur du danger, garde = goût de la surveillance
  const CONDUITES = {
    soldat: { approche: 1, risque: 1, garde: 1 },
    defenseur: { approche: 0.2, risque: 1.1, garde: 1.6, eveil: 6 }, // attend qu'on l'approche
    assaillant: { approche: 1.4, risque: 0.4, garde: 0.5 },
    prudent: { approche: 0.8, risque: 1.7, garde: 1.3, distance: 4 },
    soutien: { approche: 0.7, risque: 1.4, garde: 1, groupe: 0.25 },
    agressif: { approche: 1.5, risque: 0, garde: 0.3 },
    veteran: { approche: 1, risque: 1.3, garde: 1.4 }
  };
  const PRIX_AGENT = 2;
  const PROCHES = 5;
  const eveilles = t => live(t).filter(u => !u.dort); // sur une grande carte, un groupe qui dort ne compte pas
  const FATIGUE = 14; // à partir de ce tour l'IA arrête d'être prudente : une mission ne s'éternise pas

  const duree = () => (s.mission?.tour ?? 1) - (s.mission?.reveil || 0);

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
    const R = porteeLancer(u);
    for (const k of new Set(u.inv)) {
      if (!['Explosive', 'Molotov', 'Flashbang'].includes(k) || paUnite(u) < coutAction(u, 'grenade')) continue;
      for (let x = u.x - R; x <= u.x + R; x++)
        for (let y = u.y - R; y <= u.y + R; y++) {
          const p = { x, y };
          if (man(u, p) > R || man(u, p) === 0 || solid(x, y)) continue;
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

  // le joueur défend un endroit : une zone, ou sa bombe
  const aTenir = m => !!m.bombe || m.victoire.some(c => c.type === 'tenir');
  // Objectifs du camp qui joue : cases à rejoindre, et combien cela compte
  function buts(t) {
    const m = s.mission;
    if (!m) return null;
    if (t !== m.camp) return m.zone ? { cases: casesZone(m.zone), poids: aTenir(m) ? 0.45 : 0.3 } : null;
    const reste = (m.points || []).filter(p => !p.fait && !p.bonus);
    if (reste.length) return { cases: reste, poids: 0.5 };
    if (m.extraction) return { cases: (m.sortie || []).flatMap(casesZone), poids: 0.6 };
    return m.zone ? { cases: casesZone(m.zone), poids: 0.5 } : null;
  }
  // distances jusqu'à des cases qui ne bougent pas : gardées en mémoire, l'IA les redemande des centaines de fois par coup
  const fixes = new Map();
  function routesFixes(cases) {
    const k = `${s.mission.carteId || s.mission.id}|${s.walls.length}|${s.crates.join(';')}|${cases.map(p => key(p.x, p.y)).join(';')}`;
    let r = fixes.get(k);
    if (!r) {
      if (fixes.size > 60) fixes.clear();
      fixes.set(k, (r = routeDistances(cases)));
    }
    return r;
  }
  // Chemin restant jusqu'aux objectifs, vu du camp du joueur. Sans lui, l'ordinateur qui joue ce camp (laboratoire,
  // mesures) gagne le combat puis oublie de sortir.
  function avancement() {
    const m = s.mission;
    if (!m) return 0;
    const own = live(m.camp),
      reste = (m.points || []).filter(p => !p.fait && !p.bonus),
      loin = (r, u) => Math.min(40, r.get(key(u.x, u.y)) ?? 40);
    let v = (m.points || []).filter(p => p.fait && !p.bonus).length * 9;
    // défense : l'assaillant doit vouloir la zone, sinon il attend dehors que le temps passe
    if (m.zone && aTenir(m)) {
      const r = routesFixes(casesZone(m.zone)),
        foes = live(m.ia),
        dans = l => l.filter(u => r.get(key(u.x, u.y)) === 0).length;
      v += (dans(own) ? 4 : 0) - Math.min(3, dans(foes)) * 2 - (m.perdue || 0) * 10 + foes.reduce((n, u) => n + Math.min(20, loin(r, u)), 0) * 0.25;
    }
    if (!own.length) return v;
    if (reste.length) {
      const r = routesFixes(reste);
      v -= Math.min(...own.map(u => loin(r, u))) * 0.3;
    } else if (m.extraction) {
      const r = routesFixes((m.sortie || []).flatMap(casesZone));
      v -= own.reduce((n, u) => n + loin(r, u), 0) * 0.3;
    }
    return v;
  }
  const casesZone = z => {
    const out = [];
    for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) out.push({ x, y });
    return out;
  };
  // Secours, objectifs et aptitudes actives : `garder(action, valeur)`
  function actionsSpeciales(u, foes, tir, n, garder) {
    const R = rpg();
    if (!R) return;
    const act = (k, p, v) => garder({ op: 'aptitude', id: u.id, k, p }, v);
    for (const p of R.cibles(u, 'relever')) act('relever', p, 9);
    if (u.t === s.mission.camp) {
      for (const p of R.cibles(u, 'interagir')) act('interagir', p, 8);
      const faits = objectifsFaits(s.mission),
        attendus = s.units.some(v => v.t === u.t && v.aTerre && v.aTerre.reste > 0) && live(u.t).length > 1;
      if (s.mission.extraction && faits && !attendus) for (const p of R.cibles(u, 'evacuer')) act('evacuer', p, 8.5);
    }
    const menace = danger(u, foes);
    for (const k of u.rpg?.act || []) {
      if (!R.pret(u, k)) continue;
      const f = APTITUDES[k].actif.faire,
        riche = paUnite(u) >= 2;
      for (const p of R.cibles(u, k)) {
        const v = at(p.x, p.y);
        let x = 0;
        if (f.soin) x = 3.4 + Math.min(f.soin, pvMax(v) - v.hp);
        else if (f.delai) x = s.units.find(d => d.aTerre && d.x === p.x && d.y === p.y).aTerre.reste <= 1 ? 6 : 0;
        else if (f.ramener) x = 6;
        else if (f.degats) x = impact(u, v, f.degats);
        else if (f.paAllies) x = live(u.t).filter(a => a !== u && dist(a, u) <= f.rayon).length * 1.8 - 1;
        else if (f.pa && v && v !== u) x = 1 + Math.min(5, tactical(v).value * 0.6);
        else if (f.pa) x = tir.value > 0 ? 2.5 : 0;
        else if (f.armure) x = 2.4;
        else if (f.brouille) x = v.watch !== null || (statsArme(v).reload && v.loaded) ? 2.8 : 0;
        else if (f.etat === 'marque') x = riche && tir.value > 0 && tir.value < 6 ? 2.6 : 0;
        else if (f.etat === 'concentre') x = riche && tir.value > 0 && tir.value < 6 && tir.k !== 'knife' ? 2.7 : 0;
        else if (f.etat === 'forteresse') x = menace > 3 ? 1.6 : 0;
        else if (f.fumee) x = menace > 6 && tir.value <= 0 ? 2 : 0;
        else if (f.stress && v && v !== u) x = (v.rpg.stress || 0) / 28;
        else if (f.stressAllies) x = live(u.t).filter(a => (a.rpg?.stress || 0) >= 60).length * 1.6;
        if (x > 0) act(k, p, n.finesse ? x : x * 0.6);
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
    const plans = eveilles('J').length + eveilles('B').length > 12 ? 5 : n.plans; // grosse mêlée : moins de coups, pour rester fluide
    tous.sort((a, b) => b.v - a.v);
    for (const a of tous) {
      const c = a.id + a.op;
      if ((vus[c] = (vus[c] || 0) + 1) <= 3) choix.push(a);
      if (choix.length === plans) break;
    }
    if (!choix.length) return premier;
    const t = s.turn;
    let best = null;
    for (const a of choix) {
      const v =
        avec(s, () => {
          const simple = NIVEAUX.reflexe;
          jouer(a, pas);
          for (let i = 0; i < 6 && s.stage === 'play' && s.turn === t; i++) jouer(evaluer(simple, null, PROCHES), pas);
          for (let i = 0; i < 6 && s.stage === 'play' && s.turn !== t; i++) jouer(evaluer(simple, null, PROCHES), pas);
          return bilan(t);
        }) +
        a.v * 0.02;
      if (!best || v > best.v + 1e-9) best = { ...a, v };
    }
    return best;
  }
  const pas = (u, chemin) => {
    move(u, chemin);
    if (s.stage === 'play') spendPour(u, 'deplacement');
  };
  // valeur d'une position pour le camp t : unités, vie, armure, tirs possibles et distance à l'ennemi
  function bilan(t) {
    if (s.stage !== 'play') return s.roundWinner === t ? 1000 : -1000;
    // un agent relevé vaut plus : sa mort aurait été définitive
    // la mort d'un agent est définitive, celle d'un ennemi non : le camp du joueur n'échange pas un pour un
    const vaut = u => (7 + u.hp * 3 + u.armor * 1.5) * (u.agent ? PRIX_AGENT : 1),
      force = c => live(c).reduce((n, u) => n + vaut(u), 0),
      foes = eveilles(enemy(t)),
      own = eveilles(t);
    const sol = c => s.units.filter(u => u.t === c && u.aTerre).reduce((n, u) => n + (u.agent ? PRIX_AGENT : 1) * (2 + 3 / Math.max(1, Math.min(9, ...live(c).map(v => man(u, v))))), 0) + s.units.filter(u => u.t === c && u.evacue).reduce((n, u) => n + vaut(u) + 4, 0); // sortir vaut mieux que rester
    let v = force(t) - force(enemy(t)) + sol(t) - sol(enemy(t)) + (t === s.mission?.camp ? 1 : -1) * avancement();
    if (foes.length && own.length) {
      const routes = routeDistances(foes);
      v -= Math.min(...own.map(u => routes.get(key(u.x, u.y)) ?? 99)) * (duree() > FATIGUE ? 0.6 : 0.12);
      v += Math.min(6, Math.max(...own.map(u => tactical(u).value))) * 0.5;
    }
    return v + own.filter(u => u.watch !== null).length * 0.3;
  }
  // meilleure action d'après la situation immédiate ; `tous` reçoit tous les coups évalués
  // `proches` : n'étudie que les unités les plus proches de l'ennemi (pour imaginer la suite sans ralentir un téléphone)
  function evaluer(n, tous = null, proches = 0) {
    const t = s.turn,
      own = eveilles(t),
      foes = eveilles(enemy(t));
    let best = null;
    const garder = (a, v) => {
      if (tous) tous.push({ ...a, v });
      if (v > 0 && (!best || v > best.v + 1e-9)) best = { ...a, v };
    };
    const but = buts(t);
    if ((!foes.length && !but) || tourFini()) return { op: 'end' };
    const prudence = duree() > FATIGUE ? 0 : 1,
      large = n.large && prudence ? dangerLarge(foes) : null,
      routes = routeDistances(foes),
      versBut = but && routesFixes(but.cases),
      aTerre = s.units.filter(v => v.t === t && v.aTerre && v.aTerre.reste > 0),
      secours = aTerre.length ? routeDistances(aTerre) : null; // aller vers un camarade à terre
    const allures = n.garde ? foes.map(e => [e, mobility(e)]) : [];
    const loinDe = u => routes.get(key(u.x, u.y)) ?? 99,
      etudies = proches && foes.length && own.length > proches ? [...own].sort((a, b) => loinDe(a) - loinDe(b)).slice(0, proches) : own;
    for (const u of etudies) {
      if (paUnite(u) < 1 || u.epuise) continue;
      const tir = tactical(u),
        C = CONDUITES[u.conduite] || CONDUITES.soldat;
      actionsSpeciales(u, foes, tir, n, garder);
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
        avant = prudence * C.risque * risque(orig),
        dort = prudence && C.eveil && loin > C.eveil && u.hp >= pvMax(u) && !(versBut && t !== s.mission.camp),
        approche = !foes.length ? 0 : (prudence ? C.approche : 1) * (dort ? 0.1 : 1) * (versBut ? 0.45 : 1),
        butIci = versBut ? versBut.get(key(u.x, u.y)) ?? 60 : 0,
        groupe = C.groupe && own.length > 1 ? p => Math.min(...own.filter(a => a !== u).map(a => dist(a, p))) * C.groupe : null;
      for (const chemin of paths(u).values()) {
        const p = chemin.at(-1),
          apres = routes.get(key(p.x, p.y)) ?? 99,
          degats = chemin.filter(q => effect(q.x, q.y, 'fire') || piegeContre(u.t, q.x, q.y)).length;
        if (degats >= u.hp) continue;
        Object.assign(u, p);
        const valeur = tactical(u).value,
          suite = n.finesse ? valeur : valeur > 0 ? 1 : 0,
          r = prudence * C.risque * risque(p);
        Object.assign(u, orig);
        garder(
          { op: 'move', id: u.id, path: chemin },
          (loin - apres) * 0.42 * approche +
            (secours ? ((secours.get(key(u.x, u.y)) ?? 30) - (secours.get(key(p.x, p.y)) ?? 30)) * 1.2 : 0) +
            (versBut ? (butIci - (versBut.get(key(p.x, p.y)) ?? 60)) * but.poids : 0) -
            (prudence && C.distance && apres < C.distance && valeur < 6 ? (C.distance - apres) * 0.5 : 0) -
            (groupe ? groupe(p) - groupe(orig) : 0) +
            Math.max(0, suite - (n.finesse ? tir.value : 0)) * (paUnite(u) >= 2 ? 0.8 : 0.35) -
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
            return allures.some(([e, m]) => Math.abs(e.x - x) + Math.abs(e.y - y) <= m);
          }).length;
          garder({ op: 'watch', id: u.id, d }, utiles ? (0.5 + utiles * 0.3) * C.garde : 0);
        }
    }
    if (best) return best;
    // rien d'utile : interdit de passer son tour si un déplacement est possible
    const u = own.find(u => canStartWalk(u) && walkPaths(u).size && !(CONDUITES[u.conduite]?.eveil && canPass()));
    return u && !canPass() ? { op: 'move', id: u.id, path: [...paths(u).values()][0] } : { op: 'end' };
  }
  // joue l'action ; `deplacer(u, chemin)` finit par spend() (animé dans la page, immédiat dans les tests)
  function jouer(a, deplacer) {
    const u = a.id && unit(a.id);
    switch (a.op) {
      case 'attack':
        if (!attack(u, a.p, a.k)) throw new Error('Tir refusé.');
        return spend(a.k === 'burst' ? 2 : 1, u);
      case 'aptitude':
        if (!rpg().activer(u, a.k, a.p)) throw new Error('Action refusée : ' + a.k);
        return;
      case 'grenade':
        if (!throwGrenade(u, a.p, a.k)) throw new Error('Grenade refusée.');
        return spendPour(u, 'grenade');
      case 'reload':
        u.loaded = true;
        u.watch = null;
        return spend(1, u);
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
  return { NIVEAUX, CONDUITES, choisir, jouer, pas };
})();
