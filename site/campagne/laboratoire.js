// CAMPAGNE — laboratoire et panneau de réglages.
// Le laboratoire travaille sur une campagne à part (`essai: true`) que QG.sauver n'enregistre jamais :
// ni les sauvegardes, ni l'Ironman, ni le multijoueur ne peuvent être touchés.
const Laboratoire = (() => {
  const { bouton, euros, pluriel } = QG;
  let L = null, // campagne d'essai
    photo = null, // agents avant le dernier combat, pour pouvoir le rejouer
    volet = 'agents',
    choisi = null,
    dernier = null, // journal du dernier combat
    simulation = null,
    filtres = { genre: 'traits', texte: '', famille: '' };
  const essai = { type: 'elimination', carte: '', difficulte: 1, ia: 'normal', graine: 1, declencheur: '', composition: '' };
  const champ = (nom, e) => {
    const l = document.createElement('label');
    l.className = 'champ';
    l.append(h('span', nom), e);
    return l;
  };
  function liste(options, valeur, f) {
    const s = document.createElement('select');
    for (const [v, t] of options) {
      const q = document.createElement('option');
      q.value = v;
      q.textContent = t;
      s.append(q);
    }
    s.value = valeur;
    s.onchange = () => f(s.value);
    return s;
  }
  function saisie(type, valeur, f, plus = {}) {
    const i = document.createElement('input');
    Object.assign(i, { type, value: valeur, ...plus });
    i.onchange = () => f(type === 'number' ? Number(i.value) : i.value);
    return i;
  }
  function campagneEssai() {
    const L = Campagne.creer({ sansTutoriel: true, preset: 'experimentale', graine: 7 });
    Object.assign(L, { essai: true, budget: 100000 });
    L.agents = [];
    for (const id of ['berserker', 'medecin', 'titan', 'commandant', 'predateur']) Campagne.inscrire(L, Archetypes.construire(L, id).agent);
    L.escouade = L.agents.map(a => a.id);
    return L;
  }
  function neuf() {
    L = campagneEssai();
    photo = null;
  }
  function ouvrir() {
    if (!L) neuf();
    // un combat du laboratoire ne coûte rien : on remet les agents comme avant
    if (photo) {
      Object.assign(L, structuredClone(photo));
      photo = null;
    }
    L.combat = null;
    QG.poser(L);
    ({ agents, combat, recrues, catalogue, visages, equilibre })[volet]();
  }
  const VOLETS = [['agents', 'Agents'], ['combat', 'Combat'], ['recrues', 'Recrues'], ['catalogue', 'Catalogue'], ['visages', 'Visages'], ['equilibre', 'Équilibre']];
  function cadre(...contenu) {
    Ecran.montrer(
      'qg labo campJ',
      QG.entete('Laboratoire', 'Tout est permis, rien n’est enregistré', bouton('Quitter', QG.menu, 'discret')),
      Salles.segments(VOLETS, volet, v => { volet = v; ouvrir(); }),
      ...contenu
    );
  }
  const rester = f => (...x) => { const y = Ecran.racine.scrollTop; f(...x); ouvrir(); Ecran.racine.scrollTop = y; };

  // ---------- agents ----------
  function agents() {
    const a = Campagne.agent(L, choisi) || L.agents[0];
    choisi = a?.id;
    const plein = L.agents.length >= Campagne.cfg(L).effectif.agentsMax;
    const creer = rester((id, message) => {
      const r = Archetypes.construire(L, id);
      choisi = Campagne.inscrire(L, r.agent).id;
      if (L.escouade.length < Campagne.cfg(L).effectif.escouadeMax) L.escouade.push(choisi);
      if (r.refus.length) Duel.informer('Agent créé, mais incomplet', 'Refusé par les réglages actuels :\n' + r.refus.join('\n'));
    });
    const hasard = rester(rarete => {
      choisi = Campagne.inscrire(L, Agents.generer(Agents.alea(L), { cfg: Campagne.cfg(L), o: L.options, rarete, faction: L.faction })).id;
      if (L.escouade.length < Campagne.cfg(L).effectif.escouadeMax) L.escouade.push(choisi);
    });
    cadre(
      h('main.labo2',
        h('section',
          h('h2', 'Partir d’un archétype', h('small', 'Construit avec les règles normales')),
          h('div.archetypes', ...Object.entries(ARCHETYPES).map(([id, d]) => { const b = bouton('', () => creer(id), '', plein); b.append(h('b', d.nom), h('small', `Niv. ${d.niveau}. ${d.detail}`)); return b; })),
          h('h2', 'Tirer au hasard'),
          h('div.rangee', ...Agents.ORDRE.map(r => bouton(Agents.RARETES[r].nom, () => hasard(r), 'rarete ' + r, plein))),
          plein && h('p.note', 'Dix agents au plus. Retires-en un pour continuer.'),
          h('p', bouton('Repartir de zéro', () => Duel.demander('Effacer les agents du laboratoire ?', 'Les cinq agents de départ reviennent.', 'Effacer', () => { neuf(); ouvrir(); })), ' ', bouton('Ouvrir la base d’essai', () => { QG.dire(''); Salles.base(); }))),
        h('section', h('h2', 'Agents d’essai', h('small', pluriel(L.agents.length, 'agent'))),
          h('div.choixAgent', ...L.agents.map(x => { const b = bouton('', () => { choisi = x.id; ouvrir(); }); b.setAttribute('aria-pressed', x.id === choisi); b.append(Salles.portrait(x, true), h('span', Agents.nomCourt(x), h('small', 'Niv. ' + x.niveau))); return b; })),
          a && editeur(a))
      )
    );
  }
  function editeur(a) {
    const k = Campagne.cfg(L),
      o = L.options,
      p = Agents.points(a, k, o),
      cap = Agents.capacite(a, k, o),
      regler = f => rester(v => f(v));
    const etiquettes = (ids, table, retirer) => h('div.etiquettes', ...ids.map(id => { const b = bouton(table[id].nom + ' ×', rester(() => retirer(id))); b.title = Effets.texte(table[id]).join(' '); return b; }));
    const ajout = (nom, table, exclus, ajouter) => champ(nom, liste([['', 'Choisir…'], ...Object.values(table).filter(x => !exclus.includes(x.id)).sort((x, y) => x.nom.localeCompare(y.nom, 'fr')).map(x => [x.id, x.nom])], '', regler(ajouter)));
    const alertes = [];
    if (p.aptitudes < 0) alertes.push(`${-p.aptitudes} point(s) d’aptitude de trop pour ce niveau.`);
    if (p.plus < 0) alertes.push(`${-p.plus} point(s) d’amélioration de trop pour ce niveau.`);
    if (cap.prise > cap.max) alertes.push(`Capacité cybernétique dépassée : ${cap.prise} sur ${cap.max}.`);
    for (const id of a.aptitudes) for (const q of APTITUDES[id].prerequis) if (!a.aptitudes.includes(q)) alertes.push(`${APTITUDES[id].nom} demande ${APTITUDES[q].nom}.`);
    for (const id of a.traits) for (const q of TRAITS[id].incompatibles || []) if (a.traits.includes(q) && id < q) alertes.push(`${TRAITS[id].nom} et ${TRAITS[q].nom} sont incompatibles en jeu normal.`);
    return h('div.editeur',
      h('div.identite.' + a.rarete, h('div.portrait', Salles.portrait(a)), h('div', h('h3', Agents.nomComplet(a)), h('p', `Points libres : ${p.aptitudes} d’aptitude, ${p.plus} d’amélioration. Capacité ${cap.prise} / ${cap.max}.`))),
      alertes.length ? h('div', ...alertes.map(t => h('p.alerte', t))) : h('p.note', 'Construction légale : possible telle quelle en campagne.'),
      h('div.grille',
        champ('Niveau', saisie('number', a.niveau, regler(v => (a.niveau = Math.max(1, Math.min(k.niveaux.max, Math.round(v) || 1)))), { min: 1, max: k.niveaux.max })),
        champ('Rareté', liste(Agents.ORDRE.map(r => [r, Agents.RARETES[r].nom]), a.rarete, regler(v => (a.rarete = v)))),
        champ('Stress', saisie('number', a.stress, regler(v => (a.stress = Math.max(0, Math.min(99, Math.round(v) || 0)))), { min: 0, max: 99 })),
        champ('Arme', liste(Object.keys(W).filter(w => !['Chien', 'Nonos'].includes(w)).map(w => [w, nomObjet(w)]), a.w, regler(v => { a.w = v; a.wm = null; }))),
        champ('Modification', liste([['', 'Aucune'], ...Object.values(MODIFS).filter(m => m.pour.includes(a.w)).map(m => [m.id, m.nom])], a.wm || '', regler(v => (a.wm = v || null)))),
        champ('Armure', liste([['', 'Aucune'], ['Légère', 'Légère'], ['Lourde', 'Lourde']], a.armure || '', regler(v => Object.assign(a, { armure: v || null, armor: Campagne.NIVEAU_ARMURE[v] || 0, am: null })))),
        champ('Modification d’armure', liste([['', 'Aucune'], ...Object.values(MODIFS).filter(m => a.armure && m.pour.includes(a.armure)).map(m => [m.id, m.nom])], a.am || '', regler(v => (a.am = v || null)))),
        ...[0, 1].map(i => champ('Accessoire ' + (i + 1), liste([['', 'Aucun'], ...Campagne.catalogue().filter(q => q.genre === 'objet').map(q => [q.k, nomObjet(q.k)])], a.inv[i] || '', regler(v => { const n = [a.inv[0], a.inv[1]]; n[i] = v; a.inv = n.filter(Boolean); })))),
        ...Object.entries(EMPLACEMENTS).map(([place, nom]) => champ(nom, liste([['', 'Libre'], ...Object.values(IMPLANTS).filter(x => Agents.placesDe(x.id).includes(place)).map(x => [x.id, x.nom])], a.implants[place] || '', regler(v => { if (v) a.implants[place] = v; else delete a.implants[place]; }))))
      ),
      h('h3', 'Traits'), etiquettes(a.traits, TRAITS, id => (a.traits = a.traits.filter(x => x !== id))), ajout('Ajouter un trait', TRAITS, a.traits, id => id && a.traits.push(id)),
      h('h3', 'Aptitudes'), etiquettes(a.aptitudes, APTITUDES, id => { a.aptitudes = a.aptitudes.filter(x => x !== id); a.actives = a.actives.filter(x => x !== id); }), ajout('Ajouter une aptitude', APTITUDES, a.aptitudes, id => { if (!id) return; a.aptitudes.push(id); if (APTITUDES[id].actif && a.actives.length < Agents.maxActives(a, k, o)) a.actives.push(id); }),
      h('h3', 'Améliorations'), h('div.rangee', ...Object.keys(k.ameliorations).map(n => bouton(`${Rpg.NOMS_PLUS[n]} : ${a.plus[n] || 0}`, rester(() => (a.plus[n] = ((a.plus[n] || 0) + 1) % (k.ameliorations[n].max + 1)))))),
      h('h3', 'Inspecteur', h('small', 'Touche une ligne pour voir d’où vient chaque point')), Salles.statsAgent(a),
      h('p.rangee', bouton('Fiche complète', () => { Salles.choisir(a.id); Salles.fiche(); }), bouton('Copier la construction', async () => {
        const texte = JSON.stringify({ rarete: a.rarete, niveau: a.niveau, traits: a.traits, aptitudes: a.aptitudes, plus: a.plus, implants: a.implants, w: a.w, wm: a.wm, armure: a.armure, am: a.am, inv: a.inv });
        try { await navigator.clipboard.writeText(texte); Duel.informer('Construction copiée', 'Colle-la où tu veux.'); } catch { Duel.informer('Construction à copier', texte); }
      }), bouton('Retirer cet agent', rester(() => { L.agents = L.agents.filter(x => x !== a); L.escouade = L.escouade.filter(x => x !== a.id); }), 'danger', L.agents.length < 2)));
  }

  // ---------- combat ----------
  const DECLENCHEURS = {
    '': 'Aucun', stress: 'Toute l’escouade à 95 de stress', aterre: 'Un agent déjà à terre', fragile: 'Tout le monde à 1 PV', coeur: 'Escouade au corps à corps', renforts: 'Renforts dès le tour 2', liens: 'Liens forts dans l’escouade, un agent à terre'
  };
  function missionEssai() {
    const m = Missions.generer(Agents.alea({ graine: essai.graine }), { difficulte: Number(essai.difficulte), type: essai.type, carte: essai.carte || null, reglages: Campagne.reglagesMission(L, essai.ia) });
    if (essai.composition) m.ennemis = m.ennemis.map(() => ennemi(essai.composition));
    if (essai.declencheur === 'renforts') m.renforts = [{ ...(m.renforts[0] || { zones: Missions.ZONES[m.carteId].renforts, unites: ['recrue', 'recrue'].map(ennemi) }), tour: 2 }];
    return { ...m, id: 'essai' };
  }
  const garder = () => structuredClone(Object.fromEntries(Object.entries(L).filter(([k]) => !['combat', 'reglages', 'options'].includes(k))));
  function declencher() {
    const amis = humans(L.faction);
    if (essai.declencheur === 'stress') for (const u of amis) if (u.rpg) u.rpg.stress = 95;
    if (essai.declencheur === 'fragile') for (const u of s.units) u.hp = 1;
    if (essai.declencheur === 'liens' && amis.length > 1) {
      // le premier est frère d'armes du dernier et lui doit la vie ; les deux premiers sont rivaux
      const [a, b] = amis, z = amis.at(-1), poser = (u, v, l) => ((u.rpg.liens ||= {})[v.agent] = l);
      if (b !== z) poser(a, b, ['rival']), poser(b, a, ['rival']);
      poser(a, z, ['frere', 'dette']), poser(z, a, ['frere', 'creancier']);
      (a.rpg.amis ||= []).push(z.agent), (z.rpg.amis ||= []).push(a.agent);
      a.pa = (a.pa || 0) + 1;
    }
    if (['aterre', 'liens'].includes(essai.declencheur) && amis.length > 1) {
      const u = amis.at(-1);
      u.hp = 0;
      u.aTerre = { reste: 2 + Rpg.stat(u, 'delai') };
    }
    if (essai.declencheur === 'coeur') {
      const foes = live(enemy(L.faction));
      for (const [i, u] of amis.entries()) {
        const e = foes[i % foes.length];
        for (const [dx, dy] of [[-2, 0], [0, -2], [2, 0], [0, 2], [-1, -1], [1, 1]]) {
          const p = { x: e.x + dx, y: e.y + dy };
          if (inside(p.x, p.y) && !solid(p.x, p.y) && !at(p.x, p.y)) { Object.assign(u, p); break; }
        }
      }
    }
  }
  function lancer() {
    if (!L.escouade.length) return Duel.informer('Aucun agent choisi', 'Touche au moins un agent sous « Escouade ».');
    L.difficulte = essai.ia;
    L.tableau = [missionEssai()];
    photo = garder();
    QG.lancer('essai');
    if (!s?.mission) return void (photo = null);
    if (essai.declencheur && essai.declencheur !== 'renforts') {
      nextDeploy();
      declencher();
      render();
      schedule();
    }
  }
  // l'ordinateur joue les deux camps, par petites tranches : entre deux, l'écran répond et l'état du jeu est rendu
  async function simuler(n) {
    const zone = Ecran.racine.querySelector('.resultatSim'),
      dedans = () => zone.isConnected && !s;
    const r = { n: 0, v: 0, tours: 0, morts: 0 };
    let etat = null;
    const tranche = f => {
      const sauve = [render, schedule];
      try {
        render = () => {};
        schedule = () => {};
        s = etat;
        f();
        etat = s;
      } finally {
        [render, schedule] = sauve;
        s = null;
        fx = [];
        moving = aiBusy = false;
      }
    };
    s = null;
    for (let i = 0; i < n; i++) {
      const garde = garder(),
        graine = essai.graine;
      try {
        L.difficulte = essai.ia;
        essai.graine = graine + i;
        L.tableau = [missionEssai()];
        tranche(() => {
          Campagne.partir(L, 'essai');
          nextDeploy();
        });
      } finally {
        essai.graine = graine;
        Object.assign(L, garde, { combat: null });
      }
      let coups = 0;
      while (etat.stage === 'play' && etat.mission.tour < 40 && coups < 900) {
        zone.textContent = `Combat ${i + 1} sur ${n}, tour ${etat.mission.tour}…`;
        await new Promise(f => setTimeout(f, 10));
        if (!dedans()) return;
        tranche(() => {
          const fin = Date.now() + 60;
          while (s.stage === 'play' && s.mission.tour < 40 && coups++ < 900 && Date.now() < fin) IaCampagne.jouer(IaCampagne.choisir('normal', aiWith), IaCampagne.pas);
        });
      }
      r.n++;
      r.v += !!etat.mission.resultat?.victoire;
      r.tours += etat.mission.tour;
      r.morts += etat.units.filter(u => u.agent && (u.mort || u.aTerre)).length;
      dernier = [...etat.logs];
    }
    zone.textContent = `${r.v} victoire(s) sur ${r.n}, ${(r.tours / r.n).toFixed(1)} tours en moyenne, ${(r.morts / r.n).toFixed(1)} agent(s) tombé(s) par combat. L’ordinateur joue les deux camps avec la même intelligence.`;
  }
  function combat() {
    const regler = cle => v => { essai[cle] = v; ouvrir(); };
    const m = missionEssai();
    cadre(h('main.labo2',
      h('section', h('h2', 'Le combat'), h('div.grille',
        champ('Mission', liste(Object.entries(Missions.TYPES).map(([k, t]) => [k, t.nom]), essai.type, regler('type'))),
        champ('Terrain', liste([['', 'Au hasard'], ...Object.entries(Missions.CARTES).map(([k, t]) => [k, t.nom])], essai.carte, regler('carte'))),
        champ('Difficulté de la mission', liste(Missions.DIFF.map((d, i) => [i, d.nom]), essai.difficulte, regler('difficulte'))),
        champ('Difficulté de la partie', liste(Object.entries(Campagne.DIFFICULTES), essai.ia, regler('ia'))),
        champ('Troupe', liste([['', 'Composition normale'], ...Object.entries(ENNEMIS).map(([k, e]) => [k, 'Seulement : ' + e.nom])], essai.composition, regler('composition'))),
        champ('Déclencheur', liste(Object.entries(DECLENCHEURS), essai.declencheur, regler('declencheur'))),
        champ('Numéro du tirage', saisie('number', essai.graine, v => regler('graine')(Math.round(v) || 1)))),
        h('p.note', `Même numéro, même combat. Ici : ${m.nom}, ${m.ennemis.length} ennemis, ${pluriel(m.renforts.length, 'renfort')}.`),
        h('h2', 'Escouade'), h('div.rangee', ...L.agents.map(a => { const b = bouton(Agents.nomCourt(a), rester(() => { L.escouade = L.escouade.includes(a.id) ? L.escouade.filter(x => x !== a.id) : [...L.escouade, a.id].slice(-Campagne.cfg(L).effectif.escouadeMax); })); b.setAttribute('aria-pressed', L.escouade.includes(a.id)); return b; })),
        h('p.rangee', bouton('Jouer ce combat', lancer, 'principal grand'), bouton('Simuler 10 combats', () => simuler(10))),
        h('p.resultatSim')),
      h('section', h('h2', 'Journal du dernier combat', h('small', dernier ? pluriel(dernier.length, 'ligne') : '')), dernier ? h('pre.journal', dernier.join('\n')) : h('p.vide', 'Joue ou simule un combat : chaque action et chaque effet s’affichera ici.'))));
  }

  // ---------- recrues ----------
  function recrues() {
    const k = Campagne.cfg(L),
      total = Object.values(k.raretes).reduce((a, b) => a + b, 0),
      t = simulation;
    const pc = (x, n) => ((x / Math.max(1, n)) * 100).toFixed(1).replace('.', ',') + ' %';
    cadre(h('main.liste.large', h('h2', 'Simulateur de recrutement'), h('p.note', 'Tire des recrues avec les vraies règles et compare aux chances annoncées. Rien n’est ajouté à une campagne.'),
      h('div.rangee', ...[100, 1000, 10000].map(n => bouton(n.toLocaleString('fr-FR') + ' recrues', () => { simulation = simulerRecrues(n, (L.graine = (L.graine * 31 + n) | 0), k, L.options); recrues(); }, 'principal'))),
      t && h('div.simulation',
        h('div', h('h3', 'Raretés'), ...Agents.ORDRE.map(r => { const b = h('div.barre.' + r, h('span', Agents.RARETES[r].nom), h('i'), h('b', pc(t.raretes[r], t.n)), h('small', `prévu ${pc(k.raretes[r], total)}, ${(t.nombre[r] / Math.max(1, t.raretes[r])).toFixed(2).replace('.', ',')} trait(s)`)); b.style.setProperty('--v', (t.raretes[r] / t.n) * 100 + '%'); return b; }),
          h('p', `Traits positifs ${pc(t.pol['+'], t.pol['+'] + t.pol['-'] + t.pol['±'])}, négatifs ${pc(t.pol['-'], t.pol['+'] + t.pol['-'] + t.pol['±'])}, à double tranchant ${pc(t.pol['±'], t.pol['+'] + t.pol['-'] + t.pol['±'])}.`), h('p', `Sans aucun trait : ${pc(t.sans, t.n)}.`)),
        h('div', h('h3', 'Traits tirés', h('small', `${Object.keys(t.traits).length} différents`)), h('ol.frequents', ...Object.entries(t.traits).sort((a, b) => b[1] - a[1]).map(([id, n]) => h('li', h('span', TRAITS[id].nom), h('b', pc(n, t.n)))))))));
  }

  // ---------- catalogue ----------
  const TABLES = {
    traits: ['Traits', TRAITS, x => x.famille + (x.rarete ? ', ' + (Agents.RARETES[x.rarete]?.nom || x.rarete) : '')], aptitudes: ['Aptitudes', APTITUDES, x => `${FAMILLES[x.famille]}, ${x.palier}, ${x.actif ? 'active' : 'passive'}`],
    implants: ['Implants', IMPLANTS, x => `${EMPLACEMENTS[x.place] || 'Bras'}, niveau ${x.niveau}, capacité ${x.cap}`], modifs: ['Objets et modifications', MODIFS, x => (x.unique ? 'Unique, ' : '') + x.pour.join(', ')], ennemis: ['Ennemis', ENNEMIS, x => (x.elite ? 'Élite' : 'Standard')]
  };
  function catalogue() {
    const [, table, sous] = TABLES[filtres.genre],
      zone = h('div.effets'),
      compte = h('small');
    const familles = [...new Set(Object.values(table).map(x => sous(x).split(', ')[0]))];
    const remplir = () => {
      const l = Object.entries(table).map(([id, x]) => ({ id, ...x })).filter(x => (!filtres.famille || sous(x).startsWith(filtres.famille)) && (x.nom + ' ' + (filtres.genre === 'ennemis' ? x.role : Effets.texte(x).join(' '))).toLowerCase().includes(filtres.texte.toLowerCase()));
      compte.textContent = `${l.length} sur ${Object.keys(table).length}`;
      zone.replaceChildren(...l.map(x => {
        if (filtres.genre === 'ennemis') return h('article.effet', h('b', x.nom), h('small', sous(x)), h('p', x.role));
        const actif = Effets.contenuUtile(x, L.options),
          e = Salles.carteEffet(x, sous(x), (Salles.POL[x.pol] || '') + (actif ? '' : '.ferme'));
        e.append(h('small.etat', actif ? 'Actif en jeu' : 'Sans effet avec les options actuelles'));
        return e;
      }));
    };
    const texte = saisie('search', filtres.texte, () => {}, { placeholder: 'Chercher un nom ou un effet' });
    texte.setAttribute('aria-label', 'Chercher dans le catalogue');
    texte.oninput = () => { filtres.texte = texte.value; remplir(); };
    remplir();
    cadre(h('main.liste.large', h('h2', 'Catalogue', compte), Salles.segments(Object.entries(TABLES).map(([k, t]) => [k, t[0]]), filtres.genre, g => { filtres = { genre: g, texte: '', famille: '' }; catalogue(); }), h('div.outilsListe', texte, liste([['', 'Toutes les familles'], ...familles.map(f => [f, f[0].toUpperCase() + f.slice(1)])], filtres.famille, v => { filtres.famille = v; remplir(); })), zone));
  }
  function visages() {
    const r = Agents.alea(L);
    cadre(h('main.liste.large', h('h2', 'Galerie de visages', h('small', 'Un visage est tiré une fois et ne change plus')), h('p', bouton('Trente autres', visages, 'principal')), h('div.galerie', ...Array.from({ length: 30 }, (_, i) => Salles.portrait({ look: Agents.visage(r), w: 'Pistolet', armor: 0, inv: [], faction: i % 2 ? 'B' : 'J' }, true)))));
  }

  // ---------- réglages ----------
  const GROUPES = {
    effectif: 'Effectif', agents: 'Agents au départ', economie: 'Économie', recrutement: 'Recrutement', prixRecrues: 'Prix des recrues', raretes: 'Chances de rareté', nombreTraits: 'Nombre de traits (min, max)', polarites: 'Traits positifs, négatifs, mixtes', acquis: 'Traits acquis', relations: 'Relations', xp: 'Expérience',
    niveaux: 'Niveaux et paliers', ameliorations: 'Améliorations (coût, achats)', implants: 'Implants', aptitudes: 'Aptitudes', stress: 'Stress', secours: 'Mise à terre', soins: 'Soins (en missions)', plafonds: 'Plafonds', missions: 'Missions'
  };
  const LIBELLES = {
    agentsMax: 'Agents au maximum', escouadeMax: 'Agents par mission', depart: 'Agents au départ', budget: 'Budget de départ', vente: 'Part rendue à la vente', soinAccelere: 'Soin accéléré', reparation: 'Réparer 1 point d’armure', recyclage: 'Réapprendre ses aptitudes', secoursBudget: 'Seuil des volontaires gratuits', candidats: 'Candidats proposés', renouvellement: 'Missions avant renouvellement', aveugle: 'Tirage à l’aveugle',
    max: 'Maximum', mission: 'Lien par mission', sauvetage: 'Sauvetage', amitie: 'Seuil d’amitié', victoire: 'Victoire', elimination: 'Élimination', secondaire: 'Objectif secondaire', objectif: 'Objectif', repli: 'Part en cas de repli', defaite: 'Défaite', reserve: 'XP des agents restés à la base', premierNiveau: 'XP du premier niveau', pas: 'XP en plus par niveau', points: 'Points d’aptitude par niveau', tousLes: 'Niveaux entre deux améliorations', ameliorations: 'Points d’amélioration gagnés',
    basique: 'Palier basique', avancee: 'Palier avancé', experte: 'Palier expert', elite: 'Palier élite', ultime: 'Palier ultime', pv: 'PV', mobilite: 'Mobilité', action: 'Action personnelle', capacite: 'Capacité cybernétique', lancer: 'Lancer', stress: 'Résistance au stress', delai: 'Survie à terre', reprise: 'Part rendue au remplacement', duree: 'Durée d’opération', activesMax: 'Aptitudes actives équipées',
    blessure: 'Être blessé', allieBlesse: 'Allié blessé', allieATerre: 'Allié à terre', allieMort: 'Allié mort', aTerre: 'Tomber à terre', renforts: 'Arrivée de renforts', isolement: 'Tour isolé', longueur: 'Tour de mission longue', extraction: 'Évacuation', repos: 'Repos', tendu: 'Seuil « Tendu »', pression: 'Seuil « Sous pression »', critique: 'Seuil « Près de craquer »', craquage: 'Seuil de craquage', apresCraquage: 'Stress après un craquage', repit: 'Tours de répit', proche: 'Distance d’un allié proche', partenaire: 'Effet d’un ami (en %)',
    camarade: 'Seuil de camaraderie', epreuves: 'Missions dures avant frères d’armes', rivalite: 'Duels serrés avant rivalité', tension: 'Stress près d’un rival (en %)', lecons: 'Missions avant mentorat', ecart: 'Écart de niveau du mentor', diplome: 'Écart de fin des leçons', mentorat: 'XP avec son mentor (en %)', heritage: 'XP héritée du mentor', fierte: 'Fierté du mentor (stress en moins)', protection: 'Sauvetages avant protection', regret: 'Dette impayée (stress)',
    tours: 'Tours pour relever', reanimations: 'Secours par mission', blesse: 'Blessure', grave: 'Blessure grave', portee: 'Portée en plus', degats: 'Dégâts en plus', actions: 'Actions personnelles', gagnees: 'Actions gagnées par tour', choix: 'Missions proposées', recompense: 'Multiplicateur de prime', ennemis: 'Multiplicateur d’ennemis', commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire'
  };
  // panneau commun à une vraie campagne et au laboratoire
  function reglages(c, retour) {
    const bloque = c.parametres.ironman && !c.essai,
      v = Equilibrage.fusion(Equilibrage.DEFAUTS, c.reglages);
    const redessiner = () => { const y = Ecran.racine.scrollTop, ouverts = [...Ecran.racine.querySelectorAll('.groupe[open]')].map(e => e.dataset.g); QG.sauver(); (c.essai ? ouvrir : () => reglages(c, retour))(); for (const g of ouverts) Ecran.racine.querySelector(`.groupe[data-g="${g}"]`)?.setAttribute('open', ''); Ecran.racine.scrollTop = y; };
    function appliquer(nouveau) {
      const e = Equilibrage.valider(nouveau);
      if (e.length) Duel.informer('Réglage refusé', e.join('\n'));
      else c.reglages = Equilibrage.differences(Equilibrage.DEFAUTS, Equilibrage.fusion(Equilibrage.DEFAUTS, nouveau));
      redessiner();
      return !e.length;
    }
    const nombre = (obj, cle, defaut, nom) => {
      const i = saisie('number', obj[cle], n => { if (!Number.isFinite(n)) return redessiner(); obj[cle] = n; appliquer(v); }, { step: 'any', disabled: bloque });
      const e = champ(nom, i);
      if (obj[cle] !== defaut) e.classList.add('change'), e.append(h('small', 'défaut ' + defaut));
      return e;
    };
    const champs = (obj, def, prefixe = '') => Object.keys(def).flatMap(cle => {
      const nom = prefixe + (LIBELLES[cle] || cle);
      if (Array.isArray(def[cle])) return def[cle].map((d, i) => nombre(obj[cle], i, d, `${nom} ${i + 1}`));
      if (typeof def[cle] === 'object') return champs(obj[cle], def[cle], nom + ' : ');
      return [nombre(obj, cle, def[cle], nom)];
    });
    const contenu = h('main.liste.large.reglagesCampagne',
      bloque && h('p.alerte', 'Campagne Ironman : les règles sont verrouillées. Tu peux seulement les lire.'),
      !c.essai && !bloque && h('p.note', 'Ces choix valent pour cette campagne seulement. Désactiver un système garde ses données : il revient intact si tu le réactives.'),
      h('h2', 'Préréglages'), h('div.rangee', ...Object.entries(Equilibrage.PREREGLAGES).map(([k, p]) => { const b = bouton('', () => { c.preset = k; c.options = { ...p.options }; redessiner(); }, '', bloque); b.append(h('b', p.nom), h('small', p.detail)); b.setAttribute('aria-pressed', c.preset === k && JSON.stringify(c.options) === JSON.stringify({ ...p.options })); return b; })),
      h('h2', 'Systèmes'), h('div.options', ...Object.entries(Equilibrage.OPTIONS).map(([k, nom]) => { const l = document.createElement('label'); l.className = 'option'; const i = document.createElement('input'); Object.assign(i, { type: 'checkbox', checked: !!c.options[k], disabled: bloque }); i.onchange = () => { c.options[k] = i.checked; redessiner(); }; l.append(i, h('span', nom)); return l; })),
      h('h2', 'Valeurs', h('small', 'Un champ jaune a été changé')), ...Object.keys(GROUPES).map(g => { const d = document.createElement('details'); d.className = 'groupe'; d.dataset.g = g; d.append(h('summary', GROUPES[g], c.reglages[g] ? h('small', 'modifié') : ''), h('div.grille', ...champs(v[g], Equilibrage.DEFAUTS[g]))); return d; }),
      h('p.rangee', bouton('Valeurs par défaut', () => Duel.demander('Remettre les valeurs par défaut ?', 'Tous les champs modifiés seront perdus.', 'Remettre', () => { c.reglages = {}; redessiner(); }), '', bloque || !Object.keys(c.reglages).length),
        bouton('Copier les réglages', async () => { const t = JSON.stringify({ jeu: 'jerry-barry', format: 1, preset: c.preset, options: c.options, reglages: c.reglages }); try { await navigator.clipboard.writeText(t); Duel.informer('Réglages copiés', 'Colle-les où tu veux.'); } catch { Duel.informer('Réglages à copier', t); } }),
        bouton('Importer des réglages', () => Duel.saisir('Importer des réglages', 'Colle ici des réglages copiés.', '', 'Importer', t => { if (!t) return; let d; try { d = JSON.parse(t); } catch { return Duel.informer('Import impossible', 'Ce texte n’est pas un réglage valide.'); } if (d?.jeu !== 'jerry-barry' || typeof d.reglages !== 'object') return Duel.informer('Import impossible', 'Ce texte ne vient pas du jeu.'); if (appliquer(d.reglages)) { for (const k of Object.keys(Equilibrage.OPTIONS)) if (typeof d.options?.[k] === 'boolean') c.options[k] = d.options[k]; if (Object.hasOwn(Equilibrage.PREREGLAGES, d.preset)) c.preset = d.preset; redessiner(); } }, true), '', bloque)));
    if (c.essai) return cadre(contenu);
    QG.dire('');
    QG.cadre('Règles et réglages', contenu);
  }
  const equilibre = () => reglages(L, null);
  return { campagneEssai, ouvrir, reglages, noter: l => (dernier = [...l]), get campagne() { return L; } };
})();
