// CAMPAGNE « Guerre secrète » — écrans : menu de campagne, création, quartier général, armurerie, habillage du combat,
// rapport de mission. Les données et les calculs sont dans campagne.js, les règles dans regles/regles.js.
// Les écrans s'affichent dans un calque à part (#ecran) : la page d'escarmouche n'est pas touchée.
const stockageSur = (() => {
  try {
    localStorage.getItem('x');
    return localStorage;
  } catch {
    return { getItem: () => null, setItem() { throw new Error('stockage indisponible'); } };
  }
})();
const Reglages = (() => {
  const CLE = 'jb-parametres',
    v = { intro: true, vitesse: 'normale', volume: 0, revelation: true };
  try {
    Object.assign(v, JSON.parse(stockageSur.getItem(CLE) || '{}'));
  } catch {}
  return {
    VITESSES: { lente: 1100, normale: 600, rapide: 180 },
    lire: k => v[k],
    ecrire(k, x) {
      v[k] = x;
      try {
        stockageSur.setItem(CLE, JSON.stringify(v));
      } catch {}
    }
  };
})();

// calque plein écran ; la page dessous devient inactive
const Ecran = (() => {
  const racine = el('div');
  racine.id = 'ecran';
  racine.hidden = true;
  document.body.append(racine);
  document.body.append($('notesJB')); // la fenêtre des nouveautés doit rester utilisable par-dessus le calque
  const dessous = () => [document.querySelector('body>header'), $('app'), $('gear')].filter(Boolean);
  return {
    racine,
    montrer(classe, ...contenu) {
      racine.className = classe;
      racine.replaceChildren(...contenu);
      racine.hidden = false;
      racine.scrollTop = 0;
      document.body.classList.add('ecranOuvert');
      for (const e of dessous()) e.inert = true;
    },
    cacher() {
      racine.hidden = true;
      racine.replaceChildren();
      document.body.classList.remove('ecranOuvert');
      for (const e of dessous()) e.inert = false;
    }
  };
})();
// petit constructeur : h('div.classe', enfants…)
function h(quoi, ...enfants) {
  const [tag, ...classes] = quoi.split('.'),
    e = document.createElement(tag || 'div');
  e.className = classes.join(' ');
  e.append(...enfants.filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
// petits sons d'interface, faits à la volée (aucun fichier). Volume dans Paramètres ; 0 par défaut.
const Sons = (() => {
  let ctx = null;
  const NOTES = { niveau: [[660, 0], [880, 0.09]], clic: [[320, 0]], treuil: [[140, 0], [150, 0.12], [140, 0.24]], commun: [[392, 0]], rare: [[392, 0], [523, 0.12]], epique: [[392, 0], [523, 0.12], [659, 0.24]], legendaire: [[392, 0], [523, 0.12], [659, 0.24], [1047, 0.36]] };
  return {
    jouer(nom) {
      const v = Number(Reglages.lire('volume')) || 0;
      if (!v || !NOTES[nom]) return;
      try {
        ctx ||= new AudioContext();
        for (const [f, d] of NOTES[nom]) {
          const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + d;
          o.type = 'triangle';
          o.frequency.value = f;
          g.gain.setValueAtTime(v * 0.12, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
          o.connect(g).connect(ctx.destination);
          o.start(t);
          o.stop(t + 0.2);
        }
      } catch {}
    }
  };
})();
const figurine = (t, a = {}, options) => Stick.create({ id: '', t, dog: false, w: 'Pistolet', armor: 0, inv: [], dope: 0, ...a }, false, options);

const QG = (() => {
  const magasin = Campagne.magasin(stockageSur);
  let c = null, // campagne ouverte
    avis = '';
  const euros = n => n.toLocaleString('fr-FR') + '\u00a0€';
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  function sauver() {
    if (!c) return;
    if (s?.mission && !s.mission.comptee) c.combat = s;
    if (c.essai) return; // laboratoire : jamais enregistré
    if (!magasin.enregistrer(c)) avis = 'Sauvegarde impossible sur cet appareil : la campagne sera perdue en fermant la page.';
  }
  function entete(titre, surtitre, ...droite) {
    return h('div.qgTete', ...droite, h('div', h('h1', titre), h('small', surtitre)));
  }
  const bouton = (texte, f, classe = '', inactif = false) => btn(texte, f, inactif, classe);

  // bandeau des deux camps, comme au menu de l'escarmouche
  function bandeau(titre) {
    const rang = (t, armes) => h('div.camp.camp' + t, ...armes.map((w, i) => figurine(t, { w, armor: i % 2 })));
    const e = h('div.bande2', rang('J', ['Pistolet', 'AWP', 'Assaut']), rang('B', ['Pompe', 'Double', 'Pistolet']), h('h1', titre));
    for (const x of e.querySelectorAll('.camp')) x.setAttribute('aria-hidden', 'true');
    return e;
  }

  // ---------- menu de campagne ----------
  function menuCampagne() {
    c = null;
    const derniere = magasin.derniere(),
      parties = magasin.liste();
    const entree = (titre, detail, f, inactif, classe = '') => {
      const b = bouton('', f, 'ligneMenu ' + classe, inactif);
      b.append(h('b', titre), h('span', detail));
      return b;
    };
    Ecran.montrer(
      'qg menuCampagne',
      bandeau('Guerre secrète'),
      h(
        'main.dossier',
        h('p.accroche', 'Dirige une petite cellule d’agents : prépare-la à la base, puis envoie-la en mission. Campagne solo, encore en test.'),
        h(
          'nav',
          entree(
            'Continuer une campagne',
            derniere ? `${Campagne.FACTIONS[derniere.faction].nom}, semaine ${derniere.semaine}, ${derniere.combat ? 'mission en cours' : euros(derniere.budget)}` : 'Aucune campagne enregistrée sur cet appareil',
            () => ouvrir(derniere),
            !derniere,
            derniere ? 'principal' : ''
          ),
          entree('Nouvelle campagne', 'Choisir sa faction et sa difficulté', creation, false, derniere ? '' : 'principal'),
          entree('Charger une partie', parties.length ? pluriel(parties.length, 'sauvegarde') : 'Aucune sauvegarde', chargement, !parties.length),
          entree('Campagne de démonstration', 'Une base déjà bien remplie, pour tout essayer sans attendre', () => ouvrir(Demonstration.creer())),
          entree('Très grande carte (essai)', 'Une mission sur 36 cases par 30, avec des groupes ennemis à éviter ou à surprendre', () => essayer(Missions.grande())),
          entree('Bâtiment en salles de 12 × 12 (essai)', 'Pose la bombe et tiens 3 tours. Six salles entières à l’écran, tu choisis ton chemin', () => essayer(Missions.batiment(12))),
          entree('Bâtiment en salles de 10 × 10 (essai)', 'Le même bâtiment en plus serré, avec des cases plus grandes', () => essayer(Missions.batiment(10))),
          entree('Laboratoire', 'Créer des agents et tester des combats, sans toucher aux sauvegardes', () => Laboratoire.ouvrir()),
          bouton('Retour à l’accueil', () => accueil.choix(), 'discret')
        )
      )
    );
  }
  // missions d'essai (très grande carte, salles), avec l'escouade du laboratoire ; rien n'est enregistré
  const retourEssai = () => (c?.grande ? menuCampagne() : Laboratoire.ouvrir());
  function essayer(m) {
    c = Laboratoire.campagneEssai();
    c.grande = true;
    c.tableau = [m];
    lancer(m.id);
  }
  function chargement() {
    const lignes = magasin.liste().map(p => {
      const ligne = h(
        'article.sauvegarde.camp' + p.faction,
        h('div.vignette', p.agents[0] ? figurine(p.faction, p.agents[0]) : ''),
        h(
          'div',
          h('b', `${Campagne.FACTIONS[p.faction].nom}, ${Campagne.DIFFICULTES[p.difficulte].toLowerCase()}${p.parametres.ironman ? ', Ironman' : ''}${p.demo ? ' (démonstration)' : ''}`),
          h('span', `Semaine ${p.semaine}, ${pluriel(p.agents.length, 'agent')}, ${euros(p.budget)}${p.combat ? ', mission en cours' : ''}`),
          h('small', 'Jouée le ' + new Date(p.modifiee).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }))
        ),
        h(
          'div.sauvegardeActions',
          bouton('Charger', () => ouvrir(p)),
          bouton('Supprimer', () => Duel.demander('Supprimer cette campagne ?', 'Tu ne pourras pas la récupérer.', 'Supprimer', () => {
            magasin.supprimer(p.id);
            magasin.liste().length ? chargement() : menuCampagne();
          }), 'discret')
        )
      );
      return ligne;
    });
    Ecran.montrer('qg', entete('Charger une partie', 'Guerre secrète', bouton('Retour', menuCampagne, 'discret')), h('main.liste', ...lignes));
  }
  function creation() {
    const choix = { faction: 'J', difficulte: 'normal', preset: 'rpg', ironman: false, sansTutoriel: false };
    const details = { facile: 'Moins d’ennemis. Ils anticipent tes coups, comme partout.', normal: 'Les ennemis anticipent tes coups et se protègent.', difficile: 'Les mêmes ennemis, mais plus nombreux ou mieux armés.' };
    const dessiner = () => {
      const faction = t => {
        const b = bouton('', () => { choix.faction = t; dessiner(); }, 'faction camp' + t);
        b.setAttribute('aria-pressed', choix.faction === t);
        b.append(h('div.portrait', figurine(t, { id: t, w: 'Pistolet' }, { vivant: true })), h('b', Campagne.FACTIONS[t].nom));
        return b;
      };
      const option = (cle, titre, texte) => {
        const b = bouton('', () => { choix[cle] = !choix[cle]; dessiner(); }, 'option');
        b.setAttribute('role', 'switch');
        b.setAttribute('aria-checked', choix[cle]);
        b.append(h('i'), h('span', h('b', titre), texte));
        return b;
      };
      Ecran.montrer(
        'qg creation camp' + choix.faction,
        entete('Nouvelle campagne', 'Guerre secrète', bouton('Retour', menuCampagne, 'discret')),
        h(
          'main',
          h('section.factions', h('h2', 'Ta faction'), h('div', faction('J'), faction('B')), h('p.note', 'Les deux camps jouent de la même façon pour l’instant.')),
          h(
            'section',
            h('h2', 'Difficulté'),
            h(
              'div.segments',
              ...Object.entries(Campagne.DIFFICULTES).map(([k, nom]) => {
                const b = bouton(nom, () => { choix.difficulte = k; dessiner(); });
                b.setAttribute('aria-pressed', choix.difficulte === k);
                return b;
              })
            ),
            h('p.note', details[choix.difficulte]),
            h('h2', 'Règles de campagne'),
            h(
              'div.segments',
              ...Object.entries(Equilibrage.PREREGLAGES).map(([k, p]) => {
                const b = bouton(p.nom, () => { choix.preset = k; dessiner(); });
                b.setAttribute('aria-pressed', choix.preset === k);
                return b;
              })
            ),
            h('p.note', Equilibrage.PREREGLAGES[choix.preset].detail + ' Chaque système se règle ensuite dans la base.'),
            h('h2', 'Options'),
            option('ironman', 'Ironman', 'Tout est enregistré après chaque action. Pas de retour en arrière, règles verrouillées, agents morts pour de bon.'),
            option('sansTutoriel', 'Passer l’introduction', 'Toute la base et toutes les missions ouvertes tout de suite.'),
            h('p.depart', `Départ : ${Equilibrage.DEFAUTS.effectif.depart} agents, un pistolet chacun, ${euros(Equilibrage.DEFAUTS.economie.budget)}.`),
            bouton('Lancer la campagne', () => {
              c = Campagne.creer({ ...choix, options: choix.ironman ? { mortPermanente: true } : null });
              sauver();
              Salles.base();
            }, 'principal grand')
          )
        )
      );
    };
    dessiner();
  }
  function ouvrir(partie) {
    if (!partie) return menuCampagne();
    c = partie;
    avis = '';
    Salles.oublier();
    c.combat ? reprendreCombat() : Salles.base();
  }

  // ---------- quartier général ----------
  function quitterQG() {
    sauver();
    menuCampagne();
  }
  // cadre commun des salles : titre, retour à la base, budget
  function cadre(titre, ...contenu) {
    const base = titre === 'La base';
    Ecran.montrer(
      'qg camp' + c.faction,
      h(
        'div.qgTete',
        base ? bouton('Quitter', quitterQG, 'discret') : bouton('Base', () => { avis = ''; Salles.base(); }, 'discret versBase'),
        h('div', h('h1', titre), h('small', c.essai ? 'Laboratoire, rien n’est enregistré' : `Semaine ${c.semaine}, ${Campagne.DIFFICULTES[c.difficulte].toLowerCase()}${c.parametres.ironman ? ', Ironman' : ''}`)),
        h('b.budget', euros(c.budget))
      ),
      avis ? h('p.avis', avis) : '',
      ...contenu
    );
    Ecran.racine.querySelector('.avis')?.setAttribute('role', 'status');
  }

  // ---------- combat ----------
  function nettoyerCombat() {
    epoch++;
    moving = false;
    aiBusy = false;
    paused = true;
    selected = null;
    fx = [];
    toss = null;
    lastView = null;
    fiche.reset();
    combatFX.reset();
    $('new').textContent = texteNouveau;
    document.body.classList.remove('gameScreen');
    $('app').classList.remove('gameScreen');
  }
  const texteNouveau = $('new').textContent;
  function entrerCombat() {
    avis = '';
    mode = 'move';
    paused = false;
    Ecran.cacher();
    render();
    schedule();
  }
  function lancer(id) {
    nettoyerCombat();
    if (!Campagne.partir(c, id)) return Salles.operations();
    avisMarche = '';
    if (s.mission.salles) nextDeploy(); // la première salle est vide : rien à placer
    sauver();
    entrerCombat();
  }
  function reprendreCombat() {
    nettoyerCombat();
    s = c.combat;
    entrerCombat();
  }
  function quitterCombat() {
    sauver();
    nettoyerCombat();
    s = null;
    $('app').replaceChildren();
    if (c?.essai) return retourEssai();
    menuCampagne();
  }
  // Conseils de la première mission, un à la fois, au moment où ils servent.
  const aToi = () => s.stage === 'play' && s.turn === s.mission.camp;
  const AIDES = [
    ['placer', () => s.stage === 'deploy', 'Place tes agents', 'Touche un agent, puis une case verte de ta zone de départ. Quand tout le monde est bien placé, valide.'],
    ['actions', () => aToi(), 'Deux actions par tour', 'Ton escouade partage 2 actions. Choisis un agent, puis touche une case verte voisine ou glisse le doigt pour le faire avancer.'],
    ['tirer', () => aToi() && live(s.mission.camp).some(u => live(s.mission.ia).some(e => canAttack(u, e, 'shoot'))), 'Un ennemi est à portée', 'Choisis l’agent, touche « Attaquer », puis l’ennemi en rouge. Le pistolet tire en ligne droite ou en diagonale, jusqu’à 3 cases.'],
    ['relever', () => s.units.some(u => u.aTerre && u.t === s.mission.camp) && s.turn === s.mission.camp, 'Un agent est à terre', 'Amène un allié sur une case voisine, pas en diagonale, puis touche « Relever ». Le chiffre sur le corps compte les tours qui restent.'],
    ['surveiller', () => aToi() && s.mission.tour >= 3, 'Surveille un passage', '« Surveiller » fait tirer ton agent tout seul si un ennemi passe dans la direction choisie pendant le tour adverse.']
  ];
  function conseil() {
    if (!c || c.parametres.sansTutoriel || c.etape === 'libre' || !['deploy', 'play'].includes(s.stage) || moving) return null;
    const aide = AIDES.find(([id, si]) => !c.aidesVues.includes(id) && si());
    if (!aide) return null;
    const boite = h(
      'div.conseil',
      h('b', aide[2]),
      h('p', aide[3]),
      h('div', bouton('Compris', () => { c.aidesVues.push(aide[0]); sauver(); render(); }, 'primary'), bouton('Masquer les conseils', () => { c.aidesVues = AIDES.map(a => a[0]); sauver(); render(); }))
    );
    return boite;
  }
  // ce qu'une mission ajoute à l'écran de combat commun ; la mise en page est dans public/duel.js
  function habiller() {
    const app = $('app');
    $('clock')?.remove(); // pas de chronomètre en mission
    $('turnclock')?.remove();
    const aide = conseil(),
      cote = app.querySelector('.controlPane');
    if (aide && cote) cote.prepend(aide);
    CombatRpg.decorer(app);
    if (s.stage === 'missionEnd') annoncerFin();
  }
  let finAnnoncee = null;
  function annoncerFin() {
    const etat = s;
    $('app').inert = true;
    if (finAnnoncee === etat) return;
    finAnnoncee = etat;
    setTimeout(() => {
      finAnnoncee = null;
      if (s === etat) rapport();
    }, 1300);
  }
  const RAISONS = {
    'ennemis éliminés': 'Tous les ennemis sont éliminés.', 'escouade éliminée': 'Ton escouade est hors de combat.', 'évacuation': 'Objectif rempli, tout le monde est rentré.', repli: 'L’escouade s’est repliée sans remplir l’objectif.',
    'zone tenue': 'La zone est à toi.', 'zone perdue': 'La zone est tombée.', tenir: 'La position a tenu.', 'objectifs remplis': 'Tous les objectifs sont remplis.', 'bombe explosée': 'La bombe a sauté.', 'otage perdu': 'L’otage n’a pas survécu.'
  };
  const SORT = { vivant: '', recupere: 'Récupéré au sol', perdu: 'Mort', rapatrie: 'Rapatrié, équipement perdu' };
  // Le bilan est calculé puis appliqué et enregistré tout de suite, une seule fois : l'animation n'est qu'un affichage.
  function rapport() {
    if (!c) return;
    const e = s,
      m = e.mission,
      avant = Object.fromEntries(c.agents.map(a => [a.id, { niveau: a.niveau, xp: a.xp, look: a.look, nom: Agents.nomCourt(a), implants: { ...a.implants } }])),
      etapeAvant = c.etape;
    const b = Campagne.bilanMission(c, e),
      r = Campagne.conclure(c, e);
    s = null; // la mission est comptée : elle ne doit plus jamais être enregistrée comme « en cours »
    if (!r) return void Salles.base();
    if (etapeAvant !== c.etape) {
      avis = c.etape === 'mission2' ? 'L’armurerie est ouverte.' : 'Introduction terminée : toute la base est ouverte.';
    }
    const essai = c.essai;
    if (essai) Laboratoire.noter(e.logs);
    sauver();
    nettoyerCombat();
    const k = Campagne.cfg(c);
    const cartes = b.agents.map((x, i) => {
      const a0 = avant[x.id],
        fin = r.agents[i],
        f = figurine(m.camp, { ...e.units.find(u => u.agent === x.id), watch: null, look: a0.look, implants: a0.implants }),
        parti = fin.etat === 'perdu';
      if (!parti && b.victoire) setTimeout(() => Stick.animate(f, 'win', 300, 1700), 0);
      const jauge = h('div.xp', h('i')),
        niveau = h('b.niveau', 'Niv. ' + a0.niveau);
      const carte = h(
        'article.bilanAgent' + (parti ? '.mort' : ''),
        h('div.portrait', f),
        h('div', h('b', a0.nom), niveau, jauge,
          h('span', parti ? `Mort${x.mort?.par ? ', tombé face à ' + (/^[JB]\d+$/.test(x.mort.par) ? 'un ennemi' : x.mort.par) : ''}.` : [`+${x.xp} XP`, SORT[fin.etat], fin.blessure && c.options.blessures && (fin.blessure === 'grave' ? 'Gravement blessé' : 'Blessé')].filter(Boolean).join(', ')),
          !parti && h('details', h('summary', 'Détail'), ...x.lignes.map(l => h('p', `${l.nom} : +${l.v} XP`))),
          ...(fin.acquis || []).map(t => h('p.acquis', (t.gagne ? 'Nouveau trait : ' : 'Trait perdu : ') + TRAITS[t.id].nom + '. ' + Effets.texte(TRAITS[t.id]).join(' ')))
        )
      );
      carte.jouer = tout => {
        if (parti) return;
        let n = a0.niveau, xp = a0.xp, reste = x.xp;
        const max = () => (n >= k.niveaux.max ? 1 : Agents.xpPour(n, k)),
          peindre = () => { jauge.firstChild.style.width = Math.min(100, (xp / max()) * 100) + '%'; niveau.textContent = 'Niv. ' + n; };
        const avancer = d => {
          xp += d;
          reste -= d;
          while (n < k.niveaux.max && xp >= Agents.xpPour(n, k)) {
            xp -= Agents.xpPour(n++, k);
            niveau.classList.add('gagne');
            if (!tout) Sons.jouer('niveau');
          }
          peindre();
        };
        peindre();
        if (tout) return avancer(reste);
        const pas = Math.max(1, Math.ceil(x.xp / 45));
        carte.minuteur = setInterval(() => (reste > 0 && carte.isConnected ? avancer(Math.min(pas, reste)) : clearInterval(carte.minuteur)), 30);
      };
      return carte;
    });
    $('app').replaceChildren();
    Ecran.montrer(
      'qg rapport ' + (b.victoire ? 'gagne camp' + m.camp : 'perdu camp' + m.ia),
      h(
        'main.dossier',
        h('h1', b.victoire ? 'Mission réussie' : 'Mission échouée'),
        h('p.accroche', m.nom + '. ', RAISONS[b.raison] || (b.victoire ? 'Objectif atteint.' : 'Mission abandonnée.')),
        h('div.bilanAgents', ...cartes),
        h(
          'dl',
          h('div', h('dt', 'Argent gagné'), h('dd', euros(b.gain))),
          h('div', h('dt', 'Tours'), h('dd', String(m.tour))),
          h('div', h('dt', 'Ennemis éliminés'), h('dd', String(e.units.filter(u => u.t === m.ia && u.hp <= 0).length)))
        ),
        b.secondaires.length > 0 && h('ul.secondaires', ...b.secondaires.map(x => h('li' + (x.fait ? '.fait' : ''), `${x.nom} : ${x.fait ? '+' + euros(x.prime) : 'manqué'}`))),
        b.traits !== 0 && h('p.note', `Traits de tes agents : ${b.traits > 0 ? '+' : '−'}${euros(Math.abs(b.traits))}.`),
        b.butin && h('p.butin', 'Butin rapporté : ' + Campagne.nomPiece(b.butin) + (b.butin.mod ? '. ' + Effets.texte(MODIFS[b.butin.mod]).join(' ') : '') + ' Il t’attend au stock.'),
        r.liens.length > 0 && h('ul.nouveauxLiens', ...r.liens.map(l => h('li' + (RELATIONS[l.type].bon ? '.bon' : ''), h('b', RELATIONS[l.type].titre || RELATIONS[l.type].nom), l.texte))),
        r.notes.length > 0 && h('p.note', 'Pendant ce temps à la base : ' + r.notes.join(' ')),
        bouton(c.grande ? 'Retour au menu' : essai ? 'Retour au laboratoire' : 'Retour à la base', () => (essai ? retourEssai() : Salles.base()), 'principal grand')
      )
    );
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const x of cartes) x.jouer(calme);
    // toucher une carte termine l'animation
    Ecran.racine.querySelector('.bilanAgents').onclick = ev => {
      if (ev.target.closest('details')) return;
      for (const x of cartes) if (x.minuteur) { clearInterval(x.minuteur); x.minuteur = 0; x.querySelector('.niveau').classList.remove('gagne'); x.jouer(true); }
    };
  }
  // laboratoire et démonstration : ouvrent une campagne donnée
  const poser = partie => { c = partie; avis = ''; };
  return { menu: menuCampagne, sauver, habiller, quitterCombat, texteNouveau, cadre, lancer, bouton, euros, pluriel, ouvrir, poser, entrerCombat, nettoyerCombat, entete, dire: x => void (avis = x || ''), get campagne() { return c; } };
})();

