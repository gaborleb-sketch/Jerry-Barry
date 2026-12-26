'use strict';
/* Construire son terrain (25 décembre) : menu de l'escarmouche, « Carte », « Mes terrains ».
   L'éditeur produit un plan ; ce qui est permis est décidé dans regles/regles.js (TERRAINS DES JOUEURS).
   Les terrains restent dans ce navigateur (jb-terrains). */
const Terrains = (() => {
  const CLE = 'jb-terrains', copie = x => JSON.parse(JSON.stringify(x));
  let liste = [], plan = null, outil = 'mur', avant = [], avis = '';
  try { liste = JSON.parse(localStorage.getItem(CLE) || '[]').filter(t => t && typeof t.id === 'string' && terrainLisible(t.plan)); } catch {}
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(liste)); return true; } catch { return false; } };
  const trouver = id => liste.find(t => t.id === id) || null;
  const texte = id => { const t = trouver(id); return t && !problemesTerrain(t.plan).length ? JSON.stringify(t.plan) : null; };

  // ---------- modèles ----------
  function vide(n) {
    const c = n <= 10 ? 2 : 3, m = n >> 1;
    return { taille: n, murs: [], caisses: [], vehicules: [], A: [n - c - 1, 3, c, c], B: [1, 3, c, c], attaque: [[m - 3, n - 2, 3, 2], [m, n - 2, 3, 2]], defense: [[m - 3, 0, 3, 2], [m, 0, 3, 2]], mallette: [m, m] };
  }
  // une carte du jeu, réécrite comme un plan
  function planDe(c) {
    const b = c.bord, cases = l => [...l].map(k => k.split(',').map(v => v - b).join()), z = l => [l.x - b, l.y - b, l.w, l.h];
    return {
      taille: c.taille, murs: c.segments.map(m => m.map(v => v - b)), caisses: cases(c.caisses),
      vehicules: c.vehicules.map(v => [Object.keys(VEHICULES).find(g => VEHICULES[g][2] === v.asset), v.x - b, v.y - b]),
      A: z(c.sites.A), B: z(c.sites.B), attaque: c.zones.attack.map(z), defense: c.zones.defense.map(z), mallette: [c.mallette.x - b, c.mallette.y - b],
      ...(c.hauteurs ? { buttes: cases(c.hauteurs), escaliers: cases(c.escaliers) } : {}),
      ...(c.trous ? { trous: cases(c.trous) } : {}), ...(c.boues ? { boues: cases(c.boues) } : {})
    };
  }
  function creer(p) {
    let i = 1;
    while (liste.some(t => t.plan.nom === 'Terrain ' + i)) i++;
    const t = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), plan: { nom: 'Terrain ' + i, ...copie(p) } };
    liste.push(t);
    garder();
    return t;
  }

  // ---------- murs : un trait par côté de case, regroupés en segments à l'enregistrement ----------
  const traits = murs => new Set(murs.flatMap(([x, y, a, b]) => Array.from({ length: x === a ? b - y : a - x }, (_, i) => (x === a ? `v,${x},${y + i}` : `h,${x + i},${y}`))));
  function segments(set) {
    const out = [];
    for (const k of set) {
      const [s, x, y] = k.split(','), dx = s === 'h' ? 1 : 0, dy = 1 - dx;
      if (set.has(`${s},${x - dx},${y - dy}`)) continue; // pas le début du mur
      let l = 1;
      while (set.has(`${s},${+x + dx * l},${+y + dy * l}`)) l++;
      out.push([+x, +y, +x + dx * l, +y + dy * l]);
    }
    return out;
  }
  const dansCadre = (k, n) => { const [s, x, y] = k.split(','); return s === 'v' ? +x > 0 && +x < n && +y >= 0 && +y < n : +y > 0 && +y < n && +x >= 0 && +x < n; };
  function traitProche(u, v, max = 1) {
    const x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y;
    const [k, d] = [[`v,${x},${y}`, fx], [`v,${x + 1},${y}`, 1 - fx], [`h,${x},${y}`, fy], [`h,${x},${y + 1}`, 1 - fy]].filter(([k]) => dansCadre(k, plan.taille)).sort((a, b) => a[1] - b[1])[0] || [];
    return k && d <= max ? k : null;
  }
  // du coin de départ au coin le plus proche du doigt, tout droit
  function trace(de, a) {
    const n = plan.taille, r = v => Math.max(0, Math.min(n, Math.round(v))), [x, y] = de.map(r), out = [];
    if (Math.abs(a[0] - x) >= Math.abs(a[1] - y)) for (let i = Math.min(x, r(a[0])); i < Math.max(x, r(a[0])); i++) out.push(`h,${i},${y}`);
    else for (let j = Math.min(y, r(a[1])); j < Math.max(y, r(a[1])); j++) out.push(`v,${x},${j}`);
    return out.filter(k => dansCadre(k, n));
  }

  // ---------- pièces à déplacer ----------
  const lire = (p, quoi) => PIECES.find(([k]) => k === quoi)[1](p);
  function ecrire(p, quoi, z) {
    if (quoi === 'mallette') p.mallette = z.slice(0, 2);
    else if (quoi.length === 1) p[quoi] = z;
    else p[quoi.slice(0, -1)][+quoi.slice(-1)] = z;
  }
  const dans = (z, x, y) => x >= z[0] && x < z[0] + z[2] && y >= z[1] && y < z[1] + z[3];
  const rectVehicule = ([g, x, y]) => [x, y, VEHICULES[g][0], VEHICULES[g][1]];
  const seCroisent = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  const cadrer = z => { z[0] = Math.max(0, Math.min(plan.taille - z[2], z[0])); z[1] = Math.max(0, Math.min(plan.taille - z[3], z[1])); return z; };
  const pieceEn = (x, y) => ['mallette', ...PIECES.map(([k]) => k)].find(k => dans(lire(plan, k), x, y));
  // la place est-elle prise par une autre pièce ou un véhicule ?
  const occupe = (z, sauf) => PIECES.some(([k, f]) => k !== sauf && seCroisent(z, f(plan))) || plan.vehicules.some((v, i) => i !== sauf && seCroisent(z, rectVehicule(v)));
  // ce qui est dessiné au sol : une case n'en a qu'un
  const SOLS = ['buttes', 'escaliers', 'trous', 'boues'];
  const auSol = (z, ...l) => l.some(q => plan[q]?.some(k => dans(z, ...k.split(',').map(Number))));
  // un véhicule ne va ni sur une butte, ni sur un escalier, ni sur un trou ; sous lui, la boue disparaît
  const surRelief = z => auSol(z, 'buttes', 'escaliers', 'trous');
  // un escalier qui ne touche plus de butte disparaît ; un plan ne garde pas de listes vides
  function rangerRelief() {
    plan.escaliers = (plan.escaliers || []).filter(k => !plan.buttes?.includes(k) && contreButte(plan, ...k.split(',').map(Number)));
    if (plan.boues) plan.boues = plan.boues.filter(k => !plan.vehicules.some(v => dans(rectVehicule(v), ...k.split(',').map(Number))));
    for (const l of SOLS) if (!plan[l]?.length) delete plan[l];
  }
  const sansCaisses = z => { plan.caisses = plan.caisses.filter(k => !dans(z, ...k.split(',').map(Number))); };

  // ---------- écran ----------
  let courant = null;
  const n = (nom, contenu, ...suite) => { const e = el(nom.split('.')[0], '', nom.split('.').slice(1).join(' ')); for (const c of [contenu, ...suite]) if (c || c === 0) e.append(c); return e; };
  const enregistrer = () => { courant.plan = plan; if (!garder()) avis = 'Ton navigateur refuse d’enregistrer ce terrain.'; };
  const retenir = () => { avant.push(JSON.stringify(plan)); if (avant.length > 100) avant.shift(); };
  const fini = () => { rangerRelief(); if (avant.at(-1) === JSON.stringify(plan)) avant.pop(); enregistrer(); dessiner(); };
  const OUTILS = [
    ['mur', 'Mur', 'Glisse le long des lignes. Un toucher ajoute ou enlève un morceau.', 'rouge'],
    ['caisse', 'Caisse', 'Touche une case, ou glisse pour en poser plusieurs.', 'jaune'],
    ['camion', 'Camion', 'Touche une case. Le camion en prend 3. Touche-le pour l’enlever.', 'jaune'],
    ['voiture', 'Voiture', 'Touche une case. La voiture en prend 2. Touche-la pour l’enlever.', 'jaune'],
    ['trou', 'Trou', 'Touche une case, ou glisse pour en faire plusieurs. Touche un trou pour l’enlever.', 'violet'],
    ['boue', 'Boue', 'Touche une case, ou glisse pour en faire plusieurs. On y passe, mais chaque case compte pour deux.'],
    ['butte', 'Butte', 'Touche une case, ou glisse pour en faire plusieurs. Touche une butte pour l’enlever.'],
    ['escalier', 'Escalier', 'Touche une case contre une butte. C’est par là qu’on monte. Touche-le pour l’enlever.'],
    ['deplacer', 'Déplacer', 'Glisse A, B, la mallette, un départ ou un véhicule. Touche un départ pour le tourner. Colle les deux moitiés pour n’en faire qu’un.'],
    ['gomme', 'Gomme', 'Touche ou frotte ce que tu veux enlever.']
  ];
  const COULEURS = { rouge: 'Rouge : ni passer, ni tirer. Rien ne le casse.', jaune: 'Jaune : ni passer, ni tirer. Une explosion le casse.', violet: 'Violet : pas passer, mais tirer oui. Rien ne le casse.' };
  // une butte dont aucune case ne touche un escalier
  function sansEscalier() {
    const reste = new Set(plan.buttes), voisins = k => { const [x, y] = k.split(',').map(Number); return [key(x + 1, y), key(x - 1, y), key(x, y + 1), key(x, y - 1)]; };
    while (reste.size) {
      const file = [[...reste][0]];
      reste.delete(file[0]);
      for (const k of file) for (const v of voisins(k)) if (reste.delete(v)) file.push(v);
      if (!file.some(k => voisins(k).some(v => plan.escaliers?.includes(v)))) return true;
    }
    return false;
  }
  function pas() {
    const min = (d, z) => Math.min(...casesDe(z).map(c => d.get(key(...c)) ?? 99)), de = l => pasTerrain(plan, l.flatMap(casesDe)), a = de(plan.attaque), d = de(plan.defense);
    return ['A', 'B'].map(k => ({ k, a: min(a, plan[k]), d: min(d, plan[k]) }));
  }
  function plateau(brouillon = []) {
    const N0 = plan.taille, m = previewMap(carteJoueur(plan)), pc = v => (v * 100) / N0 + '%';
    m.classList.add('chantier');
    m.dataset.outil = outil;
    // couleur de chaque obstacle, comme dans les règles : murs, caisses et véhicules, trous
    const calque = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), tour = z => `<rect x="${z[0] + 0.05}" y="${z[1] + 0.05}" width="${z[2] - 0.1}" height="${z[3] - 0.1}"/>`, une = k => tour([...k.split(',').map(Number), 1, 1]);
    calque.setAttribute('viewBox', `0 0 ${N0} ${N0}`);
    calque.setAttribute('class', 'couleurs');
    calque.innerHTML = `<g class="violet">${(plan.trous || []).map(une).join('')}</g><g class="jaune">${plan.caisses.map(une).join('')}${plan.vehicules.map(v => tour(rectVehicule(v))).join('')}</g><g class="rouge">${plan.murs.map(([x, y, a, b]) => `<path d="M${x} ${y}L${a} ${b}"/>`).join('')}</g>`;
    m.append(calque);
    if (outil === 'deplacer') for (const [k, f] of [...PIECES, ...plan.vehicules.map(v => [0, () => rectVehicule(v)])]) {
      const z = f(plan), e = n('i.piece', '');
      Object.assign(e.style, { left: pc(z[0]), top: pc(z[1]), width: pc(z[2]), height: pc(z[3]) });
      m.append(e);
    }
    for (const k of brouillon) {
      const [s, x, y] = k.split(','), e = n('i.trait' + (s === 'v' ? '.debout' : ''), '');
      Object.assign(e.style, { left: pc(+x), top: pc(+y), [s === 'v' ? 'height' : 'width']: pc(1) });
      m.append(e);
    }
    return m;
  }
  function etat() {
    const pb = problemesTerrain(plan), p = n('p.etatTerrain', '');
    if (avis) p.append(avis);
    else if (pb.length) p.append(n('b', 'Pas encore jouable. '), pb.join(' '));
    else {
      const v = pas(), tot = v.filter(x => x.a <= x.d);
      p.append(n('b', 'Prêt à jouer. '), v.map(x => `Site ${x.k} : attaque à ${x.a} pas, défense à ${x.d}.`).join(' ') + (tot.length ? ' L’attaque arrive avant la défense, ce sera dur à défendre.' : '') + (sansEscalier() ? ' Une butte n’a pas d’escalier : on n’y monte pas à pied.' : ''));
    }
    return p;
  }
  function dessiner() {
    const app = $('app');
    app.querySelector('.chantier')?.replaceWith(plateau());
    app.querySelector('.etatTerrain')?.replaceWith(etat());
    for (const b of app.querySelectorAll('.outils button')) b.setAttribute('aria-pressed', String(b.dataset.outil === outil));
    const aide = app.querySelector('.aideOutil');
    if (aide) { const [, , texte, couleur] = OUTILS.find(o => o[0] === outil); aide.replaceChildren(texte, ...(couleur ? [n('b.obstacle.' + couleur, COULEURS[couleur])] : [])); }
    const u = app.querySelector('.annuler'), j = app.querySelector('.lancer');
    if (u) u.disabled = !avant.length;
    if (j) j.disabled = problemesTerrain(plan).length > 0;
    const nom = app.querySelector('.atelier h1');
    if (nom) nom.textContent = plan.nom;
    for (const b of app.querySelectorAll('.taillesTerrain button')) b.setAttribute('aria-pressed', String(+b.dataset.n === plan.taille));
    avis = '';
  }
  function changerTaille(t) {
    if (t === plan.taille) return;
    retenir();
    const dedans = (z, m) => z[0] + z[2] <= m && z[1] + z[3] <= m;
    plan.taille = t;
    plan.murs = segments(new Set([...traits(plan.murs)].filter(k => dansCadre(k, t))));
    for (const l of ['caisses', ...SOLS]) if (plan[l]) plan[l] = plan[l].filter(k => k.split(',').every(v => +v < t));
    plan.vehicules = plan.vehicules.filter(v => dedans(rectVehicule(v), t));
    for (const [k] of PIECES) { const z = cadrer([...lire(plan, k)]); ecrire(plan, k, z); sansCaisses(z); }
    fini();
  }
  function modele(p) {
    retenir();
    plan = { nom: plan.nom, ...copie(p) };
    fini();
  }
  function ouvrir(id) {
    courant = trouver(id) || creer(vide(12));
    plan = copie(courant.plan);
    avant = [];
    outil = 'mur';
    const btnA = (t, f, c = '') => { const b = btn(t, f); b.className = c; return b; };
    const jouer = btnA('Jouer contre Barry', () => { choisi(courant.id); menu(); [...$('app').querySelectorAll('button')].find(b => b.textContent.startsWith('Jouer contre'))?.click(); }, 'primary lancer');
    const outils = n('div.outils', ''), tailles = n('div.segs.taillesTerrain', ''), modeles = n('div.segs.modelesTerrain', '');
    for (const [k, nom, , couleur] of OUTILS) { const b = btnA(nom, () => { outil = k; dessiner(); }); b.dataset.outil = k; if (couleur) b.dataset.couleur = couleur; outils.append(b); }
    for (const t of [10, 11, 12, 13, 15, 17]) { const b = btnA(`${t} × ${t}`, () => changerTaille(t)); b.dataset.n = t; tailles.append(b); }
    modeles.append(btnA('Vide', () => modele(vide(plan.taille))), btnA('Place', () => modele(planDe(CARTES[plan.taille <= 11 ? 'place11' : 'place13']))), btnA('Carrefour', () => modele(planDe(CARTES[plan.taille <= 11 ? 'carrefour10' : 'carrefour12']))), btnA('Trois Voies', () => modele(planDe(CARTES[plan.taille <= 11 ? 'voies10' : 'voies12']))), btnA('La butte', () => modele(planDe(CARTES.butte1))), btnA('Les trous', () => modele(planDe(CARTES.gouffre1))));
    const annuler = btnA('Annuler', () => { if (avant.length) { plan = JSON.parse(avant.pop()); enregistrer(); dessiner(); } }, 'discret annuler');
    const page = n('div.atelier',
      n('div.barreTerrain', btnA('Retour', () => { choisi(courant.id); menu(); }, 'discret'), el('h1', plan.nom), annuler),
      n('div.corpsTerrain',
        n('figure', plateau()),
        n('div.reglages', outils, el('p', '', 'aideOutil'), n('p.etatTerrain', ''), jouer,
          n('section', el('h2', 'Taille'), tailles),
          n('section', el('h2', 'Repartir d’un modèle'), modeles),
          n('div.gestionTerrain',
            btnA('Renommer', () => Duel.saisir('Nom du terrain', '24 lettres au plus.', plan.nom, 'Renommer', v => { v = v.trim().slice(0, 24); if (v) { plan.nom = v; enregistrer(); dessiner(); } })),
            btnA('Dupliquer', () => { const t = creer(plan); t.plan.nom = (plan.nom.slice(0, 18) + ' bis').slice(0, 24); garder(); ouvrir(t.id); }),
            btnA('Supprimer', () => Duel.demander('Supprimer ce terrain ?', `${plan.nom} sera effacé de cet appareil.`, 'Supprimer', () => { liste = liste.filter(t => t !== courant); garder(); choisi(liste.at(-1)?.id || ''); menu(); }))))));
    $('app').replaceChildren(page);
    scrollTo(0, 0);
    brancher(page.querySelector('figure'));
    dessiner();
  }

  // ---------- gestes ----------
  function brancher(cadre) {
    let g = null;
    const ici = e => { const r = cadre.querySelector('.chantier').getBoundingClientRect(), k = v => Math.max(0, Math.min(plan.taille - 0.001, v)); return [k(((e.clientX - r.left) / r.width) * plan.taille), k(((e.clientY - r.top) / r.height) * plan.taille)]; };
    const redessiner = b => cadre.querySelector('.chantier').replaceWith(plateau(b));
    const vehiculeEn = (x, y) => plan.vehicules.some(v => dans(rectVehicule(v), x, y));
    const PEINTS = { butte: 'buttes', trou: 'trous', boue: 'boues' };
    const peindre = (x, y) => {
      const k = key(x, y);
      if (outil === 'caisse') {
        if (g.pose && !plan.caisses.includes(k) && !occupe([x, y, 1, 1])) { plan.caisses.push(k); if (plan.trous) plan.trous = plan.trous.filter(q => q !== k); }
        if (!g.pose) plan.caisses = plan.caisses.filter(q => q !== k);
      } else if (PEINTS[outil]) {
        const sol = PEINTS[outil], l = plan[sol] || [];
        if (!g.pose) plan[sol] = l.filter(q => q !== k);
        else if (!l.includes(k) && !(outil === 'trou' ? occupe([x, y, 1, 1]) : vehiculeEn(x, y))) {
          // un trou remplace la caisse, et chaque sol remplace celui d'avant
          if (outil === 'trou') sansCaisses([x, y, 1, 1]);
          for (const q of SOLS) if (plan[q]) plan[q] = plan[q].filter(c => c !== k);
          plan[sol] = [...l, k];
        }
      } else {
        // la gomme enlève d'abord ce qui est posé, puis ce qui est dessiné au sol
        const pose = plan.caisses.includes(k) || vehiculeEn(x, y);
        plan.caisses = plan.caisses.filter(q => q !== k);
        plan.vehicules = plan.vehicules.filter(v => !dans(rectVehicule(v), x, y));
        if (!pose) for (const l of SOLS) if (plan[l]) plan[l] = plan[l].filter(q => q !== k);
      }
    };
    const gommerMur = (u, v) => { const k = traitProche(u, v, 0.28), t = traits(plan.murs); if (k && t.delete(k)) { plan.murs = segments(t); return true; } return false; };
    cadre.addEventListener('pointerdown', e => {
      if (g || e.button > 0) return;
      e.preventDefault();
      cadre.setPointerCapture(e.pointerId);
      const [u, v] = ici(e), x = Math.floor(u), y = Math.floor(v);
      retenir();
      g = { id: e.pointerId, u, v, x, y, bouge: false };
      if (outil === 'caisse') { g.pose = !plan.caisses.includes(key(x, y)); if (g.pose && occupe([x, y, 1, 1])) avis = 'Cette case est prise. Choisis Déplacer pour bouger ce qui s’y trouve.'; peindre(x, y); redessiner(); }
      if (PEINTS[outil]) { g.pose = !plan[PEINTS[outil]]?.includes(key(x, y)); if (g.pose && vehiculeEn(x, y)) avis = 'Un véhicule est déjà là.'; else if (g.pose && outil === 'trou' && occupe([x, y, 1, 1])) avis = 'Cette case est prise. Choisis Déplacer pour bouger ce qui s’y trouve.'; peindre(x, y); redessiner(); }
      if (outil === 'gomme') { if (!gommerMur(u, v)) peindre(x, y); redessiner(); }
      if (outil === 'deplacer') {
        const i = plan.vehicules.findIndex(q => dans(rectVehicule(q), x, y));
        g.quoi = i >= 0 ? i : pieceEn(x, y);
        if (g.quoi !== undefined) g.z = [...(i >= 0 ? rectVehicule(plan.vehicules[i]) : lire(plan, g.quoi))];
      }
    });
    const placer = z => { if (typeof g.quoi === 'number') plan.vehicules[g.quoi] = [plan.vehicules[g.quoi][0], z[0], z[1]]; else ecrire(plan, g.quoi, z); };
    cadre.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      const [u, v] = ici(e), x = Math.floor(u), y = Math.floor(v);
      if (Math.hypot(u - g.u, v - g.v) > 0.45) g.bouge = true;
      if (outil === 'mur' && g.bouge) redessiner(trace([g.u, g.v], [u, v]));
      if (outil === 'gomme' && gommerMur(u, v)) redessiner();
      if ((PEINTS[outil] || ['caisse', 'gomme'].includes(outil)) && (x !== g.x || y !== g.y)) { g.x = x; g.y = y; peindre(x, y); redessiner(); }
      if (outil === 'deplacer' && g.z && (x !== g.dx || y !== g.dy)) { g.dx = x; g.dy = y; placer(cadrer([g.z[0] + x - g.x, g.z[1] + y - g.y, g.z[2], g.z[3]])); redessiner(); }
    });
    const lacher = e => {
      if (!g || e.pointerId !== g.id) return;
      const [u, v] = ici(e), geste = g;
      if (e.type === 'pointercancel') { plan = JSON.parse(avant.pop()); g = null; dessiner(); return; }
      if (outil === 'mur') {
        const t = traits(plan.murs), k = geste.bouge ? trace([geste.u, geste.v], [u, v]) : [traitProche(u, v)].filter(Boolean), enlever = k.length && k.every(q => t.has(q));
        for (const q of k) enlever ? t.delete(q) : t.add(q);
        plan.murs = segments(t);
      }
      if (outil === 'escalier') {
        const { x, y } = geste, k = key(x, y);
        if (plan.escaliers?.includes(k)) plan.escaliers = plan.escaliers.filter(q => q !== k);
        else if (plan.buttes?.includes(k) || !contreButte(plan, x, y)) avis = plan.buttes ? 'Touche une case en bas, juste contre une butte.' : 'Pose d’abord une butte.';
        else if (vehiculeEn(x, y)) avis = 'Un véhicule est déjà là.';
        else { sansCaisses([x, y, 1, 1]); for (const q of ['trous', 'boues']) if (plan[q]) plan[q] = plan[q].filter(c => c !== k); plan.escaliers = [...(plan.escaliers || []), k]; }
      }
      if (outil === 'camion' || outil === 'voiture') {
        const i = plan.vehicules.findIndex(q => dans(rectVehicule(q), geste.x, geste.y));
        if (i >= 0) plan.vehicules.splice(i, 1);
        else {
          const [w, h] = VEHICULES[outil], z = cadrer([geste.x - (w >> 1), geste.y - (h >> 1), w, h]);
          if (occupe(z) || surRelief(z)) avis = 'Pas assez de place ici.';
          else if (plan.vehicules.length >= 12) avis = '12 véhicules au plus.';
          else { sansCaisses(z); plan.vehicules.push([outil, z[0], z[1]]); }
        }
      }
      if (outil === 'deplacer' && geste.z) {
        let z = [...(typeof geste.quoi === 'number' ? rectVehicule(plan.vehicules[geste.quoi]) : lire(plan, geste.quoi))];
        if (!geste.bouge && /^(attaque|defense)/.test(geste.quoi)) z = cadrer([z[0], z[1], z[3], z[2]]);
        if (occupe(z, geste.quoi) || (typeof geste.quoi === 'number' && surRelief(z)) || auSol(z, 'trous')) { placer(geste.z); avis = auSol(z, 'trous') ? 'Il y a un trou ici.' : 'Cette place est prise.'; } else { placer(z); sansCaisses(z); }
      }
      g = null;
      fini();
    };
    cadre.addEventListener('pointerup', lacher);
    cadre.addEventListener('pointercancel', lacher);
  }

  // le menu (compteur-tours.js) dit ici quoi faire quand un terrain est choisi
  let choisi = () => {};
  return { liste: () => liste, trouver, texte, ouvrir, nouveau: () => ouvrir(creer(vide(12)).id), quandChoisi: f => (choisi = f) };
})();
