// CAMPAGNE — vocabulaire des effets : caractéristiques, conditions, événements et règles, avec leur texte exact.
// Un contenu (trait, aptitude, implant, modification) ne contient que ces mots ; Effets.valider refuse tout le reste.
const Effets = (() => {
  const signe = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const liste = v => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  const pluriel = (n, mot) => `${n} ${mot}${Math.abs(n) > 1 ? 's' : ''}`;
  // ---------- caractéristiques ----------
  // combat : lues par le moteur ; qg : lues au quartier général
  const STATS = {
    pv: v => `${signe(v)} PV maximum`,
    mobilite: v => `${signe(v)} case${Math.abs(v) > 1 ? 's' : ''} par déplacement`,
    portee: v => `${signe(v)} de portée`,
    degats: v => `${signe(v)} dégât`,
    lancer: v => `${signe(v)} case${Math.abs(v) > 1 ? 's' : ''} de portée de lancer`,
    action: v => `${signe(v)} ${v > 1 ? 'actions personnelles' : 'action personnelle'} à chaque tour`,
    delai: v => `${signe(v)} tour${Math.abs(v) > 1 ? 's' : ''} de survie à terre`,
    stressGain: v => `${signe(v)} % de stress reçu`,
    seuil: v => (v > 0 ? `craque ${v} points plus tard` : `craque ${-v} points plus tôt`),
    stressRepos: v => `${signe(v)} % de récupération du stress au QG`,
    stressMission: v => `${signe(v)} de stress à la fin de chaque mission`,
    stressDefaite: v => `${signe(v)} de stress après une défaite ou un repli`,
    stressSuite: v => `${signe(v)} de stress en partant deux missions de suite`,
    xp: v => `${signe(v)} % d’XP`,
    xpRecrues: v => `${signe(v)} % d’XP pour les coéquipiers de niveau inférieur`,
    xpReserve: v => `gagne ${v} XP par mission en restant au QG`,
    xpInitiale: v => `arrive avec ${v} XP`,
    capacite: v => `${signe(v)} de capacité cybernétique`,
    coutImplant: v => `${signe(v)} % sur le prix de ses implants`,
    soins: v => `${signe(v)} mission${Math.abs(v) > 1 ? 's' : ''} d’indisponibilité après une blessure`,
    soinsGraves: v => `${signe(v)} mission${Math.abs(v) > 1 ? 's' : ''} d’indisponibilité après une blessure grave`,
    coutSoin: v => `${signe(v)} % sur ses soins accélérés`,
    reparation: v => `${signe(v)} % sur toutes les réparations (meilleur agent)`,
    achat: v => `${signe(v)} % sur les achats de l’armurerie (meilleur agent)`,
    prime: v => `${signe(v)} € par mission réussie`,
    frais: v => `coûte ${v} € après chaque mission`,
    palier: v => `accède aux aptitudes ${-v} niveaux plus tôt`,
    pointsBonus: v => `${signe(v)} point d’aptitude tous les 5 niveaux`,
    actives: v => `${signe(v)} aptitude active équipée`
  };
  const QG = Object.keys(STATS).slice(Object.keys(STATS).indexOf('stressRepos'));
  // un effet ne sert à rien si le système qu'il modifie est coupé : le contenu correspondant n'est alors pas proposé
  const seulement = (f, ...ks) => Object.keys(f).every(k => ks.includes(k));
  function utile(e, o) {
    if (liste(e.si).includes('stress50') && !o.stress) return false;
    if (liste(e.si).includes('allieATerre') && !o.aTerre) return false;
    if (e.stat) {
      if (/^(stress|seuil)/.test(e.stat)) return !!o.stress && (e.stat !== 'seuil' || !!o.craquages);
      if (['capacite', 'coutImplant'].includes(e.stat)) return !!o.implants;
      if (['soins', 'soinsGraves', 'coutSoin'].includes(e.stat)) return !!o.blessures;
      if (['palier', 'pointsBonus', 'actives'].includes(e.stat)) return !!o.aptitudes;
      if (e.stat === 'delai') return !!o.aTerre;
      if (e.stat === 'reparation') return !!o.reparations;
      return true;
    }
    if (e.quand) {
      if (['sauvetage', 'allieATerre'].includes(e.quand) && !o.aTerre) return false;
      return !!o.stress || !seulement(e.faire, 'stress', 'stressAllies', 'rayon');
    }
    if (['craquage', 'inebranlable'].includes(e.regle)) return !!o.stress && !!o.craquages;
    if (['ermite', 'auraStress'].includes(e.regle)) return !!o.stress;
    if (['revenant', 'releveMieux'].includes(e.regle) || e.quoi === 'relever') return !!o.aTerre;
    return true;
  }
  function actifUtile(a, o) {
    if (a.cible === 'à terre') return !!o.aTerre;
    return !!o.stress || !seulement(a.faire, 'stress', 'stressAllies', 'rayon');
  }
  // traits : tous les effets doivent servir (sinon un trait mixte perd sa contrepartie) ; reste : au moins un
  const traitUtile = (t, o) => t.effets.every(e => utile(e, o));
  const contenuUtile = (d, o) => (d.actif && actifUtile(d.actif, o)) || d.effets.some(e => utile(e, o));
  // ---------- conditions ----------
  const solitude = u => !live(u.t).some(v => v !== u && dist(u, v) <= 3);
  const CONDITIONS = {
    tour1: ['au premier tour', () => s.mission.tour === 1],
    tour4: ['au quatrième tour', () => s.mission.tour === 4],
    tard: ['à partir du cinquième tour', () => s.mission.tour >= 5],
    tourPair: ['aux tours pairs', () => s.mission.tour % 2 === 0],
    tourImpair: ['aux tours impairs', () => s.mission.tour % 2 === 1],
    premierDep: ['pour son premier déplacement de la mission', u => (s.walk?.id === u.id || moving ? u.rpg.dep <= 1 : u.rpg.dep === 0)],
    immobile: ['s’il ne s’est pas déplacé ce tour', u => !u.rpg.bouge],
    sansArmure: ['sans armure', u => !u.armor],
    avecArmure: ['avec une armure', u => u.armor > 0],
    pv1: ['à 1 PV', u => u.hp === 1],
    blesse: ['s’il est blessé', u => u.hp < pvMax(u)],
    seul: ['s’il est le dernier debout', u => live(u.t).length === 1 && humans(u.t).length > 1],
    isole: ['sans allié à moins de 4 cases', solitude],
    entoure: ['avec un allié sur une case voisine', u => live(u.t).some(v => v !== u && dist(u, v) === 1)],
    inferiorite: ['en infériorité numérique', u => live(u.t).length < live(enemy(u.t)).length],
    confine: ['dans un endroit étroit (2 côtés bouchés)', u => orth.filter(([x, y]) => solid(u.x + x, u.y + y) || blocked(u.x, u.y, u.x + x, u.y + y)).length >= 2],
    presFeu: ['à moins de 3 cases d’un feu', u => s.effects.some(e => e.type === 'fire' && e.cells.some(k => { const [x, y] = k.split(',').map(Number); return dist(u, { x, y }) <= 2; }))],
    stress50: ['à partir de 50 de stress', u => (u.rpg.stress || 0) >= 50],
    allieATerre: ['quand un allié est à terre', u => s.units.some(v => v.t === u.t && v.aTerre)],
    objectifFait: ['une fois l’objectif rempli', () => !!s.mission.points?.some(p => !p.bonus) && objectifsFaits(s.mission)],
    sansAttaque: ['s’il n’a pas attaqué ce tour', u => !u.rpg.attaque],
    reaction: ['en surveillance', (u, c) => !!c.reaction],
    cibleBlessee: ['sur une cible blessée', (u, c) => !!c.cible && c.cible.hp < pvMax(c.cible)],
    cibleArmee: ['sur une cible en armure', (u, c) => !!c.cible && c.cible.armor > 0],
    cibleIsolee: ['sur une cible isolée', (u, c) => !!c.cible && solitude(c.cible)],
    cibleDistraite: ['sur une cible aveuglée ou en surveillance', (u, c) => !!c.cible && (c.cible.blind > 0 || c.cible.watch !== null)],
    cibleCoupable: ['sur un ennemi qui a blessé un allié', (u, c) => !!c.cible && !!s.mission.rpg.coupables?.includes(c.cible.id)],
    debutant: ['avant le niveau 5', a => (a.niveau || 1) < 5]
  };
  // ---------- événements et conséquences ----------
  const EVENEMENTS = {
    debutMission: 'au début de la mission', debutTour: 'au début de son tour', finTour: 'à la fin de son tour',
    elimination: 'quand il élimine un ennemi', attaque: 'après une attaque', blessure: 'quand il perd des PV',
    allieBlesse: 'quand un allié proche est blessé', allieATerre: 'quand un allié tombe à terre', sauvetage: 'quand il relève un allié',
    objectif: 'quand un objectif est rempli', ramassage: 'quand il ramasse un objet'
  };
  const autour = f => (f.rayon >= 99 ? 'tous les alliés' : `les alliés à ${f.rayon} case${f.rayon > 1 ? 's' : ''}`);
  const FAIRE = {
    pa: v => `${signe(v)} ${v > 1 ? 'actions personnelles' : 'action personnelle'}`,
    elan: v => `${signe(v)} case${v > 1 ? 's' : ''} par déplacement ce tour`,
    stress: v => `${signe(v)} de stress`,
    stressAllies: (v, f) => `${signe(v)} de stress pour ${autour(f)}`,
    elanAllies: (v, f) => `${signe(v)} case${v > 1 ? 's' : ''} par déplacement pour ${autour(f)}`,
    paAllies: (v, f) => `${signe(v)} ${v > 1 ? 'actions personnelles' : 'action personnelle'} pour ${autour(f)}`,
    recharge: () => 'arme rechargée',
    soin: v => `rend ${v} PV`,
    armure: v => `répare ${v} point d’armure`,
    delai: v => `${signe(v)} tours de survie à terre`,
    degats: v => `${v} dégât, même derrière un obstacle`,
    etat: (v, f) => ({
      concentre: 'son prochain tir fait +1 dégât, avant son prochain tour',
      forteresse: '−1 dégât sur chaque coup reçu jusqu’à son prochain tour',
      marque: 'la prochaine attaque alliée contre cette cible fait +1 dégât'
    })[v],
    bond: () => 'saute par-dessus murs, caisses et unités',
    caisse: () => 'pose une caisse',
    fumee: () => 'fumée autour de lui pendant 2 tours adverses',
    brouille: () => 'annule la surveillance de la cible et décharge son arme à recharger',
    ramener: () => 'ramène un allié à terre sur une case voisine'
  };
  // ---------- règles ----------
  const QUOI = {
    ramassage: 'ramasser un objet', grenade: 'lancer une grenade', relever: 'relever un allié', interagir: 'agir sur un objectif',
    don: 'donner un objet', deplacement: 'se déplacer', evacuer: 'évacuer', surveillance: 'surveiller'
  };
  const REGLES = {
    cout: e => `${QUOI[e.quoi]} coûte ${Math.abs(e.v)} action de ${e.v < 0 ? 'moins' : 'plus'}`,
    esquive: () => 'évite un tir de surveillance',
    renseignement: () => 'révèle l’équipement et le rôle exacts des ennemis avant la mission',
    piege: () => 'ignore les barbelés et les mines',
    feuPropre: () => 'insensible à son propre feu',
    feu: () => 'ignore les dégâts du feu',
    souffle: () => '−1 dégât sur chaque explosion',
    fragiliteSouffle: () => '+1 dégât sur chaque explosion',
    percee: () => 'l’attaque ignore l’armure',
    riposte: () => 'riposte à une attaque s’il survit et peut toucher l’attaquant',
    protege: () => 'prend 1 dégât à la place d’un allié voisin attaqué',
    blindage: () => '−1 dégât sur un coup reçu (sauf feu)',
    flash: () => 'n’est pas aveuglé par une flashbang',
    flashLong: () => 'aveuglé un tour de plus',
    angle: () => 'sa surveillance couvre 3 directions voisines',
    sansSurveillance: () => 'ne peut pas surveiller',
    survie: () => 'survit à un coup mortel avec 1 PV',
    provocation: () => 'l’ennemi le vise en priorité',
    discret: () => 'l’ennemi préfère viser un autre agent',
    soinBonus: () => 'ses soins rendent 1 PV de plus',
    ermite: () => 'ne profite pas du réconfort des alliés',
    revenant: () => 'peut être relevé une fois de plus par mission',
    releveMieux: () => 'relève les alliés avec 2 PV',
    inebranlable: () => 'ne perd jamais le contrôle',
    craquage: e => 's’il craque : ' + CRAQUAGES[e.type],
    repousse: () => 'repousse d’une case la cible touchée',
    boutPortant: () => 'tire même avec un ennemi voisin',
    doubleReaction: () => 'reste en surveillance après son tir de surveillance',
    auraStress: () => 'les alliés à 2 cases reçoivent 25 % de stress en moins'
  };
  const CRAQUAGES = {
    heroique: 'sursaut héroïque, une action de plus et les alliés se calment', meneur: 'il harangue les autres, qui se calment',
    attaque: 'il attaque la meilleure cible à portée', avance: 'il fonce vers l’ennemi', repli: 'il recule le plus loin possible',
    cachette: 'il court se mettre à l’abri', isolement: 'il s’éloigne des autres', protecteur: 'il court vers l’allié le plus mal en point',
    perteAction: 'il se fige et l’équipe perd une action'
  };
  // ---------- textes ----------
  function decrire(e) {
    const morceaux = [];
    if (e.stat) morceaux.push(STATS[e.stat](e.v));
    else if (e.regle) morceaux.push(REGLES[e.regle](e));
    else morceaux.push(EVENEMENTS[e.quand] + (e.si ? ' ' + liste(e.si).map(c => CONDITIONS[c][0]).join(', ') : '') + ' : ' + faire(e.faire));
    if (e.genre === 'couteau') morceaux.push('au couteau');
    if (e.armes) morceaux.push('(' + e.armes.map(k => (k === 'Double' ? 'Double pistolet' : k)).join(', ') + ')');
    if (e.si && !e.quand) morceaux.push(liste(e.si).map(c => CONDITIONS[c][0]).join(', '));
    const lim = [e.tour && `${e.tour} fois par tour`, e.mission && `${e.mission} fois par mission`].filter(Boolean).join(', ');
    const t = morceaux.join(' ') + (lim ? `, ${lim}` : '');
    return t[0].toUpperCase() + t.slice(1) + '.';
  }
  const faire = f => Object.entries(f).filter(([k]) => FAIRE[k]).map(([k, v]) => FAIRE[k](v, f)).join(', ');
  const CIBLES = { soi: 'sur lui-même', 'allié': 'un allié', 'à terre': 'un allié à terre', ennemi: 'un ennemi', case: 'une case' };
  function decrireActif(a) {
    const lim = [a.tour && `${a.tour} fois par tour`, a.mission && `${a.mission} fois par mission`].filter(Boolean).join(', ');
    const t = `${a.cout ? pluriel(a.cout, 'action') : 'Gratuit'}, ${CIBLES[a.cible]}${a.portee ? ` à ${pluriel(a.portee, 'case')}` : ''}${a.vue ? ' en ligne de vue' : ''} : ${faire(a.faire)}${lim ? ` (${lim})` : ''}.`;
    return t[0].toUpperCase() + t.slice(1);
  }
  const texte = d => [...(d.actif ? [decrireActif(d.actif)] : []), ...d.effets.map(decrire)];
  // ---------- contrôle du catalogue ----------
  function valider() {
    const err = [];
    const effet = (ou, e) => {
      const n = [e.stat, e.quand, e.regle].filter(Boolean).length;
      if (n !== 1) return err.push(`${ou} : effet sans type clair`);
      if (e.stat && (!Object.hasOwn(STATS, e.stat) || !Number.isFinite(e.v))) err.push(`${ou} : caractéristique ${e.stat} inconnue`);
      if (e.regle && !Object.hasOwn(REGLES, e.regle)) err.push(`${ou} : règle ${e.regle} inconnue`);
      if (e.regle === 'cout' && !Object.hasOwn(QUOI, e.quoi)) err.push(`${ou} : coût ${e.quoi} inconnu`);
      if (e.regle === 'craquage' && !Object.hasOwn(CRAQUAGES, e.type)) err.push(`${ou} : craquage ${e.type} inconnu`);
      if (e.quand && !Object.hasOwn(EVENEMENTS, e.quand)) err.push(`${ou} : événement ${e.quand} inconnu`);
      if (e.quand && !consequences(e.faire)) err.push(`${ou} : conséquence inconnue`);
      if (e.quand && e.faire.pa && !e.tour && !e.mission && !['debutTour', 'debutMission'].includes(e.quand)) err.push(`${ou} : gain d’action sans limite`);
      for (const c of liste(e.si)) if (!Object.hasOwn(CONDITIONS, c)) err.push(`${ou} : condition ${c} inconnue`);
      if (QG.includes(e.stat) && liste(e.si).some(c => c !== 'debutant')) err.push(`${ou} : condition de combat sur une valeur du QG`);
      for (const w of e.armes || []) if (!Object.hasOwn(W, w)) err.push(`${ou} : arme ${w} inconnue`);
      const connus = ['stat', 'v', 'quand', 'faire', 'regle', 'si', 'armes', 'genre', 'tour', 'mission', 'quoi', 'type'];
      for (const k of Object.keys(e)) if (!connus.includes(k)) err.push(`${ou} : champ ${k} inconnu`);
    };
    const consequences = f => f && Object.keys(f).every(k => Object.hasOwn(FAIRE, k) || ['rayon', 'tours'].includes(k));
    const noms = new Map();
    for (const [genre, cat] of [['trait', TRAITS], ['aptitude', APTITUDES], ['implant', IMPLANTS], ['modification', MODIFS]])
      for (const [cle, d] of Object.entries(cat)) {
        const ou = `${genre} ${cle}`;
        if (d.id !== cle) err.push(`${ou} : identifiant incohérent`);
        if (!d.nom || !d.mot) err.push(`${ou} : texte manquant`);
        if (noms.has(genre + d.nom)) err.push(`${ou} : nom déjà pris par ${noms.get(genre + d.nom)}`);
        noms.set(genre + d.nom, cle);
        if (!d.effets.length && !d.actif) err.push(`${ou} : aucun effet`);
        for (const e of d.effets) effet(ou, e);
        if (d.actif && (!consequences(d.actif.faire) || !CIBLES[d.actif.cible])) err.push(`${ou} : action invalide`);
        if (d.actif && !d.actif.tour && !d.actif.mission) err.push(`${ou} : action sans limite`);
      }
    for (const t of Object.values(TRAITS)) for (const i of t.incompatibles) if (!TRAITS[i]) err.push(`trait ${t.id} : incompatible avec ${i}, inconnu`);
    for (const a of Object.values(APTITUDES)) {
      if (!FAMILLES[a.famille] || !PALIERS.includes(a.palier)) err.push(`aptitude ${a.id} : famille ou palier inconnu`);
      const vus = new Set();
      const monter = id => {
        if (!APTITUDES[id]) return err.push(`aptitude ${a.id} : prérequis ${id} inconnu`);
        if (vus.has(id)) return err.push(`aptitude ${a.id} : prérequis en boucle`);
        vus.add(id);
        if (PALIERS.indexOf(APTITUDES[id].palier) > PALIERS.indexOf(a.palier)) err.push(`aptitude ${a.id} : prérequis ${id} d’un palier supérieur`);
        APTITUDES[id].prerequis.forEach(monter);
      };
      a.prerequis.forEach(monter);
    }
    for (const i of Object.values(IMPLANTS)) if (i.place !== 'bras' && !EMPLACEMENTS[i.place]) err.push(`implant ${i.id} : emplacement inconnu`);
    for (const m of Object.values(MODIFS)) for (const k of m.pour) if (!W[k] && !(k in ARMURES)) err.push(`modification ${m.id} : objet ${k} inconnu`);
    return err;
  }
  return { STATS, CONDITIONS, EVENEMENTS, CRAQUAGES, decrire, decrireActif, texte, valider, liste, utile, traitUtile, contenuUtile };
})();