// terrain en hauteur : dessus clair, bord sombre, ombre du côté bas ; les marches s'éclaircissent vers le haut
function dessinButtes(hauteurs, escaliers, b) {
  const tous = [...hauteurs].map(k => k.split(',').map(Number)), haut = (x, y) => hauteurs.has(key(x, y)), carre = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const P = v => (v - b) * 100, bas = tous.filter(([x, y]) => !haut(x, y + 1));
  const marches = [...escaliers].map(k => {
    const [x, y] = k.split(',').map(Number), [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]].find(([u, v]) => haut(x + u, y + v)) || [0, -1];
    return ['#8a8f86', '#a3a89f', '#bcc1b7', '#d5d9cf'].map((c, i) => {
      const r = dy ? [P(x) + 8, P(y) + (dy > 0 ? i : 3 - i) * 25, 84, 25] : [P(x) + (dx > 0 ? i : 3 - i) * 25, P(y) + 8, 25, 84];
      return `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${c}" stroke="#0b1319" stroke-width="3"/>`;
    }).join('');
  }).join('');
  const bords = tous.map(([x, y]) => [[!haut(x, y - 1), 0, 0, 100, 0], [!haut(x, y + 1), 0, 100, 100, 100], [!haut(x - 1, y), 0, 0, 0, 100], [!haut(x + 1, y), 100, 0, 100, 100]].filter(l => l[0]).map(([, u, v, w, z]) => `M${P(x) + u} ${P(y) + v}L${P(x) + w} ${P(y) + z}`).join('')).join('');
  return `<g opacity=".33">${tous.map(([x, y]) => carre(P(x) + 14, P(y) + 26, 100, 100, '#0b1319')).join('')}</g>${bas.map(([x, y]) => carre(P(x), P(y) + 100, 100, 16, '#6f746c')).join('')}${marches}${tous.map(([x, y]) => carre(P(x) - 0.5, P(y) - 0.5, 101, 101, '#e4e7de')).join('')}<path d="${bords}" stroke="#0b1319" stroke-width="9" stroke-linecap="square"/>`;
}
// trous : fond sombre et paroi claire en haut, pour la profondeur ; boue : tache brune et flaques
function dessinCreux(cases, b, boue) {
  const l = [...cases].map(k => k.split(',').map(Number)), a = (x, y) => cases.has(key(x, y)), P = v => (v - b) * 100;
  const rect = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${r ? ` rx="${r}"` : ''}/>`;
  if (boue) return l.map(([x, y]) => rect(P(x) + 3, P(y) + 3, 94, 94, '#6d5439', 26)
    + (a(x + 1, y) ? rect(P(x) + 50, P(y) + 3, 100, 94, '#6d5439') : '') + (a(x, y + 1) ? rect(P(x) + 3, P(y) + 50, 94, 100, '#6d5439') : '')).join('')
    + l.map(([x, y]) => { const s = (x * 7 + y * 13) % 3; return [[30 + s * 6, 32, 20, 8], [66 - s * 5, 58, 24, 9], [34 + s * 9, 80, 15, 6]].map(([u, v, w, h]) => `<ellipse cx="${P(x) + u}" cy="${P(y) + v}" rx="${w}" ry="${h}" fill="#4b3826"/><path d="M${P(x) + u - w * 0.6} ${P(y) + v - h * 0.4}h${w * 0.7}" stroke="#a58a68" stroke-width="3"/>`).join(''); }).join('');
  const bords = l.map(([x, y]) => [[!a(x, y - 1), 0, 0, 100, 0], [!a(x, y + 1), 0, 100, 100, 100], [!a(x - 1, y), 0, 0, 0, 100], [!a(x + 1, y), 100, 0, 100, 100]].filter(c => c[0]).map(([, u, v, w, z]) => `M${P(x) + u} ${P(y) + v}L${P(x) + w} ${P(y) + z}`).join('')).join('');
  return l.map(([x, y]) => rect(P(x) - 0.5, P(y) - 0.5, 101, 101, '#0b1319')).join('')
    + l.filter(([x, y]) => !a(x, y - 1)).map(([x, y]) => rect(P(x), P(y), 100, 26, '#5b625b') + `<path d="M${P(x) + 25} ${P(y)}v26M${P(x) + 62} ${P(y)}v26" stroke="#0b1319" stroke-width="3"/>`).join('')
    + `<path d="${bords}" stroke="#d5d9cf" stroke-width="7" stroke-linecap="square"/>`;
}
// sol d'une carte de mission : dalles, sans image à charger. `sites` (cartes de l'escarmouche) : les lettres A et B peintes comme au Hangar
function solMission({ w, h: haut, sites = {}, bord: b = 0, relief: { hauteurs, escaliers, trous, boues } = {} }) {
  const L = w * 100,
    H = haut * 100,
    peints = Object.entries(sites).map(([nom, z]) => { const x = (z.x - b + z.w / 2) * 100, y = (z.y - b + z.h / 2) * 100, r = Math.min(95, z.w * 40); return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ac3e2c" stroke-width="12" opacity=".85"/><text x="${x}" y="${y + r * 0.48}" fill="#a73728" font-family="Arial,sans-serif" font-size="${r * 1.42}" font-weight="900" text-anchor="middle" opacity=".9">${nom}</text>`; }).join(''),
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${H}"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#9a9b91"/><stop offset="1" stop-color="#777e7a"/></linearGradient><pattern id="d" width="300" height="200" patternUnits="userSpaceOnUse"><path d="M0 0H300V200H0Z" fill="none" stroke="#333d3a" stroke-width="3" opacity=".3"/><path d="M4 4H296" stroke="#ddd9c6" opacity=".35"/></pattern><radialGradient id="l"><stop stop-color="#ffe3a2" stop-opacity=".3"/><stop offset="1" stop-color="#ffe3a2" stop-opacity="0"/></radialGradient></defs><rect width="${L}" height="${H}" fill="url(#a)"/><rect width="${L}" height="${H}" fill="url(#d)"/>${[0.2, 0.5, 0.8].map(x => `<circle cx="${L * x}" cy="${H / 2}" r="${H * 0.45}" fill="url(#l)"/>`).join('')}${boues ? dessinCreux(boues, b, true) : ''}${trous ? dessinCreux(trous, b) : ''}${hauteurs ? dessinButtes(hauteurs, escaliers, b) : ''}${peints}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Très grande carte, personne ne t'a vu : l'équipe marche vers la case touchée (règles : cheminEquipe, pasEquipe).
// Une seule image du plateau pour tout le trajet, seuls les pions glissent : fluide même avec mille cases.
let avisMarche = '',
  avisAlerte = ''; // au premier tour d'un combat
