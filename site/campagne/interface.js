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
    v = { intro: true, vitesse: 'normale' };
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
const figurine = (t, a = {}) => Stick.create({ id: '', t, dog: false, w: 'Pistolet', armor: 0, inv: [], dope: 0, ...a }, false);

const QG = (() => {
  const magasin = Campagne.magasin(stockageSur);
  let c = null, // campagne ouverte
    agentChoisi = null,
    rayon = 'arme',
    avis = '';
  const euros = n => n.toLocaleString('fr-FR') + ' €';
  const nomObjetQG = k => (k in ARMURES ? 'Armure ' + k.toLowerCase() : nomObjet(k));
  const image = k => (W[k] ? svgIcon(k) : objetIcon(k));
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  function sauver() {
    if (!c) return;
    if (s?.mission) c.combat = s;
    if (!magasin.enregistrer(c)) avis = 'Sauvegarde impossible sur cet appareil : la campagne sera perdue en fermant la page.';
  }
  function entete(titre, surtitre, ...droite) {
    return h('div.qgTete', h('div', h('small', surtitre), h('h1', titre)), h('div.qgOutils', ...droite));
  }
  const bouton = (texte, f, classe = '', inactif = false) => btn(texte, f, inactif, classe);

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
      h(
        'main.dossier',
        h('p.tampon', 'Phase de test'),
        h('h1', 'Guerre secrète'),
        h('p.accroche', 'Campagne solo. Dirige une petite cellule d’agents, prépare-la au quartier général, envoie-la en mission.'),
        h(
          'nav',
          entree(
            'Continuer une campagne',
            derniere ? `${Campagne.FACTIONS[derniere.faction].nom} · ${Campagne.DIFFICULTES[derniere.difficulte]} · ${derniere.combat ? 'mission en cours' : euros(derniere.budget)}` : 'Aucune campagne enregistrée sur cet appareil',
            () => ouvrir(derniere),
            !derniere,
            derniere ? 'principal' : ''
          ),
          entree('Nouvelle campagne', 'Choisir sa faction et sa difficulté', creation, false, derniere ? '' : 'principal'),
          entree('Charger une partie', parties.length ? pluriel(parties.length, 'sauvegarde') : 'Aucune sauvegarde', chargement, !parties.length),
          entree('Retour au menu principal', '', () => accueil.choix())
        )
      )
    );
  }
  function chargement() {
    const lignes = magasin.liste().map(p => {
      const ligne = h(
        'article.sauvegarde.camp' + p.faction,
        h('div.vignette', figurine(p.faction, p.agents[0])),
        h(
          'div',
          h('b', `${Campagne.FACTIONS[p.faction].nom} · ${Campagne.DIFFICULTES[p.difficulte]}${p.parametres.ironman ? ' · Ironman' : ''}`),
          h('span', `${euros(p.budget)} · ${pluriel(p.agents.length, 'agent')} · ${pluriel(p.bilan.victoires, 'victoire')}${p.combat ? ' · mission en cours' : ''}`),
          h('small', 'Jouée le ' + new Date(p.modifiee).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }))
        ),
        h(
          'div.sauvegardeActions',
          bouton('Charger', () => ouvrir(p), 'principal'),
          bouton('Supprimer', () => {
            if (!confirm('Supprimer définitivement cette campagne ?')) return;
            magasin.supprimer(p.id);
            magasin.liste().length ? chargement() : menuCampagne();
          })
        )
      );
      return ligne;
    });
    Ecran.montrer('qg', entete('Charger une partie', 'Guerre secrète', bouton('Retour', menuCampagne)), h('main.liste', ...lignes));
  }
  function creation() {
    const choix = { faction: 'J', difficulte: 'normal', ironman: false, sansTutoriel: false };
    const details = { facile: 'Les ennemis avancent et tirent sans réfléchir.', normal: 'Les ennemis évitent le danger et surveillent.', difficile: 'Les ennemis anticipent ta riposte.' };
    const dessiner = () => {
      const faction = t => {
        const b = bouton('', () => { choix.faction = t; dessiner(); }, 'faction camp' + t);
        b.setAttribute('aria-pressed', choix.faction === t);
        b.append(h('div.portrait', figurine(t, { w: 'Pistolet' })), h('b', Campagne.FACTIONS[t].nom));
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
        entete('Nouvelle campagne', 'Guerre secrète', bouton('Retour', menuCampagne)),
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
            h('h2', 'Options'),
            option('ironman', 'Ironman', 'Choix enregistré avec la campagne. Ses règles arriveront dans une prochaine version.'),
            option('sansTutoriel', 'Passer l’introduction', 'Armurerie, recrutement et toutes les missions ouverts tout de suite.'),
            h('p.depart', `Départ : ${Campagne.CONFIG.agentsInitiaux} agents, un pistolet chacun, ${euros(Campagne.CONFIG.budgetInitial)}.`),
            bouton('Lancer la campagne', () => {
              c = Campagne.creer(choix);
              sauver();
              quartier();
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
    agentChoisi = null;
    c.combat ? reprendreCombat() : quartier();
  }

  // ---------- quartier général ----------
  function quitterQG() {
    sauver();
    menuCampagne();
  }
  function cadre(onglet, ...contenu) {
    const onglets = h(
      'nav.onglets',
      ...[['quartier', 'Quartier général', quartier], ['armurerie', 'Armurerie', armurerie]].map(([k, nom, f]) => {
        const ferme = k === 'armurerie' && !Campagne.armurerieOuverte(c),
          b = bouton(nom + (ferme ? ' (après la 1re mission)' : ''), () => { avis = ''; f(); }, '', ferme);
        if (k === onglet) b.setAttribute('aria-current', 'page');
        return b;
      })
    );
    Ecran.montrer(
      'qg camp' + c.faction,
      h(
        'div.qgTete',
        h('div', h('small', `${Campagne.FACTIONS[c.faction].nom} · ${Campagne.DIFFICULTES[c.difficulte]}${c.parametres.ironman ? ' · Ironman' : ''}`), h('h1', 'Guerre secrète')),
        onglets,
        h('div.qgOutils', h('div.budget', h('small', 'Budget'), h('b', euros(c.budget))), bouton('Quitter', quitterQG))
      ),
      avis ? h('p.avis', avis) : '',
      ...contenu
    );
    Ecran.racine.querySelector('.avis')?.setAttribute('role', 'status');
  }
  const equipement = a => [a.w, a.armor ? 'Armure ' + Campagne.nomArmure(a.armor).toLowerCase() : null, ...a.inv.map(nomObjet)].filter(Boolean);
  function ficheAgent(a) {
    const dedans = c.escouade.includes(a.id),
      pleine = c.escouade.length >= Campagne.CONFIG.escouadeMax;
    const envoyer = bouton(dedans ? 'Laisser au QG' : 'Ajouter à l’escouade', () => {
      Campagne.basculerEscouade(c, a.id);
      sauver();
      quartier();
    }, dedans ? '' : 'principal', !dedans && pleine);
    return h(
      'article.agent',
      h('div.portrait', figurine(c.faction, a)),
      h('div.agentTexte', h('b', a.nom), h('span', equipement(a).join(' · ')), h('small', a.missions ? pluriel(a.missions, 'mission') : 'Jamais déployé')),
      h(
        'div.agentActions',
        envoyer,
        Campagne.armurerieOuverte(c) && bouton('Équiper', () => { agentChoisi = a.id; armurerie(); })
      )
    );
  }
  const CONSIGNES = {
    mission1: ['Introduction, étape 1 sur 2', 'Envoie tes trois agents dans l’entrepôt. Des conseils s’affichent pendant le combat. Au retour : une prime et l’accès à l’armurerie.'],
    mission2: ['Introduction, étape 2 sur 2', 'L’armurerie est ouverte : dépense ta prime pour mieux équiper tes agents, puis repars. Cette mission ouvre le recrutement.']
  };
  function quartier() {
    const reserve = c.agents.filter(a => !c.escouade.includes(a.id)),
      max = Campagne.CONFIG.escouadeMax,
      r = c.dernierResultat;
    const places = [];
    for (let i = 0; i < max; i++) {
      const a = Campagne.agent(c, c.escouade[i]);
      places.push(h('span.place' + (a ? '.prise' : ''), a ? figurine(c.faction, a) : '', h('small', a ? a.nom : 'Libre')));
    }
    const missions = Campagne.missionsOuvertes(c).map(id => {
      const f = Missions.FORMATS[id],
        carte = Missions.CARTES[f.carte],
        b = bouton('', () => lancer(id), 'mission', !c.escouade.length);
      b.append(
        h('b', f.titre),
        h('span', f.detail),
        h('small', `${carte.nom}, ${carte.w} × ${carte.h} · prime ${euros(f.recompense)}`),
        h('strong', `Lancer à ${c.escouade.length} contre ${f.ennemis.length}`)
      );
      return b;
    });
    const recrutement = Campagne.recrutementOuvert(c);
    cadre(
      'quartier',
      h(
        'main.quartier',
        h(
          'section.effectif',
          h('h2', 'Escouade en mission', h('small', `${c.escouade.length} sur ${max}`)),
          h('div.places', ...places),
          c.escouade.length
            ? h('div.agents', ...c.escouade.map(id => ficheAgent(Campagne.agent(c, id))))
            : h('p.vide', 'Ajoute au moins un agent pour partir en mission.'),
          h('h2', 'Réserve au QG', h('small', `${pluriel(c.agents.length, 'agent')} sur ${c.agentsMax} au total`)),
          reserve.length ? h('div.agents', ...reserve.map(ficheAgent)) : h('p.vide', 'Tous tes agents partent en mission.'),
          recrutement
            ? bouton(`Recruter un agent · ${euros(Campagne.CONFIG.prixRecrue)}`, () => {
                const a = Campagne.recruter(c);
                if (a) avis = `${a.nom} rejoint la cellule avec un pistolet.`;
                sauver();
                quartier();
              }, 'recruter', c.budget < Campagne.CONFIG.prixRecrue || c.agents.length >= c.agentsMax)
            : h('p.note', 'Le recrutement ouvre après l’introduction.')
        ),
        h(
          'section.operations',
          CONSIGNES[c.etape] && h('div.consigne', h('b', CONSIGNES[c.etape][0]), h('p', CONSIGNES[c.etape][1])),
          h('h2', 'Missions'),
          c.etape === 'libre' && h('p.note', 'Missions de démonstration : elles servent à tester les formats de combat.'),
          h('div.missions', ...missions),
          r && h('div.dernier.' + (r.victoire ? 'gagne' : 'perdu'), h('h2', 'Dernier rapport'), h('b', r.victoire ? 'Mission réussie' : 'Mission échouée'), h('p', `${r.mission}, ${pluriel(r.tours, 'tour')}. ${r.gain ? 'Prime : ' + euros(r.gain) + '. ' : ''}${r.pertes.length ? pluriel(r.pertes.length, 'agent') + ' hors de combat, équipement perdu.' : 'Aucune perte.'}`)),
          h('h2', 'Matériel en stock', h('small', c.stock.length ? pluriel(c.stock.length, 'pièce') : 'Vide')),
          c.stock.length > 0 && h('p.stockTexte', c.stock.map(nomObjetQG).join(' · '))
        )
      )
    );
  }

  // ---------- armurerie ----------
  const AIDE_EQUIPEMENT = {
    'Légère': '1 point d’armure',
    Lourde: '2 points d’armure',
    Explosive: '2 dégâts de zone à la fin du tour adverse',
    Fumigène: 'Masque les lignes de vue pendant 2 tours adverses',
    Flashbang: 'Aveugle les unités exposées pendant 2 de leurs tours',
    Molotov: 'Enflamme une zone pendant 2 tours adverses',
    [SHOES]: '+1 case de déplacement',
    ...OBJET_AIDE
  };
  function armurerie() {
    if (!Campagne.armurerieOuverte(c)) return quartier();
    const a = Campagne.agent(c, agentChoisi) || Campagne.agent(c, c.escouade[0]) || c.agents[0];
    agentChoisi = a.id;
    const haut = Ecran.racine.scrollTop;
    const faire = (ok, texte) => {
      avis = ok ? texte : '';
      sauver();
      armurerie();
      Ecran.racine.scrollTop = haut;
    };
    const emplacement = (nom, k, quoi) => {
      const b = h('div.emplacement' + (k ? '' : '.libre'), h('small', nom), k ? image(k) : '', h('b', k ? nomObjetQG(k) : 'Libre'));
      if (k && k !== 'Pistolet') b.append(bouton('Ranger', () => faire(Campagne.ranger(c, a.id, quoi), nomObjetQG(k) + ' rangé au stock.')));
      return b;
    };
    const article = o => {
      const w = W[o.k],
        refus = Campagne.refus(a, o.k),
        cher = c.budget < o.prix,
        versStock = refus === 'Accessoires complets';
      const b = bouton('', () => faire(Campagne.acheter(c, o.k, a.id), `${nomObjetQG(o.k)} acheté, ${versStock ? 'rangé au stock' : 'donné à ' + a.nom}.`), 'article', cher || (!!refus && !versStock));
      b.append(
        image(o.k),
        h('b', nomObjetQG(o.k)),
        h('span', w ? `${o.k === 'Minigun' ? '1 à 3' : o.k === 'Assaut' ? '1 ou 3' : w.d} dégâts · portée ${w.r} · déplacement ${w.m}${w.reload ? ' · à recharger' : ''}` : AIDE_EQUIPEMENT[o.k] || ''),
        h('strong', euros(o.prix)),
        refus || cher ? h('small', versStock ? 'Ira au stock' : refus || 'Budget insuffisant') : ''
      );
      return b;
    };
    cadre(
      'armurerie',
      h(
        'main.armurerie',
        h(
          'section.vestiaire',
          h(
            'div.choixAgent',
            ...c.agents.map(x => {
              const b = bouton('', () => { agentChoisi = x.id; avis = ''; armurerie(); });
              b.setAttribute('aria-pressed', x === a);
              b.append(figurine(c.faction, x), h('span', x.nom, h('small', c.escouade.includes(x.id) ? 'Escouade' : 'Réserve')));
              return b;
            })
          ),
          h('div.mannequin', figurine(c.faction, a)),
          h(
            'div.emplacements',
            emplacement('Arme', a.w, 'arme'),
            emplacement('Armure', a.armor ? Campagne.nomArmure(a.armor) : null, 'armure'),
            emplacement('Accessoire 1', a.inv[0], 0),
            emplacement('Accessoire 2', a.inv[1], 1)
          ),
          h('h2', 'Stock du QG', h('small', c.stock.length ? pluriel(c.stock.length, 'pièce') : 'Vide')),
          h(
            'div.stock',
            ...c.stock.map((k, i) => {
              const refus = Campagne.refus(a, k),
                b = bouton('', () => faire(Campagne.equiper(c, a.id, i), `${nomObjetQG(k)} donné à ${a.nom}.`), '', !!refus);
              b.append(image(k), h('span', nomObjetQG(k), h('small', refus || 'Donner à ' + a.nom)));
              return b;
            })
          )
        ),
        h(
          'section.magasin',
          h(
            'div.segments',
            ...[['arme', 'Armes'], ['armure', 'Armures'], ['objet', 'Accessoires']].map(([k, nom]) => {
              const b = bouton(nom, () => { rayon = k; avis = ''; armurerie(); });
              b.setAttribute('aria-pressed', rayon === k);
              return b;
            })
          ),
          h('p.note', `Les achats vont à ${a.nom}. L’ancien matériel retourne au stock.`),
          h('div.articles', ...Campagne.catalogue().filter(o => o.genre === rayon).map(article))
        )
      )
    );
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
    if (!Campagne.partir(c, id)) return quartier();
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
    menuCampagne();
  }
  // Conseils de la première mission, un à la fois, au moment où ils servent.
  const AIDES = [
    ['placer', () => s.stage === 'deploy', 'Place tes agents', 'Touche un agent, puis une case de ta zone de départ. Ensuite, valide le déploiement.'],
    ['actions', () => s.turn === s.mission.camp, 'Deux actions par tour', 'Ton escouade partage 2 actions. Touche un agent, puis une case verte voisine pour le faire avancer.'],
    ['tirer', () => s.turn === s.mission.camp && live(s.mission.camp).some(u => live(s.mission.ia).some(e => canAttack(u, e, 'shoot'))), 'Un ennemi est à portée', 'Choisis l’agent, touche « Attaquer », puis la case rouge. Le pistolet tire en ligne droite ou en diagonale, jusqu’à 3 cases.'],
    ['surveiller', () => s.turn === s.mission.camp && s.mission.tour >= 3, 'Surveille un passage', '« Surveillance » fait tirer ton agent tout seul si un ennemi passe dans la direction choisie pendant le tour adverse.']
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
  // adapte l'écran de combat commun à une mission : pas de manches, d'argent ni de chronomètre
  function habiller() {
    const app = $('app'),
      m = s.mission,
      ennemis = live(m.ia).length,
      prochain = m.renforts.length ? Math.min(...m.renforts.map(r => r.tour)) : 0;
    app.querySelector('.topmsg')?.replaceChildren(
      h('span.roundTag', 'TOUR ' + m.tour),
      h('span.teamScore.' + m.camp.toLowerCase(), pluriel(live(m.camp).length, 'agent')),
      h('span', 'contre'),
      h('span.teamScore.' + m.ia.toLowerCase(), pluriel(ennemis, 'ennemi')),
      prochain ? h('span.roleTag', 'Renforts prévus au tour ' + Math.max(prochain, m.tour + 1)) : ''
    );
    $('new').textContent = 'Quitter';
    const tour = app.querySelector('.turnPanel');
    if (tour) {
      $('clock')?.remove();
      $('turnclock')?.remove();
      const role = tour.querySelector('.turnCaption');
      if (role) role.textContent = s.stage === 'deploy' ? 'Placement libre dans ta zone' : s.turn === m.camp ? 'À toi de jouer' : 'Tour ennemi';
      for (const x of [...tour.querySelectorAll('*')]) {
        if (x.children.length) continue;
        if (/^(Argent :|Jerry \d)/.test(x.textContent)) x.remove();
        else if (x.textContent === 'Barry réfléchit…') x.textContent = 'L’ennemi réfléchit…';
      }
    }
    for (const b of app.querySelectorAll('.enemyPanel button')) if (b.textContent === 'Détail des gains') b.remove();
    const foes = app.querySelector('.enemyPanel>strong');
    if (foes) foes.textContent = 'Inspection';
    for (const x of app.querySelectorAll('.inventory h3>small')) x.remove();
    const rendre = app.querySelector('button.surrender');
    if (rendre) {
      rendre.textContent = 'Abandonner la mission';
      rendre.title = 'Retour au QG sans prime';
      rendre.onclick = () => confirm('Abandonner la mission ? Tes agents encore debout gardent leur équipement, mais tu ne touches pas la prime.') && abandon(m.camp);
    }
    const aide = conseil(),
      cote = app.querySelector('.controlPane');
    if (aide && cote) cote.prepend(aide);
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
  function rapport() {
    if (!c) return;
    sauver();
    const m = s.mission,
      gagne = m.resultat.victoire,
      agents = s.units.filter(u => u.agent),
      raisons = { 'ennemis éliminés': 'Tous les ennemis sont éliminés.', 'escouade éliminée': 'Ton escouade est hors de combat.' };
    const troupe = h(
      'div.troupe',
      ...agents.map(u => {
        const a = Campagne.agent(c, u.agent),
          f = figurine(u.t, u);
        if (u.hp > 0 && gagne) setTimeout(() => Stick.animate(f, 'win', 300, 1700), 0);
        return h('div' + (u.hp > 0 ? '' : '.horsCombat'), f, h('b', a?.nom || u.id), h('small', u.hp > 0 ? u.hp + ' PV' : 'Hors de combat'));
      })
    );
    Ecran.montrer(
      'qg rapport ' + (gagne ? 'gagne' : 'perdu') + ' camp' + m.camp,
      h(
        'main.dossier',
        h('small', m.nom),
        h('h1', gagne ? 'Mission réussie' : 'Mission échouée'),
        h('p.accroche', raisons[m.resultat.raison] || (gagne ? 'Objectif atteint.' : 'Mission abandonnée.')),
        troupe,
        h(
          'dl',
          h('div', h('dt', 'Prime'), h('dd', euros(gagne ? m.recompense : 0))),
          h('div', h('dt', 'Tours'), h('dd', String(m.tour))),
          h('div', h('dt', 'Ennemis éliminés'), h('dd', String(humans(m.ia).filter(u => u.hp <= 0).length)))
        ),
        agents.some(u => u.hp <= 0) && h('p.note', 'Les agents hors de combat reviennent au QG avec un pistolet. Leur équipement est perdu.'),
        bouton('Retour au quartier général', () => {
          const avant = c.etape;
          Campagne.conclure(c, s);
          avis = avant === c.etape ? '' : c.etape === 'mission2' ? 'L’armurerie est ouverte.' : 'Introduction terminée : le recrutement et toutes les missions sont ouverts.';
          nettoyerCombat();
          s = null;
          $('app').replaceChildren();
          sauver();
          quartier();
        }, 'principal grand')
      )
    );
  }
  return { menu: menuCampagne, sauver, habiller, quitterCombat, texteNouveau, get campagne() { return c; } };
})();

// sol d'une carte de mission : dalles, sans image à charger
function solMission({ w, h: haut }) {
  const L = w * 100,
    H = haut * 100,
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${H}"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#9a9b91"/><stop offset="1" stop-color="#777e7a"/></linearGradient><pattern id="d" width="300" height="200" patternUnits="userSpaceOnUse"><path d="M0 0H300V200H0Z" fill="none" stroke="#333d3a" stroke-width="3" opacity=".3"/><path d="M4 4H296" stroke="#ddd9c6" opacity=".35"/></pattern><radialGradient id="l"><stop stop-color="#ffe3a2" stop-opacity=".3"/><stop offset="1" stop-color="#ffe3a2" stop-opacity="0"/></radialGradient></defs><rect width="${L}" height="${H}" fill="url(#a)"/><rect width="${L}" height="${H}" fill="url(#d)"/>${[0.2, 0.5, 0.8].map(x => `<circle cx="${L * x}" cy="${H / 2}" r="${H * 0.45}" fill="url(#l)"/>`).join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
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
