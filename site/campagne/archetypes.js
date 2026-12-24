// CAMPAGNE — archétypes, campagne de démonstration et simulateur de recrues. Données et calculs, aucun affichage.
// Un archétype n'est qu'une liste d'achats possibles dans le jeu normal : aucun bonus caché, tout est vérifié à la construction.
const ARCHETYPES = {
  berserker: { nom: 'Berserker', detail: 'Fonce, élimine, rejoue. Plus il saigne, plus il avance.', niveau: 20, traits: ['berserker', 'finisseur', 'teteBrulee'], aptitudes: ['maitriseCouteau', 'enchainement', 'soif', 'doubleFrappe', 'maitrisePompe', 'elan', 'repli', 'concentre', 'achever'], plus: ['action', 'stress'], implants: { nerfs: 'inhibiteur', coeur: 'pompe', brasD: 'lame' }, w: 'Pompe', wm: 'choke', armure: 'Légère', inv: ['Dopant'] },
  titan: { nom: 'Titan', detail: 'Tient un couloir tout seul derrière son bouclier.', niveau: 20, traits: ['robuste', 'blinde', 'lent'], aptitudes: ['position', 'forteresse', 'interposition', 'bouclier', 'tenace', 'endurance', 'derniereChance', 'controle'], plus: ['pv', 'pv'], implants: { torse: 'blindage', coeur: 'artificiel' }, w: 'Bouclier', wm: 'roulettes', armure: 'Lourde', am: 'legerA', inv: [] },
  fantome: { nom: 'Fantôme', detail: 'Évite les surveillances et frappe par derrière.', niveau: 20, traits: ['discret', 'insaisissable', 'fragile'], aptitudes: ['effacement', 'surprise', 'ecran', 'evaporation', 'elan', 'esquive', 'maitriseCouteau', 'acrobate'], plus: ['mobilite', 'mobilite'], implants: { jambes: 'silencieuses', yeux: 'filtre', brasD: 'lame' }, w: 'Double', wm: 'lunette', armure: null, inv: ['Flashbang', SHOES] },
  predateur: { nom: 'Prédateur', detail: 'Choisit une proie, la marque, l’achève de loin.', niveau: 18, traits: ['predateur', 'precision', 'loup'], aptitudes: ['marquage', 'observation', 'concentre', 'achever', 'percee', 'maitriseSniper'], plus: ['action'], implants: { yeux: 'optique', cerveau: 'regulateur' }, w: 'AWP', wm: 'tireur', armure: 'Légère', inv: ['Fumigène'] },
  medecin: { nom: 'Médecin', detail: 'Relève pour presque rien et calme tout le monde.', niveau: 18, traits: ['medecin', 'secouriste', 'camarade'], aptitudes: ['stabiliser', 'reanimation', 'treuil', 'secours', 'medecinCombat', 'encouragement', 'egide', 'urgence'], plus: ['mobilite', 'stress'], implants: { torse: 'compartiment', brasD: 'secouristeB' }, w: 'Pistolet', wm: 'canonLourd', armure: 'Légère', inv: [SHOES] },
  commandant: { nom: 'Commandant', detail: 'Tire peu : il fait jouer les autres deux fois.', niveau: 20, traits: ['charismatique', 'inspirant', 'rassembleur'], aptitudes: ['ordre', 'chef', 'encouragement', 'inspiration', 'ralliement', 'marquage', 'marcheForcee', 'instructeur'], plus: ['action'], implants: { cerveau: 'commandement' }, w: 'Assaut', wm: 'crosse', armure: 'Légère', inv: [] },
  pyromane: { nom: 'Pyromane', detail: 'Brûle la carte et marche dedans.', niveau: 15, traits: ['pyrotechnicien', 'ignifuge', 'impulsif'], aptitudes: ['artificierDef', 'artilleur', 'elan', 'repli', 'courseCombat'], plus: ['mobilite', 'lancer'], implants: { torse: 'isolation', brasD: 'lanceur' }, w: 'Flammes', wm: 'buse', armure: 'Légère', am: 'thermique', inv: ['Molotov', 'Molotov'] },
  artificier: { nom: 'Artificier', detail: 'Deux grenades par tour, plus loin que tout le monde.', niveau: 16, traits: ['grenadier', 'artificier', 'maladroit'], aptitudes: ['artilleur', 'artificierDef', 'technicien', 'brouillage', 'petard'], plus: ['lancer', 'lancer', 'capacite'], implants: { brasD: 'lanceur', torse: 'structure' }, w: 'Roquettes', armure: 'Légère', am: 'grenadiere', inv: ['Explosive', 'Explosive'] },
  cyborg: { nom: 'Cyborg', detail: 'Plus de métal que d’homme. Attention au stress.', niveau: 25, traits: ['cybercompatible', 'cybermaniaque'], aptitudes: ['optimisation', 'surcharge', 'controle', 'flegme', 'maitriseAssaut', 'concentre', 'achever', 'percee'], plus: ['capacite', 'capacite', 'capacite', 'capacite', 'capacite'], implants: { nerfs: 'synaptique', yeux: 'optique', jambes: 'bioniques', coeur: 'artificiel' }, w: 'Assaut', wm: 'crosse', armure: 'Légère', inv: [] },
  survivant: { nom: 'Survivant', detail: 'On le croit mort. On se trompe.', niveau: 22, traits: ['survivant', 'instinctSurvie', 'miracle'], aptitudes: ['tenace', 'endurance', 'derniereChance', 'position', 'forteresse', 'controle'], plus: ['pv', 'delai'], implants: { coeur: 'secoursC', nerfs: 'fusible' }, w: 'Pompe', wm: 'recul', armure: 'Lourde', inv: [] },
  duelliste: { nom: 'Duelliste', detail: 'Un pistolet, un adversaire, une réponse à chaque coup.', niveau: 16, traits: ['duelliste', 'pistolero', 'vieilleEcole'], aptitudes: ['maitrisePistolet', 'riposte', 'concentre', 'achever', 'percee', 'position'], plus: ['pv'], implants: { nerfs: 'reflexesN' }, w: 'Pistolet', wm: 'lunette', armure: 'Lourde', inv: [] },
  opportuniste: { nom: 'Opportuniste', detail: 'Surveille large et profite de chaque erreur.', niveau: 16, traits: ['opportuniste', 'sentinelle', 'prudent'], aptitudes: ['guet', 'doubleGuet', 'embuscade', 'effacement', 'surprise', 'observation'], plus: ['action'], implants: { yeux: 'scanner', brasD: 'reflexeB' }, w: 'Assaut', wm: 'lunette', armure: 'Légère', inv: ['Flashbang'] },
  generaliste: { nom: 'Généraliste', detail: 'Rien d’exceptionnel, jamais inutile. Un commun peut y arriver.', niveau: 12, rarete: 'commun', traits: ['adaptable'], aptitudes: ['concentre', 'achever', 'elan', 'position', 'secours', 'technicien', 'percee'], plus: ['pv'], implants: { cerveau: 'apprentissage' }, w: 'Assaut', armure: 'Légère', inv: ['Explosive'] }
};
const Archetypes = (() => {
  // Construit un agent complet par les mêmes fonctions que la campagne. `refus` liste ce qui n'est pas passé.
  function construire(c, id, plus = {}) {
    const d = { ...ARCHETYPES[id], ...plus },
      k = Campagne.cfg(c),
      o = c.options,
      refus = [];
    const a = Agents.generer(Agents.alea(c), { cfg: k, o, faction: c.faction, rarete: d.rarete || 'epique', traits: o.traits ? d.traits : [] });
    a.niveau = Math.min(d.niveau, k.niveaux.max);
    a.xp = 0;
    for (const x of d.plus || []) if (!Agents.ameliorer(a, x, k, o)) refus.push(`${Rpg.NOMS_PLUS[x]} : ${Agents.refusAmelioration(a, x, k, o)}`);
    for (const x of d.aptitudes || []) if (!Agents.apprendre(a, x, k, o)) refus.push(`${APTITUDES[x].nom} : ${Agents.refusAptitude(a, x, k, o)}`);
    if (o.implants)
      for (const [place, x] of Object.entries(d.implants || {})) {
        const r = Agents.refusImplant(a, x, place, k, o);
        if (r) refus.push(`${IMPLANTS[x].nom} : ${r}`);
        else a.implants[place] = x;
      }
    Object.assign(a, { w: d.w, wm: o.atelier ? d.wm || null : null, armure: d.armure || null, armor: d.armure ? Campagne.NIVEAU_ARMURE[d.armure] : 0, am: o.atelier && d.armure ? d.am || null : null, inv: [...(d.inv || [])] });
    return { agent: a, refus };
  }
  return { construire };
})();