async function marcheEquipe(u, p) {
  if (moving || !alive(u)) return;
  const vues = casesVues(),
    { chemin, arret } = cheminEquipe(u, p, vues),
    prudence = 'Plus loin, ils te verraient. Touche une case rouge pour y aller quand même.';
  avisMarche = arret ? prudence : '';
  const porte = porteEn(p),
    reste = porte && aRelever();
  if (reste) avisMarche = `${CombatRpg.nom(reste.id)} est à terre : relève-le avant de partir.`;
  else if (porte && !chemin.length) return changerSalle(porte);
  if (!chemin.length) {
    if (enCalme()) avancerEquipe([]); // libère la case d'un agent à terre
    return render();
  }
  const serie = epoch;
  Camera.partir();
  moving = true;
  render();
  const board = document.querySelector('.board'),
    caseEn = (x, y) => board.querySelector(`[data-pos="${key(x, y)}"]`),
    fantomes = new Map();
  for (const v of live(u.t)) {
    const c = caseEn(v.x, v.y),
      pion = c?.querySelector('.pawn');
    if (!pion) continue;
    const g = pion.cloneNode(true);
    g.classList.add('movingPawn');
    Object.assign(g.style, { left: c.offsetLeft + pion.offsetLeft + 'px', top: c.offsetTop + pion.offsetTop + 'px', width: pion.offsetWidth + 'px', height: pion.offsetHeight + 'px', transition: 'transform .13s linear' });
    pion.style.visibility = 'hidden';
    board.append(g);
    fantomes.set(v.id, { g, x: c.offsetLeft, y: c.offsetTop });
  }
  board.getBoundingClientRect();
  for (const q of chemin) {
    const pas = pasEquipe(u, q, vues);
    for (const [v, a] of pas) {
      const f = fantomes.get(v.id),
        c = caseEn(a.x, a.y);
      if (!f || !c) continue;
      Stick.run(f.g);
      f.g.style.transform = `translate(${c.offsetLeft - f.x}px,${c.offsetTop - f.y}px)`;
    }
    Camera.suivre(q);
    await wait(130);
    if (serie !== epoch) return;
    avancerEquipe(pas);
    if (!enCalme()) break;
  }
  moving = false;
  if (!enCalme()) avisAlerte = 'Repérés ! Tu joues en premier.';
  else if (porte && !reste) return changerSalle(porte);
  render();
  schedule();
}

