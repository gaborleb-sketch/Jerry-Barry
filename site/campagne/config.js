// CAMPAGNE « Guerre secrète » — réglages d'équilibrage. TOUTES les valeurs du mode RPG sont ici, et seulement ici.
// Chaque campagne garde sa propre copie des valeurs changées (c.reglages) ; le panneau « Réglages » les modifie sans code.
const Equilibrage = (() => {
  const DEFAUTS = {
    effectif: { agentsMax: 10, escouadeMax: 5, depart: 3 },
    // PV d'un agent du joueur sans trait ni amélioration. Le moteur (et tous les ennemis) partent de 2.
    agents: { pv: 3 },
    economie: {
      budget: 1000, vente: 0.5, soinAccelere: 80, reparation: 40, recyclage: 100, secoursBudget: 150
    },
    recrutement: { candidats: 4, renouvellement: 2 },
    prixRecrues: { commun: 200, rare: 300, epique: 500, legendaire: 800, aveugle: 300 },
    // pour 100 recrues ; nombre de traits [minimum, maximum] ; pour 100 traits : [positifs, négatifs, double tranchant]
    raretes: { commun: 60, rare: 27, epique: 11, legendaire: 2 },
    nombreTraits: { commun: [0, 2], rare: [1, 3], epique: [2, 4], legendaire: [1, 4] },
    polarites: { commun: [50, 38, 12], rare: [58, 25, 17], epique: [62, 18, 20], legendaire: [60, 20, 20] },
    acquis: { max: 3 },
    relations: {
      mission: 1, victoire: 1, sauvetage: 3, camarade: 2, amitie: 5, max: 10, epreuves: 2, rivalite: 1, tension: 10,
      lecons: 2, ecart: 4, diplome: 2, mentorat: 20, heritage: 50, fierte: 5, protection: 2, regret: 15
    },
    xp: { victoire: 100, elimination: 10, secondaire: 25, sauvetage: 15, objectif: 15, repli: 0.4, defaite: 0.25, reserve: 0, premierNiveau: 80, pas: 15 },
    niveaux: { max: 30, points: 1, tousLes: 5, ameliorations: 1, basique: 2, avancee: 5, experte: 10, elite: 15, ultime: 20 },
    // coût en points d'amélioration, nombre d'achats possibles
    ameliorations: {
      pv: { cout: 2, max: 2 }, mobilite: { cout: 2, max: 2 }, action: { cout: 3, max: 1 }, capacite: { cout: 1, max: 5 },
      lancer: { cout: 1, max: 2 }, stress: { cout: 1, max: 3 }, delai: { cout: 1, max: 2 }
    },
    implants: { capacite: 10, reprise: 0.3, duree: 1 },
    aptitudes: { activesMax: 4 },
    stress: {
      blessure: 15, allieBlesse: 5, allieATerre: 15, allieMort: 25, aTerre: 35, renforts: 5, defaite: 10, isolement: 2, longueur: 2,
      elimination: -5, sauvetage: -10, objectif: -15, victoire: -10, extraction: -5, repos: -20,
      tendu: 25, pression: 50, critique: 75, craquage: 100, apresCraquage: 60, repit: 3, proche: 3, partenaire: -25
    },
    secours: { tours: 3, reanimations: 1, pv: 1 },
    soins: { blesse: 1, grave: 2 },
    plafonds: { pv: 7, mobilite: 7, portee: 2, lancer: 3, degats: 2, actions: 2, gagnees: 2, capacite: 24 },
    missions: { choix: 5, recompense: 1, ennemis: 1 }
  };
  // Interrupteurs indépendants.
  const OPTIONS = {
    mortPermanente: 'Mort permanente',
    raretes: 'Raretés des recrues',
    traits: 'Traits naturels',
    acquis: 'Traits acquis',
    aptitudes: 'Aptitudes',
    ameliorations: 'Améliorations fondamentales',
    implants: 'Implants',
    chirurgie: 'Durée de chirurgie (1 mission)',
    stress: 'Stress',
    craquages: 'Pertes de contrôle à 100 de stress',
    aTerre: 'Mise à terre et secours',
    blessures: 'Blessures et infirmerie',
    relations: 'Relations entre agents',
    atelier: 'Atelier et objets modifiés',
    reparations: 'Armures à réparer',
    evenements: 'Événements au QG',
    ennemisATerre: 'Élites ennemies mises à terre (expérimental)',
    aveugle: 'Recrutement à l’aveugle (expérimental)'
  };
  const toutes = v => Object.fromEntries(Object.keys(OPTIONS).map(k => [k, v]));
  const PREREGLAGES = {
    rpg: { nom: 'RPG complète', detail: 'Tous les systèmes : traits, aptitudes, implants, stress, blessures, mort permanente.', options: { ...toutes(true), chirurgie: false, ennemisATerre: false, aveugle: false } },
    tactique: {
      nom: 'Tactique', detail: 'Traits, progression, blessures et secours. Pas d’implants ni de stress.',
      options: { ...toutes(true), implants: false, chirurgie: false, stress: false, craquages: false, atelier: false, evenements: false, acquis: false, ennemisATerre: false, aveugle: false }
    },
    classique: {
      nom: 'Classique', detail: 'Agents persistants et matériel. Combat proche de l’escarmouche.',
      options: { ...toutes(false), mortPermanente: true, reparations: true }
    },
    experimentale: { nom: 'Expérimentale', detail: 'Tout est ouvert, y compris les réglages en essai.', options: toutes(true) }
  };
  const objet = v => v && typeof v === 'object' && !Array.isArray(v);
  // valeurs par défaut + différences enregistrées ; ce qui n'existe pas ou n'a pas le bon type est ignoré
  function fusion(base, plus) {
    const out = {};
    for (const [k, v] of Object.entries(base)) {
      const p = objet(plus) && Object.hasOwn(plus, k) ? plus[k] : undefined;
      if (objet(v)) out[k] = fusion(v, p);
      else if (Array.isArray(v)) out[k] = Array.isArray(p) && p.length === v.length && p.every(n => Number.isFinite(n)) ? [...p] : [...v];
      else out[k] = typeof p === typeof v && (typeof v !== 'number' || Number.isFinite(p)) ? p : v;
    }
    return out;
  }
  // ne garde que ce qui diffère des valeurs par défaut
  function differences(base, v) {
    const out = {};
    for (const k of Object.keys(base)) {
      if (objet(base[k])) {
        const d = differences(base[k], v[k]);
        if (Object.keys(d).length) out[k] = d;
      } else if (JSON.stringify(base[k]) !== JSON.stringify(v[k])) out[k] = v[k];
    }
    return out;
  }
  const memo = new WeakMap();
  // réglages effectifs d'une campagne (mis en mémoire tant que l'objet c.reglages ne change pas)
  function de(c) {
    const r = c?.reglages;
    if (!r) return DEFAUTS;
    if (!memo.has(r)) memo.set(r, fusion(DEFAUTS, r));
    return memo.get(r);
  }
  // bornes de sécurité : une valeur importée ne doit jamais bloquer une campagne
  function valider(v) {
    const e = [];
    const f = fusion(DEFAUTS, v);
    if (Object.values(f.raretes).some(n => n < 0) || !(Object.values(f.raretes).reduce((a, b) => a + b, 0) > 0)) e.push('Les raretés doivent être positives et ne pas être toutes à zéro.');
    if (f.effectif.escouadeMax < 1 || f.effectif.escouadeMax > MISSION_MAX_JOUEUR) e.push(`Escouade : de 1 à ${MISSION_MAX_JOUEUR} agents.`);
    if (f.effectif.depart < 1 || f.effectif.depart > f.effectif.agentsMax) e.push('Agents de départ : au moins 1, sans dépasser l’effectif maximum.');
    if (f.niveaux.max < 1 || f.niveaux.max > 60 || f.niveaux.tousLes < 1) e.push('Niveau maximum : de 1 à 60.');
    if (f.xp.premierNiveau < 1 || f.xp.pas < 0) e.push('La courbe d’XP doit être positive.');
    if (f.recrutement.candidats < 1 || f.recrutement.candidats > 8 || f.recrutement.renouvellement < 1) e.push('Candidats : de 1 à 8, renouvelés au moins toutes les missions.');
    if (f.economie.vente > 0.9 || f.implants.reprise > 0.9) e.push('Revente : 90 % au maximum, sinon l’argent devient infini.');
    if (f.agents.pv < 1 || f.agents.pv > f.plafonds.pv) e.push('PV de départ : au moins 1, sans dépasser le plafond.');
    if (f.secours.tours < 1) e.push('Secours : au moins 1 tour.');
    if (f.plafonds.gagnees > 4 || f.plafonds.actions > 4) e.push('Actions : plafond de 4.');
    for (const g of Object.keys(f)) for (const [k, x] of Object.entries(f[g])) if (typeof x === 'number' && x < 0 && g !== 'stress') e.push(`${g}.${k} : valeur négative refusée.`);
    return e;
  }
  return { DEFAUTS, OPTIONS, PREREGLAGES, fusion, differences, de, valider };
})();
