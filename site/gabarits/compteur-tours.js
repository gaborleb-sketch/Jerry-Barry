/* ===== Mode « Compteur de tours » : choix dans le menu et affichage du compteur =====
   La règle elle-même (baisse du compteur, remise à zéro à la pose, fin de manche) est dans regles/regles.js. */
(function () {
  const CLE = 'jb-mode-partie';
  let choix = { mode: 'chrono', rythme: 'lent', realiste: false, taille: 15, avant: TOURS_DEFAUT.avant, apres: TOURS_DEFAUT.apres };
  try { choix = { ...choix, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch (e) {}
  if (!RYTHMES[choix.rythme]) choix.rythme = 'lent';
  choix.realiste = choix.realiste === true;
  choix.drapeau = choix.drapeau === true;
  choix.armure = choix.armure === true;
  if (choix.taille !== 17) choix.taille = 15;
  // cartes d'essai (25 décembre) : `plan` = le dessin, `petite` = sa taille ; ensemble, ils donnent la clé de CARTES
  if (!['terrain1', 'place', 'carrefour', 'voies', 'perso'].includes(choix.plan)) choix.plan = 'hangar';
  if (choix.petite !== 10) choix.petite = 12;
  // la Place a un nombre impair de cases, pour que la mallette soit pile au centre
  const taillePetite = () => choix.petite + (choix.plan === 'place' ? 1 : 0);
  const appliquer = () => {
    // terrain dessiné par le joueur : `perso` = son numéro dans Terrains (public/terrain.js)
    if (choix.plan === 'perso' && !Terrains.trouver(choix.perso)) choix.perso = Terrains.liste().at(-1)?.id;
    if (choix.plan === 'perso' && !choix.perso) choix.plan = 'hangar';
    choix.carte = choix.plan === 'hangar' ? undefined : choix.plan === 'perso' ? Terrains.texte(choix.perso) : choix.plan === 'terrain1' ? 'terrain1' : choix.plan + taillePetite();
    optionsPartie = modePartie(choix) || { mode: 'chrono' };
    try { localStorage.setItem(CLE, JSON.stringify({ ...choix, carte: undefined })); } catch (e) {}
  };
  appliquer();
  Terrains.quandChoisi(id => { choix.plan = 'perso'; choix.perso = id; appliquer(); });
  // un terrain pas encore jouable ne lance pas une partie sur une autre carte : on ouvre l'éditeur
  document.addEventListener('click', e => {
    if (choix.plan !== 'perso' || choix.carte || !e.target.closest?.('.lancement button')) return;
    e.preventDefault();
    e.stopPropagation();
    Terrains.ouvrir(choix.perso);
  }, true);

  const style = document.createElement('style');
  style.textContent = `
.toursCompteur{--c:#4fc46a;border:2px solid var(--c);border-radius:10px;padding:7px 9px 8px;margin:4px 0 6px;background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.05));text-align:center;font-variant-numeric:tabular-nums}
.toursCompteur.jaune{--c:#e6c84a}.toursCompteur.orange{--c:#f08a2c}.toursCompteur.rouge{--c:#ec4b45}
.toursCompteur .tcTitre{font-size:11px;font-weight:800;letter-spacing:.1em;color:var(--c)}
.toursCompteur .tcNombre{font-size:34px;line-height:1.05;font-weight:900;color:var(--c);text-shadow:0 0 12px color-mix(in srgb,var(--c) 45%,transparent)}
.toursCompteur .tcUnite{font-size:11px;font-weight:700;letter-spacing:.08em;color:#d7e2e8}
.toursCompteur .tcBarre{height:5px;border-radius:3px;background:rgba(255,255,255,.12);margin:6px 0 5px;overflow:hidden}.toursCompteur .tcBarre b{display:block;height:100%;background:var(--c);transition:width .4s}
.toursCompteur .tcPression{font-size:11px;line-height:1.35;color:#c8d4da}.toursCompteur .tcPression b.att{color:#f39a4a}.toursCompteur .tcPression b.def{color:#5fb0f0}
.toursCompteur.pulse{animation:tcPulse 1.1s ease-in-out infinite}
@keyframes tcPulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--c) 0%,transparent)}50%{box-shadow:0 0 14px 3px color-mix(in srgb,var(--c) 70%,transparent);transform:scale(1.025)}}
.toursCompteur.pose{animation:tcPose 1.3s ease-out}
@keyframes tcPose{0%{transform:scale(.85);filter:brightness(2.2);background:rgba(236,75,69,.55)}35%{transform:scale(1.07)}100%{transform:scale(1);filter:none}}
.tcTour{display:block;font-size:11px;margin-top:2px;color:#9fb0b9}.tcTour.compte{color:#fff;font-weight:700}`;
  document.head.append(style);

  // ----- menu : Chronomètre / Compteur de tours + paramètres avancés -----
  function blocMode() {
    const box = el('div', '', 'modeChoix');
    const texte = el('p'), tir = el('p'), details = el('details');
    const minutes = sec => (sec / 60) + ' min';
    const groupes = [];
    // un réglage : une question, quelques réponses
    const reglage = (titre, valeurs, actuel, choisir, test) => {
      const sec = el('section'), h = el('h2', titre), g = el('div', '', 'segs');
      if (test) h.append(el('small', 'en test'));
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', titre);
      for (const [cle, nom, detail] of valeurs) {
        const b = btn('', () => { choisir(cle); appliquer(); maj(); });
        b.append(el('b', nom), el('small'));
        groupes.push(() => { b.setAttribute('aria-pressed', String(actuel() === cle)); b.lastChild.textContent = detail(cle); });
        g.append(b);
      }
      sec.append(h, g);
      return sec;
    };
    const maj = () => {
      for (const f of groupes) f();
      const c = minutes(RYTHMES[choix.rythme].chrono);
      texte.textContent = choix.mode === 'tours'
        ? `L’attaque a ${choix.avant} tours pour poser la bombe, puis la défense ${choix.apres} tours pour la désamorcer. Prends le temps de réfléchir, il ne compte pas.`
        : `L’attaque a ${c} pour poser la bombe, puis la défense ${c} pour la désamorcer. Le chrono s’arrête pendant les tours de l’autre camp.`;
      tir.textContent = choix.realiste
        ? 'Les armes à feu, le lance-flammes et le lasso visent toute case à portée, si rien ne gêne.'
        : 'On vise en ligne droite et en diagonale.';
      details.hidden = choix.mode !== 'tours';
      for (const i of details.querySelectorAll('input')) i.value = choix[i.name];
    };
    details.append(el('summary', 'Régler le nombre de tours'));
    for (const [k, t] of [['avant', 'Tours de l’attaque pour poser'], ['apres', 'Tours de la défense pour désamorcer']]) {
      const l = el('label'), i = el('input');
      Object.assign(i, { type: 'number', min: 1, max: 99, name: k, value: choix[k] });
      i.onchange = () => { const v = modePartie({ mode: 'tours', rythme: choix.rythme, [k]: i.value }); choix[k] = v[k]; appliquer(); maj(); };
      l.append(el('span', t), i);
      details.append(l);
    }
    const limite = reglage('Limite de temps', [['chrono', 'Chronomètre', () => ''], ['tours', 'Compteur de tours', () => '']], () => choix.mode, k => { choix.mode = k; });
    const rythme = reglage('Rythme', [['rapide', 'Rapide'], ['moyen', 'Moyen'], ['lent', 'Lent']].map(x => [...x, r => (choix.mode === 'tours' ? RYTHMES[r].tours + ' tours' : minutes(RYTHMES[r].chrono))]),
      () => choix.rythme, r => { choix.rythme = r; choix.avant = choix.apres = RYTHMES[r].tours; }, true);
    const visee = reglage('Tir', [['classique', 'Classique', () => '8 directions'], ['realiste', 'Réaliste', () => 'à 360°']], () => (choix.realiste ? 'realiste' : 'classique'), k => { choix.realiste = k === 'realiste'; }, true);
    // drapeaux et armure du milieu : seul Barry difficile sait y jouer, on le choisit donc à l'écran
    const auDifficile = () => { if (choix.drapeau || choix.armure) [...document.querySelectorAll('.precision button')].find(b => b.textContent === 'Difficile')?.click(); };
    const redessiner = () => { appliquer(); document.querySelector('.menuMap')?.replaceWith(choix.plan === 'perso' ? previewMap(carteJoueur(Terrains.trouver(choix.perso).plan)) : previewMap()); const nom = document.querySelector('.prepa figcaption b'); if (nom) { nom.textContent = legendeCarte()[0]; nom.parentNode.lastChild.data = legendeCarte()[1]; } tailles(); };
    const carte = reglage('Carte', [['hangar', 'Hangar', () => 'd’origine'], ['terrain1', 'Terrain 1', () => 'avec drapeaux'], ['place', 'Place', () => 'ouverte'], ['carrefour', 'Carrefour', () => 'essai'], ['voies', 'Trois Voies', () => 'essai'], ['perso', 'Mes terrains', () => 'éditeur']], () => choix.plan, p => { if (p === 'perso' && !Terrains.liste().length) return Terrains.nouveau(); choix.plan = p; if (p === 'terrain1') choix.drapeau = choix.armure = true; redessiner(); auDifficile(); });
    const grande = reglage('Taille', [[15, '15 × 15', () => 'cases plus grandes'], [17, '17 × 17', () => 'taille d’origine']], () => choix.taille, t => { choix.taille = t; redessiner(); });
    const petite = reglage('Taille', [[12, '', () => 'plus de place'], [10, '', () => 'cases plus grandes']], () => choix.petite, t => { choix.petite = t; redessiner(); });
    // les terrains du joueur : en choisir un, le modifier, en commencer un autre
    const miens = el('section', '', 'mesTerrains');
    const lister = () => {
      const l = el('div', '', 'segs'), pb = choix.plan === 'perso' && !choix.carte;
      for (const t of Terrains.liste()) {
        const b = btn(t.plan.nom, () => { choix.perso = t.id; redessiner(); });
        b.setAttribute('aria-pressed', String(t.id === choix.perso));
        l.append(b);
      }
      const actions = el('div', '', 'actionsTerrain');
      actions.append(btn('Modifier', () => Terrains.ouvrir(choix.perso)), btn('Nouveau terrain', () => Terrains.nouveau()));
      miens.replaceChildren(l, actions, el('p', pb ? 'Ce terrain n’est pas encore jouable. Touche Modifier pour voir ce qui manque.' : ''));
    };
    const tailles = () => {
      grande.style.display = choix.plan === 'hangar' ? '' : 'none';
      petite.style.display = ['place', 'carrefour', 'voies'].includes(choix.plan) ? '' : 'none';
      petite.querySelectorAll('b').forEach((b, i) => { const t = (i ? 10 : 12) + (choix.plan === 'place' ? 1 : 0); b.textContent = `${t} × ${t}`; });
      miens.style.display = choix.plan === 'perso' ? '' : 'none';
      lister();
    };
    tailles();
    // drapeaux et armure du milieu (25 décembre, en test)
    const surMenu = k => v => { choix[k] = v === 'oui'; redessiner(); auDifficile(); };
    const drapeaux = reglage('Drapeaux', [['non', 'Sans', () => 'bombe seulement'], ['oui', 'Avec', () => 'bombe ou drapeau']], () => (choix.drapeau ? 'oui' : 'non'), surMenu('drapeau'), true);
    const milieu = reglage('Au milieu', [['non', 'Mallette', () => '500 €, une fois'], ['oui', 'Armure', () => 'revient tous les 3 tours']], () => (choix.armure ? 'oui' : 'non'), surMenu('armure'), true);
    const noteTest = el('p');
    milieu.append(noteTest);
    groupes.push(() => {
      noteTest.textContent = [choix.drapeau && 'Vole le drapeau adverse et ramène-le dans un de tes départs : tu gagnes la manche.', (choix.drapeau || choix.armure) && 'Contre Barry, ce test se joue toujours en Difficile.'].filter(Boolean).join(' ');
    });
    rythme.append(texte, details);
    visee.append(tir);
    box.append(carte, miens, grande, petite, drapeaux, milieu, limite, rythme, visee);
    maj();
    return box;
  }
  const menuAvant = menu;
  menu = function () {
    menuAvant.apply(this, arguments);
    const cover = document.querySelector('.cover');
    if (!cover || cover.querySelector('.modeChoix')) return;
    const jouer = [...cover.querySelectorAll('button')].find(b => /^Jouer contre/.test(b.textContent));
    const ancre = jouer?.previousElementSibling?.tagName === 'LABEL' ? jouer.previousElementSibling : jouer;
    if (ancre) cover.insertBefore(blocMode(), ancre); else cover.append(blocMode());
  };

  // ----- en jeu : le compteur remplace le chronomètre -----
  let derniere = '', poseDepuis = 0;
  function couleur(n, max) {
    const seuil = x => Math.round((max * x) / 40);
    return n <= seuil(5) ? 'rouge' : n <= seuil(10) ? 'orange' : n <= seuil(20) ? 'jaune' : 'vert';
  }
  function compteur() {
    const c = document.getElementById('clock');
    if (!c || !s || s.mode !== 'tours' || s.stage !== 'play') return;
    const apresPose = !!s.bomb, max = s.toursMax[apresPose ? 'apres' : 'avant'], n = s.tours, press = toursPression();
    const role = press === s.attack ? 'att' : 'def';
    const box = el('div', '', 'toursCompteur ' + couleur(n, max));
    if (n <= Math.round((max * 5) / 40)) box.classList.add('pulse');
    const phase = s.round + ':' + apresPose;
    if (apresPose && derniere && derniere !== phase && derniere.startsWith(s.round + ':')) poseDepuis = Date.now();
    derniere = phase;
    const ecoule = Date.now() - poseDepuis;
    if (apresPose && ecoule < 1300) { box.classList.add('pose'); box.style.animationDelay = -ecoule + 'ms'; } // l'animation continue malgré les rafraîchissements
    const barre = el('div', '', 'tcBarre'), b = el('b');
    b.style.width = Math.max(0, Math.min(100, (100 * n) / max)) + '%';
    barre.append(b);
    const pression = el('div', '', 'tcPression');
    pression.append(document.createTextNode('Sous pression : '), el('b', `${names[press]} (${role === 'att' ? 'attaque' : 'défense'})`, role),
      document.createTextNode(apresPose ? ' doit désamorcer' : ' doit poser la bombe'));
    box.append(el('div', apresPose ? 'EXPLOSION' : 'POSE DE LA BOMBE', 'tcTitre'), el('div', String(n), 'tcNombre'),
      el('div', n > 1 ? 'TOURS RESTANTS' : 'TOUR RESTANT', 'tcUnite'), barre, pression);
    box.id = 'clock';
    c.replaceWith(box);
    const t = document.getElementById('turnclock');
    if (t) {
      t.className = 'tcTour' + (s.turn === press ? ' compte' : '');
      t.textContent = s.turn === press ? `Ce tour de ${names[s.turn]} fait baisser le compteur à la fin` : `Le tour de ${names[s.turn]} ne fait pas baisser le compteur`;
    }
  }
  const renderAvant = render;
  render = function () {
    const r = renderAvant.apply(this, arguments);
    try { compteur(); } catch (e) { console.error(e); }
    return r;
  };
})();