// La salle d'à côté remplace celle-ci : le plateau glisse du côté de la porte.
async function changerSalle(porte) {
  const ancien = document.querySelector('.boardPane>.boardShell')?.cloneNode(true),
    serie = epoch;
  if (!passerPorte(porte)) return render();
  const gardes = live(s.mission.ia).length;
  avisMarche = '';
  avisAlerte = `${gardes} garde${gardes > 1 ? 's' : ''} ! Tu joues en premier.`;
  mode = 'move';
  inspected = null;
  moving = true;
  render();
  const neuf = document.querySelector('.boardPane>.boardShell');
  if (ancien && neuf && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const duree = { duration: 380, easing: 'ease-in-out' },
      ecart = n => `translate(${n * porte.dx * 100}%,${n * porte.dy * 100}%)`;
    ancien.classList.add('salleQuittee');
    Object.assign(ancien.style, { left: neuf.offsetLeft + 'px', top: neuf.offsetTop + 'px', width: neuf.offsetWidth + 'px' });
    neuf.after(ancien);
    ancien.animate([{ transform: 'none' }, { transform: ecart(-1) }], duree);
    await neuf.animate([{ transform: ecart(1) }, { transform: 'none' }], duree).finished.catch(() => {});
    ancien.remove();
  }
  if (serie !== epoch) return;
  moving = false;
  render();
  schedule();
}

