// CAMPAGNE — règles RPG du combat. Branchées sur regles/regles.js par `Rpg` : rien ici ne sert en escarmouche.
// Aucun hasard. Profil d'une unité dans `u.rpg` : t traits, a aptitudes apprises, act aptitudes actives équipées,
// i implants, plus améliorations, stress, n compteurs d'utilisation, e états temporaires.
Rpg = (() => {
  const cfg = () => s.mission.rpg;
  const option = k => !!cfg().o?.[k];
  const nom = u => u.nom || u.id;
  let profondeur = 0; // garde-fou contre les réactions en chaîne

  // ---------- effets d'une unité ----------
  const sources = u => {
    const r = u.rpg,
      out = [];
    for (const [cat, ids] of [[TRAITS, r.t], [APTITUDES, r.a], [IMPLANTS, r.i]]) for (const id of ids || []) if (cat[id]) out.push(cat[id]);
    if (u.wm && MODIFS[u.wm]?.pour.includes(u.w)) out.push(MODIFS[u.wm]);
    if (u.am && MODIFS[u.am] && u.armor > 0) out.push(MODIFS[u.am]);
    return out;
  };
  const AMELIORATIONS = { pv: ['pv', 1], mobilite: ['mobilite', 1], action: ['action', 1], capacite: ['capacite', 2], lancer: ['lancer', 1], stress: ['stressGain', -10], delai: ['delai', 1] };
  const NOMS_PLUS = { pv: '+1 PV maximum', mobilite: '+1 case par déplacement', action: '+1 action personnelle par tour', capacite: '+2 de capacité cybernétique', lancer: '+1 de portée de lancer', stress: '−10 % de stress reçu', delai: '+1 tour de survie à terre' };
  const memo = new Map();
  const VIDE = { stats: {}, evts: {}, regles: {} };
  // effets rangés par usage ; gardés en mémoire par combinaison de contenus
  const derniers = new WeakMap(); // dernier profil calculé pour cette unité, tant que ses contenus n'ont pas bougé
  function profil(u) {
    if (!u?.rpg) return VIDE;
    const r = u.rpg,
      d = derniers.get(r),
      protege = u.armor > 0;
    if (d && d.t === r.t && d.a === r.a && d.i === r.i && d.plus === r.plus && d.w === u.w && d.wm === u.wm && d.am === u.am && d.protege === protege && d.n === (r.t?.length || 0) + (r.a?.length || 0) * 100 + (r.i?.length || 0) * 10000) return d.p;
    const p = calculerProfil(u);
    derniers.set(r, { t: r.t, a: r.a, i: r.i, plus: r.plus, w: u.w, wm: u.wm, am: u.am, protege, n: (r.t?.length || 0) + (r.a?.length || 0) * 100 + (r.i?.length || 0) * 10000, p });
    return p;
  }
  function calculerProfil(u) {
    const r = u.rpg,
      cle = `${r.t}|${r.a}|${r.i}|${u.wm && MODIFS[u.wm]?.pour.includes(u.w) ? u.wm : ''}|${u.am && u.armor > 0 ? u.am : ''}|${r.plus ? Object.entries(r.plus) : ''}`;
    let p = memo.get(cle);
    if (p) return p;
    p = { stats: {}, evts: {}, regles: {} };
    const ranger = (e, source, id) => {
      const x = { ...e, source, id };
      const [boite, k] = e.stat ? [p.stats, e.stat] : e.quand ? [p.evts, e.quand] : [p.regles, e.regle];
      (boite[k] ||= []).push(x);
    };
    for (const d of sources(u)) d.effets.forEach((e, n) => ranger(e, d.nom, d.id + n));
    for (const [k, n] of Object.entries(r.plus || {})) if (n && AMELIORATIONS[k]) ranger({ stat: AMELIORATIONS[k][0], v: AMELIORATIONS[k][1] * n }, 'Amélioration', 'plus' + k);
    if (memo.size > 3000) memo.clear();
    memo.set(cle, p);
    return p;
  }
  const libre = (u, e) => (!e.tour || (u.rpg.n[e.id + ':t'] || 0) < e.tour) && (!e.mission || (u.rpg.n[e.id + ':m'] || 0) < e.mission);
  function user(u, e) {
    if (e.tour) u.rpg.n[e.id + ':t'] = (u.rpg.n[e.id + ':t'] || 0) + 1;
    if (e.mission) u.rpg.n[e.id + ':m'] = (u.rpg.n[e.id + ':m'] || 0) + 1;
  }
  const RIEN = {};
  const actif = (u, e, c = RIEN) =>
    libre(u, e) && (!e.armes || e.armes.includes(u.w)) && (!e.si || Effets.liste(e.si).every(k => Effets.CONDITIONS[k][1](u, c)));
  const effetsStat = (u, k) => profil(u).stats[k] || [];
  const stat = (u, k, c) => (u?.rpg ? effetsStat(u, k).reduce((n, e) => n + (actif(u, e, c) ? e.v : 0), 0) : 0);
  const trouver = (u, k, c) => (u?.rpg ? (profil(u).regles[k] || []).find(e => actif(u, e, c)) : undefined);
  const regle = (u, k, c) => !!trouver(u, k, c);
  // petit texte au-dessus de l'unité + journal
  function signaler(u, texte, detail = '') {
    fx.push({ a: { x: u.x, y: u.y }, b: { x: u.x, y: u.y }, kind: 'rpg', txt: texte, time: Date.now() });
    log(`${nom(u)}, ${texte}${detail ? ' : ' + detail : ''}.`);
  }

  // ---------- caractéristiques effectives ----------
  const borne = (v, max) => Math.max(-max, Math.min(max, v));
  const FIXES = ['Nonos', 'Bouclier', 'Chien', 'Flammes']; // portée fixée par la règle de l'arme
  function arme(u) {
    if (!u?.rpg) return null;
    const w = statsArmeBase(u);
    return { ...w, r: FIXES.includes(u.w) ? w.r : Math.max(1, w.r + borne(stat(u, 'portee'), cfg().plafonds.portee)) };
  }
  const mobilite = u => (u?.rpg ? Math.max(1, Math.min(cfg().plafonds.mobilite, mobiliteBase(u) + stat(u, 'mobilite') + (u.rpg.elan || 0))) : null);
  const pvBase = o => {
    const u = { ...o, armor: o.armor || 0, dog: false };
    const v = effetsStat(u, 'pv').reduce((n, e) => n + e.v, 0);
    return Math.max(-1, Math.min(cfg().plafonds.pv - 2 - (o.mods?.pv || 0), v));
  };
  function lire(u, k) {
    if (!u?.rpg) return 0;
    if (k === 'pv') return pvBase(u);
    if (k === 'lancer') return borne(stat(u, 'lancer'), cfg().plafonds.lancer);
    return stat(u, k);
  }

  // ---------- coûts en actions ----------
  // liens apportés depuis la base : u.rpg.liens = { idAgent: ['ami', 'dette'…] } (contenu/relations.js)
  const lie = (u, v, type) => !!(v?.agent && u?.rpg?.liens?.[v.agent]?.includes(type));
  const enRelation = (u, type) => live(u.t).filter(v => v !== u && lie(u, v, type));
  const coutRelever = (u, v) => (lie(u, v, 'dette') ? 0 : cout(u, 'relever', 1));
  const effetsCout = (u, quoi, c) => (u?.rpg ? (profil(u).regles.cout || []).filter(e => e.quoi === quoi && actif(u, e, c)) : []);
  function cout(u, quoi, n = 1) {
    let v = n;
    for (const e of effetsCout(u, quoi)) v += v > 0 || e.v > 0 ? e.v : 0;
    return Math.max(0, v);
  }
  function consommerCout(u, quoi, n = 1) {
    let v = n;
    for (const e of effetsCout(u, quoi)) {
      if (v <= 0 && e.v < 0) continue;
      v += e.v;
      user(u, e);
      signaler(u, e.source, e.v < 0 ? 'action économisée' : 'action de plus');
    }
    return Math.max(0, v);
  }

  // ---------- dégâts infligés ----------
  function calcul(u, v, d, kind, reaction) {
    const usages = [];
    if (!u?.rpg || !v) return { d: d + (v?.rpg?.e?.marque && u.t !== v.t ? 1 : 0), perce: false, usages };
    const c = { cible: v, kind, reaction },
      couteau = kind === 'knife',
      suffit = d >= v.hp + (couteau ? 0 : v.armor);
    // double pistolet sur plusieurs cibles : un bonus limité ne sert que sur la première
    const premier = u.w !== 'Double' || couteau || reaction || live(enemy(u.t)).find(x => canAttack(u, x)) === v;
    let bonus = 0;
    const prendre = e => {
      if ((e.tour || e.mission) && (suffit || !premier)) return false;
      usages.push(e);
      return true;
    };
    if (kind !== 'poing') {
      for (const e of effetsStat(u, 'degats')) if ((e.genre === 'couteau') === couteau && actif(u, e, c) && prendre(e)) bonus += e.v;
      if (u.rpg.e.concentre && !couteau && !suffit && premier) {
        bonus++;
        usages.push({ etat: 'concentre', source: 'Tir concentré' });
      }
    }
    if (v.rpg?.e?.marque && v.t !== u.t && !suffit) {
      bonus++;
      usages.push({ etat: 'marque', source: 'Cible marquée' });
    }
    const total = d + Math.min(cfg().plafonds.degats, bonus);
    let perce = false;
    if (!couteau && v.armor && total < v.hp + v.armor) {
      const e = trouver(u, 'percee', c);
      if (e && prendre(e)) perce = true;
    }
    return { d: total, perce, usages };
  }
  const prevoir = (u, v, d, kind) => calcul(u, v, d, kind, false);
  function attaque(u, v, d, kind, reaction) {
    const r = calcul(u, v, d, kind, reaction);
    if (shieldBlocks(u, v)) return r; // bloqué : rien n'est dépensé
    for (const e of r.usages) {
      if (e.etat) delete (e.etat === 'marque' ? v : u).rpg.e[e.etat];
      else user(u, e);
      if (e.tour || e.mission || e.etat) signaler(u, e.source, e.regle ? 'armure ignorée' : '+1 dégât');
    }
    return r;
  }
  function apresAttaque(u, v, kind, reaction) {
    if (u.rpg) {
      u.rpg.attaque = true;
      if (v && alive(v) && kind !== 'knife' && regle(u, 'repousse', { cible: v }) && !shieldBlocks(u, v)) repousser(u, v);
      if (alive(u)) evenement(u, 'attaque', { cible: v, kind, reaction });
    }
    if (v && alive(v) && alive(u) && v.t !== u.t && profondeur < 2) {
      const e = trouver(v, 'riposte');
      if (e && canAttack(v, u) && !shieldBlocks(v, u)) {
        user(v, e);
        signaler(v, e.source, 'riposte');
        profondeur++;
        const garde = v.watch;
        attack(v, u, 'shoot', true);
        if (alive(v) && v.loaded) v.watch = garde;
        profondeur--;
      }
    }
  }
  function repousser(u, v) {
    const dx = Math.sign(v.x - u.x),
      dy = Math.sign(v.y - u.y),
      pas = (Math.abs(v.x - u.x) >= Math.abs(v.y - u.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]]).filter(([a, b]) => a || b);
    for (const [a, b] of pas) {
      const q = { x: v.x + a, y: v.y + b };
      if (solid(q.x, q.y) || blocked(v.x, v.y, q.x, q.y) || at(q.x, q.y, v.id)) continue;
      v.watch = null;
      signaler(v, 'Repoussé');
      movementStep(v, q);
      return;
    }
  }

  // ---------- dégâts reçus ----------
  let dernier = {}; // nature du dernier coup, pour les statistiques
  function degatsSubis(u, d, source, { knife, feu, souffle }) {
    dernier = { knife, engin: feu || souffle };
    const parer = (qui, k, texte) => {
      const e = trouver(qui, k);
      if (!e) return false;
      user(qui, e);
      signaler(qui, e.source, texte);
      return true;
    };
    if (u.rpg) {
      if (feu) {
        if (source?.id === u.id && regle(u, 'feuPropre')) return 0;
        return parer(u, 'feu', 'ignore le feu') ? 0 : d;
      }
      if (souffle && regle(u, 'fragiliteSouffle')) d++;
      if (souffle && regle(u, 'souffle')) d--;
      if (d > 0 && u.rpg.e.forteresse) d--;
      if (d > 0 && !knife && parer(u, 'blindage', '−1 dégât')) d--;
    }
    if (d > 0 && !feu && !souffle && source && source.t !== u.t && profondeur < 2) {
      const garde = live(u.t).find(v => v !== u && dist(u, v) === 1 && !v.epuise && regle(v, 'protege'));
      if (garde && parer(garde, 'protege', 'protège ' + nom(u))) {
        d--;
        profondeur++;
        damage(garde, 1, source, { knife });
        profondeur--;
      }
    }
    return d;
  }
  function survit(u) {
    const e = trouver(u, 'survie');
    if (!e) return false;
    user(u, e);
    signaler(u, e.source, 'survit à un coup mortel');
    return true;
  }
  function blesse(u, n, source, { feu }) {
    if (source?.rpg?.stats && source.t !== u.t) source.rpg.stats.degats += n;
    if (!alive(u) || n <= 0) return;
    if (u.rpg?.stats) {
      u.rpg.stats.subis += n;
      if (feu) u.rpg.stats.feu++;
    }
    accuser(source, u);
    stresser(u, cfg().stress.blessure);
    evenement(u, 'blessure', { cible: source });
    for (const v of proches(u)) {
      stresser(v, cfg().stress.allieBlesse, u);
      evenement(v, 'allieBlesse', { cible: u });
    }
  }
  const proches = u => live(u.t).filter(v => v !== u && v.rpg && dist(u, v) <= cfg().stress.proche);
  function accuser(source, u) {
    if (source?.id && source.t !== u.t && !(cfg().coupables ||= []).includes(source.id)) cfg().coupables.push(source.id);
  }

  // ---------- mise à terre, secours, mort ----------
  function tomber(u, source) {
    if (u.sansSecours || u.dog || u.vip || !u.rpg) return false;
    if (u.agent ? !option('aTerre') : !(option('ennemisATerre') && u.rpg.elite)) return false;
    if (u.rpg.rea >= cfg().secours.reanimations + (regle(u, 'revenant') ? 1 : 0)) return false;
    u.hp = 0;
    u.dope = u.dopeHp = u.tase = u.blind = u.pa = 0;
    u.watch = null;
    // tombé pendant son propre tour : ce tour-là ne compte pas, il reste toujours des tours alliés complets
    const reste = Math.max(1, cfg().secours.tours + stat(u, 'delai'));
    u.aTerre = { reste, frais: s.turn === u.t, par: source ? nom(source) : null };
    u.rpg.stats.aTerre++;
    if (s.walk?.id === u.id) walkClose();
    lacherObjectif(u);
    signaler(u, 'À TERRE', `${reste} tour(s) pour le relever`);
    accuser(source, u);
    stresser(u, cfg().stress.aTerre);
    for (const v of live(u.t)) if (v !== u && v.rpg) {
      stresser(v, cfg().stress.allieATerre, u);
      evenement(v, 'allieATerre', { cible: u });
      if (lie(v, u, 'frere') && !v.rpg.n['frere:m']) {
        v.rpg.n['frere:m'] = 1;
        gagner(v, 1);
        signaler(v, 'Frère d’armes', '+1 action pour ' + nom(u));
      }
    }
    crediter(source, u);
    return true;
  }
  function crediter(source, u) {
    if (!source?.rpg || source.t === u.t || !alive(source)) return;
    source.rpg.stats.elim++;
    if (dernier.knife) source.rpg.stats.couteau++;
    if (dernier.engin) source.rpg.stats.grenade++;
    stresser(source, cfg().stress.elimination);
    evenement(source, 'elimination', { cible: u });
    for (const v of enRelation(source, 'rival')) if (!v.rpg.n['rival:t']) {
      v.rpg.n['rival:t'] = 1;
      elancer(v, 1);
      signaler(v, 'Rivalité', '+1 mobilité : pas question de rester derrière');
    }
    for (const v of enRelation(source, 'mentor')) stresser(v, -(cfg().relations?.fierte || 0));
  }
  function mort(u, source, knife) {
    u.mort = { tour: s.mission.tour, par: source && source.t !== u.t ? nom(source) : null, arme: knife ? 'Couteau' : source?.w || null };
    lacherObjectif(u);
    accuser(source, u);
    if (!u.acheve) crediter(source, u);
    for (const v of live(u.t)) if (v !== u && v.rpg) stresser(v, cfg().stress.allieMort * (u.dog ? 0 : 1), u);
  }
  function achever(u) {
    u.aTerre = null;
    u.hp = 1;
    u.sansSecours = true;
    u.acheve = true;
    kill(u, null);
  }
  function peutRelever(u, v) {
    return !!v?.aTerre && v.t === u.t && man(u, v) === 1 && !blocked(u.x, u.y, v.x, v.y) && !at(v.x, v.y) && !solid(v.x, v.y);
  }
  function relever(u, v) {
    v.aTerre = null;
    v.rpg.rea++;
    v.hp = Math.min(pvMax(v), regle(u, 'releveMieux') || lie(u, v, 'protege') ? 2 : cfg().secours.pv);
    v.epuise = true; // il agira à partir du prochain tour allié
    v.rpg.releve = true;
    v.rpg.stats.releves++;
    signaler(v, 'RELEVÉ', 'par ' + nom(u));
    if (u.rpg) {
      u.rpg.stats.sauvetages++;
      (u.rpg.stats.sauves ||= []).push(v.agent || v.id);
      stresser(u, cfg().stress.sauvetage);
      evenement(u, 'sauvetage', { cible: v });
    }
  }

  // ---------- stress ----------
  const seuilCraquage = u => Math.max(50, Math.min(150, cfg().stress.craquage + stat(u, 'seuil')));
  function stresser(u, n, autour = null) {
    if (!n || !option('stress') || u?.rpg?.stress === undefined) return;
    if (n > 0) {
      let p = 100 + stat(u, 'stressGain');
      if (live(u.t).some(v => v !== u && dist(u, v) <= 2 && u.rpg.amis?.includes(v.agent))) p += cfg().stress.partenaire;
      if (enRelation(u, 'rival').some(v => dist(u, v) <= 2)) p += cfg().relations?.tension || 0;
      if (live(u.t).some(v => v !== u && dist(u, v) <= 2 && regle(v, 'auraStress'))) p -= 25;
      // l'ami touché fait plus mal
      if (autour?.agent && u.rpg.amis?.includes(autour.agent)) p += 50;
      n = Math.round((n * Math.max(20, p)) / 100);
    }
    const max = seuilCraquage(u);
    u.rpg.stress = Math.max(0, Math.min(max, u.rpg.stress + n));
    if (u.rpg.stress >= max && !u.rpg.craque && !u.rpg.repit) {
      if (regle(u, 'inebranlable')) {
        u.rpg.stress = cfg().stress.apresCraquage;
        signaler(u, 'Inébranlable', 'garde le contrôle');
      } else if (option('craquages')) {
        u.rpg.craque = typeCraquage(u);
        signaler(u, 'VA CRAQUER', 'à son prochain tour, ' + Effets.CRAQUAGES[u.rpg.craque]);
      }
    }
  }
  const PRIORITES = ['heroique', 'attaque', 'avance', 'repli', 'cachette', 'isolement'];
  function typeCraquage(u) {
    const types = (profil(u).regles.craquage || []).map(e => e.type);
    const t = PRIORITES.find(k => types.includes(k));
    if (t) return t;
    if ((profil(u).evts.debutTour || []).some(e => e.faire.stressAllies && e.faire.rayon >= 99)) return 'meneur';
    if (profil(u).regles.protege) return 'protecteur';
    return 'perteAction';
  }
  // une seule perte de contrôle par tour ; elle coûte une action à l'équipe, jamais les deux
  function craquer() {
    const u = live(s.turn).find(v => v.rpg?.craque);
    if (!u || moving) return;
    const type = u.rpg.craque;
    delete u.rpg.craque;
    u.rpg.stress = Math.min(cfg().stress.apresCraquage, u.rpg.stress);
    u.rpg.repit = cfg().stress.repit;
    u.rpg.stats.craquages++;
    signaler(u, 'CRAQUE', Effets.CRAQUAGES[type]);
    (cfg().annonces ||= []).push({ tour: s.mission.tour, id: u.id, type });
    if (type === 'heroique') {
      gagner(u, 1);
      for (const v of live(u.t)) if (v !== u) stresser(v, -10);
      return;
    }
    payer(1, null);
    const foes = live(enemy(u.t));
    const aller = note => {
      if (gene(u)) return;
      let best = null,
        ici = note({ x: u.x, y: u.y });
      for (const c of paths(u).values()) {
        if (c.some(q => effect(q.x, q.y, 'fire') || piegeContre(u.t, q.x, q.y))) continue;
        const v = note(c.at(-1));
        if (v > ici + 1e-9) [best, ici] = [c, v];
      }
      if (best) move(u, best);
    };
    const routes = routeDistances(foes),
      loin = p => routes.get(key(p.x, p.y)) ?? 40;
    if (type === 'meneur') {
      for (const v of live(u.t)) if (v !== u) stresser(v, -10);
    } else if (type === 'attaque') {
      const t = tactical(u);
      if (t.value > 0 && t.k !== 'burst') attack(u, { x: t.p.x, y: t.p.y }, t.k);
      else aller(p => -loin(p));
    } else if (type === 'avance') aller(p => -loin(p));
    else if (type === 'repli') aller(loin);
    else if (type === 'cachette') aller(p => -foes.filter(e => dist(e, p) <= 8 && ray(e, p, { range: 8, through: true })).length * 20 + loin(p) * 0.1);
    else if (type === 'isolement') aller(p => Math.min(12, ...live(u.t).filter(v => v !== u).map(v => dist(v, p))));
    else if (type === 'protecteur') {
      const v = s.units.find(v => v.t === u.t && v.aTerre) || live(u.t).filter(v => v !== u).sort((a, b) => a.hp - b.hp)[0];
      if (v) {
        const d = routeDistances([v]);
        aller(p => -(d.get(key(p.x, p.y)) ?? 40));
      }
    }
  }

  // ---------- événements ----------
  function gagner(u, n) {
    if (s.turn !== u.t) return void (u.rpg.paProchain = Math.min(cfg().plafonds.gagnees, (u.rpg.paProchain || 0) + n));
    const k = Math.min(n, cfg().plafonds.gagnees - (u.rpg.gagnees || 0));
    if (k <= 0) return;
    u.rpg.gagnees = (u.rpg.gagnees || 0) + k;
    u.pa = (u.pa || 0) + k;
  }
  const elancer = (u, n) => (s.turn === u.t ? (u.rpg.elan = (u.rpg.elan || 0) + n) : (u.rpg.elanProchain = (u.rpg.elanProchain || 0) + n));
  function appliquer(u, f) {
    if (f.pa) gagner(u, f.pa);
    if (f.elan) elancer(u, f.elan);
    if (f.stress) stresser(u, f.stress);
    if (f.recharge) u.loaded = true;
    if (f.etat) u.rpg.e[f.etat] = f.tours || 1;
    if (f.stressAllies || f.elanAllies || f.paAllies)
      for (const v of live(u.t)) {
        if (v === u || !v.rpg || dist(u, v) > f.rayon) continue;
        if (f.stressAllies && !(f.stressAllies < 0 && regle(v, 'ermite'))) stresser(v, f.stressAllies);
        if (f.elanAllies) elancer(v, f.elanAllies);
        if (f.paAllies && !v.epuise) gagner(v, f.paAllies);
      }
  }
  function evenement(u, quand, c = RIEN) {
    const liste = u?.rpg && profil(u).evts[quand];
    if (!liste || profondeur > 3) return;
    profondeur++;
    for (const e of liste) {
      if (!actif(u, e, c)) continue;
      const cible = quand === 'debutMission' || quand === 'debutTour' || quand === 'finTour';
      user(u, e);
      if (!cible || e.faire.pa) signaler(u, e.source, [e.faire.pa && '+' + e.faire.pa + ' action', e.faire.elan && '+' + e.faire.elan + ' mobilité', e.faire.recharge && 'arme rechargée'].filter(Boolean).join(', '));
      appliquer(u, e.faire);
    }
    profondeur--;
  }

  // ---------- déroulement ----------
  function debutMission() {
    const m = s.mission;
    cfg().coupables = [];
    for (const u of s.units) preparer(u);
    for (const u of s.units) evenement(u, 'debutMission');
    for (const p of m.points || []) p.fait = !!p.fait;
  }
  function preparer(u) {
    if (!u.rpg) return;
    Object.assign(u.rpg, { n: {}, e: {}, dep: 0, bouge: false, attaque: false, elan: 0, gagnees: 0, rea: 0, stats: { elim: 0, degats: 0, subis: 0, sauvetages: 0, aTerre: 0, craquages: 0, ramasses: 0, objectifs: 0, feu: 0, couteau: 0, grenade: 0, releves: 0 } });
    for (const k of ['t', 'a', 'act', 'i']) u.rpg[k] ||= [];
    u.pa = 0;
    u.hp = Math.max(1, Math.min(u.hp, pvMax(u)));
    if (u.armor) u.armorMax ??= u.armor;
  }
  function debutTour(t) {
    profondeur = 0;
    for (const u of s.units) if (u.t === t && u.epuise) delete u.epuise;
    for (const u of live(t)) {
      const r = u.rpg;
      if (!r) continue;
      for (const k of Object.keys(r.n)) if (k.endsWith(':t')) delete r.n[k];
      for (const k of Object.keys(r.e)) if (--r.e[k] <= 0) delete r.e[k];
      Object.assign(r, { bouge: false, attaque: false, elan: r.elanProchain || 0, gagnees: 0 });
      delete r.elanProchain;
      if (r.repit) r.repit--;
      u.pa = Math.min(cfg().plafonds.actions, Math.max(0, stat(u, 'action')));
      if (r.paProchain) {
        const n = r.paProchain;
        delete r.paProchain;
        gagner(u, n);
      }
    }
    for (const u of live(t)) {
      if (s.mission.tour > 1 && Effets.CONDITIONS.isole[1](u) && live(t).length > 1) stresser(u, cfg().stress.isolement);
      if (s.mission.tour - (s.mission.reveil || 0) > 8) stresser(u, cfg().stress.longueur);
      evenement(u, 'debutTour');
    }
    if (t === s.mission.camp) {
      craquer();
      check();
    }
  }
  function finTour(t) {
    for (const u of live(t)) {
      evenement(u, 'finTour');
      if (u.pa) u.pa = 0;
    }
    for (const u of [...s.units]) {
      if (u.t !== t || !u.aTerre) continue;
      if (u.aTerre.frais) u.aTerre.frais = false;
      else if (--u.aTerre.reste <= 0) achever(u);
    }
  }
  function deplacement(u) {
    if (!u.rpg) return;
    u.rpg.dep++;
    u.rpg.bouge = true;
  }
  function esquive(v, tireur) {
    const e = trouver(v, 'esquive');
    if (!e) return false;
    user(v, e);
    signaler(v, e.source, 'évite le tir de ' + nom(tireur));
    return true;
  }
  function apresReaction(u, d) {
    if (!alive(u) || !u.loaded || u.watch !== null) return;
    const e = trouver(u, 'doubleReaction');
    if (!e || !canWatch(u)) return;
    user(u, e);
    u.watch = d;
  }
  const angles = (u, d) => (d !== null && d !== undefined && regle(u, 'angle') ? [d, (d + 1) % 8, (d + 7) % 8] : [d]);
  function flash(u) {
    const e = trouver(u, 'flash');
    if (e) {
      user(u, e);
      signaler(u, e.source, 'pas aveuglé');
      return 0;
    }
    return regle(u, 'flashLong') ? 3 : 2;
  }
  function soigne(u, v) {
    const e = trouver(u, 'soinBonus');
    if (!e || v.hp >= pvMax(v)) return;
    user(u, e);
    v.hp++;
    signaler(u, e.source, '+1 PV de plus');
  }
  function ramasse(u) {
    if (u.rpg?.stats) u.rpg.stats.ramasses++;
    evenement(u, 'ramassage');
  }
  function changerArme(u, mod) {
    if (mod) u.wm = mod;
    else delete u.wm;
  }

  // ---------- objectifs ----------
  const pointEn = (u, p) => (s.mission.points || []).find(q => !q.fait && (q.site ? q.x >= 0 && man(u, p) === 0 && inZone(q.site, p.x, p.y) : q.x === p.x && q.y === p.y) && (q.site || man(u, q) === 0 || (man(u, q) === 1 && !blocked(u.x, u.y, q.x, q.y))));
  function lacherObjectif(u) {
    for (const p of s.mission.points || [])
      if (p.porteur === u.id) {
        Object.assign(p, { fait: false, porteur: null, x: u.x, y: u.y, cout: 1 });
        log(`${p.nom} tombe au sol.`);
      }
  }
  function interagir(u, p) {
    const q = pointEn(u, p);
    if (q.genre === 'bombe') poserBombe(u, q);
    q.fait = true;
    if (u.rpg?.stats) u.rpg.stats.objectifs++;
    if (q.genre === 'dossier') q.porteur = u.id;
    if (q.genre === 'otage') {
      const n = humans(u.t).length + 1,
        place = [q, ...placesZones([{ x: q.x, y: q.y, w: 1, h: 1 }])].find(c => !at(c.x, c.y) && !solid(c.x, c.y));
      const o = uniteMission(u.t, n, { ...place, nom: q.nom });
      Object.assign(o, { vip: true, epuise: true, pa: 0 });
      s.units.push(o);
      q.unite = o.id;
    }
    // points d'intérêt : ils servent à toute l'équipe présente
    if (q.genre === 'soins') for (const v of live(u.t)) v.hp = Math.max(v.hp, Math.min(pvMax(v), v.hp + 1));
    if (q.genre === 'gilets') for (const v of live(u.t).filter(v => !v.dog)) {
      v.armorMax = Math.max(1, v.armorMax || 0);
      v.armor = Math.max(v.armor, Math.min(v.armorMax, v.armor + 1));
    }
    if (q.genre === 'alarme') s.mission.vagues = s.mission.vagues.slice(0, 1);
    signaler(u, { bombe: 'BOMBE POSÉE', soins: '+1 PV POUR TOUS', gilets: '+1 ARMURE POUR TOUS', alarme: 'ALARME COUPÉE', coffre: 'OUVERT', terminal: 'SABOTÉ', dossier: 'RÉCUPÉRÉ', otage: 'LIBÉRÉ' }[q.genre] || 'FAIT', q.nom);
    if (objectifsFaits(s.mission))
      for (const v of live(u.t)) {
        stresser(v, cfg().stress.objectif);
        evenement(v, 'objectif');
      }
  }
  const dansSortie = u => (s.mission.sortie || []).some(z => inZone(z, u.x, u.y));

  // ---------- actions spéciales ----------
  // « relever », « interagir » et « evacuer » sont ouvertes à tous ; les autres sont les aptitudes actives équipées
  const COMMUNES = {
    relever: { nom: 'Relever', cible: 'à terre', cout: 1 },
    interagir: { nom: 'Agir sur l’objectif', cible: 'case' },
    evacuer: { nom: 'Évacuer', cible: 'soi', cout: 1 }
  };
  function coutActif(u, id, p) {
    if (id === 'interagir') {
      const q = p ? pointEn(u, p) : (s.mission.points || []).find(q => pointEn(u, q));
      return cout(u, 'interagir', q?.cout || 1);
    }
    if (id === 'relever') {
      const l = s.units.filter(v => peutRelever(u, v) && (!p || (v.x === p.x && v.y === p.y)));
      return l.length ? Math.min(...l.map(v => coutRelever(u, v))) : cout(u, 'relever', 1);
    }
    return COMMUNES[id] ? cout(u, id, COMMUNES[id].cout) : APTITUDES[id].actif.cout;
  }
  const limites = id => ({ ...APTITUDES[id].actif, id: 'actif-' + id });
  const restantes = (u, id) => {
    const a = limites(id);
    return Math.min(a.tour ? a.tour - (u.rpg.n[a.id + ':t'] || 0) : 99, a.mission ? a.mission - (u.rpg.n[a.id + ':m'] || 0) : 99);
  };
  function pret(u, id) {
    if (!alive(u) || u.dog || s.stage !== 'play' || u.t !== s.turn || gene(u)) return false;
    if (!COMMUNES[id] && !(u.rpg?.act.includes(id) && libre(u, limites(id)))) return false;
    return paUnite(u) >= coutActif(u, id);
  }
  function cible(u, id, p) {
    if (!pret(u, id) || !p || !inside(p.x, p.y)) return false;
    if (id === 'relever') return peutRelever(u, s.units.find(v => v.aTerre && v.x === p.x && v.y === p.y)) && paUnite(u) >= coutActif(u, id, p);
    if (id === 'interagir') {
      const q = pointEn(u, p);
      return !!q && !u.vip && paUnite(u) >= coutActif(u, id, p);
    }
    const ici = p.x === u.x && p.y === u.y;
    if (id === 'evacuer') return ici && dansSortie(u) && (s.mission.tour > 1 || enCalme());
    const a = APTITUDES[id].actif,
      v = a.cible === 'à terre' ? s.units.find(x => x.aTerre && x.x === p.x && x.y === p.y) : at(p.x, p.y),
      d = dist(u, p);
    if (a.cible === 'soi') return ici;
    if (d > a.portee || (a.vue && !ray(u, p, { range: a.portee, through: true, libre: true }))) return false;
    if (a.cible === 'case') return a.faire.bond ? man(u, p) <= a.portee && !ici && !solid(p.x, p.y) && !at(p.x, p.y) : casePose(u, p, 'Caisse');
    if (!v || (v === u && !a.soi)) return false;
    if (a.cible === 'ennemi') return v.t !== u.t;
    if (v.t !== u.t) return false;
    if (a.cible === 'allié') {
      if (a.portee === 1 && !ici && !voisin(u, p)) return false;
      if (a.faire.soin) return v.hp - (v.dopeHp || 0) < pvMax(v);
      if (a.faire.armure) return v.armor < (v.armorMax || 0);
      if (a.faire.pa) return !!v.rpg && !v.epuise && !v.vip && (v.rpg.gagnees || 0) < cfg().plafonds.gagnees;
      return !!v.rpg && (v.rpg.stress || 0) > 0;
    }
    if (a.faire.ramener) return d > 1 && placeVoisine(u) !== undefined;
    return man(u, p) === 1 && !blocked(u.x, u.y, p.x, p.y);
  }
  const placeVoisine = u => orth.map(([x, y]) => ({ x: u.x + x, y: u.y + y })).find(q => !solid(q.x, q.y) && !blocked(u.x, u.y, q.x, q.y) && !at(q.x, q.y) && !s.units.some(v => v.aTerre && v.x === q.x && v.y === q.y));
  function cibles(u, id) {
    const out = [];
    if (!pret(u, id)) return out;
    const r = COMMUNES[id] ? 1 : APTITUDES[id].actif.portee || 0;
    for (let y = u.y - r; y <= u.y + r; y++) for (let x = u.x - r; x <= u.x + r; x++) if (cible(u, id, { x, y })) out.push({ x, y });
    return out;
  }
  function activer(u, id, p) {
    if (!cible(u, id, p)) return false;
    walkClose();
    u.watch = null;
    if (id === 'relever') {
      const v = s.units.find(v => v.aTerre && v.x === p.x && v.y === p.y),
        n = lie(u, v, 'dette') ? 0 : consommerCout(u, 'relever', 1);
      if (lie(u, v, 'dette')) signaler(u, 'Dette de vie', 'relève gratuitement');
      relever(u, v);
      check();
      spend(n, u);
      return true;
    }
    if (id === 'interagir') {
      const calme = enCalme(),
        n = consommerCout(u, 'interagir', pointEn(u, p).cout || 1);
      interagir(u, p);
      check();
      spend(calme ? 0 : n, u); // bombe posée au calme : le combat commence, avec un tour complet
      return true;
    }
    if (id === 'evacuer') {
      const n = consommerCout(u, 'evacuer', 1);
      signaler(u, 'ÉVACUÉ');
      stresser(u, cfg().stress.extraction);
      u.evacue = true;
      u.sortie = { x: u.x, y: u.y };
      u.x = u.y = -1;
      check();
      spend(n, null);
      return true;
    }
    const d = APTITUDES[id],
      a = d.actif,
      f = a.faire,
      v = a.cible === 'à terre' ? s.units.find(x => x.aTerre && x.x === p.x && x.y === p.y) : at(p.x, p.y);
    user(u, limites(id));
    signaler(u, d.nom, v && v !== u ? nom(v) : '');
    if (a.cible === 'soi') appliquer(u, f);
    if (f.fumee) s.effects.push({ type: 'smoke', cells: area(u), owner: u.t, left: 2, source: u.id });
    if (f.caisse) {
      s.crates.push(key(p.x, p.y));
      s.posees.push(key(p.x, p.y));
      animate(u, p, 'crateSet', 'CAISSE');
    }
    if (f.bond) {
      deplacement(u);
      animate(u, p, 'jetpack');
      movementStep(u, p);
    }
    if (a.cible === 'allié') {
      if (f.soin) {
        const n = Math.min(f.soin, pvMax(v) - v.hp);
        v.hp += n;
        animate(u, v, 'heal', '+' + n + ' PV');
        soigne(u, v);
      }
      if (f.armure) v.armor = Math.min(v.armorMax || v.armor, v.armor + f.armure);
      if (f.stress) stresser(v, f.stress);
      if (f.pa) gagner(v, f.pa);
      if (f.elan) elancer(v, f.elan);
    }
    if (a.cible === 'à terre') {
      if (f.delai) v.aTerre.reste += f.delai;
      if (f.ramener) Object.assign(v, placeVoisine(u));
    }
    if (a.cible === 'ennemi') {
      if (f.etat) (v.rpg ||= { t: [], a: [], act: [], i: [], n: {}, e: {}, stats: {} }).e[f.etat] = f.tours || 1;
      if (f.brouille) {
        v.watch = null;
        if (statsArme(v).reload) v.loaded = false;
      }
      if (f.degats) {
        noteCause(d.nom);
        animate(u, v, 'fire', 'BOUM');
        damage(v, f.degats, u, { from: { x: v.x, y: v.y }, souffle: true });
      }
    }
    check();
    spend(a.cout, u);
    return true;
  }
  // préférence de l'IA pour cette cible
  const attrait = u => (u?.rpg ? (profil(u).regles.provocation ? 1.4 : 1) * (profil(u).regles.discret ? 0.65 : 1) * (u.vip ? 0.5 : 1) : 1);
  // prévision exacte d'une attaque directe, pour l'interface
  function apercu(u, v, kind = 'shoot') {
    const bloque = shieldBlocks(u, v),
      base = kind === 'knife' ? 1 : kind === 'burst' ? 3 : kind === 'poing' ? 2 : u.w === 'Minigun' ? Math.min(u.cad + 1, 3) : statsArme(u).d,
      direct = kind === 'knife' || !['Flammes', 'Roquettes'].includes(u.w),
      c = direct ? calcul(u, v, base, kind, false) : { d: base, perce: u.w === 'Flammes', usages: [] };
    let d = c.d;
    if (v.rpg?.n) {
      if (v.rpg.e.forteresse && direct) d--;
      if (direct && kind !== 'knife' && d > 0 && regle(v, 'blindage')) d--;
    }
    const absorbe = kind === 'knife' || c.perce ? 0 : Math.min(v.armor, d),
      pv = Math.max(0, v.hp - (d - absorbe));
    return { bloque, d: Math.max(0, d), absorbe, pv: bloque ? v.hp : pv, effets: c.usages.map(e => e.source) };
  }
  return {
    AMELIORATIONS, NOMS_PLUS, COMMUNES, profil, stat: lire, valeur: stat, regle, arme, mobilite, pvBase, cout, consommerCout, prevoir, attaque, apresAttaque,
    degatsSubis, survit, blesse, tomber, mort, relever, stresser, seuilCraquage, typeCraquage, debutMission, debutTour, finTour, deplacement,
    esquive, apresReaction, angles, flash, soigne, ramasse, changerArme, grenadeGardee: () => false, cible, cibles, lie, pret, activer, coutActif, restantes,
    apercu, attrait, dansSortie, pointEn, evenement, nom, appliquer, achever, option, preparer
  };
})();
// barbelés et mines ignorés : seule règle de déplacement modifiée
{
  const commun = entrerPiege;
  entrerPiege = function (u) {
    if (alive(u) && piegeEn(u.x, u.y) && rpg()?.regle(u, 'piege')) return;
    commun(u);
  };
}
