// CAMPAGNE « Guerre secrète » — données d'une campagne, quartier général et sauvegardes. Aucun affichage ici.
// S'appuie sur les armes et les prix de regles/regles.js ; n'en recopie aucun.
const Campagne = (() => {
  const VERSION = 1,
    CLE = 'jb-campagnes-v1';
  // Réglages provisoires, à ajuster sans toucher au reste.
  const CONFIG = {
    budgetInitial: 1000,
    agentsInitiaux: 3,
    escouadeMax: MISSION_MAX_JOUEUR,
    agentsMax: 12, // agents possédés (réserve + escouade) : limite définitive à décider
    prixRecrue: 200,
    mortPermanente: false, // à décider : pour l'instant un agent éliminé revient au QG avec un pistolet
    // pas d'objectif de bombe en mission ; les unités invoquées (chiens) auront leurs règles plus tard
    horsArmurerie: ['Chien', 'Nonos', 'Kit', 'Pistolet']
  };
  // Les factions jouent pareil pour l'instant ; `mods` et `budget` permettront de les différencier.
  const FACTIONS = { J: { nom: 'Jerry', mods: {}, budget: 0 }, B: { nom: 'Barry', mods: {}, budget: 0 } };
  const DIFFICULTES = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
  // Parcours d'introduction : chaque étape donne sa mission ; `libre` est la campagne ouverte.
  const ETAPES = ['mission1', 'mission2', 'libre'];
  const MISSION_ETAPE = { mission1: 'demo3', mission2: 'demo5' };

  function nouvelAgent(c) {
    const n = c.prochainAgent++;
    return { id: 'a' + n, nom: 'Agent ' + String(n).padStart(2, '0'), w: 'Pistolet', armor: 0, inv: [], mods: {}, missions: 0 };
  }
  function creer({ faction = 'J', difficulte = 'normal', ironman = false, sansTutoriel = false } = {}, maintenant = Date.now()) {
    if (!Object.hasOwn(FACTIONS, faction) || !Object.hasOwn(DIFFICULTES, difficulte))
      throw new Error('Paramètres de campagne invalides.');
    const c = {
      version: VERSION,
      id: 'c' + maintenant.toString(36),
      creee: maintenant,
      modifiee: maintenant,
      faction,
      difficulte,
      parametres: { ironman: !!ironman, sansTutoriel: !!sansTutoriel },
      etape: sansTutoriel ? 'libre' : 'mission1',
      aidesVues: [],
      budget: CONFIG.budgetInitial + FACTIONS[faction].budget,
      prochainAgent: 1,
      agents: [],
      escouade: [],
      agentsMax: CONFIG.agentsMax,
      stock: [],
      bilan: { victoires: 0, defaites: 0 },
      dernierResultat: null,
      combat: null // état du moteur quand une mission est en cours
    };
    for (let i = 0; i < CONFIG.agentsInitiaux; i++) c.agents.push(nouvelAgent(c));
    c.escouade = c.agents.map(a => a.id);
    return c;
  }
  const agent = (c, id) => c.agents.find(a => a.id === id);
  const recrutementOuvert = c => c.etape === 'libre';
  const armurerieOuverte = c => c.etape !== 'mission1';

  // ----- armurerie -----
  const catalogue = () =>
    [
      ...Object.entries(W).map(([k, w]) => ({ k, genre: 'arme', prix: w.p })),
      ...Object.entries(ARMURES).map(([k, prix]) => ({ k, genre: 'armure', prix })),
      ...Object.keys({ ...accessories, ...OBJETS }).map(k => ({ k, genre: 'objet', prix: prixObjet(k) }))
    ].filter(o => !CONFIG.horsArmurerie.includes(o.k));
  const genre = k => (W[k] ? 'arme' : k in ARMURES ? 'armure' : 'objet');
  const niveauArmure = { 'Légère': 1, Lourde: 2 };
  const nomArmure = n => (n >= 2 ? 'Lourde' : n === 1 ? 'Légère' : null);
  // raison qui empêche un agent de porter k ; '' si c'est possible
  function refus(a, k) {
    const g = genre(k);
    if (g === 'arme') return a.w === k ? 'Déjà équipé' : '';
    if (g === 'armure') return a.armor >= niveauArmure[k] ? 'Déjà équipé ou supérieur' : '';
    if (a.inv.length >= 2) return 'Accessoires complets';
    return k === SHOES && a.inv.includes(k) ? 'Déjà équipé' : '';
  }
  function porter(c, a, k) {
    const g = genre(k);
    if (g === 'arme') {
      if (a.w !== 'Pistolet') c.stock.push(a.w);
      a.w = k;
    } else if (g === 'armure') {
      if (a.armor) c.stock.push(nomArmure(a.armor));
      a.armor = niveauArmure[k];
    } else a.inv.push(k);
  }
  // achète k ; l'agent le porte tout de suite s'il peut, sinon il va au stock
  function acheter(c, k, idAgent = null) {
    const o = catalogue().find(o => o.k === k);
    if (c.combat || !armurerieOuverte(c) || !o || c.budget < o.prix) return false;
    c.budget -= o.prix;
    const a = idAgent && agent(c, idAgent);
    if (a && !refus(a, k)) porter(c, a, k);
    else c.stock.push(k);
    return true;
  }
  function equiper(c, idAgent, i) {
    const a = agent(c, idAgent),
      k = c.stock[i];
    if (c.combat || !a || !k || refus(a, k)) return false;
    c.stock.splice(i, 1);
    porter(c, a, k);
    return true;
  }
  // range au stock : 'arme', 'armure' ou l'indice d'un accessoire
  function ranger(c, idAgent, quoi) {
    const a = agent(c, idAgent);
    if (c.combat || !a) return false;
    if (quoi === 'arme') {
      if (a.w === 'Pistolet') return false;
      c.stock.push(a.w);
      a.w = 'Pistolet';
    } else if (quoi === 'armure') {
      if (!a.armor) return false;
      c.stock.push(nomArmure(a.armor));
      a.armor = 0;
    } else {
      if (!(quoi in a.inv)) return false;
      c.stock.push(a.inv.splice(quoi, 1)[0]);
    }
    return true;
  }

  // ----- agents et escouade -----
  function recruter(c) {
    if (c.combat || !recrutementOuvert(c) || c.agents.length >= c.agentsMax || c.budget < CONFIG.prixRecrue) return null;
    c.budget -= CONFIG.prixRecrue;
    const a = nouvelAgent(c);
    c.agents.push(a);
    if (c.escouade.length < CONFIG.escouadeMax) c.escouade.push(a.id);
    return a;
  }
  function basculerEscouade(c, id) {
    if (c.combat || !agent(c, id)) return false;
    if (c.escouade.includes(id)) c.escouade = c.escouade.filter(x => x !== id);
    else if (c.escouade.length < CONFIG.escouadeMax) c.escouade.push(id);
    else return false;
    return true;
  }

  // ----- missions -----
  const missionsOuvertes = c => (c.etape === 'libre' ? Object.keys(Missions.FORMATS) : [MISSION_ETAPE[c.etape]]);
  // lance la mission dans le moteur (`s`) avec l'escouade choisie
  function partir(c, idMission) {
    if (c.combat || !c.escouade.length || !missionsOuvertes(c).includes(idMission)) return false;
    const f = FACTIONS[c.faction];
    lancerMission(Missions.construire(idMission), {
      camp: c.faction,
      niveau: c.difficulte,
      escouade: c.escouade.map(id => {
        const { w, armor, inv, mods } = agent(c, id);
        return { agent: id, w, armor, inv, mods: { ...f.mods, ...mods } };
      })
    });
    c.combat = s;
    return true;
  }
  // Reporte une mission terminée : récompense, équipement restant, étape suivante. Sans effet si elle n'est pas finie.
  function conclure(c, etat = c.combat) {
    if (!etat?.mission?.resultat) return null;
    const { victoire, raison } = etat.mission.resultat,
      gain = victoire ? etat.mission.recompense : 0,
      pertes = [];
    for (const u of etat.units) {
      const a = u.agent && agent(c, u.agent);
      if (!a) continue;
      a.missions++;
      // même règle qu'entre deux manches : les survivants gardent leur équipement, les autres repartent au pistolet
      if (u.hp > 0) Object.assign(a, { w: u.w, armor: u.armor, inv: [...u.inv] });
      else {
        pertes.push(a.id);
        Object.assign(a, { w: 'Pistolet', armor: 0, inv: [] });
      }
    }
    if (CONFIG.mortPermanente) {
      c.agents = c.agents.filter(a => !pertes.includes(a.id));
      c.escouade = c.escouade.filter(id => !pertes.includes(id));
    }
    c.budget += gain;
    c.bilan[victoire ? 'victoires' : 'defaites']++;
    if (victoire && MISSION_ETAPE[c.etape] === etat.mission.id) c.etape = ETAPES[ETAPES.indexOf(c.etape) + 1];
    c.dernierResultat = { mission: etat.mission.nom, victoire, raison, gain, tours: etat.mission.tour, pertes };
    c.combat = null;
    return c.dernierResultat;
  }

  // ----- sauvegardes -----
  // MIGRATIONS[n] transforme une campagne de la version n en version n + 1.
  const MIGRATIONS = {};
  function migrer(c) {
    if (!c || typeof c !== 'object' || !Number.isInteger(c.version) || c.version > VERSION) return null;
    while (c.version < VERSION) {
      if (!MIGRATIONS[c.version]) return null;
      c = { ...MIGRATIONS[c.version](c), version: c.version + 1 };
    }
    return FACTIONS[c.faction] && DIFFICULTES[c.difficulte] && Array.isArray(c.agents) ? c : null;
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
    return {
      // une campagne illisible (version plus récente) reste dans le stockage, elle n'est juste pas proposée
      liste: () => Object.values(lire().parties).map(migrer).filter(Boolean).sort((a, b) => b.modifiee - a.modifiee),
      charger: id => migrer(lire().parties[id]),
      derniere() {
        return this.charger(lire().derniere) || this.liste()[0] || null;
      },
      enregistrer(c, maintenant = Date.now()) {
        const d = lire();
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
    VERSION, CLE, CONFIG, FACTIONS, DIFFICULTES, creer, agent, catalogue, genre, nomArmure, refus, acheter, equiper, ranger, recruter,
    recrutementOuvert, armurerieOuverte, basculerEscouade, missionsOuvertes, partir, conclure, migrer, magasin
  };
})();