// Plan du bâtiment : une salle voisine se touche, comme sa porte sur le plateau.
function planSalles() {
  const m = s.mission,
    plan = el('div', '', 'planSalles'),
    portes = portesSalle();
  plan.style.setProperty('--n', Math.max(...m.salles.map(q => q.x)) + 1);
  m.salles.forEach((salle, i) => {
    const porte = portes.find(d => d.vers === i),
      ici = i === m.ici,
      n = ici ? live(m.ia).length : salle.etat ? salle.etat.units.filter(alive).length : salle.ennemis.length,
      b = btn('', () => marcheEquipe(alive(current()) ? current() : live(m.camp)[0], porte.cases[0]), !porte || !enCalme() || moving, ici ? 'ici' : ''),
      but = m.points.find(p => p.salle === i && !p.fait);
    b.style.gridArea = `${salle.y + 1}/${salle.x + 1}`;
    b.append(el('b', salle.nom), el('small', ici ? 'tu es ici' : n ? `${n} garde${n > 1 ? 's' : ''}` : 'personne'));
    if (but) b.append(CombatRpg.icone(but.genre));
    b.setAttribute('aria-label', `${salle.nom}, ${b.querySelector('small').textContent}${but ? ', ' + but.nom : ''}`);
    plan.append(b);
  });
  return plan;
}