const Demonstration = {
  creer(maintenant = Date.now()) {
    const c = Campagne.creer({ faction: 'J', difficulte: 'normal', sansTutoriel: true, preset: 'rpg', graine: 1717 }, maintenant);
    c.demo = true;
    c.budget = 6000;
    c.semaine = 14;
    c.bilan = { victoires: 11, defaites: 2, morts: 1, gagne: 9800 };
    c.agents.splice(1);
    const joindre = (id, plus) => Campagne.inscrire(c, Archetypes.construire(c, id, plus).agent);
    const [med, com, tit, cyb, pred, gen, pyro] = [joindre('medecin'), joindre('commandant'), joindre('titan', { rarete: 'rare' }), joindre('cyborg', { rarete: 'legendaire' }), joindre('predateur'), joindre('generaliste'), joindre('pyromane', { rarete: 'rare' })];
    // un agent à faire évoluer soi-même : points libres, aucun choix fait
    const libre = joindre('generaliste', { niveau: 9, plus: [], aptitudes: [], implants: {}, traits: ['surdoue', 'nerveux'], rarete: 'rare', w: 'Pistolet', armure: null, inv: [] });
    libre.surnom = 'Page Blanche';
    for (const a of c.agents) {
      a.recrute = 2;
      a.historique = [{ s: 2, t: 'Recruté' }];
      a.stats.missions = Math.max(1, Math.round(a.niveau / 2));
      a.stats.victoires = a.stats.missions - 1;
      a.stats.elim = a.niveau;
      a.stress = 15;
    }
    gen.stress = 82;
    med.stats.sauvetages = 11;
    Object.assign(pyro, { blessure: 'blesse', indispo: 1 });
    tit.armor = 1;
    Campagne.rapprocher(c, med.id, tit.id, 7);
    Campagne.rapprocher(c, com.id, pred.id, 5);
    // un exemple de chaque lien, avec son origine dans l'histoire des agents
    const attache = (a, b, plus, n, dits) => {
      Campagne.rapprocher(c, a.id, b.id, n);
      Object.assign(Campagne.duo(c, a.id, b.id), plus);
      a.historique.push({ s: 12, t: `${dits[0]} ${Agents.nomCourt(b)}` });
      b.historique.push({ s: 12, t: `${dits[1]} ${Agents.nomCourt(a)}` });
    };
    attache(tit, med, { sauve: { [med.id]: 2 }, dette: tit.id, ensemble: 8 }, 0, ['Doit la vie à', 'Protège']);
    attache(cyb, pred, { rivaux: true, coude: 2, ensemble: 4 }, 0, ['Rivalité avec', 'Rivalité avec']);
    attache(com, tit, { freres: true, epreuves: 2, ensemble: 7 }, 6, ['Frère d’armes :', 'Frère d’armes :']);
    attache(com, libre, { mentor: com.id, ensemble: 3 }, 3, ['Prend un élève :', 'Trouve un mentor :']);
    const mort = Archetypes.construire(c, 'duelliste', { niveau: 8, plus: [], aptitudes: ['concentre'], implants: {} }).agent;
    Object.assign(mort, { id: 'a0', matricule: 'J-000', historique: [{ s: 1, t: 'Recruté' }, { s: 9, t: 'Mort en mission : Quai numéro 9' }] });
    mort.stats.missions = 6;
    c.memorial.push({ agent: mort, titres: [], semaine: 9, mission: 'Quai numéro 9', cause: 'une grenade mal comprise', epitaphe: EPITAPHES[0] });
    c.stock = [{ k: 'Assaut', mod: 'violon' }, { k: 'Pompe' }, { k: 'Légère', usure: 1 }, { k: 'Explosive' }, { k: 'Dopant' }, { k: 'Fumigène' }];
    c.escouade = [med, com, tit, cyb, pred].map(a => a.id);
    c.evenement = EVENEMENTS_QG[0].id;
    Campagne.renouvelerCandidats(c);
    Campagne.renouvelerTableau(c);
    return c;
  }
};

// Simulation d'un tirage de recrues : calcul pur, sans affichage.
function simulerRecrues(n, graine, cfg = Equilibrage.DEFAUTS, o = Equilibrage.PREREGLAGES.rpg.options) {
  const r = Agents.alea({ graine }),
    t = { n, raretes: Object.fromEntries(Agents.ORDRE.map(k => [k, 0])), traits: {}, nombre: Object.fromEntries(Agents.ORDRE.map(k => [k, 0])), pol: { '+': 0, '-': 0, '±': 0 }, sans: 0 };
  for (let i = 0; i < n; i++) {
    const a = Agents.generer(r, { cfg, o });
    t.raretes[a.rarete]++;
    t.nombre[a.rarete] += a.traits.length;
    if (!a.traits.length) t.sans++;
    for (const x of a.traits) {
      t.traits[x] = (t.traits[x] || 0) + 1;
      t.pol[TRAITS[x].pol]++;
    }
  }
  return t;
}
