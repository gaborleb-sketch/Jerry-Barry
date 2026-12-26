// Interface commune à tous les combats : escarmouche (contre Barry, à deux, en ligne, spectateur) et missions de campagne.
// Ce fichier n'affiche que l'état du jeu : les règles restent dans regles/regles.js et les boutons d'action
// sont ceux que le jeu fournit, seulement rangés et renommés.
// Principe : l'écran prend la couleur du camp qui joue. Jaune = le geste attendu, noir = ce qui est choisi, blanc = possible.
const Duel = (() => {
  const COEUR = 'M16 28 4 16C-3 6 10 0 16 9C22 0 35 6 28 16Z';
  const FOND = { J: '#1567a5', B: '#b02b2b', neutre: '#cfd2ca' };
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  function n(sel, ...enfants) {
    const [balise, ...classes] = sel.split('.');
    const e = el(balise, '', classes.join(' '));
    e.append(...enfants.flat().filter(x => x !== null && x !== undefined && x !== false && x !== ''));
    return e;
  }
  function trace(vue, d) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    g.setAttribute('viewBox', vue);
    g.setAttribute('aria-hidden', 'true');
    g.innerHTML = d;
    return g;
  }
  // bouton « nom + précision »
  function bouton(nom, precision, f, inactif = false, classe = '') {
    const b = btn('', f, inactif, classe);
    b.append(n('b', nom), precision ? n('small', precision) : '');
    return b;
  }
  // choix unique parmi quelques valeurs
  function choix(nom, valeurs, actuel, f) {
    const g = n('div.segs');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', nom);
    for (const [cle, titre, detail] of valeurs) {
      const b = bouton(titre, detail, () => {
        for (const x of g.children) x.setAttribute('aria-pressed', String(x === b));
        f(cle);
      });
      b.setAttribute('aria-pressed', String(cle === actuel));
      g.append(b);
    }
    return g;
  }
  function vie(v) {
    const e = n('span.vie');
    if (!(v.hp > 0)) return e;
    // au-delà de 4 PV (campagne), un chiffre se lit mieux qu'une rangée de cœurs
    const nombre = pvMax(v) > 4;
    if (nombre) e.append(n('b', v.hp < pvMax(v) ? `${v.hp}/${pvMax(v)}` : String(v.hp)), trace('0 0 32 30', `<path d="${COEUR}"/>`));
    else for (let i = 0; i < pvMax(v); i++) {
      const c = trace('0 0 32 30', `<path d="${COEUR}"/>`);
      if (i >= v.hp - (v.dopeHp || 0)) c.classList.add('vide');
      e.append(c);
    }
    if (!nombre) for (let i = 0; i < (v.dopeHp || 0); i++) {
      const c = trace('0 0 32 30', `<path d="${COEUR}"/>`);
      c.classList.add('bonus');
      e.append(c);
    }
    for (let i = 0; i < v.armor; i++) e.append(objetIcon('Légère'));
    e.title = pluriel(v.hp, 'point') + ' de vie' + (v.armor ? `, armure ${v.armor}` : '');
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', e.title);
    return e;
  }
  const court = v => (v.dog ? 'C' + v.id.slice(-1) : v.id); // comme sur le plateau
  const arme = v => (v.dope > 0 ? 'Poings' : v.dog ? 'Chien de ' + v.id.split('c')[0] : v.w === 'Double' ? 'Double pistolet' : v.w);
  function objets(v, noms = false) {
    return v.inv.map(k => {
      const e = n('span.objet' + (['Bombe', 'Kit'].includes(k) ? '.objectif' : ''), Equipment.has(k) ? objetIcon(k) : W[k] ? svgIcon(k) : '', noms || !(Equipment.has(k) || W[k]) ? nomObjet(k) : '');
      e.title = nomObjet(k);
      if (!noms) e.setAttribute('aria-label', nomObjet(k));
      return e;
    });
  }
  const mission = () => (!net && !replayData && s?.mission) || null;
  const nomDe = v => (mission() && v.nom) || court(v);
  // stress d'un agent de campagne : jaune quand il est près de craquer
  function stress(v) {
    if (v.rpg?.stress === undefined || !mission()?.rpg?.o.stress) return '';
    const e = n('span.stress' + (v.rpg.craque || CombatRpg.palier(v.rpg.stress) > 2 ? '.haut' : ''), n('i'));
    e.style.setProperty('--v', Math.min(100, v.rpg.stress) + '%');
    e.title = `Stress ${v.rpg.stress}`;
    return e;
  }
  // Le numéro reste visible partout : c'est lui qu'on lit sur le plateau.
  function agent(v) {
    const mort = !alive(v), etat = v.evacue ? 'Évacué' : v.aTerre ? `À terre, ${pluriel(v.aTerre.reste, 'tour')}` : 'Éliminé';
    return [
      Stick.create({ ...v, watch: null, inv: v.inv || [] }, false, mort ? { geste: 'mort', u: 1 } : { cadrage: 'buste' }),
      n('b', court(v)),
      n('span.arme', mort ? etat : mission() ? v.nom || arme(v) : arme(v)),
      mort ? '' : vie(v),
      mort ? '' : stress(v),
      mort ? '' : n('span.sac', objets(v))
    ];
  }

  // le moteur écrit « Jerry gagnent » : ici, un camp est un personnage
  const recit = texte => texte.replace(/(Jerry|Barry) (commenc|attaqu|gagn|abandonn)ent/g, '$1 $2e').replace(/\bRound (\d)/g, 'Manche $1');

  // ---------- fenêtres ----------
  function fenetre(titre, ...corps) {
    const d = n('dialog.fenetre', n('h2', titre), ...corps);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => e.target === d && d.close());
    document.body.append(d);
    d.showModal();
    return d;
  }
  function demander(titre, texte, action, f) {
    const d = fenetre(titre, n('p', texte));
    d.append(n('div.reponses', btn('Annuler', () => d.close()), btn(action, () => { d.close(); f(); }, false, 'primary')));
  }
  function informer(titre, texte) {
    const d = fenetre(titre, n('p.lignes', texte));
    d.append(n('div.reponses', btn('Fermer', () => d.close())));
  }
  // demande un texte ; `long` ouvre une zone de plusieurs lignes
  function saisir(titre, texte, valeur, action, f, long = false) {
    const champ = n(long ? 'textarea' : 'input'), aide = n('p', texte);
    champ.value = valeur;
    champ.setAttribute('aria-label', texte);
    const d = fenetre(titre, aide, champ),
      valider = () => { d.close(); f(champ.value); };
    if (!long) champ.onkeydown = e => e.key === 'Enter' && valider();
    d.append(n('div.reponses', btn('Annuler', () => d.close()), btn(action, valider, false, 'primary')));
    champ.focus();
  }
  function regles() {
    const partie = (titre, ...lignes) => [n('h3', titre), n('ul', lignes.map(x => n('li', x)))];
    const d = fenetre(
      'Règles',
      ...partie('Gagner la manche',
        'L’attaque pose la bombe en A ou en B, puis la protège jusqu’à l’explosion.',
        'La défense l’en empêche, ou désamorce la bombe avec un kit.',
        'Éliminer tout le camp adverse fait aussi gagner la manche.',
        'Se rendre : tu perds la manche tout de suite, tes agents en vie gardent leur équipement.'),
      ...partie('Ton tour',
        'Ton camp a 2 actions. Tu peux les donner au même agent ou à deux agents.',
        'Tu ne peux pas passer tant qu’un agent peut se déplacer.',
        'On se déplace en ligne droite, pas en diagonale. On tire dans 8 directions.',
        'Au doigt : glisse pour avancer d’une case. Lève le doigt pour valider, reviens au départ pour annuler.',
        'Sur téléphone, « Zoom » agrandit les cases : deux doigts déplacent alors la vue, et la mini-carte montre le reste.',
        'Poser ou désamorcer coûte 2 actions, sur le site ou sur la bombe.',
        'Tes alliés ne gênent pas tes tirs. Un ennemi arrête la balle.'),
      ...partie('Avant la manche',
        'Après les achats, chaque camp pose à son tour une mine, des barbelés ou une caisse, sans dépenser d’action. L’attaque commence.',
        'On pose partout, sauf dans les départs et les 5 premières lignes de l’adversaire. Quand les départs sont sur les côtés ou dans les coins, c’est autour d’eux. Les deux joueurs voient tout.',
        'Une mine posée là est déjà armée. Une caisse ne peut pas fermer le dernier passage. Tu peux garder tes objets pour la manche.',
        'Tes mines et tes barbelés ne touchent que le camp d’en face. Leur couleur dit à qui ils sont.',
        'Mines, barbelés et caisses restent sur le terrain aux manches suivantes. Les équipes changent de bout : ce qui se retrouve trop près du départ adverse est retiré.',
        'L’outil de brèche retire des barbelés, une mine ou une caisse.',
        'Ensuite, chacun place ses agents en secret.'),
      ...partie('La bombe et le kit',
        'Seule l’attaque ramasse la bombe. Seule la défense ramasse le kit.',
        'Un kit tombé reste au sol. On ne peut pas désamorcer dans le feu.'),
      ...partie('Les obstacles',
        n('b.obstacle.rouge', 'Rouge, les murs : on ne passe pas, on ne tire pas. Rien ne les casse.'),
        n('b.obstacle.jaune', 'Jaune, les caisses et les véhicules : on ne passe pas, on ne tire pas. Une explosion les casse.'),
        n('b.obstacle.violet', 'Violet, les trous, en test : on ne passe pas, mais on tire par-dessus. Rien ne les casse.'),
        'On ne lance pas de grenade dans un trou, et on n’y pose rien. Le jetpack passe au-dessus.',
        'La boue, en test : on y passe, mais chaque case compte pour deux. Le jetpack et le lasso ne la sentent pas.',
        'Ces couleurs se voient seulement dans l’éditeur de terrain.'),
      ...partie('Les buttes, en test',
        'On monte et on descend seulement par les escaliers. Le jetpack passe partout.',
        'D’en haut, les armes à feu tirent une case plus loin. Pas le lance-flammes, ni le corps à corps.',
        'Une butte arrête les tirs entre deux agents restés en bas. Vers le haut ou depuis le haut, on tire normalement.'),
      ...partie('Drapeaux, une option en test',
        'Chaque camp a un drapeau dans un de ses départs. Passe dessus avec un agent pour le voler, sans dépenser d’action.',
        'Ramène-le dans un de tes départs : tu gagnes la manche.',
        'Si le voleur meurt, le drapeau tombe. L’autre camp le renvoie chez lui en passant dessus. Un chien ne peut pas y toucher.'),
      ...partie('Surveillance',
        'L’agent tire tout seul si un ennemi traverse la ligne choisie pendant le tour adverse.',
        'Elle dure jusqu’au tir ou jusqu’à la prochaine action de l’agent.',
        'Impossible dans une direction où un ennemi peut déjà être touché.'),
      ...partie('Grenades et feu',
        'Elles se lancent à 4 cases, en losange.',
        'Fumigène et Molotov durent 2 tours adverses. Le Molotov couvre 4 cases : la case visée, celle de droite, celle du dessous et la diagonale.',
        'Flashbang : l’agent aveuglé ne tire plus pendant 2 de ses tours. Le couteau et les chiens marchent encore.'),
      ...partie('Armes à part',
        'AWP : ne tire pas si un ennemi est collé à elle.',
        'Bouclier : bloque tous les dégâts venant des 3 directions protégées, mais pas le feu ni une grenade sous ses pieds ou derrière lui.',
        'Nonos : amène 3 chiens. Ils utilisent les actions du camp, et en tuer un ne rapporte rien.',
        'Minigun : 1, puis 2, puis 3 dégâts. Il repart à 1 à la manche suivante.',
        'Double pistolet : 2 dégâts en surveillance.',
        'Lance-flammes : son feu ignore l’armure et reste 2 tours adverses.'),
      ...partie('En campagne',
        'L’objectif est écrit sous le plateau. Il n’y a ni manche ni chronomètre.',
        'Un agent touché à mort tombe à terre. Amène un allié à côté de lui et touche « Relever » avant la fin du compte.',
        'Le stress monte avec les coups et les pertes. À fond, l’agent craque et perd son tour.',
        'Sur une très grande carte, les ennemis attendent en groupes. Tant qu’ils ne t’ont pas vu, bouger ne coûte rien : touche un endroit et toute l’équipe y va.',
        'Un groupe se réveille s’il voit un agent à 6 cases, ou s’il entend un tir à 8 cases. Tu joues alors en premier.',
        'Dans un bâtiment en salles, touche une porte ou une salle du plan pour y emmener toute l’équipe. Les portes sont fermées tant qu’il reste un garde. Les blessures te suivent.',
        'Tu peux finir ton tour quand tu veux. Une action personnelle ne sert qu’à l’agent qui l’a gagnée.'),
      ...partie('Le temps',
        'Chronomètre : il ne baisse que pendant les tours du camp qui doit poser ou désamorcer.',
        'Compteur de tours : il baisse à la fin des tours de ce camp. Le temps de réflexion ne compte pas.')
    );
    d.append(n('div.reponses', btn('Fermer', () => d.close(), false, 'primary')));
  }
  function menuPartie() {
    const d = fenetre('Menu');
    const aller = f => () => { d.close(); f(); };
    d.append(
      n('div.menuLiens',
        btn('Reprendre la partie', () => d.close(), false, 'primary'),
        btn('Règles', aller(regles)),
        btn('Nouveautés', aller(() => $('notesJB').showModal())),
        net || mission() ? '' : btn('Regarder une partie enregistrée', aller(() => $('replayOpen').onclick()))),
      n('h3', 'Vitesse des effets'),
      choix('Vitesse des effets', [['0.5', 'Lente'], ['1', 'Normale'], ['2', 'Rapide']], $('fxRate').value, k => ($('fxRate').value = k)),
      mobile.matches ? n('h3', 'Vue du plateau') : '',
      mobile.matches ? choix('Vue du plateau', [['entiere', 'Entière'], ['pres', 'Rapprochée']], Camera.reglage(), k => Camera.regler(k)) : '',
      btn(net ? 'Quitter le salon' : mission() ? 'Quitter la mission' : 'Quitter la partie', aller(quitter), moving, 'discret')
    );
  }
  function quitter() {
    if (mission()) return demander('Quitter la mission ?', QG.campagne?.essai ? 'Ce combat d’essai n’est pas enregistré.' : 'Elle est enregistrée. Tu la reprendras depuis le menu de campagne.', 'Quitter la mission', QG.quitterCombat);
    if (net) return demander('Quitter le salon ?', 'Tu pourras y revenir depuis ce navigateur.', 'Quitter le salon', leaveNet);
    if (['matchEnd', 'menu'].includes(s?.stage)) return menu();
    demander('Quitter la partie ?', 'Elle reste enregistrée. Tu pourras la reprendre depuis le menu.', 'Quitter la partie', menu);
  }

  // une mission en une ligne : tour, ennemis restants, renforts
  function situation(m) {
    if (m.salles) return m.salles[m.ici].nom + (enCalme() ? ', voie libre' : m.bombe ? `, ${pluriel(live(m.ia).length, 'ennemi')}` : `, tour ${m.tour}, ${pluriel(live(m.ia).length, 'ennemi')}`);
    if (enCalme()) return `Personne ne t’a vu, ${pluriel(live(m.ia).length, 'ennemi')}`;
    const vagues = (m.renforts || []).map(r => r.tour);
    return `Tour ${m.tour}, ${pluriel(live(m.ia).length, 'ennemi')}` + (vagues.length ? `, renforts au tour ${Math.max(Math.min(...vagues), m.tour + 1)}` : '');
  }
  // ---------- barre commune : score, manche, menu ----------
  function barre(app) {
    app.querySelector('.topmsg')?.remove();
    const m = mission(), score = m ? n('div.score', n('b.titreMission', m.nom || 'Mission')) : n('div.score', n('b.J', 'Jerry ' + s.score.J), n('b.B', s.score.B + ' Barry'));
    score.append(n('small', m ? situation(m) : `Manche ${s.round}, ${names[s.attack]} attaque`));
    const b = n('div.barre', btn('Menu', menuPartie, !!replayData, 'discret'), score);
    if (s.stage === 'play' && !net && !replayData) b.append(btn(paused ? 'Reprendre' : 'Pause', () => $('pause').onclick(), moving, paused ? 'primary' : 'discret'));
    app.prepend(b);
    return b;
  }

  // ---------- menu de l'escarmouche ----------
  const ADVERSAIRE = 'jb-duel-adversaire';
  function rang(t, armes) {
    return n('div.rang' + t, armes.map((w, i) => Stick.create({ id: t + (i + 1), t, dog: false, hp: 2, armor: 0, w, inv: [], dope: 0, watch: null }, false)));
  }
  function menuDuel(app) {
    const couverture = app.querySelector('.cover');
    if (!couverture || app.querySelector('.menuDuel')) return;
    const boutons = [...app.querySelectorAll('button')],
      trouver = debut => boutons.find(b => b.textContent.startsWith(debut));
    const barry = trouver('Jouer contre Barry'), deux = trouver('Deux joueurs'), reprise = trouver('Reprendre la partie'),
      creer = trouver('Créer un salon'), rejoindre = trouver('Rejoindre'), salon = trouver('Reprendre le salon'),
      niveau = couverture.querySelector('.aiDifficulty select'), etatIA = couverture.querySelector('[role=status]'),
      modeJeu = couverture.querySelector('.modeChoix'), code = app.querySelector('.netBox input'), etatNet = $('onlineStatus'),
      version = app.querySelector('.versionBar'), retour = app.querySelector('.retourAccueil') || trouver('← Menu principal'), plan = couverture.querySelector('.menuMap');

    barry.className = deux.className = creer.className = 'primary lancer';
    deux.textContent = 'Jouer à deux';
    retour.textContent = 'Retour';
    code.placeholder = 'Code reçu';
    code.setAttribute('aria-label', 'Code du salon');

    const panneaux = {
      barry: n('div', choix('Niveau de Barry', [['omega', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']], niveau.value, k => (niveau.value = k))),
      deux: n('p', 'Vous jouez sur cet écran et vous vous le passez pour les achats et le placement.'),
      ligne: n('div', n('p', 'Crée un salon et envoie le lien à ton ami, ou entre le code que tu as reçu.'), n('div.rejoindre', code, rejoindre), salon ? n('div.rejoindre', salon) : '')
    };
    const lancer = { barry: [barry, etatIA], deux: [deux], ligne: [creer, etatNet] };
    const details = n('div.precision'), depart = n('div.lancement');
    let qui = 'barry';
    try { qui = localStorage.getItem(ADVERSAIRE) || qui; } catch {}
    if (!panneaux[qui]) qui = 'barry';
    if (code.value) qui = 'ligne';
    const montrer = k => {
      details.replaceChildren(panneaux[k]);
      depart.replaceChildren(...lancer[k]);
    };
    montrer(qui);
    code.addEventListener('keydown', e => e.key === 'Enter' && rejoindre.click());

    let suite = '';
    if (reprise) {
      let etat = null;
      try { etat = JSON.parse(localStorage.getItem('jb-online-local-balance-01')); } catch {}
      reprise.textContent = 'Reprendre';
      reprise.className = 'primary';
      suite = n('div.cloture', n('p', n('b', 'Partie en cours'), etat?.score ? ` Manche ${etat.round}, Jerry ${etat.score.J}, Barry ${etat.score.B}.` : ''), reprise);
    }
    const bandeau = n('div.bandeau',
      n('div.camp.campB', rang('B', ['Pistolet', 'Bouclier', 'Flammes', 'AWP', 'Pompe'])),
      n('div.camp.campJ', rang('J', ['AWP', 'Minigun', 'Pistolet', 'Roquettes', 'Assaut'])),
      n('h1', 'Escarmouche'),
      n('nav', retour, btn('Règles', regles, false, 'discret'), btn('Nouveautés', () => $('notesJB').showModal(), false, 'discret'), btn('Spectateur', () => $('replayOpen').onclick(), false, 'discret')));
    retour.className = 'discret';
    app.replaceChildren(n('div.menuDuel',
      bandeau,
      n('div.prepa',
        n('div.reglages', suite,
          n('section', n('h2', 'Contre qui ?'), choix('Adversaire', [['barry', 'Barry'], ['deux', 'Un ami, ici'], ['ligne', 'Un ami, en ligne']], qui, k => {
            try { localStorage.setItem(ADVERSAIRE, k); } catch {}
            montrer(k);
          }), details),
          modeJeu, depart),
        n('figure', plan, n('figcaption', n('b', legendeCarte()[0]), legendeCarte()[1]))),
      version));
  }

  // ---------- passage d'écran, attente en ligne ----------
  function equipeDebout(t) {
    if (Reliefs.actif()) return Reliefs.scene('victoire', { gagnants: humans(t).filter(alive).map(v => ({ ...v, watch: null })), camp: t, presenter: true });
    return n('div.debout', humans(t).filter(alive).map(v => Stick.create({ ...v, watch: null }, false)));
  }
  function relais(app) {
    const t = s.shopTeam;
    app.append(n('div.affiche', n('h1', `Passe l’écran à ${names[t]}`), n('p', `${names[enemy(t)]}, on ne regarde pas : ${s.nextStage === 'shop' ? 'ce sont ses achats' : 'il place ses agents'}.`), equipeDebout(t),
      btn(`C’est moi, ${names[t]}`, () => {
        s.stage = s.nextStage;
        selected = humans(t)[0].id;
        render();
      }, false, 'primary lancer')));
  }
  function attente(app) {
    const seul = !net.joined, autre = names[enemy(net.team)];
    app.append(n('div.affiche',
      n('h1', seul ? 'En attente de ton ami' : s.stage === 'shop' ? `${autre} fait ses achats` : `${autre} place ses agents`),
      seul ? n('div.code', net.code) : '',
      n('p', seul ? `Envoie-lui le lien ou ce code. Tu joues ${names[net.team]}.` : 'Tu ne vois rien de ce qu’il prépare. La partie reprend toute seule.'),
      seul ? (Reliefs.actif() ? Reliefs.scene('attente', { camp: net.team }) : '') : equipeDebout(net.team),
      btn('Copier le lien d’invitation', copyInvite, false, seul ? 'primary lancer' : 'discret'),
      n('p.netError', netError),
      seul ? btn('Quitter le salon', quitter, false, 'discret') : ''));
  }

  // ---------- boutique ----------
  const NOTES = {
    Assaut: 'Rafale : 2 actions', AWP: 'Un tir, une recharge', Roquettes: 'Un tir, une recharge', Minigun: 'Plus fort à chaque tir',
    Flammes: 'Laisse du feu', Bouclier: 'Bloque tout devant lui', Nonos: 'Amène 3 chiens', Double: '2 en surveillance'
  };
  function boutique(app) {
    const t = s.shopTeam, equipe = humans(t), u = equipe.find(v => v.id === selected) || equipe[0];
    selected = u.id;
    const rangee = n('div.casiers', equipe.map(v => {
      const b = btn('', () => { selected = v.id; render(); }, false, 'casier' + (v === u ? ' on' : ''));
      b.append(...agent(v).filter(Boolean));
      b.setAttribute('aria-pressed', String(v === u));
      return b;
    }));

    const liste = n('div.armes', n('div.colonnes', n('span', 'Arme'), n('span', 'Dégâts'), n('span', 'Portée'), n('span', 'Dépl.'), n('span', 'Prix')));
    for (const [k, w] of Object.entries(W)) {
      if (k === 'Chien') continue;
      const portee = u.w === k, b = btn('', () => shopBuy(u, k), portee || s.money[t] < w.p, portee ? 'porte' : '');
      if (k === 'Roquettes') b.title = 'Vise une case occupée par un adversaire';
      b.append(svgIcon(k), n('span.nom', n('b', k === 'Double' ? 'Double pistolet' : k), NOTES[k] ? n('small', NOTES[k]) : ''),
        n('span', k === 'Minigun' ? '1 à 3' : k === 'Assaut' ? '1 ou 3' : String(w.d)), n('span', String(w.r)), n('span', String(w.m)), n('b.prix', portee ? 'Porté' : w.p + ' €'));
      b.setAttribute('aria-label', `${k}, ${w.d} dégâts, portée ${w.r}, déplacement ${w.m}, ${w.p} €`);
      liste.append(b);
    }

    const cible = el('select');
    cible.setAttribute('aria-label', 'Agent avec qui échanger');
    for (const v of equipe.filter(v => v !== u)) {
      const o = el('option', v.id);
      o.value = v.id;
      cible.append(o);
    }
    const vers = () => unit(cible.value), places = free(u);
    const sac = n('div.sac', u.armor ? n('span.objet', objetIcon(u.armor > 1 ? 'Lourde' : 'Légère'), 'Armure ' + (u.armor > 1 ? 'lourde' : 'légère')) : '', objets(u, true),
      places > 0 ? n('span.libre', pluriel(places, 'place') + (places > 1 ? ' libres' : ' libre')) : '');
    const fiche = n('section.elu', n('h2', u.id), Stick.create({ ...u, watch: null }, false, { vivant: true }), n('b', arme(u)), sac,
      n('div.echange', n('label', 'Échanger avec ', cible), btn('Nos armes', () => transferShop(u, vers(), 'weapon')), btn('Nos armures', () => transferShop(u, vers(), 'armor')),
        u.inv.map((k, i) => btn('Donner : ' + nomObjet(k), () => transferShop(u, vers(), 'item', i)))));

    const materiel = n('section.materiel', n('h2', 'Matériel'));
    shopEquipment(materiel, u);
    const comptesRound = tiroir('comptes', 'Comptes de la manche');
    comptes(comptesRound);
    const p = n('div.shop',
      n('div.entete', n('h1', `${names[t]} s’équipe`), n('div.argent', s.money[t] + ' €')),
      rangee,
      n('div.rayons', fiche, n('section', n('h2', 'Armes'), liste), materiel),
      n('div.caisse',
        n('p.recu', 'Choisis un agent, puis ce que tu lui achètes.'),
        btn('Annuler mes achats', () => demander('Annuler tes achats ?', 'Tous les achats et échanges de cette manche sont annulés.', 'Tout annuler', () => (net ? sendNet({ op: 'shopReset' }) : shopReset(s.shopTeam))), !equipe.every(v => !!v.shopOrigin), 'discret'),
        btn('Valider les achats', nextShop, false, 'primary')),
      comptesRound);
    app.append(p);
  }

  // ---------- comptes de la manche ----------
  const LIGNES = [['start', 'Départ'], ['shop', 'Achats'], ['kills', 'Éliminations'], ['knife', 'Au couteau'], ['dogs', 'Chiens'], ['brief', 'Mallette'], ['result', 'Résultat de la manche'], ['insurance', 'Matériel perdu, remboursé à 50 %']];
  function comptes(parent) {
    const compte = ledger(), corps = n('tbody');
    for (const [k, nom] of LIGNES) {
      const [j, b] = teams.map(t => compte[t][k] || 0);
      if (!j && !b) continue;
      const val = x => n('td', !x ? '0 €' : (k === 'shop' ? '−' : k === 'start' ? '' : '+') + x + ' €');
      corps.append(n('tr', n('th', nom), val(j), val(b)));
    }
    parent.append(n('table.comptes', n('thead', n('tr', n('td'), n('th', names.J), n('th', names.B))), corps, n('tfoot', n('tr', n('th', 'En caisse'), teams.map(t => n('td', s.money[t] + ' €'))))),
      n('p.note', 'Une victoire rapporte 600 €, une défaite 750 €. Une élimination : 50 € à la première manche (150 € au couteau), puis 75 € (225 € au couteau). La mallette : 500 € pour 2 actions. Les survivants gardent leur équipement.'));
  }

  // ---------- fin de manche ----------
  function fin(app) {
    const p = n('div.resultCard'), match = s.stage === 'matchEnd';
    app.append(p);
    victory.show(p, s, !replayData || replayStepFX);
    p.append(btn(match ? 'Nouvelle partie' : 'Manche suivante', () => {
      if (net) return void sendNet({ op: 'next' });
      if (match) return menu();
      s.round++;
      prepareRound();
    }, false, 'primary lancer'));
    const compte = n('section', n('h2', 'Comptes de la manche'));
    comptes(compte);
    p.append(n('div.bilan', compte, n('section', n('h2', 'Ce qui s’est passé'), n('div.log', recit(s.logs.join('\n'))))));
  }

  // ---------- pose des objets, à tour de rôle ----------
  // Premier toucher : l'objet apparaît sur la case. « Poser ici », ou un second toucher, valide : rien ne se reprend ensuite.
  let vue = null, objetPose = '';
  const POSES = { Mine: 'une mine', 'Barbelés': 'des barbelés', Caisse: 'une caisse' };
  const aMoiPose = () => !net || net.team === s.shopTeam;
  function choixPose() {
    const l = aPoser(s.shopTeam);
    if (!l.includes(objetPose)) objetPose = l[0];
    return l;
  }
  function casePose(b, p) {
    const d = s.pose.derniere;
    if (d && d.x === p.x && d.y === p.y) b.classList.add('posee');
    if (!aMoiPose()) return;
    choixPose();
    if (caseDepart(s.shopTeam, objetPose, p)) b.classList.add('move');
    if (vue && vue.x === p.x && vue.y === p.y) { b.classList.add('aPoser'); b.append(n('span.trapIcon', objetIcon(objetPose))); }
  }
  function viserPose(p) {
    if (!aMoiPose() || net?.busy) return;
    if (vue && vue.x === p.x && vue.y === p.y) return validerPose();
    vue = caseDepart(s.shopTeam, objetPose, p) ? p : null;
    render();
  }
  function validerPose() {
    const p = vue;
    vue = null;
    if (net) return void sendNet({ op: 'poser', k: objetPose, x: p.x, y: p.y });
    jouerPose(s.shopTeam, objetPose, p);
    render();
  }
  function garder() {
    vue = null;
    if (net) return void sendNet({ op: 'garder' });
    garderReste(s.shopTeam);
    render();
  }
  function pose(app, plateau) {
    const t = s.shopTeam, moi = aMoiPose(), autre = names[enemy(t)], d = s.pose.derniere, cote = plateau.querySelector('aside'), salon = app.querySelector('.netBanner');
    const liste = moi ? choixPose() : [], tuiles = n('div.tuiles');
    for (const k of new Set(liste)) tuiles.append(tuile(nomObjet(k), `reste ${liste.filter(x => x === k).length}`, objetIcon(k), () => { objetPose = k; vue = null; render(); }, false, k === objetPose ? 'on' : ''));
    const vu = d ? `${names[d.t]} a posé ${POSES[d.k]} en ${nomCase(d.x, d.y)}.` : '';
    const phrase = !moi ? `${names[t]} choisit sa case.` : vue ? `Poser ${POSES[objetPose]} en ${nomCase(vue.x, vue.y)} ?` : `Pose ${POSES[objetPose]}.`;
    const detail = netError || (!moi ? vu || 'Tu verras ce qu’il pose.' : vue ? 'Tu ne pourras pas le reprendre.' : vu || 'Touche une case verte.');
    const poser = moi && vue ? btn('Poser ici', validerPose, !!net?.busy, 'primary') : null, reste = moi ? btn('Garder le reste', garder, !!net?.busy, 'discret') : null;
    const titre = net && moi ? 'À toi de poser' : `${names[t]} pose`;
    cote.className = 'commande';
    if (mobile.matches) {
      app.querySelector('.topmsg')?.remove();
      salon?.remove();
      const menu = btn('', menuPartie, false, 'rond discret');
      menu.append(trait('menu'));
      menu.setAttribute('aria-label', 'Menu');
      app.prepend(n('div.barre', menu, n('div.quiJoue', n('h1', titre), n('small', `Manche ${s.round}, chacun son tour`)), '', ''));
      if (petitesCases(plateau)) tuiles.append(Camera.estToute() ? tuile('Zoom', 'de près', trait('zoom'), Camera.basculer) : tuile('Carte', 'tout voir', trait('carte'), Camera.basculer));
      tuiles.style.setProperty('--n', 5);
      cote.replaceChildren(n('div.zone', n('p.geste', n('b', phrase), n('small', detail)), poser || reste ? n('div.attendus', poser || reste) : ''), tuiles);
      filmer(plateau, { u: null, t, jeu: false, pense: false, finie: false });
    } else {
      tuiles.className = 'actions';
      for (const x of tuiles.children) x.classList.remove('tuile');
      cote.replaceChildren(...[
        n('section.tour', n('h1', titre), n('p', phrase), n('p', detail), n('p', `Chacun son tour, un objet à la fois. ${autre} voit aussi ce qui est posé. Les agents se placent après.`)),
        n('section.elu', tuiles), n('section.cloture', ...[poser, reste].filter(Boolean)), salon].filter(Boolean));
    }
  }

  // ---------- combat et placement ----------
  const ouverts = {};
  function tiroir(cle, titre) {
    const d = n('details.tiroir', n('summary', titre));
    d.open = !!ouverts[cle];
    d.addEventListener('toggle', () => (ouverts[cle] = d.open));
    return d;
  }
  // « Déplacer · 3 cases » et « Rafale (2) » deviennent un nom et une précision
  function etiqueter(b) {
    const texte = [...b.childNodes].filter(x => x.nodeType === 3).at(-1);
    if (!texte) return;
    const m = /^(.*?)(?: · (.+)| \((.+)\))$/.exec(texte.data) || [0, texte.data];
    let detail = m[2] || m[3] || '';
    if (/^\d$/.test(detail)) detail = pluriel(+detail, 'action');
    if (/ 1 cases$/.test(' ' + detail)) detail = '1 case';
    texte.replaceWith(n('b', m[1]), detail ? n('small', detail) : '');
  }
  function but(t) {
    if (mission()) return CombatRpg.objectif(mission());
    const adv = names[enemy(t)], d = s.drapeaux;
    if (d?.[enemy(t)].p) return `${nomDe(unit(d[enemy(t)].p))} a le drapeau : ramène-le dans un de tes départs.`;
    if (d?.[t].p) return `${nomDe(unit(d[t].p))} a volé ton drapeau : arrête-le avant qu’il rentre.`;
    if (d && !s.bomb) return (t === s.attack ? 'Pose la bombe en A ou en B' : `Empêche ${adv} de poser la bombe`) + `, ou vole le drapeau ${t === 'J' ? 'rouge' : 'bleu'}.`;
    if (s.bomb) return t === s.attack ? `La bombe est posée : empêche ${adv} de la désamorcer.` : 'Désamorce la bombe avec un kit.';
    return t === s.attack ? 'Pose la bombe en A ou en B.' : `Empêche ${adv} de poser la bombe.`;
  }
  function ficheAgent(v) {
    const w = statsArme(v), svg = Stick.create({ ...v, watch: null }, false, { vivant: true });
    const etats = [surButte(v) && 'En hauteur : portée +1', !v.loaded && 'Arme à recharger', v.w === 'Minigun' && !v.dog && `Prochain tir : ${Math.min(v.cad + 1, 3)} dégâts`, v.blind && `Aveuglé encore ${pluriel(v.blind, 'tour')}`].filter(Boolean);
    return n('div.portraitAgent', svg, n('h3', nomDe(v), n('span', arme(v))), vie(v), n('p', `Portée ${w.r}, déplacement ${mobility(v)}`), n('div.sac', objets(v, true)), etats.length ? n('p.etat', etats.join('. ')) : '');
  }
  function equipe(t, boutons, unites, mienne) {
    const sec = n('section.bande.camp' + t + (mienne ? '.mienne' : ''), n('h2', names[t], n('small', mission() ? pluriel(live(t).length, t === mission().camp ? 'agent' : 'ennemi') : s.money[t] + ' €')));
    const liste = n('div.membres');
    liste.style.setProperty('--n', Math.min(mission() ? 5 : 8, Math.max(5, unites.length)));
    boutons.forEach((b, i) => {
      const v = unites[i];
      if (!v) return;
      const joue = replayData?.frames[replayIndex]?.action?.id === v.id;
      b.className = 'membre' + (alive(v) ? '' : ' mort') + (b.classList.contains('picked') || b.classList.contains('on') || joue ? ' on' : '');
      b.disabled = !alive(v);
      b.replaceChildren(...agent(v).filter(Boolean));
      liste.append(b);
    });
    sec.append(liste);
    return sec;
  }
  function combat(app) {
    const plateau = app.querySelector('.layout');
    if (!plateau || plateau.dataset.duel) return;
    plateau.dataset.duel = '1';
    if (s.stage === 'pose') return pose(app, plateau);
    vue = null;
    const M = mission(), jeu = s.stage !== 'deploy', t = jeu ? s.turn : s.shopTeam, moi = M ? M.camp : net?.team || (jeu && s.ai && !replayData ? 'J' : t),
      cote = plateau.querySelector('aside'), prendre = sel => cote.querySelector(sel);
    const tour = prendre('.turnPanel'), action = prendre('.actionPanel'), fin = prendre('.endTurn'), rendre = prendre('.surrender'),
      retour = prendre('.undoAction'), journal = prendre('.journalPanel .log'), legende = prendre('.compactLegend .legend'), triche = app.querySelector('.tricheBox'),
      salon = app.querySelector('.netBanner'), inventaire = app.querySelector('.inventory'), sol = inventaire?.querySelector('.floorList'), sousPied = prendre('.lootList')?.closest('.panel');

    // les deux camps
    const camps = n('div.camps');
    if (jeu && inventaire) {
      for (const c of teams)
        camps.append(equipe(c, [...inventaire.querySelectorAll(`.side${c}>button`)], s.units.filter(v => v.t === c && (!v.dog || alive(v))), c === moi));
      inventaire.remove();
    } else camps.append(equipe(moi, [...cote.querySelectorAll('.unitPanel button')], live(moi), true));
    plateau.before(camps);

    // qui joue, avec quoi, pour quoi faire
    const finie = s.stage === 'missionEnd', pense = jeu && !finie && !net && !replayData && (M ? t === M.ia : s.ai && t === 'B');
    const etat = n('section.tour', n('h1', finie ? (M.resultat?.victoire ? 'Mission réussie' : 'Mission échouée') : pense ? `${names[t]} réfléchit` : net && t === net.team ? 'À toi de jouer' : jeu ? `${names[t]} joue` : `${names[t]} se place`));
    if (jeu) {
      const pas = tour.querySelector('.ap');
      pas.append(n('span', (s.ap ? pluriel(s.ap, 'action') : 'Plus d’action') + (M && current()?.pa > 0 && t === moi ? ` et ${current().pa} pour lui seul` : '')));
      etat.append(pas, n('p', but(t)));
      const c = $('clock'), tc = $('turnclock');
      if (c) etat.append(n('div.temps', c, tc));
      if (c?.classList.contains('toursCompteur')) {
        const presse = s.turn === toursPression();
        c.querySelectorAll('.tcTitre,.tcPression').forEach(x => x.remove());
        c.querySelector('.tcUnite').textContent = (s.tours > 1 ? 'tours' : 'tour') + (s.bomb ? ' pour désamorcer' : ' pour poser la bombe');
        tc.textContent = presse ? 'Un de moins à la fin de ce tour' : 'Il ne baisse pas ce tour-ci';
      }
      const marche = tour.querySelector('.walkCounter');
      if (marche) {
        marche.querySelector('strong').textContent = `${nomDe(unit(s.walk.id))} se déplace`;
        marche.querySelector('span').textContent = `encore ${pluriel(s.walk.left, 'case')}`;
        marche.querySelector('.walkDots').remove();
        const b = marche.querySelector('button');
        if (b && (pense || (net && t !== net.team) || replayData)) b.remove();
        else if (b) { b.textContent = 'S’arrêter ici'; b.className = ''; }
        etat.append(marche);
      }
      if (paused && !net && !replayData) etat.append(n('p.etat', 'Partie en pause'));
    } else etat.append(n('p', `Touche un agent, puis une case verte.${M ? '' : ` ${names[enemy(t)]} ne voit pas tes agents.`}`), n('p', but(t)));

    // l'agent choisi et ce qu'il peut faire
    const u = current(), choisi = n('section.elu');
    if (alive(u)) {
      const f = ficheAgent(u);
      f.id = 'unitLoadout';
      f.dataset.unitId = u.id;
      Stick.linkPortrait(app.querySelector(`.board .pawn[data-unit="${CSS.escape(u.id)}"] .actor`), f.querySelector('.actor'));
      choisi.append(f);
      const bouclier = action.querySelector('.shieldControl'), rangee = action.querySelector('.actions');
      if (bouclier && rangee) rangee.after(bouclier);
      const reste = [...action.children].filter(x => x.tagName !== 'STRONG').slice(2), aide = jeu && reste.at(-1)?.classList.contains('muted') ? reste.pop() : null;
      for (const x of reste) choisi.append(x);
      for (const b of choisi.querySelectorAll('.actions button')) etiqueter(b);
      if (aide && choisi.querySelector('.actions')) {
        aide.className = 'geste';
        if (mode === 'move') aide.textContent = M?.salles && enCalme() ? avisMarche || 'Touche une porte ou une salle du plan : toute l’équipe y va.' : enCalme() ? avisMarche || 'Touche un endroit : toute l’équipe y va. Rouge : ils te verraient.' : canStartWalk(u) ? 'Touche une case vert vif. Orange : case surveillée.' : 'Cet agent ne peut plus se déplacer.';
        choisi.append(aide);
      }
    } else if (jeu && !pense && !finie && !replayData) choisi.append(n('p.geste', 'Touche un de tes agents.'));

    const suite = n('section.cloture');
    if (jeu) {
      fin.className = 'terminer' + (fin.disabled || (M && s.ap > 0) ? '' : ' primary'); // en mission on peut finir à tout moment : jaune seulement quand il n'y a plus rien à jouer
      rendre.className = 'discret';
      if (M) rendre.textContent = 'Abandonner la mission';
      if (M) rendre.onclick = () => demander('Abandonner la mission ?', s.units.some(v => v.aTerre && v.agent) ? 'Tes agents à terre seront perdus. Les autres rentrent, sans la prime.' : 'Tes agents encore debout rentrent avec leur équipement, sans la prime.', 'Abandonner', () => abandon(M.camp));
      else rendre.onclick = () => demander('Se rendre ?', `${names[s.turn]} perd la manche tout de suite. Ses agents en vie gardent leur équipement.`, 'Se rendre', () => (net ? sendNet({ op: 'surrender' }) : abandon(s.turn)));
      suite.append(fin);
      if (retour) { retour.className = 'discret'; retour.textContent = 'Annuler l’action'; suite.append(retour); }
      suite.append(rendre);
    } else {
      const valider = tour.querySelector('button.primary');
      valider.textContent = 'Valider le placement';
      suite.append(valider);
    }

    const plus = n('section.tiroirs');
    const e = unit(inspected);
    if (jeu && alive(e) && e !== u) plus.append(n('h2', 'Adversaire observé'), ficheAgent(e), prendre('.enemyPanel .infosAgent') || '');
    if (sousPied && !sol) plus.append(sousPied);
    if (sol) {
      sol.querySelector('h3').textContent = 'Au sol';
      plus.append(sol);
    }
    if (jeu) {
      const j = tiroir('journal', 'Journal');
      journal.textContent = recit(journal.textContent);
      j.append(journal);
      plus.append(j);
      if (!M) {
        const c = tiroir('comptes', 'Comptes de la manche');
        comptes(c);
        plus.append(c);
      }
    }
    if (legende) {
      const l = tiroir('legende', 'Couleurs du terrain');
      l.append(legende);
      plus.append(l);
    }
    if (triche) plus.append(triche);
    if (salon) {
      salon.querySelector('strong').textContent = `Salon ${net.code}`;
      plus.append(salon);
    }
    const conseil = plateau.querySelector('.conseil');
    cote.className = 'commande';
    if (fin && enCalme()) fin.hidden = true; // rien à finir : les tours ne passent pas
    if (mobile.matches) return enPoche({ app, plateau, cote, camps, etat, choisi, suite, plus, u, t, jeu, pense, terminer: fin, annuler: retour, rendre, conseil, finie });
    cote.replaceChildren(...[conseil, etat, jeu && M?.salles && enCalme() && planSalles(), choisi, suite, plus].filter(Boolean));
  }

  // ---------- téléphone : tout le combat sur un seul écran ----------
  // Bandeau (qui joue, actions, temps), plateau, équipe, consigne avec le bouton attendu, tuiles d'action.
  // Rien ne défile : ce qui sert moins souvent est dans le volet « Plus ».
  const mobile = matchMedia('(orientation:portrait),(max-width:759px),(max-height:480px)');
  let volet = false;
  const TRAITS = {
    menu: '<path d="M5 8h22M5 16h22M5 24h22"/>',
    pause: '<path d="M11 7v18M21 7v18"/>',
    reprendre: '<path d="M10 6v20l16-10Z" fill="currentColor"/>',
    Déplacer: '<path d="M16 3v26M3 16h26M12 7l4-4 4 4M12 25l4 4 4-4M7 12l-4 4 4 4M25 12l4 4-4 4"/>',
    Couteau: '<path d="M4 25 21 6q7-3 7 2-2 6-10 9l-4 4ZM10 18l5 5M9 21l-5 5" />',
    Surveiller: '<path d="M2 16q14-18 28 0-14 18-28 0Z"/><circle cx="16" cy="16" r="4" fill="currentColor"/>',
    Recharger: '<path d="M26 16a10 10 0 1 1-4-8M23 2v7h-7"/>',
    Annuler: '<path d="M11 6 4 13l7 7M5 13h14q9 0 9 7t-9 7h-6"/>',
    Plus: '<path d="M6 16h.1M16 16h.1M26 16h.1" stroke-width="6"/>',
    carte: '<path d="M3 8l8-3 10 4 8-3v18l-8 3-10-4-8 3ZM11 5v18M21 9v18"/>',
    zone: '<path d="M16 29q-9-10-9-16a9 9 0 0 1 18 0q0 6-9 16Z"/><circle cx="16" cy="13" r="3" fill="currentColor"/>',
    zoom: '<circle cx="14" cy="14" r="9"/><path d="m21 21 8 8M14 10v8M10 14h8"/>',
    Terminer: '<path d="M7 4v24M7 6h17l-4 6 4 6H7"/>',
    poing: '<path d="M6 13q0-4 4-4h12q5 0 5 6t-5 10H11q-5-4-5-12ZM12 9v7M17 9v7M22 9v7"/>'
  };
  const trait = k => trace('0 0 32 32', `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${TRAITS[k]}</g>`);
  const VERS = ['le haut', 'le haut à droite', 'la droite', 'le bas à droite', 'le bas', 'le bas à gauche', 'la gauche', 'le haut à gauche'];
  const TIRS = ['shoot', 'burst', 'knife', 'poing'];
  const aMoi = () => s?.stage === 'play' && !paused && !replayData && (net ? net.team === s.turn : !tourIA(s.turn));
  const cibles = (u, m) => live(enemy(u.t)).filter(e => canAttack(u, e, m));

  function tuile(nom, detail, icone, f, inactif = false, classe = '') {
    const b = btn('', f, inactif, 'tuile ' + classe);
    b.append(icone, n('b', nom), detail ? n('small', detail) : '');
    return b;
  }
  function viser(e, m) {
    if (mode !== m) setMode(m, '');
    actionCell(e.x, e.y);
  }
  function enPoche({ app, plateau, cote, camps, etat, choisi, suite, plus, u, t, jeu, pense, terminer, annuler, rendre, conseil, finie }) {
    const M = mission();
    const mienne = camps.querySelector('.mienne'), adverse = camps.querySelector('.bande:not(.mienne)');
    camps.remove();
    const joueur = etat.querySelector('h1'), pas = etat.querySelector('.ap'), temps = etat.querySelector('.temps'), marche = etat.querySelector('.walkCounter');
    const manche = n('small', M ? situation(M) : `Manche ${s.round}, ${s.score.J} à ${s.score.B}`);
    app.querySelector('.topmsg')?.remove();
    const icone = (k, nom, f, off, classe = 'discret') => {
      const b = btn('', f, off, 'rond ' + classe);
      b.append(trait(k));
      b.setAttribute('aria-label', nom);
      return b;
    };
    if (temps?.querySelector('.toursCompteur')) temps.querySelector('.tcUnite').textContent = s.tours > 1 ? 'tours' : 'tour';
    app.prepend(n('div.barre', icone('menu', 'Menu', menuPartie, !!replayData), n('div.quiJoue', joueur, manche), n('div.reste', pas, temps),
      jeu && !net && !replayData ? icone(paused ? 'reprendre' : 'pause', paused ? 'Reprendre' : 'Pause', () => $('pause').onclick(), moving, paused ? 'primary' : 'discret') : ''));

    const rangee = choisi.querySelector('.actions'), portrait = choisi.querySelector('.portraitAgent'), bouclier = choisi.querySelector('.shieldControl');
    const tuiles = n('div.tuiles'), attendus = [], dons = [];
    const libres = [...choisi.querySelectorAll('button')].filter(b => !b.closest('.actions,.watchpad,.shieldPad'));
    const alerte = [...choisi.querySelectorAll('.muted')].map(x => x.textContent).find(x => /^(AWP|Neutralisé|Stéroïde|Ennemi déjà|Trajet)/.test(x)) || choisi.querySelector('.infosAgent>.alerte')?.textContent;
    let tir = false;
    for (const b of rangee ? [...rangee.children] : []) {
      const nom = b.querySelector('b')?.textContent || b.textContent;
      if (b.matches('.lootButton') || (!b.matches('.boutonRpg') && /^(Poser|Désamor)/.test(nom))) {
        b.className = 'primary';
        const [verbe, ...quoi] = nom.split(' ');
        if (/^(Ramasser|Poser)$/.test(verbe)) b.replaceChildren(n('span', n('b', verbe), n('small', quoi.join(' ').replace('la mallette', '').trim())));
        if (!b.disabled || /bloqué/.test(nom)) attendus.push(b);
        continue;
      }
      if (/^Donner /.test(nom)) { dons.push(b); continue; }
      if (b.matches('.boutonRpg')) {
        // relever, objectif, évacuer : le geste attendu ; aptitudes : une tuile de plus
        const precisions = [...b.querySelectorAll('small')].map(x => x.textContent);
        if (!b.matches('.aptitude') && !b.disabled && attendus.length < 2) {
          b.className = 'primary';
          b.replaceChildren(n('span', n('b', nom), n('small', precisions[0])));
          attendus.push(b);
        } else if (M?.salles && b.disabled) continue; // capacité épuisée : elle reste dans « Plus »
        else if (b.matches('.aptitude') || !b.disabled) {
          b.className = 'tuile aptitude' + (b.classList.contains('on') ? ' on' : '');
          b.replaceChildren(n('b', nom), n('small', precisions.at(-1)));
          tuiles.append(b);
        }
        continue;
      }
      const m = { Attaquer: 'shoot', Mordre: 'shoot', Rafale: 'burst', Couteau: 'knife', 'Coup de poing': 'poing' }[nom];
      const titre = nom.startsWith('Surveillance') ? 'Surveiller' : { 'Trousse de soins': 'Soigner', 'Outil de brèche': 'Brèche', 'Ceinture explosive': 'Ceinture', 'Démonter la caisse': 'Démonter', 'Coup de poing': 'Poing' }[nom] || nom;
      let detail = b.querySelector('small')?.textContent || '';
      if (m) {
        const c = cibles(u, m).length;
        if (m === 'shoot') tir = !b.disabled;
        detail = b.disabled ? '' : c ? pluriel(c, 'cible') : 'personne';
      }
      const image = b.querySelector('svg,canvas') || (m && !['knife', 'poing'].includes(m) ? svgIcon(u.w) : m === 'poing' ? trait('poing') : TRAITS[titre] ? trait(titre) : '');
      b.className = 'tuile' + (b.classList.contains('on') ? ' on' : '');
      b.replaceChildren(...[image, n('b', titre), detail && n('small', detail)].filter(Boolean));
      tuiles.append(b);
    }
    if (bouclier && jeu && aMoi()) tuiles.append(tuile('Bouclier', 'tourner', svgIcon('Bouclier'), () => { shieldPreview = null; setMode('shield', ''); }, moving, mode === 'shield' ? 'on' : ''));
    const valider = jeu ? null : suite.querySelector('button');
    if (annuler) {
      annuler.className = 'tuile';
      annuler.replaceChildren(trait('Annuler'), n('b', 'Annuler'));
      annuler.setAttribute('aria-label', 'Annuler la dernière action');
      tuiles.append(annuler);
    }
    if (M && terminer && aMoi() && !enCalme()) tuiles.append(tuile('Finir', 'le tour', trait('Terminer'), () => terminer.onclick(), moving));
    const enSalles = jeu && !!M?.salles;
    if (!enSalles && petitesCases(plateau)) {
      const zones = M ? s.mission.zones.joueur : deployZones[t === s.attack ? 'attack' : 'defense'];
      if (!jeu && !Camera.estToute() && zones.length > 1) tuiles.append(tuile('Zone', 'l’autre', trait('zone'), () => Camera.autreZone(zones)));
      tuiles.append(Camera.estToute() ? tuile('Zoom', 'de près', trait('zoom'), Camera.basculer) : tuile('Carte', 'tout voir', trait('carte'), Camera.basculer));
    }
    tuiles.append(tuile('Plus', '', trait('Plus'), () => { volet = true; render(); }));
    // hors combat, seulement ce qui sert : le plateau gagne la place
    if (jeu && enCalme()) for (const b of [...tuiles.children]) if (b.disabled || /^(Déplacer|Surveiller|Annuler|Recharger|Stéroïde)/.test(b.querySelector('b')?.textContent) || b.querySelector('small')?.textContent === 'personne') b.remove();
    tuiles.style.setProperty('--n', tuiles.querySelector('.aptitude') ? 4 : M ? 5 : Math.max(5, Math.ceil(tuiles.children.length / 2)));

    // la consigne : une phrase, et le bouton attendu s'il y en a un
    const phrase = n('b'), detail = n('small'), zone = n('div.zone', n('p.geste', phrase, detail)), boutons = n('div.attendus');
    const dire = (a, b = '') => { phrase.textContent = a; detail.textContent = b; };
    const e = unit(inspected), but_ = but(t);
    if (!jeu) {
      dire('Place tes agents.', 'Un agent, puis une case verte.');
      valider.className = 'primary';
      valider.textContent = 'Valider';
      boutons.append(valider);
      if (bouclier) tuiles.prepend(bouclier);
    } else if (paused && !net && !replayData) dire('Partie en pause', but_);
    else if (finie) dire(but_);
    else if (pense) dire(marche ? marche.querySelector('strong').textContent : `${names[t]} prépare son coup`, but_);
    else if (net && !aMoi()) dire(netError || (net?.team === t ? 'Un instant…' : 'Attends ton tour.'), but_);
    else if (!alive(u) || !rangee) dire(moving ? (enCalme() ? 'L’équipe avance.' : '') : 'Touche un de tes agents.', but_);
    else if (mode === 'shield') {
      dire('Protège quel côté ?');
      zone.classList.add('large');
      if (bouclier) {
        const ok = bouclier.querySelector(':scope>button');
        if (ok) ok.textContent = 'Confirmer';
        zone.append(bouclier);
      }
    } else if (mode === 'watch') {
      dire(previewWatch === null ? 'Glisse vers la ligne à surveiller.' : 'Vers ' + VERS[previewWatch], alerte || 'L’agent tirera si un ennemi la traverse.');
      if (previewWatch !== null) for (const b of libres) { b.textContent = 'Confirmer'; boutons.append(b); }
    } else if (TIRS.includes(mode)) {
      const c = cibles(u, mode);
      if (alerte) dire(alerte);
      else if (c.length) dire('Sur qui ?', mode === 'burst' ? '2 actions' : '');
      else dire('Personne à portée.', 'Glisse le doigt pour bouger.');
      zone.classList.toggle('cibles', c.length > 0);
      for (const x of c) {
        const b = btn('', () => viser(x, mode), false, 'primary');
        b.append(n('b', court(x)), vie(x));
        b.setAttribute('aria-label', `Tirer sur ${nomDe(x)}`);
        boutons.append(b);
      }
    } else if (mode === 'aptitude') {
      const c = Rpg.cibles(u, item);
      dire({ relever: 'Relever qui ?', interagir: 'Sur quel objectif ?' }[item] || APTITUDES[item]?.nom || '', c.length ? 'Touche la cible, ou une case rouge.' : 'Aucune cible à portée.');
      if (c.length <= 5) for (const p of c) {
        const x = s.units.find(v => v.x === p.x && v.y === p.y && !v.evacue && (alive(v) || v.aTerre));
        boutons.append(btn(!x ? `Case ${nomCase(p.x, p.y)}` : x.t === u.t ? nomDe(x) : court(x), () => actionCell(p.x, p.y), false, 'primary'));
      }
      zone.classList.toggle('cibles', boutons.children.length > 1);
    } else if (mode !== 'move') {
      dire(alerte || choisi.querySelector('.geste')?.textContent || '');
      for (const b of libres) { if (/^Lancer/.test(b.textContent)) b.textContent = 'Lancer'; boutons.append(b); }
    } else if (alive(e) && e.t !== u.t && !marche) {
      dire(`${court(e)}, ${M && e.nom ? e.nom : arme(e)}`, `Portée ${statsArme(e).r}, déplacement ${mobility(e)}`);
      phrase.append(vie(e));
      if (tir && canAttack(u, e, 'shoot')) boutons.append(btn(u.dog ? 'Mordre' : 'Tirer', () => viser(e, 'shoot'), false, 'primary'));
    } else if (enCalme()) {
      if (enSalles) dire(moving ? 'L’équipe avance.' : avisMarche || 'Touche une porte pour avancer.', attendus.length ? '' : but_);
      else dire(moving ? 'L’équipe avance.' : avisMarche || 'Touche un endroit : toute l’équipe y va.', but_ + ' Rouge : ils te verraient.');
      boutons.append(...attendus);
    } else {
      const reste = marche ? s.walk.left : 0, sol = s.units.find(v => v.aTerre && v.t === u.t);
      dire(marche ? `Encore ${pluriel(reste, 'case')} pour ${nomDe(unit(s.walk.id))}.` : canStartWalk(u) ? M ? `Glisse pour avancer ${nomDe(u)}.` : `Glisse le doigt pour avancer ${nomDe(u)}.` : `${nomDe(u)} ne peut plus bouger.`,
        alerte || (s.mission?.reveil === s.mission?.tour && s.ap === actionsTour(s.turn) && avisAlerte) || (sol && !attendus.length ? `${nomDe(sol)} est à terre : va le relever, ${pluriel(sol.aTerre.reste, 'tour')}.` : '') || (app.querySelector('.cell.walkNext.walkDanger') ? 'Orange : case surveillée par l’adversaire.' : but_));
      const stop = marche?.querySelector('button');
      if (stop) { stop.textContent = 'S’arrêter'; stop.className = ''; boutons.append(stop); }
      boutons.append(...attendus);
    }
    if (terminer && !terminer.disabled && !M) boutons.append(terminer);
    if (boutons.children.length) zone.querySelector('.geste').after(boutons);

    // le volet « Plus »
    const feuille = n('section.feuille', n('div.titreVolet', n('h2', 'Plus'), btn('Fermer', () => { volet = false; render(); })));
    if (portrait) feuille.append(portrait);
    const infos = choisi.querySelector('.infosAgent');
    if (infos) feuille.append(infos);
    if (dons.length) {
      const d = n('div.actions', dons);
      d.addEventListener('click', () => (volet = false), true); // avant que le bouton ne redessine l'écran
      feuille.append(n('h2', 'Donner à un voisin'), d);
    }
    if (adverse) {
      adverse.addEventListener('click', () => (volet = false), true);
      feuille.append(adverse);
    }
    feuille.append(plus);
    if (jeu) {
      rendre.className = '';
      if (!M && terminer?.disabled && aMoi()) feuille.append(n('p.note', 'Le tour passe tout seul après 2 actions. Tu ne peux pas le finir avant tant qu’un agent peut bouger.'));
      feuille.append(n('div.cloture', rendre));
    }
    const fond = n('div.voile');
    fond.onclick = () => { volet = false; render(); };
    fond.hidden = feuille.hidden = !volet;
    if (enSalles) {
      // le plateau prend toute la largeur : portraits serrés, deux rangées de commandes, le plan à leur place au calme
      plateau.classList.add('salles');
      if (enCalme() && !finie) {
        const aptitudes = [...tuiles.querySelectorAll('.aptitude')];
        if (aptitudes.length) {
          const d = n('div.actions', aptitudes);
          d.addEventListener('click', () => (volet = false), true);
          feuille.querySelector('.titreVolet').after(d);
        }
        boutons.append(btn('Plus', () => { volet = true; render(); }));
        zone.querySelector('.geste').after(boutons);
        cote.replaceChildren(mienne, zone, planSalles(), fond, feuille);
      } else {
        tuiles.style.setProperty('--n', Math.max(5, Math.ceil(tuiles.children.length / 2)));
        cote.replaceChildren(mienne, zone, tuiles, fond, feuille);
      }
    } else cote.replaceChildren(mienne, zone, tuiles, fond, feuille);
    if (conseil && !volet) cote.append(conseil);
    filmer(plateau, { u, t, jeu, pense, finie });
  }

  const M_groupes = () => !!mission()?.groupes && !enCalme();
  // Vue rapprochée : ce que la caméra doit montrer (voir camera.js)
  function filmer(plateau, { u, t, jeu, pense, finie }) {
    const mien = !jeu || aMoi(), a = alive(u) ? u : null;
    let points = null;
    if (jeu && mien && a) {
      if (TIRS.includes(mode)) points = cibles(a, mode);
      else if (mode === 'aptitude') points = Rpg.cibles(a, item);
      else if (mode === 'watch' && previewWatch !== null) points = watchCells(a, previewWatch).map(c => c.split(',').map(Number)).map(([x, y]) => ({ x, y }));
      points = points?.length ? [a, ...points] : null;
    }
    // très grande carte : tous ceux qui se battent
    const combat = jeu && M_groupes() ? s.units.filter(v => alive(v) && !v.dort) : null;
    Camera.poser(plateau, { u: jeu && !mien ? null : a, t, jeu, mien, points, combat, finie });
  }

  // ---------- glisser le doigt ----------
  // Une glissade = une case, comme dans 2048, depuis n'importe où sur l'écran. L'action part quand on lève le doigt :
  // on voit d'abord la case visée, et revenir au point de départ annule.
  const SEUIL = 24;
  let doigt = null, avaler = 0, finMarche = 0;
  function intention(dx, dy) {
    const u = current();
    if (!aMoi() || !alive(u) || u.t !== s.turn) return null;
    const angle = Math.atan2(dx, -dy), huit = (Math.round(angle / (Math.PI / 4)) + 8) % 8, quatre = ((Math.round(angle / (Math.PI / 2)) + 4) % 4) * 2;
    if (mode === 'watch') return canWatch(u) ? { texte: 'Vers ' + VERS[huit], cases: watchCells(u, huit), faire: () => { previewWatch = huit; render(); } } : null;
    if (mode === 'shield') return { texte: 'Protéger vers ' + VERS[quatre], cases: [...protectedCells(u, quatre)], faire: () => { shieldPreview = quatre; render(); } };
    if (TIRS.includes(mode) || mode === 'aptitude') {
      const ecart = e => Math.abs(Math.atan2(Math.sin(angle - Math.atan2(e.x - u.x, u.y - e.y)), Math.cos(angle - Math.atan2(e.x - u.x, u.y - e.y))));
      const c = (mode === 'aptitude' ? Rpg.cibles(u, item).map(p => at(p.x, p.y) || p) : cibles(u, mode)).sort((a, b) => ecart(a) - ecart(b) || dist(u, a) - dist(u, b));
      if (c.length) return ecart(c[0]) < Math.PI / 6 ? { texte: `${mode === 'aptitude' ? 'Viser' : 'Tirer sur'} ${c[0].id ? court(c[0]) : 'cette case'}`, cases: [key(c[0].x, c[0].y)], faire: () => viser(c[0], mode) } : { texte: 'Personne par là.' };
      if (mode === 'aptitude') return null;
    } else if (mode !== 'move') return null;
    const p = { x: u.x + dirs[quatre][0], y: u.y + dirs[quatre][1] };
    if (!canStartWalk(u)) return { texte: `${nomDe(u)} ne peut plus bouger.` };
    // un seul pas : derrière un mur, la case est parfois accessible en faisant le tour, mais pas d'une glissade
    if (walkPaths(u).get(key(p.x, p.y))?.length !== 1) return { texte: 'Passage bloqué.' };
    const danger = s.units.some(v => v.t !== u.t && alive(v) && v.watch !== null && watchCells(v, v.watch).includes(key(p.x, p.y)));
    return {
      texte: danger ? 'Attention, case surveillée !' : `${nomDe(u)} avance vers ${VERS[quatre]}`, cases: [key(p.x, p.y)], pas: true, suite: s.walk?.id === u.id,
      faire: () => { if (mode !== 'move') setMode('move', ''); actionCell(p.x, p.y); }
    };
  }
  function montrer(i) {
    document.querySelectorAll('.cell.vise').forEach(c => c.classList.remove('vise'));
    for (const k of i?.cases || []) document.querySelector(`.board .cell[data-pos="${k}"]`)?.classList.add('vise');
    const g = document.querySelector('#app .geste b');
    if (!g) return;
    if (i) { doigt.avant ??= g.textContent; g.textContent = i.texte; }
    else if (doigt?.avant !== undefined) { g.textContent = doigt.avant; doigt.avant = undefined; }
  }
  const occupe = () => moving || !!net?.busy;
  async function lever(dx, dy) {
    const attendre = occupe(), id = selected;
    for (let i = 0; occupe() && i < 40; i++) await wait(25);
    if (occupe() || selected !== id) return;
    const i = intention(dx, dy);
    // une glissade faite pendant l'animation continue le déplacement, elle ne dépense jamais une nouvelle action
    if (attendre && !i?.suite) return;
    if (i?.pas) {
      // après la dernière case, une glissade de trop ne doit pas entamer l'action suivante
      if (!i.suite && performance.now() < finMarche) {
        const g = document.querySelector('#app .geste b');
        if (g) g.textContent = 'Fin du déplacement. Glisse encore pour repartir.';
        return;
      }
      if (movementLeft(current()) === 1) finMarche = performance.now() + 700;
    }
    i?.faire?.();
  }
  const glisse = () => (doigt || mobile.matches) && !volet && document.body.matches('.duel.gameScreen') && !document.querySelector('dialog[open]');
  function ecouterDoigt() {
    addEventListener('pointerdown', e => {
      avaler = 0; // un nouveau toucher est toujours voulu
      if (doigt) return void (montrer(null), (doigt = null)); // deuxième doigt : on annule
      if (e.pointerType === 'mouse' || !document.body.matches('.duel.gameScreen') || !aMoi() || volet || document.querySelector('dialog[open]')) return;
      if (!(e.target instanceof Element) || Camera.mienne(e) || !e.target.closest(mobile.matches ? '#app' : '.boardShell')) return;
      doigt = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', e => {
      if (e.pointerId !== doigt?.id) return;
      const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
      doigt.loin = Math.hypot(dx, dy) > SEUIL;
      doigt.bouge ||= doigt.loin;
      if (doigt.bouge && !occupe()) montrer(doigt.loin ? intention(dx, dy) : null);
    });
    // sans ça, le navigateur croit à un défilement et avale l'appui qui suit de près une glissade
    addEventListener('touchmove', e => { if (e.cancelable && glisse()) e.preventDefault(); }, { passive: false });
    const fin = e => {
      if (e.pointerId !== doigt?.id) return;
      const d = doigt, dx = e.clientX - d.x, dy = e.clientY - d.y;
      montrer(null);
      doigt = null;
      if (!d.bouge) return;
      avaler = performance.now() + 350; // le navigateur envoie parfois un clic après la glissade
      if (e.type === 'pointerup' && Math.hypot(dx, dy) > SEUIL) lever(dx, dy);
    };
    addEventListener('pointerup', fin);
    addEventListener('pointercancel', fin);
    addEventListener('click', e => {
      if (e.isTrusted && performance.now() < avaler) { e.stopPropagation(); e.preventDefault(); }
      avaler = 0;
    }, true);
    mobile.addEventListener('change', () => document.body.classList.contains('duel') && s && ['play', 'pose', 'deploy'].includes(s.stage) && !moving && render());
  }

  // Au début d'un tour, l'agent joué en dernier est déjà choisi : on peut glisser tout de suite.
  const dernier = {};
  function choisirAgent() {
    if (moving || !aMoi()) return;
    const t = s.turn, u = unit(selected);
    if (alive(u) && u.t === t) return void (dernier[t] = u.id);
    const v = [unit(s.walk?.id), unit(dernier[t]), ...live(t)].find(x => alive(x) && x.t === t && !x.epuise);
    if (v) { selected = v.id; mode = 'move'; previewWatch = shieldPreview = null; }
  }

  // ---------- couleur de l'écran ----------
  let campAvant = null, ecranAvant = '', etapeAvant = '';
  function peindre(camp) {
    const fond = FOND[camp] || FOND.neutre;
    if (campAvant && campAvant !== camp && FOND[campAvant] && camp && !calme.matches) {
      const v = n('div.balayage');
      v.style.background = FOND[campAvant];
      document.body.append(v);
      v.animate([{ clipPath: 'polygon(0 0,125% 0,100% 100%,0 100%)' }, { clipPath: 'polygon(0 0,0 0,-25% 100%,0 100%)' }], { duration: 380, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = () => v.remove();
    }
    campAvant = camp;
    document.body.dataset.camp = camp || '';
    document.querySelector('meta[name=theme-color]').content = fond;
  }

  // sur téléphone, le plateau entier donnerait des cases trop petites pour le doigt : la caméra se rapproche
  const petitesCases = plateau => {
    if (Math.max(largeurCarte(), hauteurCarte()) > 24) return true; // sans mesurer : chaque mesure coûte cher avec mille cases
    const v = plateau.querySelector('.boardPane') || plateau.firstElementChild;
    return Math.min((v.clientWidth || innerWidth) / largeurCarte(), (v.clientHeight || innerHeight) / hauteurCarte()) < 34;
  };
  // les noms et les petites étiquettes du plateau dépendent de la taille réelle des cases, connue seulement ici
  function ajusterPions(app) {
    const taille = Camera.active() ? Camera.lire().k : app.querySelector('.board .cell')?.clientWidth || 40;
    app.querySelector('.board')?.classList.toggle('petitPlateau', taille < 28);
    if (taille < 46) for (const x of app.querySelectorAll('.nomPion')) x.remove();
  }
  function brancher() {
    document.body.append($('notesJB'));
    ecouterDoigt();
    $('rules').onclick = regles;
    const dessiner = render, ouvrirMenu = menu;
    render = function () {
      if (aiSimulating) return dessiner.apply(this, arguments);
      const app = $('app'), duel = !!s, haut = app.querySelector('.commande')?.scrollTop || 0;
      document.body.classList.toggle('duel', duel);
      document.body.classList.toggle('duelMission', !!mission());
      document.body.classList.toggle('mobile', duel && mobile.matches);
      if (duel) choisirAgent();
      Camera.figer();
      if (s && s.stage !== etapeAvant) { volet = false; etapeAvant = s.stage; }
      const r = dessiner.apply(this, arguments);
      if (!duel || !s || s.stage === 'menu' || !app.firstChild) return r;
      if (mission()) peindre(s.stage === 'play' ? s.turn : s.stage === 'missionEnd' && !s.mission.resultat?.victoire ? s.mission.ia : s.mission.camp);
      else peindre(net && !net.joined ? net.team : s.stage === 'play' ? s.turn : ['roundEnd', 'matchEnd'].includes(s.stage) ? s.roundWinner : net && s.stage !== 'pose' ? net.team : s.shopTeam);
      combat(app);
      const triche = app.querySelector('.tricheBox:not(.tiroir)');
      if (triche) {
        triche.classList.add('tiroir');
        triche.querySelector('summary').textContent = 'Triche, pour tester à deux';
        app.querySelector('.shop')?.append(triche);
      }
      if (!app.querySelector('.barre')) barre(app);
      if (mission()) ajusterPions(app);
      const salon = app.querySelector(':scope > .netBanner');
      if (salon) {
        salon.querySelector('strong').textContent = `Salon ${net.code}`;
        if (!salon.querySelector('.netError')) app.append(salon);
      }
      const ecran = s.stage + (s.stage === 'play' ? '' : s.shopTeam);
      if (ecran !== ecranAvant) scrollTo(0, 0);
      ecranAvant = ecran;
      const cote = app.querySelector('.commande');
      if (cote && haut) cote.scrollTop = haut;
      return r;
    };
    menu = function () {
      document.body.classList.add('duel');
      const r = ouvrirMenu.apply(this, arguments);
      peindre(null);
      ecranAvant = '';
      menuDuel($('app'));
      return r;
    };
  }
  return { casePose, viserPose, brancher, boutique, relais, attente, fin, comptes, regles, demander, informer, saisir };
})();
