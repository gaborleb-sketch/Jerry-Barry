// Écran d'accueil : introduction Jerry contre Barry, puis menu principal (Guerre secrète, Escarmouche, Paramètres).
const accueil = (() => {
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  // éclair central : points [x %, y %], de haut en bas. Sert à la coupe des deux camps et au tracé lumineux.
  const ZIGZAG = [[57, 0], [47, 19], [54.5, 23], [44.5, 46], [54, 50], [45, 74], [52, 78], [42, 100]];
  const trace = (dx = 0) => ZIGZAG.map(([x, y]) => `${(x + dx).toFixed(1)} ${y}`);
  const coupe = `polygon(0 0,${ZIGZAG.map(([x, y]) => `${x}% ${y}%`).join(',')},0 100%)`;
  const BRANCHES = ['M47 19L39 27L42 29L34 38', 'M54 50L63 57L60 60L70 69', 'M44.5 46L36 52L39 55L30 60', 'M52 78L61 83L58 86L66 93'];
  let acteurs = [],
    depart = 0,
    image = 0,
    theatre = null; // la scène en relief (relief/scenes/accueil.js), ou null quand le jeu est à plat

  function eclair() {
    const ns = 'http://www.w3.org/2000/svg',
      svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'eclair');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const epais = ZIGZAG.map((_, i) => (i === 0 || i === ZIGZAG.length - 1 ? 0.15 : 0.75)),
      coeur = [...ZIGZAG.map(([x, y], i) => `${x - epais[i]},${y}`), ...ZIGZAG.map(([x, y], i) => `${x + epais[i]},${y}`).reverse()].join(' ');
    svg.innerHTML =
      `<path class="trait" pathLength="1" vector-effect="non-scaling-stroke" d="M${trace().join('L')}"/>` +
      `<polygon class="coeur" points="${coeur}"/>` +
      BRANCHES.map((d, i) => `<path class="branche b${i}" vector-effect="non-scaling-stroke" d="${d}"/>`).join('');
    return svg;
  }
  // personnages : le même dessin que sur le plateau, en grand
  function acteur(t, w, classe, options = {}) {
    const svg = figurine(t, { w, ...options });
    svg.classList.add('acteur', ...classe.split(' '));
    acteurs.push({ svg, heros: classe.includes('heros'), decalage: acteurs.length * 370 });
    return svg;
  }
  function animer(maintenant) {
    if (!acteurs.length || !acteurs[0].svg.isConnected) {
      image = 0;
      return;
    }
    const t = maintenant - depart;
    for (const a of acteurs) {
      const arrivee = a.heros ? 780 : 1150;
      let pose = 'idle',
        p = ((t + a.decalage) % 2400) / 2400;
      if (t < arrivee) [pose, p] = ['run', (t % 420) / 420];
      else if (a.heros) {
        // les deux chefs se tirent dessus au choc, puis de temps en temps
        const u = (t - 950) % 5200;
        if (u >= 0 && u < 640) [pose, p] = ['shoot', u / 640];
      }
      Stick.pose(a.svg, pose, p);
    }
    image = requestAnimationFrame(animer);
  }
  function scene(classe) {
    cancelAnimationFrame(image);
    acteurs = [];
    const camp = (t, armes, heros) =>
      h(
        'div.champ.champ' + t,
        h('div.rayons'),
        h('div.troupes', ...armes.map((w, i) => acteur(t, w, 'soldat s' + i, { armor: i % 2 }))),
        acteur(t, heros, 'heros', { armor: 2 })
      );
    const relief = Reliefs.actif(),
      vide = t => h('div.champ.champ' + t, h('div.rayons')),
      gauche = relief ? vide('J') : camp('J', ['Pistolet', 'AWP', 'Pompe'], 'Assaut'),
      droite = relief ? vide('B') : camp('B', ['Double', 'Roquettes', 'Pistolet'], 'Pompe');
    theatre = relief ? Reliefs.scene('accueil', { ouvre: classe === 'ouvre' }) : null;
    gauche.style.clipPath = coupe;
    const etincelles = h('div.etincelles', ...Array.from({ length: 14 }, (_, i) => {
      const e = h('i'),
        [x, y] = ZIGZAG[(i * 3) % ZIGZAG.length];
      e.style.cssText = `left:${x}%;top:${y}%;--x:${(i % 2 ? 1 : -1) * (40 + ((i * 37) % 120))}px;--y:${((i * 53) % 160) - 60}px;animation-delay:${900 + i * 35}ms`;
      return e;
    }));
    const tableau = h('div.tableau', droite, gauche, eclair(), theatre, etincelles, h('div.flash'), h('h1.titre', h('span', 'Jerry'), h('small', 'contre'), h('span', 'Barry')));
    tableau.querySelectorAll('.champ,.etincelles,.flash').forEach(e => e.setAttribute('aria-hidden', 'true'));
    Ecran.montrer('accueil ' + classe + (relief ? ' enScene' : ''), tableau);
    if (relief) {
      theatre.prete.then(() => cadrerTheatre(true));
      // toucher un personnage le fait réagir
      tableau.addEventListener('pointerdown', e => { if (!e.target.closest('button')) theatre.scene?.toucher(e.clientX / innerWidth); });
      return tableau;
    }
    depart = performance.now() - (classe === 'ouvre' && !calme.matches ? 0 : 5000);
    if (calme.matches) for (const a of acteurs) Stick.pose(a.svg, 'idle', 0);
    else image = requestAnimationFrame(animer);
    return tableau;
  }

  // La scène se glisse entre le titre et ce qui se touche : taille et place des personnages viennent de la page.
  function cadrerTheatre(net) {
    const s = theatre?.scene, tableau = theatre?.parentElement;
    if (!s || !tableau?.isConnected) return;
    const place = q => { const e = tableau.querySelector(q); return e && { x: e.offsetLeft, y: e.offsetTop, l: e.offsetWidth, h: e.offsetHeight }; },
      L = tableau.clientWidth, H = tableau.clientHeight, titre = place('.titre'), menu = place('.entrees'), bouton = place('.commencer'), haut = titre.y + titre.h;
    let sol, ppu, ecart, serre = L / H < 0.9;
    if (menu && !serre) { // trois cartes au milieu, un chef de chaque côté
      const libre = Math.max(110, (L - menu.l) / 2);
      sol = Math.min(H * 0.86, menu.y + menu.h - 4);
      ppu = Math.min((sol - haut) / 1.62, libre / 0.86);
      ecart = (L / 2 - libre * 0.47) / ppu;
    } else {
      const bas = menu ? menu.y : bouton.y;
      ppu = Math.min((bas - haut) / 2.1, L / 2.75, H * 0.36);
      sol = bas - ppu * (menu ? 0.36 : 0.52);
      ecart = Math.min(1.55, Math.max(0.74, L / ppu * 0.27));
    }
    s.viser({ ppu, x: 0.5, y: sol / H }, net);
    s.placer({ ecart, serre });
  }
  addEventListener('resize', () => cadrerTheatre(true));

  // ---------- introduction ----------
  function intro() {
    const tableau = scene('ouvre');
    const entrer = btn('Toucher pour commencer', () => {
      Ecran.racine.classList.remove('ouvre');
      menuPrincipal();
    }, false, 'commencer');
    tableau.append(entrer);
    entrer.focus({ preventScroll: true });
  }

  // ---------- menu principal ----------
  const dessin = {
    secrete: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="43"/><circle cx="60" cy="60" r="27"/><path d="M60 4v26M60 90v26M4 60h26M90 60h26"/><path class="plein" d="M60 41a10 10 0 0 1 10 10c0 4-2 7-4 9 9 3 14 9 15 19H39c1-10 6-16 15-19-2-2-4-5-4-9a10 10 0 0 1 10-10Z"/></svg>`,
    escarmouche: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M8 34h44M8 86h44M30 12v96M68 34h44M68 86h44M90 12v96"/><path class="plein" d="M66 6L42 60h15L50 114L80 50H63Z"/></svg>`,
    parametres: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M14 32h92M14 60h92M14 88h92"/><circle class="plein" cx="42" cy="32" r="11"/><circle class="plein" cx="80" cy="60" r="11"/><circle class="plein" cx="54" cy="88" r="11"/></svg>`
  };
  function menuPrincipal() {
    Ecran.racine.classList.add('choix');
    Ecran.racine.querySelector('.commencer')?.remove();
    const tableau = Ecran.racine.querySelector('.tableau');
    const entree = (cle, titre, texte, f) => {
      const b = btn('', () => {
        Ecran.racine.classList.add('part');
        setTimeout(f, calme.matches ? 0 : 260);
      }, false, 'entree ' + cle);
      b.innerHTML = dessin[cle];
      b.append(h('span', h('b', titre), h('small', texte)));
      return b;
    };
    const nav = h(
      'nav.entrees',
      entree('secrete', 'Guerre secrète', 'Campagne solo. Recrute, équipe et envoie tes agents.', () => QG.menu()),
      entree('escarmouche', 'Escarmouche', 'Contre Barry, à deux sur la tablette ou en ligne.', escarmouche),
      entree('parametres', 'Paramètres', 'Introduction, vitesse, règles, mises à jour.', parametres)
    );
    nav.setAttribute('aria-label', 'Menu principal');
    tableau.append(nav);
    cadrerTheatre();
  }
  function choix() {
    scene('pret');
    menuPrincipal();
  }
  function escarmouche() {
    Ecran.cacher();
    menu();
    scrollTo(0, 0);
  }

  // ---------- paramètres ----------
  function parametres() {
    const segments = (valeurs, actuel, f) =>
      h('div.segments', ...valeurs.map(([k, nom]) => {
        const b = btn(nom, () => { f(k); parametres(); });
        b.setAttribute('aria-pressed', k === actuel);
        return b;
      }));
    Ecran.montrer(
      'qg reglages',
      QG.entete('Paramètres', '', btn('Retour', choix, false, 'discret')),
      h(
        'main.liste',
        h('section', h('h2', 'Introduction animée'), segments([[true, 'Au lancement'], [false, 'Passer directement au menu']], Reglages.lire('intro'), k => Reglages.ecrire('intro', k))),
        h('section', h('h2', 'Vitesse des ennemis en campagne'), segments([['lente', 'Lente'], ['normale', 'Normale'], ['rapide', 'Rapide']], Reglages.lire('vitesse'), k => Reglages.ecrire('vitesse', k)), h('p.note', 'Temps laissé entre deux actions ennemies. Le rythme des escarmouches se choisit dans leur menu.')),
        h('section', h('h2', 'Sons de la base'), segments([[0, 'Coupés'], [0.4, 'Doux'], [1, 'Forts']], Reglages.lire('volume'), k => { Reglages.ecrire('volume', k); Sons.jouer('niveau'); })),
        h('section', h('h2', 'Le jeu'), h('div.segments', btn('Règles du combat', () => $('rules').onclick()), btn('Nouveautés', () => $('notesJB').showModal()))),
        h('section', h('h2', 'Mises à jour'), versionBloc())
      )
    );
  }
  function demarrer() {
    const q = new URLSearchParams(location.search);
    // liens directs (salon en ligne, démonstrations, atelier) : on n'affiche rien par-dessus
    if (net || ['room', 'boutique', 'fiche', 'studio', 'rpg', 'chien'].some(k => q.has(k))) return;
    Reglages.lire('intro') ? intro() : choix();
  }
  return { demarrer, choix };
})();
