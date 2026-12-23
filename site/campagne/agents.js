// CAMPAGNE — agents : identité, génération, caractéristiques effectives, progression, traits acquis, titres.
// Aucun affichage. Le hasard ne sert qu'à créer (recrues, missions, événements), avec une graine enregistrée : recharger
// une partie redonne toujours la même chose.
const Agents = (() => {
  const RARETES = {
    commun: { nom: 'Commun', couleur: '#aeb6c1' }, rare: { nom: 'Rare', couleur: '#4da3ff' },
    epique: { nom: 'Épique', couleur: '#b57bff' }, legendaire: { nom: 'Légendaire', couleur: '#ffc53d' }
  };
  const ORDRE = Object.keys(RARETES);
  const TOUT = Equilibrage.PREREGLAGES.experimentale.options;
  // ---------- hasard à graine ----------
  function alea(porteur) {
    return () => {
      let t = (porteur.graine = (porteur.graine + 0x6d2b79f5) | 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pris = (r, l) => l[Math.floor(r() * l.length)];
  function pondere(r, paires) {
    let n = r() * paires.reduce((a, [, p]) => a + p, 0);
    for (const [v, p] of paires) if ((n -= p) < 0) return v;
    return paires.at(-1)?.[0];
  }
  // ---------- génération ----------
  const compatible = (id, liste) => !liste.includes(id) && !TRAITS[id].incompatibles.some(x => liste.includes(x));
  const visage = r => Object.fromEntries(Object.entries(VISAGE).map(([k, l]) => [k, pris(r, l)]));
  function tirerTraits(r, rarete, cfg, o, impose = []) {
    const liste = [...impose];
    if (!o.traits) return liste;
    const rang = ORDRE.indexOf(rarete),
      [min, max] = cfg.nombreTraits[rarete],
      n = min + Math.floor(r() * (max - min + 1)),
      ouverts = Object.values(TRAITS).filter(t => t.rarete !== 'acquis' && ORDRE.indexOf(t.rarete) <= rang && Effets.traitUtile(t, o));
    // un légendaire a toujours exactement une signature
    if (rarete === 'legendaire' && !liste.some(id => TRAITS[id].rarete === 'legendaire')) {
      const s = ouverts.filter(t => t.rarete === 'legendaire' && compatible(t.id, liste));
      if (s.length) liste.push(pris(r, s).id);
    }
    while (liste.length < n) {
      const pol = pondere(r, ['+', '-', '±'].map((p, i) => [p, cfg.polarites[rarete][i]]));
      let l = ouverts.filter(t => t.rarete !== 'legendaire' && compatible(t.id, liste));
      if (l.some(t => t.pol === pol)) l = l.filter(t => t.pol === pol);
      if (!l.length) break;
      liste.push(pondere(r, l.map(t => [t.id, t.rarete === rarete ? 2 : 1])));
    }
    return liste;
  }
  const STATS0 = () => ({
    missions: 0, victoires: 0, defaites: 0, serie: 0, elim: 0, degats: 0, subis: 0, sauvetages: 0, aTerre: 0, releves: 0, craquages: 0,
    ramasses: 0, objectifs: 0, feu: 0, couteau: 0, grenade: 0, deuils: 0
  });
  // options : { cfg, o, rarete, faction, noms (déjà pris) }
  function generer(r, { cfg = Equilibrage.DEFAUTS, o = TOUT, rarete = null, faction = 'J', noms = [], traits = null } = {}) {
    rarete ||= o.raretes ? pondere(r, Object.entries(cfg.raretes)) : 'commun';
    let prenom, nom;
    for (let i = 0; i < 40; i++) {
      [prenom, nom] = [pris(r, PRENOMS), pris(r, NOMS)];
      if (!noms.includes(prenom + ' ' + nom)) break;
    }
    const a = {
      id: null, matricule: null, faction, prenom, nom, surnom: r() < 0.35 ? pris(r, SURNOMS) : '', rarete, look: visage(r),
      niveau: 1, xp: 0, traits: traits ? [...traits] : tirerTraits(r, rarete, cfg, o), acquis: [], aptitudes: [], actives: [], implants: {}, plus: {},
      w: 'Pistolet', wm: null, armure: null, armor: 0, am: null, inv: [], stress: 0, blessure: null, indispo: 0, chirurgie: 0, activite: 'repos',
      suite: 0, recrute: 1, stats: STATS0(), historique: [], titre: ''
    };
    const depart = valeur(a, 'xpInitiale');
    if (depart) gagnerXp(a, depart, cfg);
    return a;
  }
  const nomCourt = a => a.surnom || a.prenom;
  const nomComplet = a => a.prenom + (a.surnom ? ` « ${a.surnom} » ` : ' ') + a.nom;

  // ---------- caractéristiques effectives (même moteur d'effets que le combat) ----------
  // profil envoyé au moteur ; les systèmes coupés dans les options n'y figurent pas
  function profil(a, o = TOUT) {
    return {
      t: [...(o.traits ? a.traits : []), ...(o.acquis ? a.acquis : [])],
      a: o.aptitudes ? [...a.aptitudes] : [],
      act: o.aptitudes ? [...a.actives] : [],
      i: o.implants ? Object.values(a.implants).filter(Boolean) : [],
      plus: o.ameliorations ? { ...a.plus } : {}
    };
  }
  const pseudo = (a, o) => ({ w: a.w, wm: a.wm, am: a.am, armor: a.armor, inv: a.inv, niveau: a.niveau, mods: {}, dog: false, rpg: { ...profil(a, o), n: {}, e: {} } });
  // somme des effets permanents d'une valeur (les conditions de combat ne comptent pas ici)
  function lignes(a, stat, o) {
    const u = pseudo(a, o);
    return (Rpg.profil(u).stats[stat] || []).map(e => ({
      nom: e.source, v: e.v,
      permanent: !e.tour && !e.mission && !e.genre && (!e.armes || e.armes.includes(a.w)) && (!e.si || (e.si === 'debutant' && a.niveau < 5) || (e.si === 'sansArmure' && !a.armor) || (e.si === 'avecArmure' && a.armor > 0)),
      texte: Effets.decrire({ ...e, source: undefined, id: undefined })
    }));
  }
  const valeur = (a, stat, o) => lignes(a, stat, o).reduce((n, l) => n + (l.permanent ? l.v : 0), 0);
  // détail affiché dans la fiche : base, lignes, total et effets conditionnels
  function detail(a, stat, cfg = Equilibrage.DEFAUTS, o = TOUT) {
    const u = pseudo(a, o),
      arme = statsArmeBase(u),
      base = { pv: cfg.agents.pv, action: 2, mobilite: arme.m, portee: arme.r, lancer: 4, degats: arme.d, capacite: cfg.implants.capacite, delai: cfg.secours.tours }[stat] ?? 0,
      l = lignes(a, stat, o);
    const out = [{ nom: ['mobilite', 'portee', 'degats'].includes(stat) ? a.w : 'Base', v: base }];
    if (stat === 'mobilite' && a.inv.includes(SHOES)) out.push({ nom: SHOES, v: 1 });
    out.push(...l.filter(x => x.permanent));
    let total = out.reduce((n, x) => n + x.v, 0);
    const p = cfg.plafonds;
    if (stat === 'portee' && ['Nonos', 'Bouclier', 'Flammes'].includes(a.w)) total = base;
    total = { pv: v => Math.max(1, Math.min(p.pv, v)), mobilite: v => Math.max(1, Math.min(p.mobilite, v)), action: v => Math.min(2 + p.actions, v),
      portee: v => Math.max(1, Math.min(base + p.portee, v)), lancer: v => Math.max(4 - p.lancer, Math.min(4 + p.lancer, v)), capacite: v => Math.max(0, Math.min(p.capacite, v)), delai: v => Math.max(1, v) }[stat]?.(total) ?? total;
    return { base, lignes: out, total, conditions: l.filter(x => !x.permanent) };
  }

  // ---------- progression ----------
  const xpPour = (n, cfg = Equilibrage.DEFAUTS) => cfg.xp.premierNiveau + cfg.xp.pas * (n - 1); // du niveau n au suivant
  // ajoute l'XP et rend le nombre de niveaux gagnés
  function gagnerXp(a, n, cfg = Equilibrage.DEFAUTS) {
    const avant = a.niveau;
    a.xp += Math.max(0, Math.round(n));
    while (a.niveau < cfg.niveaux.max && a.xp >= xpPour(a.niveau, cfg)) a.xp -= xpPour(a.niveau++, cfg);
    if (a.niveau >= cfg.niveaux.max) a.xp = 0;
    return a.niveau - avant;
  }
  // Les points se déduisent du niveau et des achats : ils ne peuvent être ni perdus ni donnés deux fois.
  function points(a, cfg = Equilibrage.DEFAUTS, o = TOUT) {
    const par5 = Math.floor(a.niveau / cfg.niveaux.tousLes),
      bonus = lignes({ ...a, aptitudes: [], implants: {} }, 'pointsBonus', o).reduce((n, l) => n + l.v, 0);
    return {
      aptitudes: (a.niveau - 1) * cfg.niveaux.points + par5 * bonus - a.aptitudes.reduce((n, id) => n + (APTITUDES[id]?.cout || 0), 0),
      plus: par5 * cfg.niveaux.ameliorations - Object.entries(a.plus).reduce((n, [k, v]) => n + v * (cfg.ameliorations[k]?.cout || 0), 0)
    };
  }
  const niveauPalier = (a, palier, cfg = Equilibrage.DEFAUTS, o = TOUT) => Math.max(1, cfg.niveaux[palier] + valeur(a, 'palier', o));
  // raison qui empêche d'apprendre ; '' si c'est possible
  function refusAptitude(a, id, cfg, o) {
    const d = APTITUDES[id];
    if (!d) return 'Aptitude inconnue';
    if (!o.aptitudes) return 'Aptitudes désactivées dans cette campagne';
    if (a.aptitudes.includes(id)) return 'Déjà apprise';
    if (!Effets.contenuUtile(d, o)) return 'Sans effet avec les options de cette campagne';
    if (a.niveau < niveauPalier(a, d.palier, cfg, o)) return `Niveau ${niveauPalier(a, d.palier, cfg, o)} requis`;
    const manque = d.prerequis.filter(p => !a.aptitudes.includes(p) && Effets.contenuUtile(APTITUDES[p], o));
    if (manque.length) return 'Il faut d’abord : ' + manque.map(p => APTITUDES[p].nom).join(', ');
    if (points(a, cfg, o).aptitudes < d.cout) return `${d.cout} point(s) nécessaire(s)`;
    return '';
  }
  const maxActives = (a, cfg, o) => cfg.aptitudes.activesMax + valeur(a, 'actives', o);
  function apprendre(a, id, cfg, o) {
    if (refusAptitude(a, id, cfg, o)) return false;
    a.aptitudes.push(id);
    if (APTITUDES[id].actif && a.actives.length < maxActives(a, cfg, o)) a.actives.push(id);
    return true;
  }
  function basculerActive(a, id, cfg, o) {
    if (!a.aptitudes.includes(id) || !APTITUDES[id].actif) return false;
    if (a.actives.includes(id)) a.actives = a.actives.filter(x => x !== id);
    else if (a.actives.length < maxActives(a, cfg, o)) a.actives.push(id);
    else return false;
    return true;
  }
  function refusAmelioration(a, k, cfg, o) {
    const d = cfg.ameliorations[k];
    if (!d || !o.ameliorations) return 'Indisponible';
    if ({ capacite: !o.implants, stress: !o.stress, delai: !o.aTerre }[k]) return 'Sans effet avec les options de cette campagne';
    if ((a.plus[k] || 0) >= d.max) return 'Maximum atteint';
    return points(a, cfg, o).plus < d.cout ? `${d.cout} point(s) d’amélioration nécessaire(s)` : '';
  }
  function ameliorer(a, k, cfg, o) {
    if (refusAmelioration(a, k, cfg, o)) return false;
    a.plus[k] = (a.plus[k] || 0) + 1;
    return true;
  }
  // ---------- implants ----------
  const capacite = (a, cfg, o) => ({ max: detail(a, 'capacite', cfg, o).total, prise: Object.values(a.implants).reduce((n, id) => n + (IMPLANTS[id]?.cap || 0), 0) });
  const placesDe = id => (IMPLANTS[id].place === 'bras' ? ['brasD', 'brasG'] : [IMPLANTS[id].place]);
  const prixImplant = (a, id, o) => Math.max(0, Math.round((IMPLANTS[id].prix * (100 + valeur(a, 'coutImplant', o))) / 100));
  function refusImplant(a, id, place, cfg, o) {
    const d = IMPLANTS[id];
    if (!d || !placesDe(id).includes(place)) return 'Mauvais emplacement';
    if (!o.implants) return 'Implants désactivés dans cette campagne';
    if (Object.values(a.implants).includes(id)) return 'Déjà installé';
    if (!Effets.contenuUtile(d, o)) return 'Sans effet avec les options de cette campagne';
    if (a.niveau < d.niveau) return `Niveau ${d.niveau} requis`;
    const c = capacite(a, cfg, o),
      apres = c.prise - (IMPLANTS[a.implants[place]]?.cap || 0) + d.cap;
    return apres > c.max ? `Capacité insuffisante (${apres} / ${c.max})` : '';
  }

  // ---------- traits acquis et titres ----------
  const ACQUIS = {
    rescape: a => a.stats.releves >= 2,
    endurci: a => a.stats.missions >= 10,
    heros: a => a.stats.sauvetages >= 3,
    inebranlableAcquis: a => a.stats.craquages >= 3 && a.stats.serie >= 2,
    confiance: a => a.stats.serie >= 3 && a.acquis.includes('traumatise'),
    traumatise: a => a.stats.deuils >= 2 && a.stats.serie < 3,
    peurFeu: a => a.stats.feu >= 2,
    mefiant: a => a.stats.defaites >= 3,
    obsession: a => !!a.perte
  };
  // rend les changements : [{ id, gagne: true/false }]
  function acquerir(a, cfg, o) {
    const out = [];
    if (!o.acquis) return out;
    for (const [id, f] of Object.entries(ACQUIS)) {
      if (a.acquis.includes(id) || !Effets.traitUtile(TRAITS[id], o) || !f(a)) continue;
      if (id === 'peurFeu' && a.traits.some(t => ['phobieFeu', 'ignifuge'].includes(t))) continue;
      if (id === 'confiance') {
        a.acquis = a.acquis.filter(x => x !== 'traumatise');
        a.stats.deuils = 0;
        out.push({ id: 'traumatise', gagne: false });
      }
      if (a.acquis.length >= cfg.acquis.max) continue;
      a.acquis.push(id);
      out.push({ id, gagne: true });
    }
    return out;
  }
  const TITRES = {
    Bleu: a => a.stats.missions === 0, Survivant: a => a.stats.releves >= 1, 'Ange gardien': a => a.stats.sauvetages >= 3, 'Vétéran': a => a.stats.missions >= 10,
    'Vieux de la vieille': a => a.stats.missions >= 25, Collectionneur: a => a.stats.ramasses >= 10, Pyromane: a => a.stats.feu >= 3, 'Le Mur': a => a.stats.subis >= 12,
    'As de la lame': a => a.stats.couteau >= 5, Artificier: a => a.stats.grenade >= 5, 'Fine gâchette': a => a.stats.elim >= 15, Moissonneur: a => a.stats.elim >= 40,
    Cyborg: a => Object.values(a.implants).filter(Boolean).length >= 4, 'Porte-bonheur': a => a.stats.serie >= 5, 'Serrurier': a => a.stats.objectifs >= 5,
    Intouchable: a => a.stats.missions >= 5 && a.stats.subis === 0, 'Paratonnerre': a => a.stats.aTerre >= 4
  };
  const titres = a => [...Object.keys(TITRES).filter(k => TITRES[k](a)), ...(a.distinctions || [])];
  return {
    RARETES, ORDRE, alea, pris, pondere, generer, visage, tirerTraits, compatible, STATS0, nomCourt, nomComplet, profil, pseudo, lignes, valeur, detail, xpPour, gagnerXp,
    points, niveauPalier, refusAptitude, apprendre, basculerActive, maxActives, refusAmelioration, ameliorer, capacite, placesDe, prixImplant,
    refusImplant, acquerir, ACQUIS, TITRES, titres
  };
})();
