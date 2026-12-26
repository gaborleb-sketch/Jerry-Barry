// Vue du combat sur téléphone. Trois cas :
//   - carte ordinaire : le plateau entier, sans caméra (réglage de départ) ;
//   - très grande carte : des cases de taille habituelle. La vue suit l'équipe, puis se cale seule sur le combat ;
//   - réglage « Rapprochée » (menu, ou bouton Zoom) : de grandes cases, la vue suit l'agent choisi. Une mini-carte montre le reste.
// Affichage seulement : aucune règle ici. Appelée par duel.js (`poser` à chaque dessin) et par les animations de
// déplacement du gabarit (`suivre`).
//   Un doigt : jouer (duel.js). Deux doigts : déplacer la vue ou l'éloigner. Un doigt quand ce n'est pas à toi : regarder.
const Camera = (() => {
  const LISIBLE = 34, MAX = 80, MARGE = 3, calme = matchMedia('(prefers-reduced-motion: reduce)');
  const CLE = 'jb-vue';
  let pres = false; // réglage « Rapprochée », gardé sur l'appareil
  try { pres = localStorage.getItem(CLE) === 'pres'; } catch {}
  let toute = null, taille0 = ''; // toute la carte à l'écran : null = selon le réglage et la carte
  const grande = () => Math.max(largeurCarte(), hauteurCarte()) > 24;
  const ample = () => grande() && !pres; // vue large qui se cale seule
  function estToute() {
    if (s?.mission?.salles) return true; // une salle tient toujours entière à l'écran
    const t = `${largeurCarte()} ${hauteurCarte()}`;
    if (t !== taille0) { taille0 = t; toute = null; taille = 0; }
    return toute ?? (!pres && !grande());
  }
  let taille = 0; // taille de case choisie aux deux doigts ; 0 = automatique
  let x = 0, y = 0, k = 0; // centre de la vue (en cases) et taille d'une case (en pixels)
  let libre = false; // la vue a été déplacée à la main : on ne suit plus, jusqu'au prochain choix
  let choix = '', tour = '', e = null, geste = null, avaler = 0, tenir = 0, minuteur = 0, avant = null, zone = 0, aCentrer = true;
  const vus = new WeakSet(), doigts = new Map();
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- mesures ----------
  const largeur = () => largeurCarte() * k + 2 * e.b, hauteur = () => hauteurCarte() * k * biais() + 2 * e.b;
  const entiere = () => Math.min((e.l - 2 * e.b) / largeurCarte(), (e.h - 2 * e.b) / hauteurCarte() / biais());
  const confort = () => Math.min(MAX, taille || (ample() ? borne(e.l / 14.5, 26, 34) : borne(e.l / 8.2, 40, 60)));
  const caler = (c, dispo, total) => (total <= dispo ? (dispo - total) / 2 : borne(dispo / 2 - c, dispo - total, 0));
  // vue en relief : on regarde de biais, une case est moins haute que large (voir relief/jeu.js)
  const BIAIS = 0.8, biais = () => (window.Relief?.actif ? BIAIS : 1);
  const ecran = p => window.Relief?.actif ? { x: e.l / 2 + (p.x + 0.5 - x) * k, y: e.h / 2 + (p.y + 0.5 - y) * k * BIAIS } : ({ x: e.tx + e.b + (p.x - bord() + 0.5) * k, y: e.ty + e.b + (p.y - bord() + 0.5) * k });
  const visible = p => { const q = ecran(p); return q.x > 0 && q.y > 0 && q.x < e.l && q.y < e.h; };

  // ---------- placer la vue ----------
  function appliquer(glisser, vite = false) {
    e.tx = caler(e.b + (x - bord()) * k, e.l, largeur());
    e.ty = caler(e.b + (y - bord()) * k * biais(), e.h, hauteur());
    if (largeur() > e.l) x = bord() + (e.l / 2 - e.tx - e.b) / k;
    if (hauteur() > e.h) y = bord() + (e.h / 2 - e.ty - e.b) / k / biais();
    const depuis = glisser && !calme.matches ? avant || etat() : null;
    avant = null;
    for (const a of e.cadre.getAnimations()) a.cancel();
    if (geste) e.cadre.style.transform = `translate(${e.tx}px,${e.ty}px) scale(${k / e.k})`;
    else {
      e.k = k;
      e.cadre.style.width = largeur() + 'px';
      e.cadre.style.transform = `translate(${e.tx}px,${e.ty}px)`;
      if (depuis && (Math.abs(depuis.x - e.tx) > 1 || Math.abs(depuis.y - e.ty) > 1 || Math.abs(depuis.k - k) > 0.5))
        e.cadre.animate([{ transform: `translate(${depuis.x}px,${depuis.y}px) scale(${depuis.k / k})` }, { transform: `translate(${e.tx}px,${e.ty}px) scale(1)` }], { duration: vite ? 200 : 260, easing: vite ? 'cubic-bezier(0,0,.2,1)' : 'cubic-bezier(.3,.1,.3,1)' });
    }
    miniVue();
    alertes();
  }
  // où en est l'image à cet instant, même au milieu d'un glissement
  function etat() {
    if (!e?.cadre.isConnected || !e.k) return null;
    const m = new DOMMatrix(getComputedStyle(e.cadre).transform);
    return { x: m.e, y: m.f, k: m.a * e.k };
  }
  function centrer(p) { x = p.x + 0.5; y = p.y + 0.5; }
  // garder un point loin des bords, en bougeant le moins possible
  function garder(p) {
    const m = ample() ? 6 : MARGE, mx = Math.max(0, e.l / 2 / k - m), my = Math.max(0, e.h / 2 / k / biais() - m);
    x = borne(x, p.x + 0.5 - mx, p.x + 0.5 + mx);
    y = borne(y, p.y + 0.5 - my, p.y + 0.5 + my);
  }
  // montrer plusieurs points à la fois : on s'éloigne s'il le faut
  function cadrer(points, essai = false) {
    const xs = points.map(p => p.x), ys = points.map(p => p.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
    const n = Math.max(entiere(), Math.min(confort(), e.l / (b - a + 1.8), e.h / (d - c + 1.8) / biais()));
    if (essai) return n;
    k = n;
    x = (a + b + 1) / 2;
    y = (c + d + 1) / 2;
  }

  // Ce qu'il faut regarder maintenant.
  function regarder() {
    const { u, jeu, mien, points, combat } = e.c;
    const nouveaux = fx.filter(f => !vus.has(f) && f.kind !== 'move');
    nouveaux.forEach(f => vus.add(f));
    const t = `${s.round} ${s.stage} ${s.turn}`, c = `${t} ${u?.id}`;
    const memeTour = t === tour;
    if (!memeTour) { libre = false; tour = t; }
    if (mien && c !== choix) libre = false;
    const change = c !== choix;
    aCentrer ||= change;
    choix = c;
    if (!k || k < 1) { k = confort(); centrer(u || { x: bord() + largeurCarte() / 2, y: bord() + hauteurCarte() / 2 }); }
    if (libre) return;
    // un tir, un lancer, une explosion : on montre le tireur et la cible, un court instant
    const actions = nouveaux.filter(f => (ample() ? !visible(f.a) : f.a.x !== f.b.x || f.a.y !== f.b.y) || !visible(f.b));
    if (jeu && actions.length) {
      const vus2 = actions.flatMap(f => [f.a, f.b]), avec = ample() && combat ? [...vus2, ...combat] : vus2;
      cadrer(cadrer(avec, true) < 20 ? vus2 : avec);
      tenir = performance.now() + 950;
      clearTimeout(minuteur);
      minuteur = setTimeout(() => { if (e?.cadre.isConnected && !geste) { regarder(); appliquer(true); } }, 1000);
      return;
    }
    // le dernier tir de l'adversaire reste à l'écran au début de ton tour, sauf si tu choisis un agent
    if (performance.now() < tenir && !(mien && change && memeTour)) return;
    if (ample() && combat?.length) {
      // le combat à l'écran : l'agent, ses cibles, puis les plus proches tant que les cases restent assez grandes
      const centre = u || combat.find(v => v.t === s.turn) || combat[0], liste = [centre, ...(points || [])];
      for (const v of [...combat].sort((a, b) => dist(a, centre) - dist(b, centre))) { liste.push(v); cadrer(liste, true) < 20 && liste.pop(); }
      // on ne bouge pas tant qu'ils y tiennent
      const bien = p => { const q = ecran(p); return q.x > k && q.y > k && q.x < e.l - k && q.y < e.h - k; };
      e.tx = caler(e.b + (x - bord()) * k, e.l, largeur());
      e.ty = caler(e.b + (y - bord()) * k * biais(), e.h, hauteur());
      if (k < 20 || !liste.every(bien)) cadrer(liste);
      return;
    }
    if (points?.length) return cadrer(points);
    k = confort();
    if (!u || (jeu && !mien)) return;
    if (aCentrer) centrer(u); else garder(u);
    aCentrer = false;
  }

  // ---------- mini-carte ----------
  function dessinerMini() {
    const W = largeurCarte(), H = hauteurCarte(), o = bord(), m = Math.min((grande() ? 116 : 96) / Math.max(W, H), 6), gros = grande() ? 1.25 : 1, r = 2, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W * m * r; c.height = H * m * r;
    c.style.width = W * m + 'px'; c.style.height = H * m + 'px';
    g.scale(m * r, m * r);
    g.translate(-o, -o);
    g.fillStyle = '#cfd2ca';
    g.fillRect(o, o, W, H);
    const attaque = s.mission ? s.mission.camp : s.attack;
    if (!e.c.jeu) for (let j = o; j < o + H; j++) for (let i = o; i < o + W; i++) if (spawn(e.c.t === attaque, i, j)) { g.fillStyle = '#6fbf73'; g.fillRect(i, j, 1, 1); }
    g.fillStyle = '#8a8f88';
    for (const v of s.crates) { const [i, j] = v.split(',').map(Number); g.fillRect(i, j, 1, 1); }
    g.strokeStyle = '#0b1319';
    g.lineWidth = 0.35;
    g.beginPath();
    for (const w of s.walls) {
      const [[a, b], [c2, d]] = w.split('|').map(p => p.split(',').map(Number));
      const mx = Math.max(a, c2), my = Math.max(b, d);
      if (a === c2) { g.moveTo(a, my); g.lineTo(a + 1, my); } else { g.moveTo(mx, b); g.lineTo(mx, b + 1); }
    }
    g.stroke();
    if (!s.mission) {
      g.fillStyle = '#0b1319';
      g.font = '700 3px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('A', 14.5, 4.6); g.fillText('B', 2.5, 13.6);
    }
    const rond = (p, t, couleur) => { g.beginPath(); g.arc(p.x + 0.5, p.y + 0.5, t, 0, 7); g.fillStyle = couleur; g.fill(); };
    // en jaune, ce qu'il faut atteindre : bombe posée, objectifs de mission
    for (const p of [s.bomb, ...(s.mission?.points || []).filter(p => !p.fait)].filter(Boolean)) {
      g.fillStyle = '#0b1319'; g.fillRect(p.x + 0.5 - 1.1 * gros, p.y + 0.5 - 1.1 * gros, 2.2 * gros, 2.2 * gros);
      g.fillStyle = '#ffcf5a'; g.fillRect(p.x + 0.5 - 0.7 * gros, p.y + 0.5 - 0.7 * gros, 1.4 * gros, 1.4 * gros);
    }
    for (const v of s.units) {
      if (s.stage === 'pose' || !alive(v) || !inside(v.x, v.y) || (!e.c.jeu && v.t !== e.c.t)) continue;
      if (v === e.c.u) rond(v, 1.15 * gros, '#0b1319');
      rond(v, (v === e.c.u ? 0.75 : 0.7) * gros, v.t === 'J' ? '#1567a5' : '#b02b2b');
    }
    const boite = document.createElement('div'), vue = document.createElement('i');
    boite.className = 'miniCarte';
    boite.setAttribute('role', 'img');
    boite.setAttribute('aria-label', 'Mini-carte. Touche pour regarder ailleurs.');
    boite.append(c, vue);
    e.mini = { boite, vue, m, W, H };
    e.vitre.append(boite);
  }
  function miniVue() {
    if (!e.mini) return;
    const { boite, vue, m, W, H } = e.mini, o = bord();
    const g = borne(x - e.l / 2 / k - o, 0, W), h = borne(y - e.h / 2 / k / biais() - o, 0, H), d = borne(x + e.l / 2 / k - o, 0, W), b = borne(y + e.h / 2 / k / biais() - o, 0, H);
    Object.assign(vue.style, { left: g * m + 'px', top: h * m + 'px', width: (d - g) * m + 'px', height: (b - h) * m + 'px' });
    if (geste?.mini) return;
    // le premier coin qui ne cache pas ce qu'on regarde ; on reste dans le même tant qu'il convient
    const L = W * m + 12, T = H * m + 12, marge = k * (ample() ? 3 : 0.9); // en marche, garder dégagées les cases voisines
    const gene = [e.c.u, ...(e.c.points || [])].filter(Boolean).map(ecran);
    const cache = i => gene.some(p => (i % 2 ? p.x < L + marge : p.x > e.l - L - marge) && (i > 1 ? p.y > e.h - T - marge : p.y < T + marge));
    const coin = [e.coin ?? 0, 0, 1, 2, 3].find(i => !cache(i)) ?? 0;
    e.coin = dernierCoin = coin;
    boite.dataset.coin = coin;
  }
  let dernierCoin = 0;

  // ---------- ennemis hors de vue qui peuvent tirer sur l'agent choisi ----------
  function alertes() {
    e.vitre.querySelectorAll('.horsVue').forEach(b => b.remove());
    const { u, jeu, mien } = e.c;
    if (!jeu || !mien || !alive(u) || geste) return;
    for (const v of live(enemy(u.t))) {
      if (v.dort || visible(v) || !canAttack(v, u)) continue;
      const p = ecran(v), cx = e.l / 2, cy = e.h / 2, dx = p.x - cx, dy = p.y - cy, r = Math.min((cx - 26) / Math.abs(dx || 1e-9), (cy - 26) / Math.abs(dy || 1e-9));
      const b = document.createElement('button');
      b.className = 'horsVue';
      b.dataset.t = v.t;
      b.style.left = cx + dx * r + 'px';
      b.style.top = cy + dy * r + 'px';
      b.setAttribute('aria-label', `${v.id} peut tirer sur ${u.id}. Regarder.`);
      const f = document.createElement('i'), n = document.createElement('b');
      f.style.rotate = Math.atan2(dy, dx) + 'rad';
      n.textContent = v.id;
      b.append(f, n);
      b.onclick = () => { libre = true; cadrer([u, v]); appliquer(true); };
      e.vitre.append(b);
    }
  }

  // ---------- appelé par le jeu ----------
  // c : { u, t, jeu, mien, points, finie }
  function poser(plateau, c) {
    const vitre = plateau.querySelector('.boardPane') || plateau.firstElementChild, cadre = plateau.querySelector('.boardShell'), board = cadre.querySelector('.board');
    vitre.classList.add('loupe');
    e = { vitre, cadre, c, l: vitre.clientWidth, h: vitre.clientHeight, b: board.clientLeft, k: 0, tx: 0, ty: 0, coin: dernierCoin };
    if (estToute() || c.finie || !utile()) {
      vitre.classList.remove('loupe');
      e = avant = null;
      return;
    }
    dessinerMini();
    regarder();
    // un dessin au milieu d'un geste à deux doigts : le geste repart de la vue actuelle
    const g = geste;
    geste = null;
    appliquer(true);
    if (g) commencer(g.mini);
  }
  const utile = () => entiere() < LISIBLE;
  // avant de redessiner : retenir la position exacte de l'image, pour repartir de là
  function figer() { avant = geste ? null : etat(); }
  // une unité avance vers la case p (pendant son animation)
  function suivre(p) {
    if (!e?.cadre.isConnected || geste || (libre && !e.c.mien)) return; // on ne reprend pas la main à qui regarde ailleurs pendant le tour adverse
    libre = false;
    tenir = 0;
    if (!ample()) k = confort();
    garder(p);
    appliquer(true, true);
  }
  function basculer() { toute = !estToute(); libre = false; k = 0; render(); }
  // l'équipe part à pied : on quitte la carte entière pour la suivre
  function partir() { if (grande() && estToute()) { toute = false; k = 0; } libre = false; }
  function regler(v) {
    pres = v === 'pres';
    try { localStorage.setItem(CLE, pres ? 'pres' : 'entiere'); } catch {}
    toute = null; taille = 0; k = 0; libre = false;
    if (s && ['play', 'pose', 'deploy'].includes(s.stage) && !moving) render();
  }
  // placement : passer d'une zone de départ à l'autre
  function autreZone(zones) {
    zone = (zone + 1) % zones.length;
    const z = zones[zone];
    libre = true;
    centrer({ x: z.x + (z.w - 1) / 2, y: z.y + (z.h - 1) / 2 });
    appliquer(true);
  }

  // ---------- doigts ----------
  const milieu = () => {
    const [a, b = a] = [...doigts.values()], r = e.vitre.getBoundingClientRect();
    return { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  function commencer(mini = false) {
    const m = milieu();
    // le point de la carte sous les doigts y reste pendant tout le geste
    geste = { mini, d: m.d, k, cx: bord() + (m.x - e.tx - e.b) / k, cy: bord() + (m.y - e.ty - e.b) / k / biais() };
  }
  function bouger() {
    libre = true;
    const m = milieu();
    if (geste.mini) {
      const [p] = [...doigts.values()], r = e.mini.boite.getBoundingClientRect();
      x = bord() + (p.x - r.left - 2) / e.mini.m;
      y = bord() + (p.y - r.top - 2) / e.mini.m;
    } else {
      if (geste.d) k = borne((geste.k * m.d) / geste.d, entiere() * 0.92, MAX);
      x = geste.cx + (e.l / 2 - m.x) / k;
      y = geste.cy + (e.h / 2 - m.y) / k / biais();
    }
    appliquer(false);
  }
  const mienne = ev => !!ev.target.closest?.('.miniCarte,.horsVue'); // ces touchers ne jouent pas un coup
  addEventListener('pointerdown', ev => {
    avaler = 0;
    if (ev.pointerType === 'mouse' || !(ev.target instanceof Element) || document.querySelector('dialog[open]')) return;
    const vitre = ev.target.closest('.boardPane');
    if (!vitre || ev.target.closest('.horsVue') || (!e && !(estToute() && document.body.matches('.mobile.gameScreen')))) return;
    doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY });
    if (!e) return;
    if (ev.target.closest('.miniCarte')) { commencer(true); bouger(); }
    else if (doigts.size === 2) commencer();
  });
  addEventListener('pointermove', ev => {
    const d = doigts.get(ev.pointerId);
    if (!d) return;
    d.x = ev.clientX; d.y = ev.clientY;
    if (!e?.cadre.isConnected) return;
    if (!geste && doigts.size === 1 && !(e.c.jeu && e.c.mien) && Math.hypot(d.x - d.x0, d.y - d.y0) > 10) commencer();
    if (geste) bouger();
  });
  const lever = ev => {
    if (!doigts.delete(ev.pointerId) || !geste) return;
    const { d, mini } = geste, k0 = geste.k;
    geste = null;
    avaler = performance.now() + 350;
    if (!e?.cadre.isConnected) return;
    if (d && !mini && Math.abs(k / k0 - 1) > 0.04) {
      if (k <= entiere() * 1.06) { toute = true; k = 0; return void render(); }
      taille = k;
    }
    appliquer(false);
    if (doigts.size > 1) commencer();
  };
  addEventListener('pointerup', lever);
  addEventListener('pointercancel', lever);
  // le navigateur envoie parfois un clic après un geste : il ne doit pas jouer
  addEventListener('click', ev => {
    if (ev.isTrusted && performance.now() < avaler) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  addEventListener('resize', () => {
    if (!e?.cadre.isConnected) return;
    e.l = e.vitre.clientWidth; e.h = e.vitre.clientHeight;
    if (!geste) { regarder(); appliquer(false); }
  });

  // pour les essais
  const lire = () => (e ? { x, y, k, libre, toute: estToute(), tx: e.tx, ty: e.ty, l: e.l, h: e.h } : { toute: estToute() });
  return { poser, figer, suivre, basculer, autreZone, partir, regler, reglage: () => (pres ? 'pres' : 'entiere'), mienne, visible: p => !e || visible(p), active: () => !!e, estToute, lire };
})();