// Branchements sur la page commune. Installés en dernier : hors mission, tout passe directement à la version d'origine.
{
  const enMission = () => !!s?.mission && !net && !replayData;
  const renduCommun = render;
  render = function () {
    renduCommun();
    if (aiSimulating) return;
    if (enMission()) QG.habiller();
    else if ($('new').textContent === 'Quitter') $('new').textContent = QG.texteNouveau;
  };
  const planifier = schedule;
  schedule = function () {
    if (!enMission()) return planifier();
    if (aiSimulating || s.stage !== 'play' || !tourIA(s.turn) || paused || aiBusy || moving) return;
    aiBusy = true;
    const e = epoch;
    setTimeout(() => {
      if (e !== epoch) return;
      aiBusy = false;
      if (!enMission() || paused || s.stage !== 'play' || !tourIA(s.turn)) return;
      try {
        IaCampagne.jouer(IaCampagne.choisir(s.mission.niveau, aiWith), moveAnimated);
      } catch (erreur) {
        console.error(erreur);
        endTurn();
      }
    }, Reglages.VITESSES[Reglages.lire('vitesse')] || 600);
  };
  const nouveau = $('new').onclick;
  $('new').onclick = () => (enMission() ? QG.quitterCombat() : nouveau());
  const menuEscarmouche = menu;
  menu = function () {
    if (s?.mission) s = null;
    menuEscarmouche();
    const plan = $('app').querySelector('.cover');
    if (plan) $('app').prepend(btn('← Menu principal', () => accueil.choix(), false, 'retourAccueil'));
  };
}
