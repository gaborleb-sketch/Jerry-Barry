// CAMPAGNE « Guerre secrète » — données d'une campagne, quartier général, calendrier et sauvegardes. Aucun affichage ici.
// S'appuie sur les armes et les prix de regles/regles.js ; n'en recopie aucun. Réglages : campagne/config.js.
// Chaque opération vérifie tout avant de modifier : elle réussit entièrement ou ne change rien.
const Campagne = (() => {
  const VERSION = 2,
    CLE = 'jb-campagnes-v1',
    CLE_SECOURS = 'jb-campagnes-secours'; // copie des parties d'une ancienne version, avant conversion
  // jamais vendus : pas d'objectif de bombe en mission ; les chiens auront leurs règles plus tard
  const HORS_ARMURERIE = ['Chien', 'Nonos', 'Kit', 'Pistolet'];
  // Les factions jouent pareil pour l'instant ; `mods` et `budget` permettront de les différencier.
  const FACTIONS = { J: { nom: 'Jerry', mods: {}, budget: 0 }, B: { nom: 'Barry', mods: {}, budget: 0 } };
  const DIFFICULTES = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
  // La difficulté change la force de la troupe ennemie. Les ennemis réfléchissent autant partout.
  const EFFECTIF = { facile: 0.75, normal: 1, difficile: 1.3 };
  const reglagesMission = (c, d = c.difficulte) => ({ ...cfg(c).missions, ennemis: cfg(c).missions.ennemis * EFFECTIF[d] });
  // Parcours d'introduction : chaque étape donne sa mission ; `libre` est la campagne ouverte.
  const ETAPES = ['mission1', 'mission2', 'libre'];
  const MISSION_ETAPE = { mission1: 'demo3', mission2: 'demo5' };
  const cfg = c => Equilibrage.de(c);
  const opt = c => c.options;
  const plein = (c, a, v) => Math.round((v * (100 + Agents.valeur(a, 'coutSoin', opt(c)))) / 100);

  // ----- création -----
  function inscrire(c, a) {
    const n = c.prochainAgent++;
    a.id = 'a' + n;
    a.matricule = c.faction + '-' + String(n).padStart(3, '0');
    a.recrute = c.semaine;
    a.historique.push({ s: c.semaine, t: 'Recruté' });
    c.agents.push(a);
    return a;
  }
  const noms = c => [...c.agents, ...c.memorial.map(m => m.agent), ...c.candidats].map(a => a.prenom + ' ' + a.nom);
  const tirer = (c, plus = {}) => Agents.generer(Agents.alea(c), { cfg: cfg(c), o: opt(c), faction: c.faction, noms: noms(c), ...plus });
  function creer({ faction = 'J', difficulte = 'normal', ironman = false, sansTutoriel = false, preset = 'rpg', options = null, reglages = {}, graine = null } = {}, maintenant = Date.now()) {
    if (!Object.hasOwn(FACTIONS, faction) || !Object.hasOwn(DIFFICULTES, difficulte) || !Object.hasOwn(Equilibrage.PREREGLAGES, preset))
      throw new Error('Paramètres de campagne invalides.');
    const c = {
      version: VERSION,
      id: 'c' + maintenant.toString(36),
      creee: maintenant,
      modifiee: maintenant,
      faction,
      difficulte,
      preset,
      options: { ...Equilibrage.PREREGLAGES[preset].options, ...options },
      reglages,
      parametres: { ironman: !!ironman, sansTutoriel: !!sansTutoriel },
      graine: (graine ?? maintenant) | 0,
      etape: sansTutoriel ? 'libre' : 'mission1',
      aidesVues: [],
      semaine: 1,
      budget: 0,
      prochainAgent: 1,
      agents: [],
      escouade: [],
      candidats: [],
      candidatsVus: [],
      tableau: [],
      stock: [],
      memorial: [],
      relations: {}, // points d'affinité par paire
      attaches: {}, // liens particuliers par paire (dette, mentor, rivalité…)
      evenement: null,
      bilan: { victoires: 0, defaites: 0, morts: 0, gagne: 0 },
      dernierResultat: null,
      combat: null // état du moteur quand une mission est en cours
    };
    c.budget = cfg(c).economie.budget + FACTIONS[faction].budget;
    // départ égal pour tous : des communs, et un rare pour finir
    const n = cfg(c).effectif.depart;
    for (let i = 0; i < n; i++) inscrire(c, tirer(c, { rarete: opt(c).raretes && i === n - 1 && n > 1 ? 'rare' : 'commun' }));
    c.escouade = c.agents.slice(0, cfg(c).effectif.escouadeMax).map(a => a.id);
    renouvelerCandidats(c);
    renouvelerTableau(c);
    return c;
  }
  const agent = (c, id) => c.agents.find(a => a.id === id);
  const recrutementOuvert = c => c.etape === 'libre';
  const armurerieOuverte = c => c.etape !== 'mission1';
  const libre = c => !c.combat;
  const disponible = a => !a.indispo && !a.chirurgie;
  function etat(a) {
    if (a.chirurgie) return 'Au bloc';
    if (a.indispo) return a.blessure === 'grave' ? 'Gravement blessé' : 'Blessé';
    return 'Disponible';
  }

  // ----- stock et armurerie -----
  // une pièce : { k, mod?, usure? } ; mod = modification d'atelier ou objet unique ; usure = points d'armure perdus
  const genre = k => (W[k] ? 'arme' : k in ARMURES ? 'armure' : 'objet');
  const NIVEAU_ARMURE = { 'Légère': 1, Lourde: 2 };
  const prixBase = k => W[k]?.p ?? ARMURES[k] ?? prixObjet(k);
  const nomPiece = p => (p.mod && MODIFS[p.mod].unique ? MODIFS[p.mod].nom : (p.k in ARMURES ? 'Armure ' + p.k.toLowerCase() : nomObjet(p.k)) + (p.mod ? `, ${MODIFS[p.mod].nom}` : ''));
  const piece = (k, mod, usure) => ({ k, ...(mod ? { mod } : {}), ...(usure > 0 ? { usure } : {}) });
  const meilleur = (c, stat) => Math.min(0, ...c.agents.map(a => Agents.valeur(a, stat, opt(c))));
  const prixAchat = (c, k) => Math.round((prixBase(k) * (100 + meilleur(c, 'achat'))) / 100);
  const prixVente = (c, p) => {
    const m = MODIFS[p.mod],
      base = (p.k === 'Pistolet' ? 0 : prixBase(p.k)) + (m?.unique ? m.prix : 0);
    return Math.floor(base * cfg(c).economie.vente * (p.usure ? 0.5 : 1));
  };
  const catalogue = (c = null) =>
    [
      ...Object.keys(W).map(k => ({ k, genre: 'arme' })),
      ...Object.keys(ARMURES).map(k => ({ k, genre: 'armure' })),
      ...Object.keys({ ...accessories, ...OBJETS }).map(k => ({ k, genre: 'objet' }))
    ]
      .filter(o => !HORS_ARMURERIE.includes(o.k))
      .map(o => ({ ...o, prix: c ? prixAchat(c, o.k) : prixBase(o.k) }));
  // raison qui empêche un agent de porter une pièce ; '' si c'est possible
  function refus(a, p) {
    if (typeof p === 'string') p = { k: p };
    const g = genre(p.k);
    if (g === 'arme') return a.w === p.k && (a.wm || null) === (p.mod || null) ? 'Déjà équipé' : '';
    if (g === 'armure') return a.armure === p.k && (a.am || null) === (p.mod || null) && a.armor >= NIVEAU_ARMURE[p.k] - (p.usure || 0) ? 'Déjà équipé' : '';
    if (a.inv.length >= 2) return 'Accessoires complets';
    return p.k === SHOES && a.inv.includes(p.k) ? 'Déjà équipé' : '';
  }
  const armeAuStock = (c, a) => {
    if (a.w !== 'Pistolet' || a.wm) c.stock.push(piece(a.w, a.wm));
  };
  const armureAuStock = (c, a) => {
    if (a.armure) c.stock.push(piece(a.armure, a.am, NIVEAU_ARMURE[a.armure] - a.armor));
  };
  function porter(c, a, p) {
    const g = genre(p.k);
    if (g === 'arme') {
      armeAuStock(c, a);
      a.w = p.k;
      a.wm = p.mod || null;
    } else if (g === 'armure') {
      armureAuStock(c, a);
      a.armure = p.k;
      a.armor = NIVEAU_ARMURE[p.k] - (p.usure || 0);
      a.am = p.mod || null;
    } else a.inv.push(p.k);
  }
  // achète k ; l'agent le porte tout de suite s'il peut, sinon il va au stock
  function acheter(c, k, idAgent = null) {
    const o = catalogue(c).find(o => o.k === k);
    if (!libre(c) || !armurerieOuverte(c) || !o || c.budget < o.prix) return false;
    c.budget -= o.prix;
    const a = idAgent && agent(c, idAgent);
    if (a && !refus(a, { k })) porter(c, a, { k });
    else c.stock.push({ k });
    return true;
  }
  function equiper(c, idAgent, i) {
    const a = agent(c, idAgent),
      p = c.stock[i];
    if (!libre(c) || !a || !p || refus(a, p)) return false;
    c.stock.splice(i, 1);
    porter(c, a, p);
    return true;
  }
  // range au stock : 'arme', 'armure' ou l'indice d'un accessoire
  function ranger(c, idAgent, quoi) {
    const a = agent(c, idAgent);
    if (!libre(c) || !a) return false;
    if (quoi === 'arme') {
      if (a.w === 'Pistolet' && !a.wm) return false;
      armeAuStock(c, a);
      Object.assign(a, { w: 'Pistolet', wm: null });
    } else if (quoi === 'armure') {
      if (!a.armure) return false;
      armureAuStock(c, a);
      Object.assign(a, { armure: null, armor: 0, am: null });
    } else {
      if (!Number.isInteger(quoi) || !(quoi in a.inv)) return false;
      c.stock.push({ k: a.inv.splice(quoi, 1)[0] });
    }
    return true;
  }
  function vendre(c, i) {
    const p = c.stock[i];
    if (!libre(c) || !p) return 0;
    const v = prixVente(c, p);
    c.stock.splice(i, 1);
    c.budget += v;
    return v || true;
  }
  // ----- atelier -----
  const prixReparation = (c, usure) => Math.round((usure * cfg(c).economie.reparation * (100 + Math.max(-80, meilleur(c, 'reparation')))) / 100);
  const usureAgent = a => (a.armure ? NIVEAU_ARMURE[a.armure] - a.armor : 0);
  // cible : identifiant d'agent, ou indice dans le stock
  function reparer(c, cible) {
    const a = typeof cible === 'string' ? agent(c, cible) : null,
      p = a ? null : c.stock[cible],
      usure = a ? usureAgent(a) : p?.usure || 0,
      prix = prixReparation(c, usure);
    if (!libre(c) || !usure || c.budget < prix) return false;
    c.budget -= prix;
    if (a) a.armor = NIVEAU_ARMURE[a.armure];
    else delete p.usure;
    return true;
  }
  function refusModif(c, a, id) {
    const m = MODIFS[id];
    if (!m || m.unique || !opt(c).atelier) return 'Indisponible';
    const surArmure = m.pour.some(k => k in ARMURES),
      k = surArmure ? a.armure : a.w,
      actuel = surArmure ? a.am : a.wm;
    if (!m.pour.includes(k)) return 'Pour : ' + m.pour.map(x => (x in ARMURES ? 'armure ' + x.toLowerCase() : x)).join(', ');
    if (actuel === id) return 'Déjà monté';
    if (MODIFS[actuel]?.unique) return 'Un objet unique ne se modifie pas';
    if (!Effets.contenuUtile(m, opt(c))) return 'Sans effet avec les options de cette campagne';
    return c.budget < m.prix ? 'Budget insuffisant' : '';
  }
  // remplace la modification précédente, qui est perdue
  function modifier(c, idAgent, id) {
    const a = agent(c, idAgent);
    if (!libre(c) || !a || refusModif(c, a, id)) return false;
    c.budget -= MODIFS[id].prix;
    if (MODIFS[id].pour.some(k => k in ARMURES)) a.am = id;
    else a.wm = id;
    return true;
  }

  // ----- recrutement -----
  function renouvelerCandidats(c) {
    c.candidats = [];
    for (let i = 0; i < cfg(c).recrutement.candidats; i++) c.candidats.push({ ...tirer(c), cle: `k${c.semaine}-${i}-${c.prochainAgent}` });
    c.candidatsVus = [];
  }
  const prixRecrue = (c, x) => cfg(c).prixRecrues[x.rarete];
  const place = c => c.agents.length < cfg(c).effectif.agentsMax;
  function accueillir(c, a) {
    delete a.cle;
    inscrire(c, a);
    if (c.escouade.length < cfg(c).effectif.escouadeMax) c.escouade.push(a.id);
    return a;
  }
  function recruter(c, cle) {
    const i = c.candidats.findIndex(x => x.cle === cle);
    if (!libre(c) || !recrutementOuvert(c) || i < 0 || !place(c) || c.budget < prixRecrue(c, c.candidats[i])) return null;
    c.budget -= prixRecrue(c, c.candidats[i]);
    return accueillir(c, c.candidats.splice(i, 1)[0]);
  }
  const reveler = (c, cle) => c.candidatsVus.includes(cle) || !c.candidats.some(x => x.cle === cle) || !!c.candidatsVus.push(cle);
  // tirage à l'aveugle : payé d'avance, l'agent est tiré, enregistré et recruté dans la même opération
  function tirerAveugle(c) {
    const prix = cfg(c).prixRecrues.aveugle;
    if (!libre(c) || !recrutementOuvert(c) || !opt(c).aveugle || !place(c) || c.budget < prix) return null;
    c.budget -= prix;
    return accueillir(c, tirer(c));
  }
  // recrues de secours : la direction complète une cellule ruinée jusqu'à son effectif de départ, jamais au-delà
  // pendant l'introduction, le recrutement est fermé : sans ces volontaires, perdre ses agents bloquerait la campagne
  const secoursOuvert = c => libre(c) && c.agents.length < cfg(c).effectif.depart && (!recrutementOuvert(c) || c.budget < Math.min(...c.candidats.map(x => prixRecrue(c, x))));
  function secours(c) {
    if (!secoursOuvert(c)) return null;
    if (!c.agents.length) c.budget = Math.max(c.budget, cfg(c).economie.secoursBudget);
    return accueillir(c, tirer(c, { rarete: 'commun' }));
  }
  // départ d'un agent : son matériel revient au stock, ses implants sont perdus
  function renvoyer(c, id) {
    const a = agent(c, id);
    if (!libre(c) || !a || c.agents.length <= 1) return false;
    armeAuStock(c, a);
    armureAuStock(c, a);
    for (const k of a.inv) c.stock.push({ k });
    retirer(c, id);
    return true;
  }
  function retirer(c, id) {
    c.agents = c.agents.filter(a => a.id !== id);
    c.escouade = c.escouade.filter(x => x !== id);
    for (const l of [c.relations, c.attaches]) for (const k of Object.keys(l)) if (k.split('|').includes(id)) delete l[k];
  }
  function basculerEscouade(c, id) {
    const a = agent(c, id);
    if (!libre(c) || !a) return false;
    if (c.escouade.includes(id)) c.escouade = c.escouade.filter(x => x !== id);
    else if (disponible(a) && c.escouade.length < cfg(c).effectif.escouadeMax) c.escouade.push(id);
    else return false;
    return true;
  }
  function surnommer(c, id, texte) {
    const a = agent(c, id);
    if (!a) return false;
    a.surnom = String(texte).replace(/[<>«»]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22);
    return true;
  }

  // ----- clinique, entraînement, infirmerie -----
  function apprendre(c, id, k) {
    const a = agent(c, id);
    return libre(c) && !!a && Agents.apprendre(a, k, cfg(c), opt(c));
  }
  function basculerActive(c, id, k) {
    const a = agent(c, id);
    return libre(c) && !!a && Agents.basculerActive(a, k, cfg(c), opt(c));
  }
  function ameliorer(c, id, k) {
    const a = agent(c, id);
    return libre(c) && !!a && Agents.ameliorer(a, k, cfg(c), opt(c));
  }
  // rend tous les points d'aptitude ; refusé si les implants posés ne tiendraient plus
  function refusRecyclage(c, a) {
    if (!a.aptitudes.length) return 'Aucune aptitude apprise';
    const nu = { ...a, aptitudes: [], actives: [] },
      p = Agents.capacite(nu, cfg(c), opt(c));
    if (p.prise > p.max) return 'Ses implants dépendent de ses aptitudes';
    return c.budget < cfg(c).economie.recyclage ? 'Budget insuffisant' : '';
  }
  function recycler(c, id) {
    const a = agent(c, id);
    if (!libre(c) || !a || refusRecyclage(c, a)) return false;
    c.budget -= cfg(c).economie.recyclage;
    Object.assign(a, { aptitudes: [], actives: [] });
    return true;
  }
  function refusImplant(c, a, k, ou) {
    return Agents.refusImplant(a, k, ou, cfg(c), opt(c)) || (a.chirurgie ? 'Déjà au bloc' : '') || (c.budget < coutImplant(c, a, k, ou) ? 'Budget insuffisant' : '');
  }
  const repriseImplant = (c, a, ou) => Math.floor((IMPLANTS[a.implants[ou]]?.prix || 0) * cfg(c).implants.reprise);
  const coutImplant = (c, a, k, ou) => Math.max(0, Agents.prixImplant(a, k, opt(c)) - repriseImplant(c, a, ou));
  function implanter(c, id, k, ou) {
    const a = agent(c, id);
    if (!libre(c) || !a || refusImplant(c, a, k, ou)) return false;
    c.budget -= coutImplant(c, a, k, ou);
    a.implants[ou] = k;
    if (opt(c).chirurgie) {
      a.chirurgie = cfg(c).implants.duree;
      c.escouade = c.escouade.filter(x => x !== id);
    }
    a.historique.push({ s: c.semaine, t: 'Implant : ' + IMPLANTS[k].nom });
    return true;
  }
  const prixSoin = (c, a) => plein(c, a, a.indispo * cfg(c).economie.soinAccelere);
  function soigner(c, id) {
    const a = agent(c, id);
    if (!libre(c) || !a?.indispo || c.budget < prixSoin(c, a)) return false;
    c.budget -= prixSoin(c, a);
    Object.assign(a, { indispo: 0, blessure: null });
    return true;
  }
  function choisirActivite(c, id, k) {
    const a = agent(c, id);
    if (!libre(c) || !a || !ACTIVITES[k]) return false;
    a.activite = k;
    return true;
  }

  // ----- relations -----
  const cleLien = (a, b) => [a, b].sort().join('|');
  const lien = (c, a, b) => c.relations[cleLien(a, b)] || 0;
  const duo = (c, a, b) => (c.attaches[cleLien(a, b)] ||= {});
  const noter = (c, id, t) => agent(c, id).historique.push({ s: c.semaine, t });
  const noterDuo = (c, a, b, t) => { noter(c, a, `${t} : ${Agents.nomCourt(agent(c, b))}`); noter(c, b, `${t} : ${Agents.nomCourt(agent(c, a))}`); };
  function reconcilier(c, a, b) {
    const d = duo(c, a, b);
    if (!d.rivaux) return false;
    d.rivaux = false;
    d.coude = 0;
    noterDuo(c, a, b, 'Réconcilié avec');
    return true;
  }
  function rapprocher(c, a, b, n) {
    if (!opt(c).relations || a === b || !agent(c, a) || !agent(c, b)) return;
    const k = cleLien(a, b),
      avant = c.relations[k] || 0;
    c.relations[k] = Math.min(cfg(c).relations.max, avant + n);
    if (avant < cfg(c).relations.amitie && c.relations[k] >= cfg(c).relations.amitie)
      if (!reconcilier(c, a, b)) for (const [x, y] of [[a, b], [b, a]]) noter(c, x, 'Ami avec ' + Agents.nomCourt(agent(c, y)));
  }
  // ce que b est pour a : clés de RELATIONS, du plus fort au plus simple
  function liens(c, a, b) {
    if (!opt(c).relations || a === b) return [];
    const d = c.attaches[cleLien(a, b)] || {},
      n = lien(c, a, b),
      r = cfg(c).relations;
    return [
      d.freres ? 'frere' : !d.rivaux && n >= r.amitie && 'ami',
      d.rivaux && 'rival',
      d.mentor && (d.mentor === b ? 'mentor' : 'eleve'),
      opt(c).aTerre && d.dette && (d.dette === a ? 'dette' : 'creancier'),
      opt(c).aTerre && d.sauve?.[a] >= r.protection && 'protege',
      opt(c).aTerre && d.sauve?.[b] >= r.protection && 'protecteur',
      !d.freres && !d.rivaux && n >= r.camarade && n < r.amitie && 'camarade'
    ].filter(Boolean);
  }
  const tousLiens = (c, id) => Object.fromEntries(c.agents.map(b => [b.id, liens(c, id, b.id)]).filter(x => x[1].length));
  const amis = (c, id) => c.agents.filter(b => liens(c, id, b.id).some(t => t === 'ami' || t === 'frere')).map(b => b.id);
  const mentorDe = (c, id) => c.agents.find(b => liens(c, id, b.id).includes('mentor')) || null;
  const eleveDe = (c, id) => c.agents.find(b => liens(c, id, b.id).includes('eleve')) || null;
  // ce que la mission change entre ceux qui en reviennent ; rend les nouvelles à raconter
  function nouerLiens(c, b, vivants, morts, m) {
    if (!opt(c).relations) return [];
    const r = cfg(c).relations,
      dit = [],
      nomDe = id => Agents.nomCourt(agent(c, id)),
      ici = id => vivants.some(x => x.id === id);
    const paires = vivants.flatMap((x, i) => vivants.slice(i + 1).map(y => [x, y]));
    const freres = (x, y, pourquoi) => {
      const d = duo(c, x, y);
      if (d.freres) return;
      reconcilier(c, x, y);
      d.freres = true;
      noterDuo(c, x, y, 'Frère d’armes');
      dit.push({ type: 'frere', a: x, b: y, texte: `${nomDe(x)} et ${nomDe(y)} sont frères d’armes : ${pourquoi}.` });
    };
    const avant = new Map(paires.map(([x, y]) => [cleLien(x.id, y.id), liens(c, x.id, y.id).includes('ami')]));
    for (const [x, y] of paires) {
      const d = duo(c, x.id, y.id);
      d.ensemble = (d.ensemble || 0) + 1;
      if (!d.rivaux) rapprocher(c, x.id, y.id, r.mission + (b.victoire ? r.victoire : 0));
    }
    for (const x of vivants) for (const id of x.stats.sauves || []) {
      if (!ici(id) || id === x.id) continue;
      const d = duo(c, x.id, id);
      if (reconcilier(c, x.id, id)) dit.push({ type: 'ami', a: x.id, b: id, texte: `${nomDe(x.id)} a relevé ${nomDe(id)} : fin de la rivalité.` });
      rapprocher(c, x.id, id, r.sauvetage);
      d.sauve = { ...d.sauve, [x.id]: (d.sauve?.[x.id] || 0) + 1 };
      if (d.sauve[x.id] === r.protection) {
        noter(c, x.id, 'Protège ' + nomDe(id));
        dit.push({ type: 'protege', a: x.id, b: id, texte: `${nomDe(x.id)} veille désormais sur ${nomDe(id)}.` });
      }
      if (d.dette === x.id) {
        d.dette = null;
        freres(x.id, id, 'la dette est payée');
      } else if (!d.dette && !d.freres) {
        d.dette = id;
        noter(c, id, 'Doit la vie à ' + nomDe(x.id));
        dit.push({ type: 'dette', a: id, b: x.id, texte: `${nomDe(id)} doit la vie à ${nomDe(x.id)}.` });
      }
    }
    // les deux meilleurs tireurs du jour, quand l'écart est serré et qu'aucun autre ne les égale
    const podium = [...vivants].sort((x, y) => (y.stats.elim || 0) - (x.stats.elim || 0)),
      tirs = podium.map(x => x.stats.elim || 0),
      duel = tirs.length > 1 && tirs[1] >= 1 && tirs[0] - tirs[1] <= 1 && tirs[1] > (tirs[2] || 0) ? [podium[0].id, podium[1].id] : [];
    const aRival = id => c.agents.some(z => liens(c, id, z.id).includes('rival'));
    const dure = morts.length > 0 || (b.victoire && (m.difficulte || 0) >= 3);
    for (const [x, y] of paires) {
      const d = duo(c, x.id, y.id),
        ax = agent(c, x.id),
        ay = agent(c, y.id),
        ecart = Math.abs(ax.niveau - ay.niveau);
      if (!avant.get(cleLien(x.id, y.id)) && liens(c, x.id, y.id).includes('ami')) dit.push({ type: 'ami', a: x.id, b: y.id, texte: `${nomDe(x.id)} et ${nomDe(y.id)} sont amis.` });
      if (dure && !d.rivaux && lien(c, x.id, y.id) >= r.amitie && (d.epreuves = (d.epreuves || 0) + 1) >= r.epreuves) freres(x.id, y.id, 'ils en ont trop vu ensemble');
      // au coude à coude : la rivalité naît entre agents de même force qui ne sont pas encore amis
      if (!d.rivaux && !d.freres && !d.dette && !d.mentor && ecart <= 3 && lien(c, x.id, y.id) < r.amitie && duel.includes(x.id) && duel.includes(y.id) && !aRival(x.id) && !aRival(y.id) && (d.coude = (d.coude || 0) + 1) >= r.rivalite) {
        d.rivaux = true;
        noterDuo(c, x.id, y.id, 'Rivalité avec');
        dit.push({ type: 'rival', a: x.id, b: y.id, texte: `${nomDe(x.id)} et ${nomDe(y.id)} se disputent la première place.` });
      }
      const [vieux, jeune] = ax.niveau >= ay.niveau ? [ax, ay] : [ay, ax];
      if (d.mentor && ecart <= r.diplome) {
        d.mentor = null;
        d.diplome = true;
        rapprocher(c, vieux.id, jeune.id, 2);
        noterDuo(c, vieux.id, jeune.id, 'Fin du mentorat avec');
        dit.push({ type: 'ami', a: vieux.id, b: jeune.id, texte: 'Fin des leçons : ' + `${Agents.nomCourt(jeune)} a rattrapé ${Agents.nomCourt(vieux)}.` });
      } else if (!d.mentor && !d.diplome && !d.rivaux && d.ensemble >= r.lecons && ecart >= r.ecart && !eleveDe(c, vieux.id) && !mentorDe(c, jeune.id)) {
        d.mentor = vieux.id;
        noter(c, vieux.id, 'Prend un élève : ' + Agents.nomCourt(jeune));
        noter(c, jeune.id, 'Trouve un mentor : ' + Agents.nomCourt(vieux));
        dit.push({ type: 'mentor', a: jeune.id, b: vieux.id, texte: `${Agents.nomCourt(vieux)} prend ${Agents.nomCourt(jeune)} sous son aile.` });
      }
    }
    return dit;
  }
  // un agent meurt : ce qu'il laisse à ceux qui restent (à la base ou en mission)
  function rompreLiens(c, mort) {
    const r = cfg(c).relations,
      dit = [];
    for (const v of c.agents) {
      if (v === mort) continue;
      const l = liens(c, v.id, mort.id);
      if (l.some(t => ['ami', 'frere', 'mentor', 'eleve'].includes(t))) v.perte = Agents.nomCourt(mort);
      if (l.includes('mentor')) {
        Agents.gagnerXp(v, r.heritage, cfg(c));
        noter(c, v.id, `Hérite des carnets de ${Agents.nomCourt(mort)}`);
        dit.push({ type: 'mentor', a: v.id, b: null, texte: `${Agents.nomCourt(v)} hérite des carnets de ${Agents.nomCourt(mort)} : +${r.heritage} XP.` });
      }
      if (l.includes('dette')) {
        if (opt(c).stress) v.stress = Math.min(99, v.stress + r.regret);
        noter(c, v.id, `N’a pas pu rendre la pareille à ${Agents.nomCourt(mort)}`);
        dit.push({ type: 'dette', a: v.id, b: null, texte: `${Agents.nomCourt(v)} ne paiera jamais sa dette envers ${Agents.nomCourt(mort)}${opt(c).stress ? ` : +${r.regret} de stress` : ''}.` });
      }
    }
    return dit;
  }

  // ----- calendrier -----
  // Une mission, ou une semaine d'attente, fait avancer tout le monde d'un pas.
  function passerSemaine(c, partis = [], mission = false) {
    const o = opt(c),
      k = cfg(c),
      notes = [];
    c.semaine++;
    const groupes = {};
    for (const a of c.agents) {
      if (partis.includes(a.id)) continue;
      a.suite = 0;
      if (a.chirurgie && !--a.chirurgie) notes.push(`${Agents.nomCourt(a)} sort du bloc.`);
      if (a.indispo && !--a.indispo) {
        a.blessure = null;
        notes.push(`${Agents.nomCourt(a)} est rétabli.`);
      }
      const act = ACTIVITES[a.activite] || ACTIVITES.repos,
        payable = c.budget >= act.cout && (a.activite !== 'entrainement' || disponible(a)),
        fait = payable ? act : ACTIVITES.repos;
      c.budget -= fait.cout;
      if (payable) (groupes[a.activite] ||= []).push(a);
      if (o.stress) {
        const p = Math.max(0, 100 + Agents.valeur(a, 'stressRepos', o)) / 100,
          recup = (fait.repos === false ? 0 : k.stress.repos) + Math.min(0, fait.stress || 0);
        a.stress = Math.max(0, Math.min(99, Math.round(a.stress + recup * p + Math.max(0, fait.stress || 0))));
      }
      const xp = (fait.xp || 0) + (mission ? k.xp.reserve + Agents.valeur(a, 'xpReserve', o) : 0);
      if (xp && Agents.gagnerXp(a, xp, k)) notes.push(`${Agents.nomCourt(a)} passe au niveau ${a.niveau}.`);
    }
    for (const [act, l] of Object.entries(groupes)) if (ACTIVITES[act].lien) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) rapprocher(c, l[i].id, l[j].id, ACTIVITES[act].lien);
    c.escouade = c.escouade.filter(id => agent(c, id) && disponible(agent(c, id)));
    return notes;
  }
  // attendre : pour laisser guérir. Ni nouvelles recrues ni nouvelles missions, donc rien à gagner à insister.
  // Pendant l'introduction, seulement quand tout le monde est blessé : sinon la campagne serait bloquée.
  const attentePossible = c => libre(c) && c.agents.length > 0 && (c.etape === 'libre' || !c.agents.some(disponible));
  function attendre(c) {
    if (!attentePossible(c)) return null;
    return passerSemaine(c);
  }
  function renouvelerTableau(c) {
    if (c.etape !== 'libre') return void (c.tableau = []);
    const r = Agents.alea(c),
      n = cfg(c).missions.choix,
      v = c.bilan.victoires;
    // toujours une mission tranquille ; les plus dures s'ouvrent avec les victoires
    const niveaux = [0, 1, ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => Math.min(4, Math.max(0, i + (v >= 3 ? 1 : 0) + (v >= 8 ? 1 : 0) + (r() < 0.3 ? 1 : 0))))].slice(0, n);
    const types = Object.keys(Missions.TYPES).map(k => [r(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    c.tableau = niveaux.map((d, i) => ({
      ...Missions.generer(r, { difficulte: d, type: types[i % types.length], reglages: reglagesMission(c), unique: opt(c).atelier && d >= 2 && r() < 0.4 }),
      id: `m${c.semaine}-${i}`
    }));
  }
  function repondreEvenement(c, i) {
    const e = EVENEMENTS_QG.find(x => x.id === c.evenement),
      f = e?.choix[i]?.faire;
    if (!libre(c) || !f || c.budget + (f.argent || 0) < 0) return false;
    c.evenement = null;
    c.budget += f.argent || 0;
    if (f.objet) c.stock.push({ k: f.objet });
    for (const a of c.agents) {
      if (f.stress && opt(c).stress) a.stress = Math.max(0, Math.min(99, a.stress + f.stress));
      if (f.xp) Agents.gagnerXp(a, f.xp, cfg(c));
    }
    for (const a of c.agents) for (const b of c.agents) if (a.id < b.id) {
      if (f.lien) rapprocher(c, a.id, b.id, f.lien);
      if (f.rivaux && liens(c, a.id, b.id).includes('rival')) rapprocher(c, a.id, b.id, f.rivaux);
    }
    if (f.xpEleves) for (const a of c.agents) if (mentorDe(c, a.id)) Agents.gagnerXp(a, f.xpEleves, cfg(c));
    return true;
  }
  const SITUATIONS = {
    rivaux: c => c.agents.some(a => c.agents.some(b => liens(c, a.id, b.id).includes('rival'))),
    mentor: c => c.agents.some(a => mentorDe(c, a.id)),
    deuil: c => c.memorial.some(m => m.semaine >= c.semaine - 2)
  };
  const evenementsPossibles = c => EVENEMENTS_QG.filter(e => !e.si || SITUATIONS[e.si](c));

  // ----- missions -----
  const missionsOuvertes = c => (c.etape === 'libre' ? c.tableau.map(m => m.id) : [MISSION_ETAPE[c.etape]]);
  const mission = (c, id) => c.tableau.find(m => m.id === id) || (missionsOuvertes(c).includes(id) ? Missions.construire(id) : null);
  const renseigne = c => c.escouade.some(id => agent(c, id) && Rpg.regle(Agents.pseudo(agent(c, id), opt(c)), 'renseignement'));
  // règles RPG envoyées au moteur (s.mission.rpg)
  const reglesRpg = (k, o) => ({ o: { ...o }, stress: { ...k.stress }, secours: { ...k.secours }, relations: { ...k.relations }, plafonds: { ...k.plafonds } });
  // un agent, tel que le moteur le reçoit
  const uniteAgent = (a, o, plus = {}) => ({
    agent: a.id, nom: Agents.nomCourt(a), look: a.look, w: a.w, wm: a.wm, armor: a.armor, am: a.am, inv: a.inv,
    rpg: { ...Agents.profil(a, o), niveau: a.niveau, ...(o.stress ? { stress: a.stress } : {}), ...plus }
  });
  // lance la mission dans le moteur (`s`) avec l'escouade choisie
  function partir(c, idMission) {
    const m = mission(c, idMission);
    if (!libre(c) || !c.escouade.length || !m || !c.escouade.every(id => disponible(agent(c, id)))) return false;
    const f = FACTIONS[c.faction],
      o = opt(c);
    lancerMission({ ...m, ...(m.ordres ? { actions: { [enemy(c.faction)]: m.ordres } } : {}), rpg: reglesRpg(cfg(c), o) }, {
      camp: c.faction,
      niveau: c.difficulte,
      escouade: c.escouade.map(id => ({ ...uniteAgent(agent(c, id), o, { amis: amis(c, id), liens: tousLiens(c, id) }), mods: { ...f.mods, pv: cfg(c).agents.pv - 2 + (f.mods.pv || 0) } }))
    });
    c.combat = s;
    return true;
  }
  // Bilan d'une mission finie (`e` doit être l'état du moteur, `s`), sans rien modifier : sert au rapport et à `conclure`.
  function bilanMission(c, e = c.combat) {
    if (!e?.mission?.resultat) return null;
    const k = cfg(c),
      o = opt(c),
      m = e.mission,
      { victoire, raison } = m.resultat,
      zoneSure = victoire && raison !== 'évacuation';
    const secondaires = (m.secondaires || []).map(id => ({ id, nom: Missions.SECONDAIRES[id].nom(m), fait: victoire && Missions.SECONDAIRES[id].fait(e), prime: Missions.PRIMES_SEC[id] }));
    const participants = e.units.filter(u => u.agent && agent(c, u.agent));
    // tombés au sol : récupérés si la zone est sûre, perdus sinon
    const sort = u => (u.hp > 0 || u.evacue ? 'vivant' : u.aTerre && zoneSure ? 'recupere' : 'perdu');
    const niveaux = participants.filter(u => sort(u) !== 'perdu').map(u => agent(c, u.agent).niveau);
    const agents = participants.map(u => {
      const a = agent(c, u.agent),
        st = { ...Agents.STATS0(), ...u.rpg?.stats },
        etatFinal = sort(u);
      const lignes = [];
      const ligne = (nom, v) => v && lignes.push({ nom, v: Math.round(v) });
      const repli = !victoire && u.evacue;
      ligne(victoire ? 'Mission réussie' : repli ? 'Repli en bon ordre' : 'Mission échouée', k.xp.victoire * (victoire ? 1 : repli ? k.xp.repli : k.xp.defaite));
      if (victoire) ligne('Mission difficile', m.xp || 0);
      ligne('Éliminations', st.elim * k.xp.elimination);
      ligne('Sauvetages', st.sauvetages * k.xp.sauvetage);
      ligne('Objectifs', st.objectifs * k.xp.objectif);
      ligne('Objectifs secondaires', secondaires.filter(x => x.fait).length * k.xp.secondaire);
      const base = lignes.reduce((n, l) => n + l.v, 0);
      ligne('Ses traits et implants', (base * Agents.valeur(a, 'xp', o)) / 100);
      // formateurs : seuls comptent les coéquipiers vivants, au plus +50 %
      const aide = Math.min(50, participants.filter(v => v !== u && sort(v) !== 'perdu' && agent(c, v.agent).niveau > a.niveau).reduce((n, v) => n + Agents.valeur(agent(c, v.agent), 'xpRecrues', o), 0));
      ligne('Formation par un ancien', (base * aide) / 100);
      const maitre = mentorDe(c, a.id),
        lecon = maitre && participants.some(v => v.agent === maitre.id && sort(v) !== 'perdu') ? k.relations.mentorat : 0;
      ligne('Leçons de son mentor', (base * lecon) / 100);
      const perduPv = st.subis > 0 ? pvMax(u) - u.hp : 0;
      const releve = !!u.rpg?.releve || etatFinal === 'recupere';
      return { id: a.id, nom: Agents.nomCourt(a), etat: etatFinal, blessure: etatFinal === 'perdu' ? null : releve ? 'grave' : perduPv > 0 ? 'blesse' : null, xp: etatFinal === 'perdu' ? 0 : lignes.reduce((n, l) => n + l.v, 0), lignes, stats: st, stress: u.rpg?.stress ?? a.stress, mort: u.mort };
    });
    const prime = victoire ? m.recompense : 0,
      bonus = secondaires.reduce((n, x) => n + (x.fait ? x.prime : 0), 0),
      traits = participants.filter(u => sort(u) !== 'perdu').reduce((n, u) => n + (victoire ? Agents.valeur(agent(c, u.agent), 'prime', o) : 0) - Agents.valeur(agent(c, u.agent), 'frais', o), 0);
    return { victoire, raison, secondaires, agents, prime, bonus, traits, gain: Math.max(0, prime + bonus + traits), butin: victoire ? m.butin || null : null, niveauMoyen: niveaux.length ? niveaux.reduce((a, b) => a + b) / niveaux.length : 0 };
  }
  // Reporte une mission terminée. Ne s'applique qu'une fois : `c.combat` est vidé dans la même opération.
  function conclure(c, e = c.combat) {
    if (!c.combat || !e?.mission?.resultat || e.mission.comptee || e.mission.id !== c.combat.mission.id) return null;
    const garde = s;
    s = e;
    const b = bilanMission(c, e);
    s = garde;
    const k = cfg(c),
      o = opt(c),
      m = e.mission,
      partis = b.agents.map(x => x.id),
      notes = [],
      morts = [];
    for (const x of b.agents) {
      const a = agent(c, x.id),
        u = e.units.find(v => v.agent === x.id);
      a.stats.missions++;
      a.stats[b.victoire ? 'victoires' : 'defaites']++;
      a.stats.serie = b.victoire ? a.stats.serie + 1 : 0;
      for (const n of ['elim', 'degats', 'subis', 'sauvetages', 'aTerre', 'releves', 'craquages', 'ramasses', 'objectifs', 'feu', 'couteau', 'grenade']) a.stats[n] += x.stats[n] || 0;
      if (x.etat === 'perdu') {
        morts.push(x);
        continue;
      }
      // équipement : ce que l'agent rapporte vraiment
      Object.assign(a, { w: u.w, wm: u.wm && MODIFS[u.wm]?.pour.includes(u.w) ? u.wm : null, armor: o.reparations || !a.armure ? u.armor : NIVEAU_ARMURE[a.armure], inv: [...u.inv] });
      if (!a.armure) a.armor = 0;
      if (o.blessures && x.blessure) {
        a.blessure = x.blessure;
        a.indispo = Math.max(1, k.soins[x.blessure] + Agents.valeur(a, x.blessure === 'grave' ? 'soinsGraves' : 'soins', o));
        // un trait peut effacer une blessure légère
        if (x.blessure === 'blesse' && k.soins.blesse + Agents.valeur(a, 'soins', o) <= 0) Object.assign(a, { blessure: null, indispo: 0 });
        a.historique.push({ s: c.semaine, t: x.blessure === 'grave' ? 'Gravement blessé' : 'Blessé' });
      }
      if (o.stress) {
        let n = x.stress + (b.victoire ? k.stress.victoire : k.stress.defaite + Agents.valeur(a, 'stressDefaite', o)) + Agents.valeur(a, 'stressMission', o);
        if (++a.suite >= 2) n += Agents.valeur(a, 'stressSuite', o);
        a.stress = Math.max(0, Math.min(99, Math.round(n)));
      }
      a.historique.push({ s: c.semaine, t: `${b.victoire ? 'Réussite' : 'Échec'} : ${m.nom}` });
      x.niveaux = Agents.gagnerXp(a, x.xp, k);
      x.niveau = a.niveau;
      if (x.niveaux) a.historique.push({ s: c.semaine, t: 'Niveau ' + a.niveau });
    }
    // relations : avoir survécu ensemble, s'être sauvé
    const vivants = b.agents.filter(x => x.etat !== 'perdu');
    const nouvelles = nouerLiens(c, b, vivants, morts, m);
    for (const x of morts) {
      const a = agent(c, x.id);
      if (!o.mortPermanente) {
        Object.assign(a, { w: 'Pistolet', wm: null, armure: null, armor: 0, am: null, inv: [], stress: o.stress ? 60 : 0 });
        if (o.blessures) Object.assign(a, { blessure: 'grave', indispo: k.soins.grave });
        x.etat = 'rapatrie';
        continue;
      }
      for (const y of vivants) {
        const v = agent(c, y.id);
        v.stats.deuils++;
      }
      const proches = amis(c, a.id).map(id => Agents.nomCourt(agent(c, id)));
      nouvelles.push(...rompreLiens(c, a));
      const epitaphe = Agents.pris(Agents.alea(c), EPITAPHES);
      a.historique.push({ s: c.semaine, t: 'Mort en mission : ' + m.nom });
      c.memorial.push({ agent: structuredClone(a), titres: Agents.titres(a), semaine: c.semaine, mission: m.nom, cause: x.mort?.par ? `${/^[JB]\d+$/.test(x.mort.par) ? 'un ennemi' : x.mort.par}${x.mort.arme ? ' (' + x.mort.arme + ')' : ''}` : 'laissé sur place', epitaphe, proches });
      c.bilan.morts++;
      retirer(c, a.id);
    }
    for (const x of vivants) {
      const a = agent(c, x.id);
      x.acquis = Agents.acquerir(a, k, o);
      for (const t of x.acquis) a.historique.push({ s: c.semaine, t: (t.gagne ? 'Nouveau trait : ' : 'Trait perdu : ') + TRAITS[t.id].nom });
      if (morts.length && c.agents.length === 1 && o.mortPermanente) (a.distinctions ||= []).push('Dernier ' + FACTIONS[c.faction].nom);
    }
    c.budget += b.gain;
    c.bilan.gagne += b.gain;
    if (b.butin) c.stock.push({ ...b.butin });
    c.bilan[b.victoire ? 'victoires' : 'defaites']++;
    if (b.victoire && MISSION_ETAPE[c.etape] === m.id) c.etape = ETAPES[ETAPES.indexOf(c.etape) + 1];
    e.mission.comptee = true;
    c.combat = null;
    notes.push(...passerSemaine(c, partis, true));
    if (c.etape === 'libre') {
      const n = c.bilan.victoires + c.bilan.defaites;
      if (n % k.recrutement.renouvellement === 0 || !c.candidats.length) renouvelerCandidats(c);
      renouvelerTableau(c);
      if (o.evenements && n % 2 === 0) c.evenement = Agents.pris(Agents.alea(c), evenementsPossibles(c)).id;
    }
    c.dernierResultat = { mission: m.nom, victoire: b.victoire, raison: b.raison, gain: b.gain, tours: m.tour, pertes: morts.map(x => x.id), agents: b.agents.map(({ stats, lignes, ...x }) => x), notes, liens: nouvelles };
    return c.dernierResultat;
  }

  // ----- sauvegardes -----
  // MIGRATIONS[n] transforme une campagne de la version n en version n + 1.
  const MIGRATIONS = {
    // v1 (phase 1) : agents numérotés, stock en noms simples. Chacun reçoit une identité, sans trait : rien n'est retiré.
    1(v) {
      const c = structuredClone(v);
      const neuf = creer({ faction: c.faction, difficulte: c.difficulte, ironman: c.parametres?.ironman, sansTutoriel: c.etape === 'libre' }, c.creee);
      const r = { graine: neuf.graine };
      const agents = c.agents.map(a => {
        const n = Number(a.id.slice(1)) || 1,
          base = Agents.generer(Agents.alea(r), { rarete: 'commun', faction: c.faction, traits: [] });
        return { ...base, id: a.id, matricule: c.faction + '-' + String(n).padStart(3, '0'), w: a.w, armure: a.armor >= 2 ? 'Lourde' : a.armor ? 'Légère' : null, armor: a.armor, inv: [...a.inv], stats: { ...base.stats, missions: a.missions || 0 }, historique: [{ s: 1, t: 'Transféré de l’ancienne campagne' }] };
      });
      return { ...neuf, id: c.id, creee: c.creee, modifiee: c.modifiee, parametres: { ...neuf.parametres, ...c.parametres }, etape: c.etape, aidesVues: c.aidesVues || [], budget: c.budget, prochainAgent: c.prochainAgent, agents, escouade: c.escouade, stock: c.stock.map(k => ({ k })), bilan: { ...neuf.bilan, ...c.bilan }, dernierResultat: null, combat: c.combat };
    }
  };
  function migrer(c) {
    if (!c || typeof c !== 'object' || !Number.isInteger(c.version) || c.version > VERSION) return null;
    try {
      while (c.version < VERSION) {
        if (!MIGRATIONS[c.version]) return null;
        c = { ...MIGRATIONS[c.version](c), version: c.version + 1 };
      }
    } catch {
      return null;
    }
    if (!FACTIONS[c.faction] || !DIFFICULTES[c.difficulte] || !Array.isArray(c.agents) || new Set(c.agents.map(a => a.id)).size !== c.agents.length) return null;
    c.attaches ||= {}; // parties d'avant les liens particuliers
    // options apparues depuis la création : éteintes, pour ne pas changer une partie en cours
    c.options = { ...Object.fromEntries(Object.keys(Equilibrage.OPTIONS).map(k => [k, false])), ...c.options };
    return c;
  }
  function magasin(stockage) {
    const lire = () => {
      try {
        const d = JSON.parse(stockage.getItem(CLE));
        return d && typeof d.parties === 'object' && d.parties ? d : { derniere: null, parties: {} };
      } catch {
        return { derniere: null, parties: {} };
      }
    };
    const ecrire = d => {
      try {
        stockage.setItem(CLE, JSON.stringify(d));
        return true;
      } catch {
        return false;
      }
    };
    // avant d'écraser une partie d'une version plus ancienne, on en garde une copie
    const secourir = p => {
      try {
        const d = JSON.parse(stockage.getItem(CLE_SECOURS) || '{}');
        d[p.id] ||= p;
        stockage.setItem(CLE_SECOURS, JSON.stringify(d));
      } catch {}
    };
    return {
      // une campagne illisible (version plus récente) reste dans le stockage, elle n'est juste pas proposée
      liste: () => Object.values(lire().parties).map(migrer).filter(Boolean).sort((a, b) => b.modifiee - a.modifiee),
      charger: id => migrer(lire().parties[id]),
      derniere() {
        return this.charger(lire().derniere) || this.liste()[0] || null;
      },
      enregistrer(c, maintenant = Date.now()) {
        const d = lire(),
          avant = d.parties[c.id];
        if (avant && avant.version < VERSION) secourir(avant);
        c.modifiee = maintenant;
        d.parties[c.id] = c;
        d.derniere = c.id;
        return ecrire(d);
      },
      supprimer(id) {
        const d = lire();
        delete d.parties[id];
        if (d.derniere === id) d.derniere = null;
        return ecrire(d);
      }
    };
  }
  return {
    VERSION, CLE, CLE_SECOURS, FACTIONS, DIFFICULTES, EFFECTIF, reglagesMission, cfg, creer, inscrire, agent, catalogue, genre, NIVEAU_ARMURE, nomPiece, prixVente, prixAchat, refus, acheter, equiper, ranger, vendre,
    usureAgent, prixReparation, reparer, refusModif, modifier, renouvelerCandidats, renouvelerTableau, prixRecrue, recruter, reveler, tirerAveugle, secoursOuvert, secours,
    renvoyer, surnommer, recrutementOuvert, armurerieOuverte, disponible, etat, basculerEscouade, apprendre, basculerActive, ameliorer, refusRecyclage, recycler, refusImplant,
    coutImplant, repriseImplant, implanter, prixSoin, soigner, choisirActivite, lien, rapprocher, amis, liens, tousLiens, mentorDe, duo, evenementsPossibles, attentePossible, attendre, repondreEvenement, missionsOuvertes, mission, renseigne,
    reglesRpg, uniteAgent, partir, bilanMission, conclure, migrer, magasin
  };
})();
