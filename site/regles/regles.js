// ============================================================================
//  RÈGLES DU JEU — Jerry contre Barry
//  Seul endroit où les règles sont écrites. Modifier ici change les règles
//  partout : page web, IA Omega du navigateur, serveur des salons en ligne.
//  Après modification : node construire.cjs && node tests/parties-reference.mjs verifier
//  (un écart est attendu si on change volontairement une règle : régénérer alors
//  la référence avec « generer »). Voir site/regles/LISEZMOI.md.
// ============================================================================
const N = 17,
  teams = ['J', 'B'],
  names = { J: 'Jerry', B: 'Barry' },
  enemy = t => (t === 'J' ? 'B' : 'J'),
  dirs = [
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1]
  ],
  orth = [dirs[0], dirs[2], dirs[4], dirs[6]],
  dn = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const W = {
  Pistolet: { d: 1, r: 3, m: 3, p: 0 },
  Pompe: { d: 2, r: 2, m: 3, p: 350 },
  Assaut: { d: 1, r: 4, m: 3, p: 300 },
  Nonos: { d: 1, r: 1, m: 3, p: 350 },
  Roquettes: { d: 2, r: 3, m: 2, p: 500, reload: 1 },
  AWP: { d: 2, r: 8, m: 2, p: 500, reload: 1 },
  Double: { d: 1, r: 3, m: 3, p: 200 },
  Flammes: { d: 1, r: 3, m: 3, p: 300 },
  Bouclier: { d: 1, r: 1, m: 3, p: 300 },
  Minigun: { d: 1, r: 3, m: 2, p: 500 },
  Chien: { d: 1, r: 1, m: 4, p: 0 }
};
const SHOES = 'Chaussures rapides';
const accessories = { Explosive: 50, Fumigène: 50, Flashbang: 50, Molotov: 100, Kit: 50, [SHOES]: 150 };
// OBJETS — première série (14 décembre). Rangés à part des accessories pour garder les numéros d'objets du cerveau.
const OBJETS = {
  Dopant: 100,
  'Trousse de soins': 50,
  Lasso: 100,
  'Barbelés': 50,
  Mine: 100,
  Caisse: 25,
  'Outil de brèche': 75,
  Jetpack: 150,
  Taser: 100,
  'Ceinture explosive': 150
};
const prixObjet = k => accessories[k] ?? OBJETS[k];
// Dimensions du plateau : N × N en escarmouche, celles de la carte en mission de campagne (voir MISSIONS plus bas).
// Petit plateau (essai, 25 décembre) : `s.bord` = nombre de rangées retirées tout autour (1 → 15 × 15). Les cases
// restantes gardent leurs coordonnées : murs, sites, véhicules et mallette ne bougent pas.
// Carte de l'escarmouche (essai, 25 décembre) : `s.carte` = une clé de CARTES (plus bas) ou le texte d'un terrain dessiné
// par un joueur (voir TERRAINS DES JOUEURS) ; absent = le Hangar 17. Retenue par état : `inside` est appelé sans cesse.
let etatVu = null,
  carteVue = null;
const carteDuel = () => {
  if (!s?.carte || s.mission) return null;
  if (s !== etatVu) {
    carteVue = carteDe(s.carte);
    etatVu = s;
  }
  return carteVue;
};
const bord = () => (s?.mission ? 0 : (carteDuel()?.bord ?? s?.bord) | 0);
const largeurCarte = () => s?.mission?.carte.w ?? carteDuel()?.taille ?? N - 2 * bord(),
  hauteurCarte = () => s?.mission?.carte.h ?? carteDuel()?.taille ?? N - 2 * bord();
// nom d'une case tel qu'il est écrit autour du plateau
// colonnes A à Z, puis AA, AB… sur une très grande carte
const lettreColonne = i => (i > 25 ? 'A' : '') + String.fromCharCode(65 + (i % 26));
const nomCase = (x, y) => lettreColonne(x - bord()) + (y + 1 - bord());
const inside = (x, y) => x >= bord() && y >= bord() && x < bord() + largeurCarte() && y < bord() + hauteurCarte(),
  key = (x, y) => `${x},${y}`,
  edge = (x, y, a, b) => {
    const p = key(x, y),
      q = key(a, b);
    return p < q ? p + '|' + q : q + '|' + p;
  },
  dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
  man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y),
  aligned = (a, b) => a.x === b.x || a.y === b.y || Math.abs(a.x - b.x) === Math.abs(a.y - b.y),
  direction = (a, b) => dirs.findIndex(d => d[0] === Math.sign(b.x - a.x) && d[1] === Math.sign(b.y - a.y));
const hallSegments = [
  [0, 5, 2, 5],
  [3, 5, 6, 5],
  [7, 5, 9, 5],
  [10, 5, 11, 5],
  [4, 0, 4, 2],
  [4, 3, 4, 5],
  [8, 0, 8, 3],
  [8, 4, 8, 5],
  [11, 0, 11, 4],
  [11, 5, 11, 7],
  [11, 7, 13, 7],
  [15, 7, 17, 7],
  [0, 12, 1, 12],
  [4, 12, 6, 12],
  [7, 12, 9, 12],
  [10, 12, 13, 12],
  [15, 12, 17, 12],
  [4, 12, 4, 13],
  [4, 16, 4, 17],
  [8, 12, 8, 14],
  [8, 15, 8, 17],
  [12, 12, 12, 15],
  [12, 16, 12, 17]
];
// segments [x1, y1, x2, y2] tracés sur les lignes de la grille -> murs entre deux cases
function mursDepuis(segments) {
  const out = [];
  for (let [x, y, a, b] of segments) {
    if (x === a) {
      for (let j = y; j < b; j++) out.push(edge(x - 1, j, x, j));
    } else {
      for (let i = x; i < a; i++) out.push(edge(i, y - 1, i, y));
    }
  }
  return out;
}
const baseWalls = mursDepuis(hallSegments);
const vehicles = [
  {
    'x': 2,
    'y': 7,
    'w': 3,
    'h': 1,
    'asset': 'truck.svg',
    'name': 'Camionnette de livraison',
    'cells': ['2,7', '3,7', '4,7']
  },
  {
    'x': 7,
    'y': 8,
    'w': 1,
    'h': 2,
    'asset': 'car.svg',
    'name': 'Voiture de service',
    'cells': ['7,8', '7,9']
  },
  {
    'x': 12,
    'y': 9,
    'w': 3,
    'h': 1,
    'asset': 'van.svg',
    'name': 'Fourgon de maintenance',
    'cells': ['12,9', '13,9', '14,9']
  }
];
const vehicleCells = vehicles.flatMap(v => v.cells);
const vehiculesCarte = () => s?.mission?.carte.vehicules ?? carteDuel()?.vehicules ?? vehicles;
const baseCrates = [...['0,3', '6,1', '9,1', '16,2', '5,9', '15,10', '10,14', '0,16'], ...vehicleCells];
// CARTES D'ESSAI DE L'ESCARMOUCHE (25 décembre). Une carte est un carré de `taille` cases posé dans la grille 17 × 17, à
//  partir de la case (bord, bord) : les cases gardent des coordonnées de 0 à 16, comme sur le petit plateau.
//  { nom, taille, bord, segments, caisses, vehicules, sites: { A, B }, zones: { attack, defense }, mallette }
//  Le cerveau Rust les lit ici, à la compilation (cerveau/js/regles-rust.cjs) : l'ordre des clés est leur numéro.
//  Règles de dessin : docs/DECISIONS.md. Contrôle : cerveau/js/test-cartes.cjs.
const VEHICULES = { camion: [3, 1, 'truck.svg', 'Camionnette de livraison'], fourgon: [3, 1, 'van.svg', 'Fourgon de maintenance'], voiture: [1, 2, 'car.svg', 'Voiture de service'] };
// TERRAIN EN HAUTEUR (26 décembre, en test) : un plan peut avoir `buttes` et `escaliers`, deux listes de cases 'x,y'.
//  - Une butte a la forme qu'on veut. On y monte et on en descend seulement par un escalier : une case basse contre la
//    butte. Le jetpack passe partout.
//  - D'en haut, les armes à feu portent une case plus loin (pas le lance-flammes, ni le corps à corps).
//  - Une butte arrête les tirs entre deux cases basses. D'en haut ou vers le haut, on tire normalement.
//  Miroir dans cerveau/src/engine.rs (`haut`, `passage_ferme`, `portee`). Seul le niveau difficile sait y jouer.
// côtés d'une butte qu'on ne franchit pas à pied : ni voisin en haut, ni escalier
function rebordsDe(hauteurs, escaliers) {
  const out = new Set();
  for (const k of hauteurs) {
    const [i, j] = k.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!hauteurs.has(key(i + dx, j + dy)) && !escaliers.has(key(i + dx, j + dy))) out.add(edge(i, j, i + dx, j + dy));
  }
  return out;
}
const enHauteur = (x, y) => !!carteDuel()?.hauteurs?.has(key(x, y));
// peut-on passer à pied d'une case à sa voisine ? ni mur, ni rebord de butte
const passageFerme = (x, y, a, b) => blocked(x, y, a, b) || !!carteDuel()?.rebords?.has(edge(x, y, a, b));
// TROUS ET BOUE (26 décembre, en test) : un plan peut avoir `trous` et `boues`, deux listes de cases 'x,y'.
//  - Un trou : on n'y entre pas, on n'y pose rien et on n'y lance pas de grenade, mais on tire par-dessus. Rien ne le
//    détruit. Le jetpack passe au-dessus.
//  - La boue (terrain difficile) : y entrer à pied compte pour 2 cases. Le jetpack et le lasso ne la sentent pas.
//  Miroir dans cerveau/src/engine.rs (`trou`, `cout_case`). Seul le niveau difficile sait y jouer.
const trou = (x, y) => !!carteDuel()?.trous?.has(key(x, y));
const coutCase = (x, y) => (carteDuel()?.boues?.has(key(x, y)) ? 2 : 1);
const coutChemin = p => p.reduce((n, q) => n + coutCase(q.x, q.y), 0);
// case où l'on ne peut pas se tenir : hors du plateau, caisse, véhicule ou trou. Pour les tirs, c'est `solid`.
const plein = (x, y) => solid(x, y) || trou(x, y);
// une carte avec du relief, des trous ou de la boue : seul Barry difficile sait y jouer
const carteSpeciale = c => !!(c?.hauteurs || c?.trous || c?.boues);
// les plans sont écrits à partir de 0 ; ils sont décalés ici
function carteEssai(nom, taille, bord, { murs, caisses, vehicules = [], A, B, attaque, defense, mallette, buttes = [], escaliers = [], trous = [], boues = [] }) {
  const decale = l => l.map(k => key(...k.split(',').map(v => +v + bord))), hauteurs = new Set(decale(buttes)), marches = new Set(decale(escaliers));
  const z = ([x, y, w, h], site) => ({ x: x + bord, y: y + bord, w, h, ...(site ? { site } : {}) });
  return {
    nom, taille, bord,
    segments: murs.map(m => m.map(v => v + bord)),
    vehicules: vehicules.map(([genre, x, y]) => {
      const [w, h, asset, name] = VEHICULES[genre];
      return { x: x + bord, y: y + bord, w, h, asset, name, cells: Array.from({ length: w * h }, (_, i) => key(x + bord + (i % w), y + bord + ((i / w) | 0))) };
    }),
    caisses: decale(caisses),
    sites: { A: z(A), B: z(B) },
    zones: { attack: attaque.map(l => z(l, l[4])), defense: defense.map(l => z(l, l[4])) },
    mallette: { x: mallette[0] + bord, y: mallette[1] + bord },
    // terrain en hauteur : absent d'une carte sans butte
    ...(hauteurs.size ? { hauteurs, escaliers: marches, rebords: rebordsDe(hauteurs, marches) } : {}),
    // absents d'une carte qui n'en a pas
    ...(trous.length ? { trous: new Set(decale(trous)) } : {}),
    ...(boues.length ? { boues: new Set(decale(boues)) } : {})
  };
}
const CARTES = {
  carrefour12: carteEssai('Le Carrefour', 12, 2, {
    murs: [[4, 4, 7, 4], [5, 8, 8, 8], [8, 4, 8, 7], [4, 5, 4, 8], [10, 6, 12, 6], [0, 6, 2, 6], [6, 7, 6, 9], [6, 3, 6, 5], [4, 2, 6, 2], [6, 10, 8, 10]],
    caisses: ['2,0', '7,0', '2,1', '7,1', '3,2', '4,2', '8,4', '9,4', '10,4', '1,7', '2,7', '3,7', '7,9', '8,9', '4,10', '9,10', '4,11', '9,11'],
    vehicules: [], A: [8, 1, 3, 3], B: [1, 8, 3, 3], mallette: [5, 5],
    attaque: [[0, 3, 2, 3, 'B'], [10, 6, 2, 3, 'A']], defense: [[3, 0, 3, 2, 'A'], [6, 10, 3, 2, 'B']]
  }),
  carrefour10: carteEssai('Le Carrefour', 10, 3, {
    murs: [[3, 3, 6, 3], [4, 7, 7, 7], [7, 3, 7, 6], [3, 4, 3, 7], [2, 2, 5, 2], [5, 8, 8, 8], [8, 5, 10, 5], [0, 5, 2, 5], [3, 4, 5, 4], [5, 6, 7, 6], [6, 1, 6, 4], [4, 6, 4, 9]],
    caisses: ['1,0', '7,0', '1,1', '7,3', '8,3', '1,6', '2,6', '8,8', '2,9', '8,9'],
    vehicules: [], A: [7, 1, 2, 2], B: [1, 7, 2, 2], mallette: [4, 4],
    attaque: [[0, 2, 2, 3, 'B'], [8, 5, 2, 3, 'A']], defense: [[2, 0, 3, 2, 'A'], [5, 8, 3, 2, 'B']]
  }),
  voies12: carteEssai('Les Trois Voies', 12, 2, {
    murs: [[4, 4, 4, 6], [8, 4, 8, 6], [4, 7, 4, 9], [8, 7, 8, 9], [5, 10, 5, 12], [7, 10, 7, 12], [3, 6, 3, 7], [9, 6, 9, 7], [1, 9, 3, 9], [9, 9, 11, 9], [3, 7, 3, 10], [9, 7, 9, 10], [6, 7, 8, 7], [4, 7, 6, 7]],
    caisses: ['2,0', '9,0', '2,1', '9,1', '4,2', '5,2', '6,2', '7,2', '5,3', '6,3', '3,5', '8,5', '0,7', '1,7', '4,7', '7,7', '10,7', '11,7'],
    vehicules: [], A: [9, 4, 2, 3], B: [1, 4, 2, 3], mallette: [5, 5],
    attaque: [[1, 10, 3, 2, 'B'], [8, 10, 3, 2, 'A']], defense: [[3, 0, 3, 2, 'B'], [6, 0, 3, 2, 'A']]
  }),
  voies10: carteEssai('Les Trois Voies', 10, 3, {
    murs: [[3, 3, 3, 5], [7, 3, 7, 5], [3, 6, 3, 8], [7, 6, 7, 8], [5, 0, 5, 3], [5, 2, 8, 2], [2, 2, 5, 2], [1, 5, 2, 5], [8, 5, 9, 5]],
    caisses: ['0,0', '9,0', '2,3', '3,3', '6,3', '7,3', '4,5', '5,5', '0,7', '9,7', '4,8', '5,8', '4,9', '5,9'],
    vehicules: [], A: [8, 3, 2, 2], B: [0, 3, 2, 2], mallette: [4, 4],
    attaque: [[0, 8, 3, 2, 'B'], [7, 8, 3, 2, 'A']], defense: [[2, 0, 3, 2, 'B'], [5, 0, 3, 2, 'A']]
  }),
  // La Place : terrain dégagé, l'attaque part du coin en haut à gauche et la défense du coin en bas à droite (les deux
  // moitiés de chaque départ se touchent), A et B vers les deux autres coins, miroir exact le long de la diagonale
  place13: carteEssai('La Place', 13, 2, {
    murs: [],
    caisses: ['5,1', '8,2', '5,4', '7,4', '1,5', '4,5', '8,6', '4,7', '7,7', '11,7', '2,8', '6,8', '7,11'],
    vehicules: [], A: [9, 3, 3, 3], B: [3, 9, 3, 3], mallette: [6, 6],
    attaque: [[0, 0, 4, 2, 'A'], [0, 2, 4, 2, 'B']], defense: [[9, 9, 4, 2, 'A'], [9, 11, 4, 2, 'B']]
  }),
  place11: carteEssai('La Place', 11, 3, {
    murs: [],
    caisses: ['6,1', '5,2', '4,4', '6,4', '2,5', '10,5', '1,6', '4,6', '7,6', '6,7', '5,10'],
    vehicules: [], A: [8, 3, 2, 2], B: [3, 8, 2, 2], mallette: [5, 5],
    attaque: [[0, 0, 4, 2, 'A'], [0, 2, 4, 2, 'B']], defense: [[7, 7, 4, 2, 'A'], [7, 9, 4, 2, 'B']]
  }),
  // Terrain 1 : dessiné par Gabin dans l'éditeur, recopié tel quel. C'est la carte d'essai des drapeaux.
  terrain1: carteEssai('Terrain 1', 15, 1, {
    murs: [[0, 2, 3, 2], [12, 2, 15, 2], [0, 13, 3, 13], [12, 13, 15, 13], [6, 5, 7, 5], [9, 5, 10, 5], [6, 9, 7, 9], [9, 9, 10, 9], [6, 5, 6, 7], [6, 8, 6, 9], [10, 5, 10, 6], [10, 7, 10, 9]],
    caisses: ['5,2', '12,3', '0,4', '1,4', '1,8', '12,10', '13,10', '8,11', '8,12', '4,13'],
    vehicules: [['voiture', 10, 2], ['voiture', 4, 5], ['camion', 3, 9]], A: [11, 5, 3, 3], B: [1, 5, 3, 3], mallette: [7, 7],
    attaque: [[0, 13, 3, 2, 'B'], [12, 13, 3, 2, 'A']], defense: [[0, 0, 3, 2, 'B'], [12, 0, 3, 2, 'A']]
  }),
  // Terrain 1 avec une butte à la place de la maison du milieu : essai du terrain en hauteur
  butte1: carteEssai('Terrain 1, la butte', 15, 1, {
    murs: [[0, 2, 3, 2], [12, 2, 15, 2], [0, 13, 3, 13], [12, 13, 15, 13]],
    caisses: ['5,2', '12,3', '0,4', '1,4', '1,8', '12,10', '13,10', '8,11', '8,12', '4,13'],
    vehicules: [['voiture', 10, 2], ['voiture', 4, 5], ['camion', 3, 9]], A: [11, 5, 3, 3], B: [1, 5, 3, 3], mallette: [7, 7],
    attaque: [[0, 13, 3, 2, 'B'], [12, 13, 3, 2, 'A']], defense: [[0, 0, 3, 2, 'B'], [12, 0, 3, 2, 'A']],
    buttes: ['6,6', '7,6', '8,6', '6,7', '7,7', '8,7', '6,8', '7,8', '8,8'], escaliers: ['7,5', '7,9', '5,7', '9,7']
  }),
  // Terrain 1 avec des trous à la place de la maison du milieu : on se tire dessus par-dessus, et on entre au milieu par la boue (en haut, en bas) ou à sec (sur les côtés)
  gouffre1: carteEssai('Terrain 1, les trous', 15, 1, {
    murs: [[0, 2, 3, 2], [12, 2, 15, 2], [0, 13, 3, 13], [12, 13, 15, 13]],
    caisses: ['5,2', '12,3', '0,4', '1,4', '1,8', '12,10', '13,10', '8,11', '8,12', '4,13', '6,5', '8,9'],
    vehicules: [['voiture', 10, 2], ['voiture', 4, 5], ['camion', 3, 9]], A: [11, 5, 3, 3], B: [1, 5, 3, 3], mallette: [7, 7],
    attaque: [[0, 13, 3, 2, 'B'], [12, 13, 3, 2, 'A']], defense: [[0, 0, 3, 2, 'B'], [12, 0, 3, 2, 'A']],
    trous: ['5,6', '6,6', '8,6', '9,6', '5,8', '6,8', '8,8', '9,8'], boues: ['7,5', '7,9']
  })
};
// TERRAINS DES JOUEURS (25 décembre) : l'éditeur (site/public/terrain.js) produit un plan écrit comme ceux de CARTES,
//  { nom, taille, murs, caisses, vehicules, A, B, attaque: [z, z], defense: [z, z], mallette, buttes, escaliers, trous, boues }
//  (les quatre derniers facultatifs), gardé en texte JSON dans
//  `s.carte`. Il est entièrement contrôlé ici, page et serveur : un plan mal formé ou injouable est refusé.
const BORDS = { 17: 0, 15: 1, 13: 2, 12: 2, 11: 3, 10: 3 };
const PIECES = [['A', p => p.A, 'Le site A'], ['B', p => p.B, 'Le site B'], ['attaque0', p => p.attaque[0], 'Un départ de l’attaque'], ['attaque1', p => p.attaque[1], 'Un départ de l’attaque'], ['defense0', p => p.defense[0], 'Un départ de la défense'], ['defense1', p => p.defense[1], 'Un départ de la défense'], ['mallette', p => [...p.mallette, 1, 1], 'La mallette']];
function terrainLisible(p) {
  const n = p?.taille, ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, liste = (l, max, f) => Array.isArray(l) && l.length <= max && l.every(f);
  if (!Object.hasOwn(BORDS, n) || typeof p.nom !== 'string' || !p.nom.trim() || p.nom.length > 24) return false;
  const rect = (z, min, max) => Array.isArray(z) && z.length === 4 && ent(z[0], 0, n - 1) && ent(z[1], 0, n - 1) && ent(z[2], 1, 4) && ent(z[3], 1, 4) && z[0] + z[2] <= n && z[1] + z[3] <= n && z[2] * z[3] >= min && z[2] * z[3] <= max;
  return rect(p.A, 4, 9) && rect(p.B, 4, 9) && [p.attaque, p.defense].every(l => Array.isArray(l) && l.length === 2 && l.every(z => rect(z, 5, 8))) &&
    Array.isArray(p.mallette) && p.mallette.length === 2 && p.mallette.every(v => ent(v, 0, n - 1)) &&
    liste(p.murs, 300, m => Array.isArray(m) && m.length === 4 && m.every(v => ent(v, 0, n)) && ((m[0] === m[2] && m[1] < m[3] && m[0] > 0 && m[0] < n) || (m[1] === m[3] && m[0] < m[2] && m[1] > 0 && m[1] < n))) &&
    [p.caisses, p.buttes ?? [], p.escaliers ?? [], p.trous ?? [], p.boues ?? []].every(l => liste(l, n * n, k => typeof k === 'string' && /^\d\d?,\d\d?$/.test(k) && k.split(',').every(v => String(+v) === v && +v < n)) && new Set(l).size === l.length) &&
    liste(p.vehicules, 12, v => Array.isArray(v) && v.length === 3 && Object.hasOwn(VEHICULES, v[0]) && ent(v[1], 0, n - VEHICULES[v[0]][0]) && ent(v[2], 0, n - VEHICULES[v[0]][1]));
}
const casesDe = ([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => [x + (i % w), y + ((i / w) | 0)]);
const casesVehicule = ([genre, x, y]) => casesDe([x, y, ...VEHICULES[genre].slice(0, 2)]);
// nombre de pas depuis des cases d'un plan (rien n'est encore joué : pas d'état `s` ici)
function pasTerrain(p, depart) {
  const n = p.taille, plein = new Set([...p.caisses, ...(p.trous ?? []), ...p.vehicules.flatMap(casesVehicule).map(c => key(...c))]), boue = new Set(p.boues), murs = new Set([...mursDepuis(p.murs), ...rebordsDe(new Set(p.buttes), new Set(p.escaliers))]), d = new Map(), files = [[]];
  // une file par nombre de pas : la boue compte double, les cases sortent quand même de la plus proche à la plus loin
  const ajoute = (x, y, v) => { if (x >= 0 && y >= 0 && x < n && y < n && !plein.has(key(x, y)) && !d.has(key(x, y))) { d.set(key(x, y), v); (files[v] ??= []).push([x, y]); } };
  for (const c of depart) ajoute(...c, 0);
  for (let i = 0; i < files.length; i++) for (const [x, y] of files[i] || []) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!murs.has(edge(x, y, x + a, y + b))) ajoute(x + a, y + b, i + (boue.has(key(x + a, y + b)) ? 2 : 1));
  return d;
}
// un escalier se pose sur une case basse qui touche une butte par un côté
const contreButte = (p, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (p.buttes ?? []).includes(key(x + a, y + b)));
// ce qui empêche de jouer un terrain, en phrases pour le joueur ; liste vide : on peut jouer
function problemesTerrain(p) {
  if (!terrainLisible(p)) return ['Ce terrain est illisible.'];
  const out = [], pris = new Map(), pieces = PIECES.map(([, f, nom]) => [nom, casesDe(f(p)).map(c => key(...c))]);
  const vehicules = p.vehicules.flatMap(casesVehicule).map(c => key(...c)), obstacles = new Set([...p.caisses, ...vehicules]), trous = p.trous ?? [], boues = p.boues ?? [];
  const buttes = p.buttes ?? [], escaliers = p.escaliers ?? [];
  if (obstacles.size < p.caisses.length + vehicules.length) out.push('Un véhicule est posé sur un autre obstacle.');
  if (vehicules.some(k => buttes.includes(k) || escaliers.includes(k))) out.push('Un véhicule est posé sur une butte ou un escalier.');
  if (trous.some(k => obstacles.has(k) || buttes.includes(k) || escaliers.includes(k) || boues.includes(k))) out.push('Un trou est sous autre chose.');
  if (boues.some(k => buttes.includes(k) || escaliers.includes(k))) out.push('De la boue est posée sur une butte ou un escalier.');
  if (escaliers.some(k => buttes.includes(k) || !contreButte(p, ...k.split(',').map(Number)))) out.push('Un escalier n’est pas contre une butte.');
  for (const [nom, cases] of pieces) {
    if (cases.some(k => obstacles.has(k))) out.push(nom + ' est sur un obstacle.');
    if (cases.some(k => trous.includes(k))) out.push(nom + ' est sur un trou.');
    const autre = cases.map(k => pris.get(k)).find(Boolean);
    if (autre) out.push(`${nom} chevauche ${autre[0].toLowerCase() + autre.slice(1)}.`);
    for (const k of cases) pris.set(k, nom);
  }
  if (out.length) return [...new Set(out)];
  const d = pasTerrain(p, [p.mallette]);
  const coupes = pieces.filter(([, cases]) => cases.some(k => !d.has(k)));
  // tout le reste est hors d'atteinte de la mallette : c'est elle qui est enfermée
  if (coupes.length === pieces.length - 1) return ['La mallette est coupée du reste du terrain.'];
  for (const [nom] of coupes) out.push(`${nom} est coupé du reste du terrain.`);
  return [...new Set(out)];
}
const terrainsConnus = new Map();
function carteDe(c) {
  if (typeof c !== 'string') return null;
  if (Object.hasOwn(CARTES, c)) return CARTES[c];
  if (c[0] !== '{' || c.length > 9000) return null;
  if (!terrainsConnus.has(c)) {
    let p = null;
    try { p = JSON.parse(c); } catch {}
    if (terrainsConnus.size > 60) terrainsConnus.clear();
    terrainsConnus.set(c, p && !problemesTerrain(p).length ? carteJoueur(p) : null);
  }
  return terrainsConnus.get(c);
}
// chaque camp a un départ tourné vers A et un vers B : on prend la répartition la plus courte
function carteJoueur(p) {
  const milieu = z => [z[0] + z[2] / 2, z[1] + z[3] / 2], ecart = (a, b) => Math.abs(milieu(a)[0] - milieu(b)[0]) + Math.abs(milieu(a)[1] - milieu(b)[1]);
  const vers = ([u, v]) => (ecart(u, p.A) + ecart(v, p.B) <= ecart(u, p.B) + ecart(v, p.A) ? [[...u, 'A'], [...v, 'B']] : [[...u, 'B'], [...v, 'A']]);
  return carteEssai(p.nom.trim(), p.taille, BORDS[p.taille], { ...p, attaque: vers(p.attaque), defense: vers(p.defense) });
}
const caissesDepart = c => (c ? [...c.caisses, ...c.vehicules.flatMap(v => v.cells)] : baseCrates.filter(k => inside(...k.split(',').map(Number))));
const site = (x, y) =>
  s?.mission ? '' : carteDuel() ? (inZone(carteDuel().sites.A, x, y) ? 'A' : inZone(carteDuel().sites.B, x, y) ? 'B' : '') : x >= 13 && x <= 15 && y >= 3 && y <= 5 ? 'A' : x >= 1 && x <= 3 && y >= 12 && y <= 14 ? 'B' : '';
// Sur le petit plateau, les deux zones qui touchaient le bord glissent d'une case : toujours 16 cases par camp.
const zonesDepart = b => ({
  'attack': [
    { 'x': 1, 'y': 2, 'w': 2, 'h': 4, 'site': 'B' },
    { 'x': 13 - b, 'y': 11, 'w': 4, 'h': 2, 'site': 'A' }
  ],
  'defense': [
    { 'x': 11, 'y': b, 'w': 4, 'h': 2, 'site': 'A' },
    { 'x': 6, 'y': 12, 'w': 2, 'h': 4, 'site': 'B' }
  ]
});
const zonesParBord = [zonesDepart(0), zonesDepart(1)];
const deployZones = {
  get attack() { return (carteDuel()?.zones ?? zonesParBord[bord()]).attack; },
  get defense() { return (carteDuel()?.zones ?? zonesParBord[bord()]).defense; }
};
// cases d'un site de bombe ('A', 'B', ou les deux), pour les IA de la page
const casesSitesConnues = new Map();
function casesSites(k = '') {
  const cle = (s?.mission ? 'mission' : s?.carte || '') + k;
  if (casesSitesConnues.size > 200) casesSitesConnues.clear();
  if (!casesSitesConnues.has(cle))
    casesSitesConnues.set(cle, Array.from({ length: N * N }, (_, i) => ({ x: i % N, y: Math.floor(i / N) })).filter(p => (k ? site(p.x, p.y) === k : site(p.x, p.y))));
  return casesSitesConnues.get(cle);
}
const inZone = (z, x, y) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h;
const spawn = (attack, x, y) =>
  s?.mission
    ? s.mission.zones[attack ? 'joueur' : 'ennemi'].some(z => inZone(z, x, y)) && !solid(x, y)
    : deployZones[attack ? 'attack' : 'defense'].some(z => inZone(z, x, y));
const slots = attack =>
  Array.from({ length: 289 }, (_, i) => ({ x: i % 17, y: Math.floor(i / 17) })).filter(p =>
    spawn(attack, p.x, p.y)
  );
let fx = [],
  inspected = null,
  ecoOpen = false;
const icons = {
  Pistolet: 'M2 5H15V8H9L7 14H3L5 8H2Z',
  Pompe: 'M1 6H21V8H13L11 12H7L8 9H1Z',
  Assaut: 'M1 5H22V7H14L16 13H12L10 8H8L6 12H3L4 8H1Z',
  AWP: 'M1 6H23V8H13L11 12H7L8 9H1Z M9 3H16V5H9Z',
  Double: 'M1 2H11V5H6L4 9H1L3 5H1Z M12 7H23V10H18L16 15H13L15 10H12Z',
  Roquettes: 'M1 4H21L24 7L21 10H1Z M8 10H12V14H8Z',
  Flammes: 'M1 5H17V9H1Z M19 2Q25 7 19 13Q16 10 19 7Z',
  Bouclier: 'M6 1H18V10L12 15L6 10Z',
  Minigun: 'M1 4H23V6H1Z M1 7H23V9H1Z M1 10H23V12H1Z M5 2H10V14H5Z',
  Nonos: 'M4 3Q0 0 0 5Q0 8 4 8L19 8Q24 12 24 7Q24 3 19 4L4 4Z',
  Chien: 'M2 5L5 2L8 5H18L21 2L23 3L20 9V14H17V10H8V14H5V9H2Z'
};
function svgIcon(w) {
  let e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', '0 0 24 16');
  e.setAttribute('aria-label', w);
  let p = document.createElementNS(e.namespaceURI, 'path');
  p.setAttribute('d', icons[w] || icons.Pistolet);
  p.setAttribute('fill', 'currentColor');
  e.append(p);
  return e;
}
function animate(a, b, kind = 'shot', txt = '') {
  fx.push({ a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, kind, txt, time: Date.now() });
  fx = fx.filter(e => Date.now() - e.time < 1000);
}
function cashIcon() {
  let ns = 'http://www.w3.org/2000/svg',
    e = document.createElementNS(ns, 'svg');
  e.setAttribute('viewBox', '0 0 32 28');
  e.setAttribute('aria-label', 'Mallette argent');
  let add = (tag, attrs, txt) => {
    let a = document.createElementNS(ns, tag);
    for (let [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
    if (txt) a.textContent = txt;
    e.append(a);
  };
  add('rect', {
    x: 11,
    y: 2,
    width: 10,
    height: 7,
    rx: 2,
    fill: 'none',
    stroke: '#27392c',
    'stroke-width': 2.5
  });
  add('rect', {
    x: 2,
    y: 7,
    width: 28,
    height: 19,
    rx: 3,
    fill: '#245b40',
    stroke: '#142f24',
    'stroke-width': 1.5
  });
  add('path', { d: 'M3 13H29', stroke: '#b8d5a5', 'stroke-width': 1.2 });
  add('rect', { x: 6, y: 11, width: 3, height: 5, rx: 1, fill: '#ffde85' });
  add('rect', { x: 23, y: 11, width: 3, height: 5, rx: 1, fill: '#ffde85' });
  add(
    'text',
    { x: 16, y: 23, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 900, fill: '#fff2a3' },
    '€'
  );
  return e;
}
// Clé d'inventaire stable pour les salons, replays et le codec Rust.
function nomObjet(k) { return k === 'Dopant' ? 'Stéroïde' : k; }
function groundIcon(k) {
  if (k in OBJETS && typeof objetIcon === 'function') return objetIcon(k);
  if (W[k]) return svgIcon(k);
  let e = el('span', k === 'Bombe' ? '●' : k === 'Kit' ? 'K' : '◇');
  e.style.fontWeight = '900';
  return e;
}
function flameIcon() {
  let ns = 'http://www.w3.org/2000/svg',
    e = document.createElementNS(ns, 'svg');
  e.setAttribute('viewBox', '0 0 24 24');
  e.setAttribute('class', 'flameFX');
  e.setAttribute('aria-hidden', 'true');
  for (let [d, c] of [
    ['M12 1C14 7 20 8 20 15A8 8 0 0 1 4 15C4 11 7 8 8 6C8 10 10 11 11 8Z', '#ff6b22'],
    ['M13 8C14 12 17 13 17 17A5 5 0 0 1 7 17C7 14 10 12 10 10L11 14Z', '#ffbe38'],
    ['M12 14C14 17 15 18 13 21H11C9 19 10 17 12 14Z', '#fff2ab']
  ]) {
    let p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', c);
    e.append(p);
  }
  return e;
}
function drawFX(board) {
  let ns = 'http://www.w3.org/2000/svg',
    g = document.createElementNS(ns, 'svg');
  g.setAttribute('viewBox', `0 0 ${largeurCarte()} ${hauteurCarte()}`);
  g.setAttribute('class', 'fxlayer');
  let add = (tag, attrs, txt) => {
    let e = document.createElementNS(ns, tag);
    for (let [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (txt) e.textContent = txt;
    g.append(e);
  };
  for (let f of fx.filter(e => Date.now() - e.time < 850)) {
    let c =
      f.kind === 'blocked'
        ? '#86ceff'
        : f.kind === 'move'
          ? '#91dfb4'
          : f.kind === 'fire'
            ? '#ff8b38'
            : '#ffe19a';
    if (f.kind === 'knife') {
      let x = f.b.x + 0.5,
        y = f.b.y + 0.5;
      add('path', {
        d:
          'M' +
          (x - 0.48) +
          ' ' +
          (y + 0.36) +
          ' Q' +
          (x - 0.12) +
          ' ' +
          (y - 0.55) +
          ' ' +
          (x + 0.5) +
          ' ' +
          (y - 0.25),
        fill: 'none',
        stroke: '#fff8e9',
        'stroke-width': '.14',
        'stroke-dasharray': '1.6',
        'class': 'slash'
      });
      add('path', {
        d: 'M' + (x - 0.38) + ' ' + (y + 0.44) + ' L' + (x + 0.38) + ' ' + (y - 0.35),
        stroke: '#ff795a',
        'stroke-width': '.07',
        'class': 'slash'
      });
    } else if (f.kind === 'flameJet') {
      for (let [width, col] of [
        [0.65, '#ef4e16'],
        [0.4, '#ff9b2b'],
        [0.15, '#fff0a0']
      ])
        add('line', {
          x1: f.a.x + 0.5,
          y1: f.a.y + 0.5,
          x2: f.b.x + 0.5,
          y2: f.b.y + 0.5,
          stroke: col,
          'stroke-width': width,
          'class': 'flameJet'
        });
    } else if (f.kind !== 'damage' && f.kind !== 'blocked')
      add('line', {
        x1: f.a.x + 0.5,
        y1: f.a.y + 0.5,
        x2: f.b.x + 0.5,
        y2: f.b.y + 0.5,
        stroke: c,
        'stroke-width': '.11',
        'stroke-linecap': 'round'
      });
    if (!['move', 'knife', 'flameJet'].includes(f.kind))
      add('circle', { cx: f.b.x + 0.5, cy: f.b.y + 0.5, r: '.22', fill: c });
    if (f.txt)
      add(
        'text',
        { x: f.b.x + 0.5, y: f.b.y + 0.18, 'text-anchor': 'middle', 'font-size': '.37', fill: c },
        f.txt
      );
  }
  board.append(g);
}
function insurance() {
  return s.insurance || (s.insurance = { seq: 0, lost: [], settled: false });
}
function insureLoss(t, k, value) {
  if (value > 0) {
    let a = insurance();
    let r = { id: ++a.seq, t, k, value, recovered: false };
    a.lost.push(r);
    return r.id;
  }
  return null;
}
function itemValue(k) {
  return W[k]?.p || (k === 'Kit' || k === 'Bombe' ? 0 : prixObjet(k) || 0);
}
function markRecovery(o, t) {
  if (!o?.insuranceIds) return [];
  let ids = o.insuranceIds;
  for (let id of ids) {
    let r = insurance().lost.find(e => e.id === id);
    if (r && r.t === t) r.recovered = true;
  }
  return ids.filter(id => !insurance().lost.find(e => e.id === id)?.recovered);
}
function settleInsurance() {
  let a = insurance();
  if (a.settled) return;
  a.settled = true;
  for (let u of s.units) if (u.dog && alive(u)) for (let k of u.inv) insureLoss(u.t, k, itemValue(k));
  for (let t of teams) {
    let value = a.lost.filter(e => e.t === t && !e.recovered).reduce((n, e) => n + e.value, 0);
    let refund = value / 2;
    earn(t, 'insurance', refund);
    if (refund) log(names[t] + ' : indemnité équipement +' + refund + ' € (50 % de ' + value + ' €).');
  }
}
function ledger() {
  if (!s.ledger)
    s.ledger = {
      J: { start: s.money.J, shop: 0, kills: 0, knife: 0, dogs: 0, brief: 0, result: 0, insurance: 0 },
      B: { start: s.money.B, shop: 0, kills: 0, knife: 0, dogs: 0, brief: 0, result: 0, insurance: 0 }
    };
  return s.ledger;
}
function earn(t, k, n) {
  if (s.mission) return; // campagne : la récompense est versée au QG, pas pendant le combat
  if (k === 'result' || (s.round >= 2 && ['kills', 'knife', 'dogs'].includes(k))) n *= 1.5;
  ledger()[t][k] = (ledger()[t][k] || 0) + n;
  s.money[t] += n;
}
function pay(t, n) {
  ledger()[t].shop += n;
  s.money[t] -= n;
}
const CASH = {
  get x() { return carteDuel()?.mallette.x ?? 9; },
  get y() { return carteDuel()?.mallette.y ?? 7; },
  reward: 500, cost: 2
};
// DRAPEAUX ET ARMURE DU MILIEU (25 décembre, en test, réglages « Drapeaux » et « Au milieu ») : `s.test` = { drapeau, armure }.
// Sans ce réglage, rien de ce qui suit n'existe dans l'état.
// Drapeaux : chacun a le sien dans un de ses départs (`s.drapeaux[camp]` = { x, y, bx, by, p } : où il est, sa base, qui le
// porte). Un humain qui passe sur le drapeau adverse le prend, sans action. S'il entre avec dans un de ses propres départs,
// son camp gagne la manche. S'il meurt, le drapeau tombe là ; l'autre camp le renvoie à sa base en passant dessus.
// Armure du milieu : à la place de la mallette, une armure lourde (1 action). `s.armureMilieu` : 0 = elle est là, sinon le
// nombre de fins de tour avant son retour. C'est ce qui donne envie de tenir le milieu.
const ARMURE_MILIEU = { cost: 1, retour: 6 };
const auMilieu = u => u.x === CASH.x && u.y === CASH.y;
// l'unité peut-elle prendre, tout de suite, ce qui se trouve au milieu (mallette ou armure) ?
const peutPrendreMilieu = u =>
  !gene(u) && auMilieu(u) && (s.test?.armure ? s.armureMilieu === 0 && !u.dog && u.armor < 2 && s.ap >= ARMURE_MILIEU.cost : !!s.brief && s.ap >= CASH.cost);
function poserDrapeaux() {
  const role = t => (t === s.attack ? 'attack' : 'defense'),
    libres = z => {
      const l = [];
      for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) if (!solid(x, y)) l.push({ x, y });
      const ecart = c => Math.abs(2 * (c.x - z.x) - z.w + 1) + Math.abs(2 * (c.y - z.y) - z.h + 1);
      return l.sort((a, b) => ecart(a) - ecart(b))[0];
    },
    pose = c => ({ x: c.x, y: c.y, bx: c.x, by: c.y, p: null }),
    def = enemy(s.attack);
  // l'attaque change de départ toutes les 2 manches (chaque camp a donc les mêmes) ; la défense prend celui qui en est le plus loin
  const a = libres(deployZones.attack[((s.round - 1) >> 1) % 2]),
    [d, e] = deployZones.defense.map(libres);
  s.drapeaux = { [s.attack]: pose(a), [def]: pose(man(a, e) > man(a, d) ? e : d) };
}
// une unité vient d'entrer sur une case (marche, jetpack, lasso)
function entrerDrapeau(u) {
  if (!s.drapeaux || s.stage !== 'play' || !alive(u) || u.dog) return;
  const mien = s.drapeaux[u.t],
    leur = s.drapeaux[enemy(u.t)],
    dessus = d => !d.p && d.x === u.x && d.y === u.y;
  if (dessus(mien) && (mien.x !== mien.bx || mien.y !== mien.by)) {
    Object.assign(mien, { x: mien.bx, y: mien.by });
    animate(u, u, 'rpg', 'DRAPEAU SAUVÉ');
    log(`${u.id} renvoie son drapeau à sa base.`);
  }
  if (dessus(leur)) {
    leur.p = u.id;
    animate(u, u, 'rpg', 'DRAPEAU PRIS');
    log(`${u.id} prend le drapeau de ${names[enemy(u.t)]}.`);
  }
  if (leur.p !== u.id) return;
  leur.x = u.x;
  leur.y = u.y;
  if (spawn(u.t === s.attack, u.x, u.y)) finish(u.t, 'drapeau rapporté');
}
const ARMURES = { 'Légère': 100, 'Lourde': 250 };
let inspectedGround = null;
let moving = false;
let previewWatch = null;
const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
let s,
  selected = null,
  mode = 'move',
  item = '',
  aiBusy = false,
  epoch = 0,
  paused = false;
const $ = id => document.getElementById(id);
const log = t => {
  s.logs.unshift(t);
  s.logs = s.logs.slice(0, s.mission ? 120 : 30);
};
const unit = id => s.units.find(u => u.id === id);
// `evacue` : agent sorti de la carte en mission de campagne
const alive = u => u && u.hp > 0 && !u.evacue;
const humans = t => s.units.filter(u => u.t === t && !u.dog);
const live = t => s.units.filter(u => u.t === t && alive(u));
const at = (x, y, except) => s.units.find(u => alive(u) && u.id !== except && u.x === x && u.y === y);
const solid = (x, y) => !inside(x, y) || s.crates.includes(key(x, y));
// murs rangés dans un Set, un par tableau `s.walls` : même réponse que includes, bien plus vite pour les IA
const mursRanges = new WeakMap();
const blocked = (x, y, a, b) => {
  let m = mursRanges.get(s.walls);
  if (!m || m.n !== s.walls.length) mursRanges.set(s.walls, (m = { n: s.walls.length, set: new Set(s.walls) }));
  return m.set.has(edge(x, y, a, b));
};
const effect = (x, y, type) => s.effects.some(e => e.type === type && e.cells.includes(key(x, y)));
const current = () => unit(selected);
// Caractéristiques de l'arme d'une unité. `u.mods` (campagne : futures aptitudes, équipements, implants) s'ajoute aux
// valeurs de base { d, r, m } ; absent, ce sont exactement les valeurs du tableau W.
// RPG DE CAMPAGNE (22 décembre, expérimental) : traits, aptitudes, implants, stress, mise à terre. Ses règles sont dans
// site/campagne/rpg.js, qui remplit `Rpg` (page web et tests seulement). `rpg()` est nul partout ailleurs et en
// escarmouche : chaque point d'accroche redonne alors exactement la règle commune.
let Rpg = null;
const rpg = () => (Rpg !== null && s?.mission?.rpg ? Rpg : null);
// Actions : 2 par équipe et par tour (s.ap). En campagne, un agent peut avoir en plus des actions à lui seul (u.pa),
// dépensées en premier.
const paUnite = u => s.ap + (u?.pa || 0);
const tourFini = () => s.ap <= 0 && !live(s.turn).some(u => u.pa > 0 && !u.epuise);
function payer(n, u) {
  if (enCalme()) return void live(s.mission.camp).forEach(v => delete v.epuise); // personne ne t'a vu : rien ne coûte d'action
  if (u?.pa) {
    const k = Math.min(u.pa, n);
    u.pa -= k;
    n -= k;
  }
  s.ap = Math.max(0, s.ap - n);
}
const porteeLancer = u => 4 + (rpg()?.stat(u, 'lancer') || 0);
// coût d'une action ('ramassage', 'grenade', 'relever', 'interagir'…), puis paiement
const coutAction = (u, quoi, n = 1) => rpg()?.cout(u, quoi, n) ?? n;
const spendPour = (u, quoi, n = 1) => spend(rpg()?.consommerCout(u, quoi, n) ?? n, u);
const statsArme = u => {
  const w = rpg()?.arme(u) ?? statsArmeBase(u);
  return surButte(u) ? { ...w, r: w.r + 1 } : w;
};
const surButte = u => !u.dog && !['Nonos', 'Bouclier', 'Flammes'].includes(u.w) && enHauteur(u.x, u.y);
const statsArmeBase = u => (u.mods ? { ...W[u.w], d: W[u.w].d + (u.mods.d || 0), r: W[u.w].r + (u.mods.r || 0), m: W[u.w].m + (u.mods.m || 0) } : W[u.w]);
// points de vie maximum (hors stéroïde) et actions par tour : valeurs normales sauf réglage de campagne
const pvMax = u => (u.dog ? 1 : 2) + (u.mods?.pv || 0) + (rpg()?.stat(u, 'pv') || 0);
const actionsTour = t => s?.mission?.actions?.[t] ?? 2;
// camp joué par l'IA : Barry en escarmouche, l'adversaire du joueur en mission
const campIA = () => s?.mission?.ia ?? 'B';
const tourIA = t => !!s?.ai && t === campIA();
const mobiliteBase = u => statsArmeBase(u).m + (!u.dog && u.inv.includes(SHOES) ? 1 : 0);
const mobility = u => rpg()?.mobilite(u) ?? mobiliteBase(u);
const free = u => 2 - u.inv.length;
const carry = u => u.inv.includes('Bombe');
// La bombe appartient à l'attaque et le kit à la défense : l'autre camp ne peut pas les ramasser.
const objetDuCamp = (u, k) => (k === 'Bombe' ? u.t === s.attack : k === 'Kit' ? u.t !== s.attack : true);
// Dopant actif ou taser : l'unité ne peut que se déplacer (et frapper au poing si elle est dopée).
const gene = u => !!(u && (u.dope > 0 || u.tase || u.epuise));
const piegeEn = (x, y) => s.pieges.find(o => o.x === x && o.y === y);
// un piège ne fait rien aux agents de celui qui l'a posé (26 décembre) ; miroir dans engine.rs, `piege_contre`
const piegeContre = (t, x, y) => s.pieges.find(o => o.x === x && o.y === y && o.owner !== t);
// Un état enregistré avant les objets (partie sauvegardée, replay, salon en cours) reçoit les champs manquants.
function completerEtat() {
  if (!s || typeof s !== 'object') return;
  s.pieges ??= [];
  s.posees ??= [];
  for (let u of s.units || []) {
    u.dope ??= 0;
    u.dopeHp ??= 0;
    u.tase ??= 0;
    u.taseMove ??= false;
  }
}
// case voisine (8 directions) sans mur entre les deux ; la case visée peut être une caisse
const voisin = (u, p) => dist(u, p) === 1 && ray(u, p, { range: 1, through: true, smoke: true, empty: true });
// case libre pour poser barbelés, mine ou caisse
const casePose = (u, p, k) => inside(p.x, p.y) && voisin(u, p) && librePose(p, k);
const librePose = (p, k) =>
  !plein(p.x, p.y) &&
  !at(p.x, p.y) &&
  !piegeEn(p.x, p.y) &&
  !(s.bomb && s.bomb.x === p.x && s.bomb.y === p.y) &&
  !(k === 'Caisse' && s.drapeaux && teams.some(t => s.drapeaux[t].x === p.x && s.drapeaux[t].y === p.y)) &&
  !(k === 'Caisse' && (s.drops.some(o => o.x === p.x && o.y === p.y) || (!s.mission && p.x === CASH.x && p.y === CASH.y)));
// POSE DES OBJETS (26 décembre, en test) : après les achats et avant le placement des agents, chaque camp pose à tour de rôle
// une mine, des barbelés ou une caisse, partout sauf dans les départs et les 5 premières lignes de l'adversaire (`chezLui`).
// L'attaque commence. Tout est visible des deux camps, rien ne se reprend, et une mine posée là est
// déjà armée. On peut garder le reste pour la manche. Étape `pose`, sautée si personne n'a rien à poser : `s.shopTeam` = à qui
// de poser, `s.pose` = { fini: { J, B }, derniere: { t, k, x, y } }, effacé à la fin. Escarmouche seulement.
const POSABLES = ['Mine', 'Barbelés', 'Caisse'];
const ecartZones = (l, x, y) => Math.min(...l.map(z => Math.max(z.x - x, x - z.x - z.w + 1, z.y - y, y - z.y - z.h + 1, 0)));
// trop près de l'adversaire de `t` : les 5 premières lignes de son côté quand ses départs sont tous en haut ou tous en bas ;
// sinon (départs sur les côtés ou dans un coin), les cases à moins de 4 cases d'un départ (3 sur les petites cartes)
const LIGNES_ADVERSES = 5;
function chezLui(t, x, y) {
  const zs = t === s.attack ? deployZones.defense : deployZones.attack, b = bord(), h = hauteurCarte();
  if (zs.every(z => z.y <= b)) return y < b + LIGNES_ADVERSES;
  if (zs.every(z => z.y + z.h >= b + h)) return y >= b + h - LIGNES_ADVERSES;
  return ecartZones(zs, x, y) <= (h < 13 ? 2 : 3);
}
function caseDepart(t, k, p) {
  if (s.mission || !POSABLES.includes(k) || !inside(p.x, p.y) || spawn(true, p.x, p.y) || spawn(false, p.x, p.y) || (t && chezLui(t, p.x, p.y)) || !librePose(p, k)) return false;
  if (k !== 'Caisse') return true;
  // une caisse ne doit pas fermer le dernier passage : départs, sites et milieu restent reliés
  s.crates.push(key(p.x, p.y));
  const d = routeDistances([CASH]);
  s.crates.pop();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    if ((spawn(true, x, y) || spawn(false, x, y) || site(x, y)) && !solid(x, y) && !(x === p.x && y === p.y) && !d.has(key(x, y))) return false;
  return true;
}
function poserDepart(t, k, p) {
  const u = humans(t).find(u => alive(u) && u.inv.includes(k));
  if (!u || !caseDepart(t, k, p)) return false;
  u.inv.splice(u.inv.indexOf(k), 1);
  if (k === 'Caisse') {
    s.crates.push(key(p.x, p.y));
    s.posees.push(key(p.x, p.y));
  } else s.pieges.push({ k, x: p.x, y: p.y, owner: t, source: u.id, arme: k === 'Mine' });
  s.pose.derniere = { t, k, x: p.x, y: p.y };
  log(`${names[t]} : ${k} en ${nomCase(p.x, p.y)}.`);
  return true;
}
const aPoser = t => humans(t).flatMap(u => u.inv.filter(k => POSABLES.includes(k)));
function ouvrirPose() {
  s.stage = 'pose';
  s.pose = { fini: {}, derniere: null };
  s.shopTeam = enemy(s.attack);
  suitePose();
}
// au camp d'en face, sauf s'il n'a plus rien à poser ; quand les deux ont fini, les agents se placent
function suitePose() {
  const encore = t => !s.mission && !s.pose.fini[t] && aPoser(t).length > 0;
  for (;;) {
    const t = [enemy(s.shopTeam), s.shopTeam].find(encore);
    if (!t) break;
    s.shopTeam = t;
    if (!s.ai || t !== 'B') return;
    if (!poserDepartBot(t)) s.pose.fini[t] = true;
  }
  delete s.pose;
  s.shopTeam = 'J';
  s.stage = s.ai ? 'deploy' : 'handoff';
  if (s.ai) selected = humans('J')[0].id;
  else s.nextStage = 'deploy';
}
function jouerPose(t, k, p) {
  if (s.stage !== 'pose' || t !== s.shopTeam || !poserDepart(t, k, p)) return false;
  suitePose();
  return true;
}
function garderReste(t) {
  if (s.stage !== 'pose' || t !== s.shopTeam) return false;
  s.pose.fini[t] = true;
  suitePose();
  return true;
}
// Barry pose un objet, mine ou barbelés, là où passent le plus de chemins courts de l'adversaire vers les cases des sites
function poserDepartBot(t) {
  const k = aPoser(t).find(k => k !== 'Caisse');
  if (!k) return false;
  const cases = f => Array.from({ length: N * N }, (_, i) => ({ x: i % N, y: Math.floor(i / N) })).filter(p => !plein(p.x, p.y) && f(p));
  const notes = new Map(), buts = cases(p => site(p.x, p.y)).map(p => [p, routeDistances([p])]);
  for (const z of t === s.attack ? deployZones.defense : deployZones.attack) {
    const a = routeDistances(cases(p => inZone(z, p.x, p.y)));
    for (const [p, b] of buts) {
      const total = a.get(key(p.x, p.y)), chemin = [...b].filter(([k, d]) => d + a.get(k) + coutCase(...k.split(',').map(Number)) === total + coutCase(p.x, p.y)), largeur = {};
      for (const [, d] of chemin) largeur[d] = (largeur[d] || 0) + 1;
      for (const [k, d] of chemin) notes.set(k, (notes.get(k) || 0) + 1 / largeur[d] / (1 + total));
    }
  }
  const choix = [...notes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k]) => k.split(',').map(Number));
  const c = choix.find(([x, y]) => caseDepart(t, k, { x, y }));
  return !!c && poserDepart(t, k, { x: c[0], y: c[1] });
}
// MODE DE JEU (13 décembre) : « chrono » (chronomètre en temps réel, par défaut, inchangé) ou « tours » (compteur de tours).
// Compteur de tours : il part de `avant` (40) et baisse de 1 à la fin de chaque tour des ATTAQUANTS ; à la pose de la
// bombe il repart à `apres` (40) et baisse de 1 à la fin de chaque tour des DÉFENSEURS. Les actions, réactions et
// tirs de surveillance ne le font jamais baisser. À 0 : manche perdue pour le camp sous pression (bombe non posée →
// défenseurs ; bombe active → elle explose, attaquants). Le temps réel ne compte pas dans ce mode.
// RYTHME (15 décembre, phase de test) : rapide, moyen ou lent, pour les deux modes. Chronomètre : temps pour poser
// et temps pour désamorcer (3, 5 ou 10 min). Compteur de tours : tours avant et après la pose (20, 30 ou 40).
// « lent » est le réglage d'avant (10 min / 40 tours) : rien n'est enregistré dans l'état pour lui.
// MODE RÉALISTE (15 décembre, phase de test) : les armes à feu tirent à 360°, sur toute case dans un CERCLE de rayon
// égal à la portée (écart en largeur² + écart en hauteur² ≤ portée² : 4 de portée = 48 cases, 3 = 28 ; en diagonale
// pure, 2 cases seulement pour une portée 3 ou 4), si la ligne de tir est dégagée (voir `ray`).
// Pareil pour le lance-flammes (il brûle la ligne tireur → case visée, prolongée jusqu'au bord du cercle de 3 : voir
// `ligneFlammes`) et le lasso (cercle de 3). Taser et couteau : les 8 cases voisines, déjà dans toutes les directions.
// Surveillance et grenades ne changent pas.
const RYTHMES = { rapide: { chrono: 180, tours: 20 }, moyen: { chrono: 300, tours: 30 }, lent: { chrono: 600, tours: 40 } };
const TOURS_DEFAUT = { avant: 40, apres: 40 },
  SECONDES_PAR_TOUR = 16; // horloge indicative pour les IA (un tour de 2 actions ≈ 16 s du mode chrono)
let optionsPartie = null; // choix du menu (page) ; null : reprendre le mode de la partie en cours (serveur)
// options normalisées { mode, rythme, realiste, avant, apres } ; null quand tout est au réglage d'avant
function modePartie(o) {
  if (!o || typeof o !== 'object') return null;
  const rythme = Object.hasOwn(RYTHMES, o.rythme) ? o.rythme : 'lent',
    realiste = o.realiste === true,
    enTest = o.drapeau === true || o.armure === true ? { drapeau: o.drapeau === true, armure: o.armure === true } : null,
    carte = carteDe(o.carte) ? { carte: o.carte } : o.taille === 15 ? { taille: 15 } : null,
    petit = carte || enTest ? { ...carte, ...enTest } : null;
  if (o.mode !== 'tours') return rythme === 'lent' && !realiste && !petit ? null : { mode: 'chrono', rythme, realiste, ...petit };
  const d = RYTHMES[rythme].tours,
    n = v => (Number.isInteger(+v) && +v >= 1 && +v <= 99 && v !== '' && v !== null && v !== undefined ? +v : d);
  return { mode: 'tours', rythme, realiste, avant: n(o.avant), apres: n(o.apres), ...petit };
}
const realiste = () => s?.realiste === true;
const chronoDepart = () => (s.mode === 'tours' ? 600 : RYTHMES[s.rythme]?.chrono ?? 600);
function toursPression() {
  return s.bomb ? enemy(s.attack) : s.attack;
}
function majCompteur(n) {
  s.tours = Math.max(0, n);
  s.clock[s.bomb ? 'defuse' : 'attack'] = Math.min(600, s.tours * SECONDES_PAR_TOUR);
}
function fresh(ai = true, options) {
  const choix =
    options !== undefined
      ? modePartie(options)
      : optionsPartie
        ? modePartie(optionsPartie)
        : s
          ? modePartie({ mode: s.mode, ...s.toursMax, rythme: s.rythme, realiste: s.realiste, taille: s.bord ? 15 : 17, carte: s.carte, ...s.test })
          : null;
  moving = false;
  epoch++;
  aiBusy = false;
  paused = false;
  s = {
    ai,
    round: 1,
    score: { J: 0, B: 0 },
    money: { J: 750, B: 750 },
    attack: 'J',
    turn: 'B',
    ap: 2,
    stage: 'shop',
    shopTeam: 'J',
    units: [],
    walls: [...baseWalls],
    crates: [...baseCrates],
    effects: [],
    pending: [],
    drops: [],
    pieges: [],
    posees: [],
    brief: true,
    bomb: null,
    clock: { attack: 600, defuse: 600 },
    turnTime: 40,
    logs: [],
    winner: null,
    roundWinner: null
  };
  if (choix?.mode === 'tours') Object.assign(s, { mode: 'tours', toursMax: { avant: choix.avant, apres: choix.apres } });
  if (choix && choix.rythme !== 'lent') s.rythme = choix.rythme;
  if (choix?.realiste) s.realiste = true;
  if (choix?.taille === 15) s.bord = 1;
  if (choix?.carte) s.carte = choix.carte;
  if (choix?.drapeau || choix?.armure) s.test = { drapeau: choix.drapeau, armure: choix.armure };
  for (const t of teams)
    for (let i = 1; i <= 5; i++)
      s.units.push({
        id: t + i,
        t,
        dog: false,
        x: -1,
        y: -1,
        hp: 2,
        armor: 0,
        w: 'Pistolet',
        inv: [],
        loaded: true,
        cad: 0,
        watch: null,
        shield: 0,
        blind: 0,
        dope: 0,
        dopeHp: 0,
        tase: 0,
        taseMove: false
      });
  prepareRound(true);
}
// OBJETS QUI RESTENT (26 décembre, en test) : mines pas encore explosées, barbelés et caisses posés gardent leur case à la
// manche suivante. Les équipes changent de bout : ce qui se trouve alors dans un départ, ou dans la zone interdite de
// l'adversaire de son propriétaire (`chezLui`), est retiré, comme une caisse qui fermerait un passage. Le reste du décor
// revient à neuf. Une caisse n'appartient à personne.
function remettreObjets(pieges, posees) {
  let perdus = 0;
  for (const k of posees) {
    const [x, y] = k.split(',').map(Number);
    if (caseDepart(null, 'Caisse', { x, y })) {
      s.crates.push(k);
      s.posees.push(k);
    } else perdus++;
  }
  for (const o of pieges)
    if (caseDepart(o.owner, o.k, o)) s.pieges.push({ ...o, arme: o.k === 'Mine' });
    else perdus++;
  if (perdus) log(perdus === 1 ? 'Un objet trop près d’un départ est retiré.' : `${perdus} objets trop près d’un départ sont retirés.`);
}
function prepareRound(first = false) {
  const restes = first ? [[], []] : [s.pieges || [], s.posees || []];
  s.insurance = { seq: 0, lost: [], settled: false };
  s.walk = null;
  inspectedGround = null;
  s.ledger = null;
  ledger();
  fx = [];
  inspected = null;
  s.attack = s.round % 2 ? 'J' : 'B';
  s.turn = enemy(s.attack);
  s.ap = 2;
  s.stage = 'shop';
  s.shopTeam = 'J';
  s.roundWinner = null;
  s.walls = carteDuel() ? mursDepuis(carteDuel().segments) : [...baseWalls];
  s.crates = caissesDepart(carteDuel());
  s.effects = [];
  s.pending = [];
  s.drops = [];
  delete s.pose;
  s.pieges = [];
  s.posees = [];
  s.brief = !s.test?.armure;
  if (s.test?.armure) s.armureMilieu = 0;
  if (s.test?.drapeau) poserDrapeaux();
  s.bomb = null;
  s.clock = { attack: chronoDepart(), defuse: chronoDepart() };
  s.turnTime = 40;
  if (s.mode === 'tours') majCompteur(s.toursMax.avant);
  s.units = s.units.filter(u => !u.dog);
  for (const u of s.units) {
    delete u.weaponInsuranceIds;
    delete u.cargoInsuranceIds;
    if (!alive(u)) {
      u.w = 'Pistolet';
      u.armor = 0;
      u.inv = [];
    }
    u.inv = u.inv.filter(v => v !== 'Bombe');
    Object.assign(u, { hp: 2, x: -1, y: -1, loaded: true, cad: 0, watch: null, blind: 0, dope: 0, dopeHp: 0, tase: 0, taseMove: false });
  }
  remettreObjets(...restes);
  const def = humans(enemy(s.attack));
  let kit = def.find(u => free(u) > 0);
  if (kit) kit.inv.push('Kit');
  else if (!def.some(u => u.inv.includes('Kit'))) {
    def[0].inv.pop();
    def[0].inv.push('Kit');
    log('Kit gratuit : un accessoire a été remplacé (prototype).');
  }
  let carrier = humans(s.attack).find(u => free(u) > 0);
  if (!carrier) {
    carrier = humans(s.attack)[0];
    carrier.inv.pop();
  }
  carrier.inv.push('Bombe');
  for (let u of s.units)
    u.shopOrigin = { w: u.w, armor: u.armor, inv: [...u.inv], loaded: u.loaded, cad: u.cad };
  selected = humans('J')[0].id;
  mode = 'move';
  log(`Round ${s.round} : ${names[s.attack]} attaquent.`);
  render();
}
function shopReset(t) {
  if (s.stage !== 'shop' || t !== s.shopTeam) return false;
  let own = humans(t);
  if (!own.length || own.some(u => !u.shopOrigin)) return false;
  let a = ledger()[t];
  for (let u of own) {
    let o = u.shopOrigin;
    Object.assign(u, { w: o.w, armor: o.armor, inv: [...o.inv], loaded: o.loaded, cad: o.cad });
  }
  s.money[t] = a.start;
  a.shop = 0;
  log(names[t] + ' : achats et transferts du round annulés.');
  render();
  return true;
}
function shopBuy(u, k) {
  if (!u || s.stage !== 'shop' || u.t !== s.shopTeam) return;
  let cost = 0;
  if (W[k] && k !== 'Chien') {
    if (u.w === k) return;
    cost = W[k].p;
    if (s.money[u.t] < cost) return;
    u.w = k;
    u.loaded = true;
    u.cad = 0;
  } else if (k === 'Légère' || k === 'Lourde') {
    let target = k === 'Légère' ? 1 : 2;
    if (u.armor >= target) return;
    cost = ARMURES[k];
    if (s.money[u.t] < cost) return;
    u.armor = target;
  } else if (k in accessories || k in OBJETS) {
    cost = prixObjet(k);
    if (free(u) <= 0 || s.money[u.t] < cost || (k === SHOES && u.inv.includes(SHOES))) return;
    u.inv.push(k);
  } else return;
  pay(u.t, cost);
  render();
}
function transferShop(u, v, kind, i) {
  if (u === v) return;
  if (kind === 'weapon') {
    [u.w, v.w] = [v.w, u.w];
  } else if (kind === 'armor') {
    [u.armor, v.armor] = [v.armor, u.armor];
  } else if (free(v) > 0 && !(u.inv[i] === SHOES && v.inv.includes(SHOES))) {
    v.inv.push(u.inv.splice(i, 1)[0]);
  }
  render();
}
function deployDefaults(t) {
  const list = humans(t),
    a = slots(t === s.attack);
  s.units = s.units.filter(u => !u.dog || u.t !== t);
  let dogs = [];
  for (const u of list)
    if (u.w === 'Nonos')
      for (let i = 1; i <= 3; i++)
        dogs.push({
          id: u.id + 'c' + i,
          t,
          dog: true,
          hp: 1,
          armor: 0,
          w: 'Chien',
          inv: [],
          loaded: true,
          cad: 0,
          watch: null,
          blind: 0,
          shield: 0,
          dope: 0,
          dopeHp: 0,
          tase: 0,
          taseMove: false
        });
  // RÈGLE (15 décembre) : la zone de départ n’a que 16 cases. Les chiens en trop (4 Nonos ou plus) ne sont pas
  // créés : avant, le dernier restait « vivant » hors de la carte, l'équipe ne pouvait plus être éliminée et Barry plantait.
  dogs = dogs.slice(0, Math.max(0, a.length - list.length));
  s.units.push(...dogs);
  const zs = deployZones[t === s.attack ? 'attack' : 'defense'];
  const groups = zs.map(z => {
    let goals = Array.from({ length: N * N }, (_, i) => ({ x: i % N, y: Math.floor(i / N) })).filter(
      p => site(p.x, p.y) === z.site
    );
    let d = routeDistances(goals);
    return a
      .filter(p => inZone(z, p.x, p.y))
      .sort(
        (p, q) => (d.get(key(p.x, p.y)) ?? 999) - (d.get(key(q.x, q.y)) ?? 999) || p.y - q.y || p.x - q.x
      );
  });
  const preferred = [];
  for (let i = 0; i < 8; i++) for (let g of groups) if (g[i]) preferred.push(g[i]);
  [...list, ...dogs].forEach((u, i) => Object.assign(u, preferred[i]));
  for (const u of list) u.shield = t === s.attack ? 0 : 4;
}
function aiShop(t) {
  for (const u of humans(t)) {
    if (u.w !== 'Pistolet') continue;
    let choices = ['Pompe', 'Assaut', 'Double', 'AWP'];
    let k = choices[(Number(u.id[1]) - 1 + s.round) % choices.length];
    if (s.money[t] >= W[k].p) {
      u.w = k;
      pay(t, W[k].p);
      break;
    }
  }
  if (s.money[t] >= 150) {
    let u =
      humans(t).find(
        u =>
          free(u) > 0 &&
          !u.inv.includes(SHOES) &&
          (carry(u) || u.w === 'Bouclier' || u.w === 'AWP' || u.w === 'Minigun')
      ) || humans(t).find(u => free(u) > 0 && !u.inv.includes(SHOES));
    if (u) {
      u.inv.push(SHOES);
      pay(t, 150);
    }
  }
  if (s.money[t] >= 50) {
    let u = humans(t).find(u => free(u) > 0);
    if (u) {
      u.inv.push('Fumigène');
      pay(t, 50);
    }
  }
}
function nextShop() {
  let t = s.shopTeam;
  for (let u of humans(t)) delete u.shopOrigin;
  deployDefaults(t);
  if (t === 'J' && s.ai) {
    s.shopTeam = 'B';
    aiShop('B');
    for (let u of humans('B')) delete u.shopOrigin;
    deployDefaults('B');
    ouvrirPose();
  } else if (t === 'J') {
    s.stage = 'handoff';
    s.nextStage = 'shop';
    s.shopTeam = 'B';
  } else ouvrirPose();
  render();
}
function nextDeploy() {
  if (s.shopTeam === 'J' && !s.ai) {
    s.stage = 'handoff';
    s.nextStage = 'deploy';
    s.shopTeam = 'B';
  } else {
    s.stage = 'play';
    selected = null;
    mode = 'move';
    log(`${names[s.turn]} commencent.`);
    rpg()?.debutTour(s.turn);
  }
  render();
  schedule();
}
// Ligne de tir case par case. Alignée (ligne, colonne, diagonale) : comme toujours. Avec `libre` (mode réaliste),
// la portée est un cercle (dx² + dy² ≤ portée²) et la cible peut être hors alignement : la ligne va du centre du tireur au centre de la cible ; elle avance d'une
// case en largeur ou en hauteur selon le côté de la case qu'elle traverse, en diagonale quand elle passe pile par un
// coin (alors, comme une diagonale ordinaire, un mur ou deux obstacles autour de ce coin bloquent).
function ray(a, b, { range = 99, through = false, smoke = false, empty = false, libre = false } = {}) {
  if (!inside(b.x, b.y) || (!libre && !aligned(a, b)) || dist(a, b) === 0) return false;
  if (libre ? (b.x - a.x) ** 2 + (b.y - a.y) ** 2 > range * range : dist(a, b) > range) return false;
  const nx = Math.abs(b.x - a.x),
    ny = Math.abs(b.y - a.y),
    sx = Math.sign(b.x - a.x),
    sy = Math.sign(b.y - a.y);
  let x = a.x,
    y = a.y,
    ix = 0,
    iy = 0;
  if (!smoke && effect(x, y, 'smoke')) return false;
  const h = carteDuel()?.hauteurs, butte = h && !h.has(key(a.x, a.y)) && !h.has(key(b.x, b.y)); // la butte cache entre deux cases basses
  while (ix < nx || iy < ny) {
    const c = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx,
      dx = c <= 0 ? sx : 0,
      dy = c >= 0 ? sy : 0;
    if (dx) ix++;
    if (dy) iy++;
    const nx2 = x + dx,
      ny2 = y + dy,
      fin = ix === nx && iy === ny;
    if (solid(nx2, ny2) && !(empty && fin && s.crates.includes(key(nx2, ny2)))) return false;
    if (butte && h.has(key(nx2, ny2))) return false;
    if (dx && dy) {
      if (
        blocked(x, y, nx2, y) ||
        blocked(x, y, x, ny2) ||
        blocked(nx2, y, nx2, ny2) ||
        blocked(x, ny2, nx2, ny2) ||
        (solid(nx2, y) && solid(x, ny2))
      )
        return false;
    } else if (blocked(x, y, nx2, ny2)) return false;
    if (!smoke && effect(nx2, ny2, 'smoke')) return false;
    if (!through && !fin) {
      let w2 = at(nx2, ny2, a.id);
      if (w2 && w2.t !== a.t) return false;
    }
    x = nx2;
    y = ny2;
  }
  return true;
}
function paths(u, limit = mobility(u), noOccupied = false) {
  // files[n] : cases atteintes pour n pas, dans l'ordre ; sans boue, une avance ordinaire de proche en proche
  let files = [[{ x: u.x, y: u.y, p: [] }]],
    seen = new Map([[key(u.x, u.y), []]]);
  for (let n = 0; n < limit; n++) for (const { x, y, p } of files[n] || []) {
    for (let [dx, dy] of orth) {
      let a = x + dx,
        b = y + dy,
        k = key(a, b);
      if (plein(a, b) || passageFerme(x, y, a, b) || seen.has(k) || (noOccupied && at(a, b, u.id))) continue;
      let np = [...p, { x: a, y: b }], m = n + coutCase(a, b);
      if (m > limit) continue;
      seen.set(k, np);
      (files[m] ??= []).push({ x: a, y: b, p: np });
    }
  }
  seen.delete(key(u.x, u.y));
  for (let k of [...seen.keys()]) {
    let [x, y] = k.split(',').map(Number);
    if (at(x, y, u.id)) seen.delete(k);
  }
  return seen;
}
function movementLeft(u) {
  return s.walk?.id === u.id ? s.walk.left : mobility(u);
}
function walkPaths(u) {
  return paths(u, movementLeft(u), true);
}
function walkClose() {
  s.walk = null;
}
function canStartWalk(u) {
  return (
    s.stage === 'play' &&
    alive(u) &&
    u.t === s.turn &&
    !u.epuise &&
    ((s.walk?.id === u.id && s.walk.left > 0) || (paUnite(u) > 0 && !(u.tase && u.taseMove)))
  );
}
function walkStep(u, p, hook = () => {}) {
  if (
    !canStartWalk(u) ||
    man(u, p) !== 1 ||
    plein(p.x, p.y) ||
    coutCase(p.x, p.y) > movementLeft(u) ||
    passageFerme(u.x, u.y, p.x, p.y) ||
    at(p.x, p.y, u.id)
  )
    return false;
  if (s.walk?.id !== u.id) {
    walkClose();
    payer(rpg()?.consommerCout(u, 'deplacement', 1) ?? 1, u);
    s.walk = { id: u.id, left: mobility(u), total: mobility(u) };
    rpg()?.deplacement(u);
    u.watch = null;
    if (u.tase) u.taseMove = true;
  }
  s.walk.left -= coutCase(p.x, p.y);
  movementStep(u, p);
  hook(u, p);
  if (s.stage !== 'play' || !alive(u) || !s.walk || s.walk.left === 0 || (carteDuel()?.boues && !walkPaths(u).size)) {
    walkClose();
    if (s.stage === 'play' && tourFini()) endTurn();
  }
  return true;
}
function finishWalk() {
  if (!s.walk) return false;
  walkClose();
  if (s.stage === 'play' && tourFini()) endTurn();
  else render();
  return true;
}
function area(p) {
  let out = [];
  for (let y = p.y - 1; y <= p.y + 1; y++)
    for (let x = p.x - 1; x <= p.x + 1; x++) {
      if (!inside(x, y)) continue;
      if ((x === p.x && y === p.y) || ray(p, { x, y }, { range: 1, through: true, smoke: true, empty: true }))
        out.push(key(x, y));
    }
  return out;
}
function drop(u, k) {
  let o = { x: u.x, y: u.y, k };
  let ids = (u.dog ? u.cargoInsuranceIds : u.weaponInsuranceIds) || [];
  let value = itemValue(k);
  if (value > 0) {
    let existing = ids.find(id => {
      let r = insurance().lost.find(e => e.id === id);
      return r && r.t === u.t && !r.recovered;
    });
    if (!existing) ids = [...ids, insureLoss(u.t, k, value)];
    o.insuranceIds = ids.filter(Boolean);
  }
  if (u.dog) delete u.cargoInsuranceIds;
  else if (W[k]) delete u.weaponInsuranceIds;
  if (W[k] && u.wm) o.mod = u.wm; // modification d'atelier (campagne) : elle suit l'arme
  s.drops.push(o);
  if (W[k] && k !== 'Chien')
    log(u.id + ' laisse ' + k + ' au sol en ' + nomCase(u.x, u.y) + '.');
}
function kill(u, source, knife = false) {
  if (!alive(u)) return;
  if (rpg()?.tomber(u, source)) return; // campagne : à terre, pas encore mort
  onKill(u);
  u.hp = 0;
  u.watch = null;
  if (!u.dog) drop(u, u.w);
  for (const k of u.inv) {
    if (k === 'Bombe' || k === 'Kit' || u.dog) drop(u, k);
    else insureLoss(u.t, k, itemValue(k));
  }
  if (!u.dog && u.armor > 0) insureLoss(u.t, 'Armure restante', u.armor * 100);
  u.inv = [];
  if (s.drapeaux) for (const t of teams) if (s.drapeaux[t].p === u.id) {
    s.drapeaux[t].p = null;
    log(`Le drapeau de ${names[t]} est à terre.`);
  }
  if (source && source.t !== u.t)
    earn(source.t, u.dog ? 'dogs' : knife ? 'knife' : 'kills', u.dog ? 0 : knife ? 150 : 50);
  log(`${u.id} éliminé.`);
  rpg()?.mort(u, source, knife);
}
function damage(u, d, source, { knife = false, ballistic = false, from = null, pierce = false, feu = false, souffle = false } = {}) {
  if (!alive(u)) return;
  if (u.dort) reveiller(u.groupe);
  if (u.w === 'Bouclier' && (from || source)) {
    let dr = direction(u, from || source);
    if ([u.shield, (u.shield + 1) % 8, (u.shield + 7) % 8].includes(dr)) {
      animate(source, u, 'blocked', 'BLOQUÉ');
      log(`${u.id} bloque ${knife ? 'le couteau' : 'le tir'}.`);
      return;
    }
  }
  const r = rpg();
  if (r) {
    d = r.degatsSubis(u, d, source, { knife, feu, souffle });
    if (d <= 0) return;
  }
  animate(u, u, 'damage', '−' + Math.min(d, knife || pierce ? u.hp : u.hp + u.armor));
  let n = d;
  if (!knife && !pierce) {
    let a = Math.min(u.armor, n);
    u.armor -= a;
    n -= a;
  }
  if (r && n >= u.hp && r.survit(u)) n = u.hp - 1;
  if (u.dopeHp > 0) u.dopeHp -= Math.min(u.dopeHp, n); // le PV temporaire du dopant part en premier
  if (n >= u.hp) {
    // ceinture explosive : tout dégât mortel (sauf le couteau) la fait exploser sur la case du porteur
    const ceinture = !knife && !u.dog && u.inv.includes('Ceinture explosive');
    kill(u, source, knife);
    if (ceinture && !u.aTerre) {
      animate(u, u, 'beltShot', 'CEINTURE !');
      log(`${u.id} : la ceinture explosive se déclenche.`);
      noteCause('Ceinture explosive');
      explosion({ x: u.x, y: u.y }, u);
    }
  } else u.hp -= n;
  log(`${u.id} : ${d} dégât(s).`);
  r?.blesse(u, n, source, { knife, feu, souffle });
}
function finish(t, why) {
  if (s.stage !== 'play') return;
  if (s.mission) return finirMission(t, why);
  settleInsurance();
  s.score[t]++;
  earn(t, 'result', 400);
  earn(enemy(t), 'result', 500);
  s.roundWinner = t;
  s.stage = s.score[t] >= 3 ? 'matchEnd' : 'roundEnd';
  if (s.stage === 'matchEnd') s.winner = t;
  log(`${names[t]} gagnent : ${why}.`);
  selected = null;
}
function check() {
  if (s.stage !== 'play') return;
  retourAuCalme();
  if (s.mission) return verifierMission();
  let def = enemy(s.attack),
    a = humans(s.attack).some(alive),
    d = humans(def).some(alive);
  if (!d) {
    finish(s.attack, 'défense éliminée');
    return;
  }
  if (!a && !s.bomb) {
    finish(def, 'attaque éliminée');
    return;
  }
  if (s.bomb && !live(def).some(u => u.inv.includes('Kit')) && !s.drops.some(o => o.k === 'Kit'))
    finish(s.attack, 'aucun kit disponible');
}
function canAttack(u, p, kind = 'shoot') {
  if (u?.w === 'Roquettes' && kind !== 'knife') {
    const foe = at(p.x, p.y, u.id);
    if (!foe || !alive(foe) || foe.t === u.t) return false;
  }
  if (!alive(u) || u.vip || !inside(p.x, p.y) || (!aligned(u, p) && !realiste()) || dist(u, p) === 0) return false;
  if (kind === 'poing')
    return !u.dog && u.dope > 0 && !u.tase && !!at(p.x, p.y, u.id) && dist(u, p) === 1 && ray(u, p, { range: 1, smoke: true });
  if (gene(u)) return false;
  let v = at(p.x, p.y, u.id),
    melee = kind === 'knife' || u.dog || u.w === 'Nonos' || u.w === 'Bouclier';
  if (melee) {
    if (kind === 'knife' && (u.w === 'Bouclier' || u.dog)) return false;
    if (u.blind && kind !== 'knife' && !u.dog) return false;
    return !!v && dist(u, p) === 1 && ray(u, p, { range: 1, smoke: true });
  }
  if (u.blind || !u.loaded) return false;
  if (u.w === 'AWP' && live(enemy(u.t)).some(e => dist(u, e) <= 1) && !rpg()?.regle(u, 'boutPortant')) return false;
  if (u.w === 'Flammes')
    return realiste()
      ? ligneFlammes(u, p).includes(key(p.x, p.y))
      : dist(u, p) <= 3 && ray(u, p, { range: 3, through: true, smoke: true });
  return (u.w === 'Roquettes' || !!v) && ray(u, p, { range: statsArme(u).r, empty: u.w === 'Roquettes', libre: realiste() });
}
function explosion(p, source, d = 2) {
  bruit(p);
  const cells = area(p);
  animate(p, p, 'fire', 'BOUM');
  for (const v of s.units)
    if (alive(v) && cells.includes(key(v.x, v.y)))
      damage(v, d, source, { from: v.x === p.x && v.y === p.y ? null : p, souffle: true });
  const destroyed = new Set(cells);
  for (let v of vehiculesCarte()) if (v.cells.some(k => destroyed.has(k))) for (let k of v.cells) destroyed.add(k);
  s.crates = s.crates.filter(k => !destroyed.has(k));
  s.posees = s.posees.filter(k => !destroyed.has(k));
  log('Explosion : zone résolue.');
}
// mode réaliste : cases brûlées par le lance-flammes. Même ligne que `ray`, du tireur vers la case visée, prolongée
// tant que la case suivante reste dans le cercle de portée 3 ; elle s'arrête au premier mur ou obstacle (les unités
// et la fumée ne l'arrêtent pas, comme en ligne droite).
function ligneFlammes(u, p) {
  const nx = Math.abs(p.x - u.x),
    ny = Math.abs(p.y - u.y),
    sx = Math.sign(p.x - u.x),
    sy = Math.sign(p.y - u.y),
    out = [];
  if (!nx && !ny) return out;
  let x = u.x,
    y = u.y,
    ix = 0,
    iy = 0;
  for (;;) {
    const c = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx,
      dx = c <= 0 ? sx : 0,
      dy = c >= 0 ? sy : 0,
      x2 = x + dx,
      y2 = y + dy;
    if ((x2 - u.x) ** 2 + (y2 - u.y) ** 2 > 9 || solid(x2, y2)) break;
    if (dx && dy) {
      if (
        blocked(x, y, x2, y) ||
        blocked(x, y, x, y2) ||
        blocked(x2, y, x2, y2) ||
        blocked(x, y2, x2, y2) ||
        (solid(x2, y) && solid(x, y2))
      )
        break;
    } else if (blocked(x, y, x2, y2)) break;
    if (dx) ix++;
    if (dy) iy++;
    x = x2;
    y = y2;
    out.push(key(x, y));
  }
  return out;
}
function fireLine(u, p) {
  if (realiste()) {
    const cells = ligneFlammes(u, p);
    for (const k of cells) {
      const [x, y] = k.split(',').map(Number),
        v = at(x, y);
      if (v) damage(v, 1, u, { pierce: true, feu: true });
    }
    s.effects.push({ type: 'fire', cells, owner: u.t, left: 2, source: u.id, flame: true, fd: direction(u, p) });
    return;
  }
  let dx = Math.sign(p.x - u.x),
    dy = Math.sign(p.y - u.y),
    cells = [];
  for (let i = 1; i <= 3; i++) {
    let q = { x: u.x + dx * i, y: u.y + dy * i };
    if (!ray(u, q, { range: 3, through: true, smoke: true })) break;
    cells.push(key(q.x, q.y));
    let v = at(q.x, q.y);
    if (v) damage(v, 1, u, { pierce: true, feu: true });
  }
  s.effects.push({
    type: 'fire',
    cells,
    owner: u.t,
    left: 2,
    source: u.id,
    flame: true,
    fd: direction(u, p)
  });
}
function attack(u, p, kind = 'shoot', reaction = false) {
  if (!canAttack(u, p, kind)) return false;
  let v = reaction && p.id ? unit(p.id) : at(p.x, p.y, u.id);
  u.watch = null;
  if (!['knife', 'poing'].includes(kind)) bruit(u);
  noteCause(kind === 'knife' ? 'Couteau' : kind === 'poing' ? 'Poing' : u.w);
  animate(u, p, kind === 'knife' ? 'knife' : kind === 'poing' ? 'punch' : u.w === 'Flammes' ? 'flameJet' : 'shot');
  if (kind === 'poing') {
    damage(v, 2, u);
  } else if (kind === 'knife') {
    damage(v, rpg()?.attaque(u, v, 1, kind, reaction).d ?? 1, u, { knife: true });
  } else if (u.w === 'Roquettes') {
    u.loaded = false;
    explosion(p, u);
  } else if (u.w === 'Flammes') {
    fireLine(u, p);
  } else if (u.w === 'Double' && !reaction) {
    let targets = v && v.t === u.t ? [v] : live(enemy(u.t)).filter(e => canAttack(u, e));
    const plan = targets.map(e => rpg()?.attaque(u, e, 1, kind, false, targets.length > 1) ?? { d: 1, perce: false });
    targets.forEach((e, i) => {
      animate(u, e);
      damage(e, plan[i].d, u, { ballistic: true, pierce: plan[i].perce });
    });
  } else {
    let d =
      kind === 'burst'
        ? 3
        : u.w === 'Minigun'
          ? Math.min(u.cad + 1, 3)
          : u.w === 'Double' && reaction
            ? 2
            : statsArme(u).d;
    if (u.w === 'Minigun') u.cad = Math.min(u.cad + 1, 3);
    if (statsArme(u).reload) u.loaded = false;
    const plan = rpg()?.attaque(u, v, d, kind, reaction) ?? { d, perce: false };
    damage(v, plan.d, u, { ballistic: !['Chien', 'Nonos', 'Bouclier'].includes(u.w), pierce: plan.perce });
  }
  rpg()?.apresAttaque(u, v, kind, reaction);
  check();
  return true;
}
// directions couvertes par une surveillance : une seule, sauf angle élargi en campagne
const anglesSurveilles = (u, d) => rpg()?.angles(u, d) ?? [d];
function watchTarget(u, d = u.watch) {
  return live(enemy(u.t))
    .filter(v => anglesSurveilles(u, d).includes(direction(u, v)) && aligned(u, v) && canAttack(u, v))
    .sort((a, b) => dist(u, a) - dist(u, b) || a.id.localeCompare(b.id))[0];
}
function reactions() {
  let guard = 0;
  while (s.stage === 'play' && guard++ < 50) {
    const candidates = s.units.filter(u => alive(u) && u.t !== s.turn && u.watch !== null && watchTarget(u));
    if (!candidates.length) break;
    let u = candidates[0],
      v = watchTarget(u);
    const d = u.watch,
      r = rpg();
    if (r?.esquive(v, u)) {
      u.watch = null;
      continue;
    }
    attack(u, v, 'shoot', true);
    r?.apresReaction(u, d);
  }
}
function movementStep(u, q) {
  let occupied = at(q.x, q.y, u.id),
    prev = { x: u.x, y: u.y };
  u.x = q.x;
  u.y = q.y;
  let e = s.effects.find(e => e.type === 'fire' && e.cells.includes(key(q.x, q.y)));
  if (e) noteCause(e.flame ? 'Flammes' : 'Molotov');
  if (e) damage(u, 1, unit(e.source) || { t: e.owner }, { pierce: !!e.flame, from: { x: u.x, y: u.y }, feu: true });
  entrerPiege(u);
  reactions();
  entrerDrapeau(u);
  reperage();
  if (!alive(u) && occupied) {
    u.x = prev.x;
    u.y = prev.y;
  }
  check();
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function moveAnimated(u, path) {
  if (moving || !path.length || s.stage !== 'play') return;
  moving = true;
  rpg()?.deplacement(u);
  let serial = epoch;
  u.watch = null;
  try {
    for (let q of path) {
      if (serial !== epoch || !alive(u) || s.stage !== 'play') break;
      render();
      let board = document.querySelector('.board'),
        from = board?.querySelector('[data-pos="' + key(u.x, u.y) + '"]'),
        to = board?.querySelector('[data-pos="' + key(q.x, q.y) + '"]'),
        pawn = from?.querySelector('.pawn');
      if (board && from && to && pawn) {
        let a = pawn.getBoundingClientRect(),
          b = board.getBoundingClientRect(),
          f = from.getBoundingClientRect(),
          z = to.getBoundingClientRect(),
          ghost = pawn.cloneNode(true);
        ghost.classList.add('movingPawn');
        Object.assign(ghost.style, {
          left: a.left - b.left - board.clientLeft + 'px',
          top: a.top - b.top - board.clientTop + 'px',
          width: a.width + 'px',
          height: a.height + 'px'
        });
        pawn.style.visibility = 'hidden';
        board.append(ghost);
        ghost.getBoundingClientRect();
        ghost.style.transform = 'translate(' + (z.left - f.left) + 'px,' + (z.top - f.top) + 'px)';
        await wait(170);
      } else await wait(170);
      if (serial !== epoch) return;
      let before = u.hp + u.armor,
        oldFx = fx.length;
      movementStep(u, q);
      render();
      if (before !== u.hp + u.armor || fx.length !== oldFx) {
        await wait(420);
        if (serial !== epoch) return;
      }
    }
    if (serial === epoch) log(u.id + ' se déplace.');
  } finally {
    if (serial === epoch) {
      moving = false;
      spendPour(u, 'deplacement');
    }
  }
}
function move(u, p) {
  u.watch = null;
  rpg()?.deplacement(u);
  for (let q of p) {
    if (!alive(u) || s.stage !== 'play') break;
    movementStep(u, q);
  }
  log(u.id + ' se déplace.');
}
function molotovArea(p) {
  return [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1]
  ]
    .map(([a, b]) => ({ x: p.x + a, y: p.y + b }))
    .filter(
      q =>
        inside(q.x, q.y) &&
        ((q.x === p.x && q.y === p.y) || ray(p, q, { range: 1, through: true, smoke: true, empty: true }))
    )
    .map(q => key(q.x, q.y));
}
function throwGrenade(u, p, k) {
  if (
    gene(u) ||
    !u.inv.includes(k) ||
    !['Explosive', 'Fumigène', 'Flashbang', 'Molotov'].includes(k) ||
    man(u, p) > porteeLancer(u) ||
    man(u, p) === 0 ||
    plein(p.x, p.y)
  )
    return false;
  onToss(u, p, k);
  if (!rpg()?.grenadeGardee(u, k)) u.inv.splice(u.inv.indexOf(k), 1);
  u.watch = null;
  if (k === 'Fumigène' || k === 'Molotov') {
    s.effects.push({
      type: k === 'Fumigène' ? 'smoke' : 'fire',
      cells: k === 'Molotov' ? molotovArea(p) : area(p),
      owner: u.t,
      left: 2,
      source: u.id
    });
  } else s.pending.push({ type: k, x: p.x, y: p.y, owner: u.t, source: u.id });
  log(`${u.id} lance ${k}.`);
  reactions();
  return true;
}
// RÈGLE (15 décembre) : se rendre. Le camp qui joue peut abandonner la manche : l'adversaire la gagne
// (mêmes gains qu'une victoire au temps) et les unités encore en vie gardent leur équipement pour la manche suivante.
function peutAbandonner(t) {
  return s.stage === 'play' && t === s.turn;
}
function abandon(t) {
  if (!peutAbandonner(t)) return false;
  walkClose();
  finish(enemy(t), `${names[t]} abandonnent`);
  render();
  return true;
}
// RÈGLE (13 décembre) : interdit de passer son tour. On ne peut terminer son tour avant d'avoir joué ses 2 actions
// que si aucune de ses unités ne peut se déplacer.
function canPass() {
  return s.stage === 'play' && (s.ap <= 0 || !!s.mission?.rpg || !live(s.turn).some(u => canStartWalk(u) && walkPaths(u).size > 0));
}
function endTurn() {
  if (moving || s.stage !== 'play') return;
  walkClose();
  let t = s.turn;
  for (let u of live(t)) {
    let e = s.effects.find(e => e.type === 'fire' && e.cells.includes(key(u.x, u.y)));
    if (e) noteCause(e.flame ? 'Flammes' : 'Molotov');
    if (e) damage(u, 1, unit(e.source) || { t: e.owner }, { pierce: !!e.flame, from: { x: u.x, y: u.y }, feu: true });
    if (u.blind > 0) u.blind--;
    if (u.dope > 0 && --u.dope === 0) {
      u.hp -= u.dopeHp;
      u.dopeHp = 0;
      log(`${u.id} : fin du stéroïde.`);
    }
  }
  for (let u of s.units) if (u.t === t && u.tase) Object.assign(u, { tase: 0, taseMove: false });
  for (let o of s.pieges) if (o.k === 'Mine' && o.owner === t) o.arme = true;
  let detonating = s.pending.filter(e => e.owner !== t);
  s.pending = s.pending.filter(e => e.owner === t);
  for (let e of detonating) {
    let source = unit(e.source) || { t: e.owner };
    if (e.type === 'Explosive') {
      noteCause('Explosive');
      explosion(e, source);
    } else
      for (let u of s.units)
        if (alive(u) && dist(u, e) <= 4 && man(u, e) <= 4 && (dist(u, e) === 0 || ray(u, e, { range: 4 }))) {
          u.blind = rpg()?.flash(u) ?? 2;
          if (!u.blind) continue;
          log(`${u.id} aveuglé pour 2 de ses tours.`);
        }
  }
  for (let e of s.effects) if (e.owner !== t) e.left--;
  s.effects = s.effects.filter(e => e.left > 0);
  rpg()?.finTour(t);
  check();
  if (s.stage !== 'play') {
    render();
    return;
  }
  // compteur de tours : une seule baisse, à la fin d'un vrai tour du camp sous pression (après les éliminations)
  if (s.mode === 'tours' && t === toursPression()) {
    majCompteur(s.tours - 1);
    if (s.tours === 0) {
      walkClose();
      finish(s.bomb ? s.attack : enemy(s.attack), s.bomb ? 'la bombe explose, compteur de tours écoulé' : 'compteur de tours écoulé');
      render();
      return;
    }
  }
  if (s.armureMilieu > 0) s.armureMilieu--;
  s.turn = enemy(t);
  s.ap = actionsTour(s.turn);
  s.turnTime = 40;
  selected = null;
  mode = 'move';
  if (s.mission) debutTourMission();
  if (s.stage === 'play') rpg()?.debutTour(s.turn);
  render();
  schedule();
}
function collectCash(u) {
  if (!peutPrendreMilieu(u)) return false;
  if (s.test?.armure) {
    s.armureMilieu = ARMURE_MILIEU.retour;
    u.armor = 2;
    u.watch = null;
    log(u.id + ' prend l’armure du milieu.');
    spend(ARMURE_MILIEU.cost);
    return true;
  }
  s.brief = false;
  earn(u.t, 'brief', CASH.reward);
  u.watch = null;
  log(u.id + ' récupère la mallette +' + CASH.reward + ' €');
  spend(CASH.cost);
  return true;
}
function spend(n = 1, u = null) {
  if (s.stage === 'play') {
    walkClose();
    payer(n, u);
    if (tourFini()) endTurn();
    else {
      render();
      schedule();
    }
  } else render();
}
function pickup(u, k) {
  let idx = s.drops.findIndex(o => o.x === u.x && o.y === u.y && o.k === k);
  if (idx < 0 || !objetDuCamp(u, k) || gene(u) || paUnite(u) < coutAction(u, 'ramassage')) return false;
  if (u.dog) {
    if (u.inv.length) return false;
    u.inv.push(k);
  } else if (W[k]) {
    drop(u, u.w);
    u.w = k;
    u.loaded = true;
    u.cad = 0;
    if (s.mission) rpg()?.changerArme(u, s.drops[idx].mod);
  } else {
    if (free(u) <= 0 || (k === SHOES && u.inv.includes(SHOES))) return false;
    u.inv.push(k);
  }
  let ids = markRecovery(s.drops[idx], u.t);
  if (u.dog) u.cargoInsuranceIds = ids;
  else if (W[k]) u.weaponInsuranceIds = ids;
  s.drops.splice(idx, 1);
  u.watch = null;
  log(u.id + ' récupère ' + nomObjet(k) + '.');
  rpg()?.ramasse(u);
  spendPour(u, 'ramassage');
  return true;
}
function hand(u, v, k) {
  if (!u || !v || u.t !== v.t || dist(u, v) !== 1 || !u.inv.includes(k) || gene(u)) return false;
  if (v.dog) {
    if (v.inv.length) return false;
    v.inv.push(k);
  } else if (W[k]) {
    drop(v, v.w);
    v.w = k;
    v.loaded = true;
    v.cad = 0;
  } else {
    if (free(v) <= 0 || (k === SHOES && v.inv.includes(SHOES))) return false;
    v.inv.push(k);
  }
  if (u.dog && W[k]) {
    if (v.dog) v.cargoInsuranceIds = u.cargoInsuranceIds || [];
    else v.weaponInsuranceIds = u.cargoInsuranceIds || [];
    delete u.cargoInsuranceIds;
  }
  u.inv.splice(u.inv.indexOf(k), 1);
  u.watch = null;
  spendPour(u, 'don');
  return true;
}
function plant(u) {
  if (u.dog || gene(u) || !carry(u) || !site(u.x, u.y) || s.bomb || s.ap < 2) return;
  u.inv.splice(u.inv.indexOf('Bombe'), 1);
  u.watch = null;
  s.bomb = { x: u.x, y: u.y };
  if (s.mode === 'tours') majCompteur(s.toursMax.apres);
  log('Bombe posée.');
  spend(2);
}
function defuse(u) {
  if (
    !s.bomb ||
    u.dog ||
    gene(u) ||
    u.t === s.attack ||
    !u.inv.includes('Kit') ||
    s.ap < 2 ||
    dist(u, s.bomb) !== 0 ||
    effect(s.bomb.x, s.bomb.y, 'fire')
  )
    return;
  finish(u.t, 'bombe désamorcée');
  render();
}
// ============================================================================
//  OBJETS — première série (14 décembre). Chaque objet s'utilise en 1 action par une unité (pas un chien),
//  une seule fois sauf le jetpack réutilisable. Démonter une caisse posée sans outil coûte 2 actions.
// ============================================================================
const soinsMax = pvMax;
// effets de la case où une unité entre (déplacement, lasso, atterrissage du jetpack)
function entrerPiege(u) {
  if (!alive(u)) return;
  let o = piegeContre(u.t, u.x, u.y);
  if (!o) return;
  let source = unit(o.source) || { t: o.owner };
  if (o.k === 'Barbelés') {
    noteCause('Barbelés');
    animate(u, u, 'wire', 'BARBELÉS');
    log(`${u.id} traverse des barbelés.`);
    damage(u, 1, source, { from: { x: u.x, y: u.y } });
  } else if (o.arme) {
    s.pieges.splice(s.pieges.indexOf(o), 1);
    animate(o, o, 'mine', 'MINE');
    noteCause('Mine');
    log('Une mine explose.');
    explosion({ x: o.x, y: o.y }, source);
  }
}
// la case p est-elle une cible valable de l'objet k pour l'unité u ?
function cibleObjet(u, k, p) {
  if (!alive(u) || u.dog || gene(u) || !u.inv.includes(k) || !(k in OBJETS) || !p || !inside(p.x, p.y)) return false;
  let v = at(p.x, p.y, u.id),
    ici = p.x === u.x && p.y === u.y;
  switch (k) {
    case 'Dopant':
    case 'Ceinture explosive':
      return ici;
    case 'Trousse de soins':
      return !!v && v.t === u.t && voisin(u, p) && v.hp - (v.dopeHp || 0) < soinsMax(v);
    case 'Taser':
      return !!v && v.t !== u.t && dist(u, p) === 1 && ray(u, p, { range: 1, smoke: true });
    case 'Lasso':
      return !!v && dist(u, p) <= 3 && ray(u, p, { range: 3, libre: realiste() });
    case 'Barbelés':
    case 'Mine':
    case 'Caisse':
      return casePose(u, p, k);
    case 'Outil de brèche':
      return (
        voisin(u, p) &&
        ((s.crates.includes(key(p.x, p.y)) && !vehiculesCarte().some(w => w.cells.includes(key(p.x, p.y)))) || !!piegeEn(p.x, p.y))
      );
    case 'Jetpack':
      return !ici && man(u, p) <= mobility(u) && !plein(p.x, p.y) && !at(p.x, p.y);
  }
  return false;
}
function ciblesObjet(u, k) {
  let out = [];
  if (!alive(u) || u.dog || gene(u) || !u.inv.includes(k)) return out;
  let r = k === 'Jetpack' ? mobility(u) : k === 'Lasso' ? 3 : 1;
  for (let y = u.y - r; y <= u.y + r; y++)
    for (let x = u.x - r; x <= u.x + r; x++) if (cibleObjet(u, k, { x, y })) out.push({ x, y });
  return out;
}
// trajet du lasso : 1 à 3 pas orthogonaux depuis la case de la cible, sans repasser, sans mur, obstacle ni unité
function cheminLasso(v, chemin) {
  if (!Array.isArray(chemin) || chemin.length < 1 || chemin.length > 3) return false;
  let prev = { x: v.x, y: v.y },
    vus = new Set([key(v.x, v.y)]);
  for (let q of chemin) {
    if (!q || !Number.isInteger(q.x) || !Number.isInteger(q.y) || !inside(q.x, q.y)) return false;
    if (man(prev, q) !== 1 || plein(q.x, q.y) || passageFerme(prev.x, prev.y, q.x, q.y) || at(q.x, q.y, v.id)) return false;
    if (vus.has(key(q.x, q.y))) return false;
    vus.add(key(q.x, q.y));
    prev = q;
  }
  return true;
}
// tous les trajets possibles (pour l'IA et l'affichage), dans un ordre fixe
function cheminsLasso(v) {
  let out = [];
  const suite = (prev, chemin, vus) => {
    for (let [dx, dy] of orth) {
      let q = { x: prev.x + dx, y: prev.y + dy },
        k = key(q.x, q.y);
      if (!inside(q.x, q.y) || plein(q.x, q.y) || passageFerme(prev.x, prev.y, q.x, q.y) || at(q.x, q.y, v.id) || vus.has(k))
        continue;
      let c = [...chemin, q];
      out.push(c);
      if (c.length < 3) suite(q, c, new Set([...vus, k]));
    }
  };
  suite({ x: v.x, y: v.y }, [], new Set([key(v.x, v.y)]));
  return out;
}
function retirerCaisse(k) {
  let cells = new Set([k]);
  for (let v of vehiculesCarte()) if (v.cells.includes(k)) for (let c of v.cells) cells.add(c);
  s.crates = s.crates.filter(c => !cells.has(c));
  s.posees = s.posees.filter(c => !cells.has(c));
}
function utiliserObjet(u, k, p, chemin = []) {
  if (s.stage !== 'play' || u?.t !== s.turn || paUnite(u) < 1 || !cibleObjet(u, k, p)) return false;
  let v = at(p.x, p.y, u.id);
  if (k === 'Lasso' && !cheminLasso(v, chemin)) return false;
  walkClose();
  if (k !== 'Jetpack') u.inv.splice(u.inv.indexOf(k), 1);
  u.watch = null;
  onObjet(u, k, p, chemin);
  log(`${u.id} utilise ${nomObjet(k)}.`);
  if (k === 'Dopant') {
    u.dope = 3; // le tour d'activation ne compte pas : effet jusqu'à la fin des deux tours suivants de son équipe
    u.hp += 1;
    u.dopeHp = 1;
    animate(u, u, 'dope', '+1 PV');
  } else if (k === 'Trousse de soins') {
    v.hp += 1;
    animate(u, v, 'heal', '+1 PV');
    rpg()?.soigne(u, v);
  } else if (k === 'Taser') {
    animate(u, v, 'taser');
    if (shieldBlocks(u, v)) {
      animate(u, v, 'blocked', 'BLOQUÉ');
      log(`${v.id} bloque le taser.`);
    } else {
      v.watch = null;
      v.tase = 1;
      v.taseMove = false;
      log(`${v.id} est neutralisé : un seul déplacement à son prochain tour.`);
    }
  } else if (k === 'Barbelés' || k === 'Mine') {
    s.pieges.push({ k, x: p.x, y: p.y, owner: u.t, source: u.id, arme: false });
    animate(u, p, k === 'Mine' ? 'mineSet' : 'wireSet', k === 'Mine' ? 'MINE POSÉE' : 'BARBELÉS');
  } else if (k === 'Caisse') {
    s.crates.push(key(p.x, p.y));
    s.posees.push(key(p.x, p.y));
    animate(u, p, 'crateSet', 'CAISSE');
  } else if (k === 'Outil de brèche') {
    let c = key(p.x, p.y);
    animate(u, p, 'breach', s.crates.includes(c) ? 'BRÈCHE' : piegeEn(p.x, p.y).k === 'Mine' ? 'MINE DÉSAMORCÉE' : 'BARBELÉS RETIRÉS');
    if (s.crates.includes(c)) retirerCaisse(c);
    else s.pieges.splice(s.pieges.indexOf(piegeEn(p.x, p.y)), 1);
  } else if (k === 'Jetpack') {
    animate(u, p, 'jetpack');
    movementStep(u, p);
  } else if (k === 'Lasso') {
    animate(u, v, 'lasso');
    if (shieldBlocks(u, v)) {
      animate(u, v, 'blocked', 'BLOQUÉ');
      log(`${v.id} bloque le lasso.`);
    } else
    for (let q of chemin) {
      if (!alive(v) || s.stage !== 'play') break;
      let avant = { x: v.x, y: v.y };
      movementStep(v, q);
      if (v.x !== avant.x || v.y !== avant.y) animate(avant, { x: v.x, y: v.y }, 'drag');
    }
  } else if (k === 'Ceinture explosive') {
    animate(u, u, 'belt', 'CEINTURE');
    noteCause('Ceinture explosive');
    if (rpg()) u.sansSecours = true; // geste volontaire : pas de mise à terre
    kill(u, u);
    explosion({ x: u.x, y: u.y }, u);
  }
  check();
  spend(1, u);
  return true;
}
// démonter une caisse posée, depuis une case voisine, sans outil : 2 actions
function peutDemonter(u, p) {
  return (
    s.stage === 'play' &&
    alive(u) &&
    u.t === s.turn &&
    !u.dog &&
    !gene(u) &&
    paUnite(u) >= 2 &&
    !!p &&
    voisin(u, p) &&
    s.posees.includes(key(p.x, p.y))
  );
}
function demonter(u, p) {
  if (!peutDemonter(u, p)) return false;
  walkClose();
  u.watch = null;
  animate(u, p, 'crateOff', 'DÉMONTÉE');
  retirerCaisse(key(p.x, p.y));
  log(`${u.id} démonte une caisse.`);
  spend(2, u);
  return true;
}
// recharger et tourner le bouclier : aussi interdits sous dopant ou taser
const peutRecharger = u => paUnite(u) >= 1 && !gene(u) && !u.loaded && !!statsArme(u).reload;
const peutTourner = (u, d) => paUnite(u) >= 1 && !gene(u) && u.w === 'Bouclier' && u.shield !== d;
// --- interface des objets : choix de la cible (page locale et salon en ligne) ---
let lasso = null; // { cible, chemin } pendant le choix du trajet du lasso
// renvoie l'action prête à jouer, true si le choix continue (trajet du lasso), false si la case ne convient pas
function actionObjet(u, p) {
  if (mode === 'poing') return canAttack(u, p, 'poing') ? { op: 'attack', id: u.id, p, k: 'poing' } : false;
  if (mode === 'demonter') return peutDemonter(u, p) ? { op: 'demonter', id: u.id, p } : false;
  if (mode === 'aptitude') return rpg()?.cible(u, item, p) ? { op: 'aptitude', id: u.id, k: item, p } : false;
  if (mode !== 'objet') return false;
  if (item !== 'Lasso') return cibleObjet(u, item, p) ? { op: 'item', id: u.id, k: item, p } : false;
  if (!lasso) {
    if (!cibleObjet(u, 'Lasso', p)) return false;
    lasso = { cible: { x: p.x, y: p.y }, chemin: [] };
    return true;
  }
  let v = at(lasso.cible.x, lasso.cible.y),
    c = [...lasso.chemin, { x: p.x, y: p.y }];
  if (!v || !cheminLasso(v, c)) return false;
  lasso.chemin = c;
  return c.length === 3 ? actionLasso(u) : true;
}
function actionLasso(u) {
  if (!lasso?.chemin.length) return false;
  let a = { op: 'item', id: u.id, k: 'Lasso', p: lasso.cible, chemin: lasso.chemin };
  lasso = null;
  return a;
}
// aspect d'une case pendant le choix : 'target' (cible possible), 'path' (trajet du lasso déjà choisi)
function caseObjet(u, p) {
  if (!u || u.t !== s.turn) return '';
  if (mode === 'poing') return canAttack(u, p, 'poing') ? 'target' : '';
  if (mode === 'demonter') return peutDemonter(u, p) ? 'target' : '';
  if (mode === 'aptitude') return rpg()?.cible(u, item, p) ? 'target' : '';
  if (mode !== 'objet') return '';
  if (item !== 'Lasso' || !lasso) return cibleObjet(u, item, p) ? 'target' : '';
  if (lasso.chemin.some(q => q.x === p.x && q.y === p.y)) return 'path';
  if (p.x === lasso.cible.x && p.y === lasso.cible.y) return 'lassoTarget';
  let v = at(lasso.cible.x, lasso.cible.y);
  return v && lasso.chemin.length < 3 && cheminLasso(v, [...lasso.chemin, p]) ? 'target' : '';
}
function jouerObjet(a) {
  let u = unit(a.id);
  mode = 'move';
  item = '';
  lasso = null;
  if (a.op === 'attack') return attack(u, a.p, a.k) ? (spend(1, u), true) : (render(), false);
  if (a.op === 'aptitude') return rpg()?.activer(u, a.k, a.p) || (render(), false);
  if (a.op === 'demonter') return demonter(u, a.p) || (render(), false);
  return utiliserObjet(u, a.k, a.p, a.chemin || []) || (render(), false);
}
function actionCell(x, y) {
  if (moving) return;
  let u = current(),
    v = at(x, y),
    p = { x, y };
  if (s.stage === 'deploy') {
    if (v && v.t === s.shopTeam) {
      selected = v.id;
      render();
      return;
    }
    if (u && u.t === s.shopTeam && !v && spawn(u.t === s.attack, x, y)) {
      u.x = x;
      u.y = y;
      render();
    }
    return;
  }
  if (s.stage !== 'play' || paused || tourIA(s.turn)) return;
  inspectedGround = p;
  if (paUnite(u) === 0 && mode !== 'move' && !(v && v.t === s.turn)) return;
  if (u && ['objet', 'poing', 'demonter', 'aptitude'].includes(mode)) {
    let a = actionObjet(u, p);
    if (a === true) return render();
    if (a) return jouerObjet(a);
  }
  if (u && mode === 'hand' && v && hand(u, v, item)) return;
  if (u && mode === 'grenade' && throwGrenade(u, p, item)) {
    spendPour(u, 'grenade');
    return;
  }
  if (u && mode === 'watch' && canWatch(u) && dist(u, p) > 0 && aligned(u, p)) {
    previewWatch = direction(u, p);
    render();
    return;
  }
  if (
    u &&
    ['shoot', 'burst', 'knife'].includes(mode) &&
    paUnite(u) >= (mode === 'burst' ? 2 : 1) &&
    attack(u, p, mode)
  ) {
    spend(mode === 'burst' ? 2 : 1, u);
    return;
  }
  if (v && v.t !== s.turn) {
    inspected = v.id;
    render();
    return;
  }
  if (v && v.t === s.turn) {
    selected = v.id;
    inspected = null;
    mode = 'move';
    render();
    return;
  }
  if (u && mode === 'move' && enCalme()) return void marcheEquipe(u, p);
  if (u && mode === 'move' && man(u, p) === 1 && walkPaths(u).has(key(x, y))) {
    localWalk(u, p);
    return;
  }
  render();
}
function watchCells(u, d) {
  let out = [];
  if (!alive(u) || !canWatch(u) || d === null || d === undefined) return out;
  for (const angle of anglesSurveilles(u, d)) {
    let [dx, dy] = dirs[angle];
    for (let n = 1; n <= statsArme(u).r; n++) {
      let q = { x: u.x + dx * n, y: u.y + dy * n };
      if (!ray(u, q, { range: statsArme(u).r, through: u.w === 'Flammes', smoke: u.w === 'Flammes' })) break;
      out.push(key(q.x, q.y));
      if (u.w !== 'Flammes') {
        let w2 = at(q.x, q.y, u.id);
        if (w2 && w2.t !== u.t) break;
      }
    }
  }
  if (u.w === 'AWP' && live(enemy(u.t)).some(e => dist(u, e) <= 1) && !rpg()?.regle(u, 'boutPortant')) return [];
  return out;
}
function activateWatch(u, d) {
  if (!canWatchDirection(u, d) || paUnite(u) < coutAction(u, 'surveillance')) return false;
  u.watch = d;
  previewWatch = null;
  mode = 'move';
  log(u.id + ' surveille ' + dn[d] + '.');
  spendPour(u, 'surveillance');
  return true;
}
function canWatchDirection(u, d) {
  return Number.isInteger(d) && d >= 0 && d < dirs.length && canWatch(u) && !watchTarget(u, d);
}
function canWatch(u) {
  return !u.dog && !u.vip && !gene(u) && !['Bouclier', 'Nonos'].includes(u.w) && u.loaded && !u.blind && !rpg()?.regle(u, 'sansSurveillance');
}
function schedule() {
  if (!s.ai || s.stage !== 'play' || s.turn !== 'B' || paused || aiBusy || moving) return;
  aiBusy = true;
  let e = epoch;
  setTimeout(() => {
    if (e !== epoch) return;
    aiBusy = false;
    if (!paused && s.stage === 'play' && s.turn === 'B') aiStep();
  }, 850);
}
function shieldBlocks(u, v) {
  return v.w === 'Bouclier' && [v.shield, (v.shield + 1) % 8, (v.shield + 7) % 8].includes(direction(v, u));
}
function impact(u, v, d, knife = false, ballistic = false) {
  if (shieldBlocks(u, v)) return 0;
  let effective = knife ? v.hp : v.hp + v.armor;
  return (
    (Math.min(d, effective) * 2 +
      (d >= effective ? (v.dog ? 2 : 6) : 0) +
      (v.inv.includes('Bombe') || v.inv.includes('Kit') ? Math.min(d, effective) : 0)) *
    (rpg()?.attrait(v) ?? 1)
  );
}
function attackValue(u, p, k = 'shoot') {
  if (k === 'knife' && dist(u, p) !== 1) return 0; // même réponse que canAttack, sans tout recalculer
  if (!canAttack(u, p, k)) return 0;
  let v = at(p.x, p.y, u.id),
    targets = [],
    d = k === 'burst' ? 3 : u.w === 'Minigun' ? Math.min(u.cad + 1, 3) : statsArme(u).d,
    knife = k === 'knife',
    ballistic = !knife && !['Chien', 'Nonos', 'Bouclier', 'Flammes', 'Roquettes'].includes(u.w);
  if (knife) {
    targets = v ? [v] : [];
    d = 1;
  } else if (u.w === 'Roquettes') {
    let cells = area(p);
    targets = s.units.filter(e => alive(e) && cells.includes(key(e.x, e.y)));
  } else if (u.w === 'Double') {
    targets = live(enemy(u.t)).filter(e => canAttack(u, e));
  } else if (u.w === 'Flammes' && realiste()) {
    const cells = ligneFlammes(u, p);
    targets = s.units.filter(e => alive(e) && e !== u && cells.includes(key(e.x, e.y)));
  } else if (u.w === 'Flammes') {
    targets = s.units.filter(
      e =>
        alive(e) &&
        e !== u &&
        direction(u, e) === direction(u, p) &&
        ray(u, e, { range: 3, through: true, smoke: true })
    );
  } else if (v) targets = [v];
  const r = rpg(),
    direct = knife || !['Flammes', 'Roquettes'].includes(u.w);
  return targets.reduce(
    (n, e) => n + (e.t === u.t ? -1.65 : 1) * impact(u, e, r && direct ? r.prevoir(u, e, d, k).d : d, knife, ballistic),
    0
  );
}
function tactical(u) {
  let best = { value: 0 };
  for (let v of live(enemy(u.t)))
    for (let k of ['shoot', 'knife', 'burst']) {
      if (k === 'burst' && (u.w !== 'Assaut' || paUnite(u) < 2)) continue;
      let value = attackValue(u, v, k) / (k === 'burst' ? 1.5 : 1);
      if (value > best.value) best = { value, u, p: v, k };
    }
  if (u.w === 'Roquettes' && u.loaded) {
    for (let [dx, dy] of dirs)
      for (let n = 1; n <= 3; n++) {
        let p = { x: u.x + dx * n, y: u.y + dy * n },
          value = attackValue(u, p);
        if (value > best.value) best = { value, u, p, k: 'shoot' };
      }
  }
  return best;
}
// pas à faire depuis chaque case pour arriver à un des buts ; entrer dans la boue compte 2
function routeDistances(goals) {
  // files[n] : cases d'où l'on part à n pas du but pour leurs voisines (leur distance, plus le prix pour y entrer)
  let m = new Map(),
    files = [];
  const ajoute = (x, y, d) => {
    m.set(key(x, y), d);
    (files[d + coutCase(x, y)] ??= []).push({ x, y });
  };
  for (let p of goals) if (!plein(p.x, p.y) && !m.has(key(p.x, p.y))) ajoute(p.x, p.y, 0);
  for (let n = 0; n < files.length; n++) for (const p of files[n] || []) {
    for (let [dx, dy] of orth) {
      let x = p.x + dx,
        y = p.y + dy,
        k = key(x, y);
      if (plein(x, y) || passageFerme(p.x, p.y, x, y) || m.has(k)) continue;
      ajoute(x, y, n);
    }
  }
  return m;
}
// ============================================================================
//  MISSIONS — moteur du mode campagne « Guerre secrète » (20 décembre, phase de test).
//  Une mission est un combat ordinaire (mêmes actions, armes, dégâts, lignes de vue) avec sa propre carte, ses zones,
//  ses équipes, ses renforts et ses conditions de fin, rangés dans `s.mission`. Sans `s.mission`, rien ne change.
//  Le camp du joueur joue le rôle `attack` (il commence), l'IA joue l'autre. Aucun hasard.
// ============================================================================
const MISSION_MAX_JOUEUR = 5,
  MISSION_MAX_ENNEMIS = 15; // ennemis présents en même temps, hors unités invoquées
// Conditions de fin. Chacune répond vrai quand elle est remplie ; une mission en liste une ou plusieurs.
// Ajouter un objectif (extraction, escorte…) = ajouter une fonction ici et la nommer dans la mission.
const CONDITIONS_MISSION = {
  'ennemis éliminés': m => !humans(m.ia).some(alive) && !m.renforts.length,
  'escouade éliminée': m => !humans(m.camp).some(alive),
  'tenir': (m, c) => m.tour > c.tours,
  'temps écoulé': (m, c) => m.tour > c.tours,
  // points d'intérêt (terminal, dossier, otage) tous réglés ; `m.extraction` demande en plus d'évacuer (verifierMission)
  // bombe posée : compte à rebours fini, ou plus personne pour la désamorcer
  'bombe explosée': m => !!m.bombe && (m.bombe.reste <= 0 || (!live(m.ia).length && !m.renforts.length)),
  'objectifs remplis': m => !m.extraction && objectifsFaits(m),
  // zone tenue : un agent dedans et aucun ennemi, à la fin de `c.tours` tours du joueur de suite
  'zone tenue': (m, c) => (m.tenue || 0) >= c.tours,
  'zone perdue': m => (m.perdue || 0) >= 2,
  'otage perdu': m => (m.points || []).some(p => p.unite && !alive(unit(p.unite)) && !unit(p.unite)?.evacue)
};
// un point `bonus` rapporte quelque chose mais n'est jamais obligatoire
const objectifsFaits = m => (m.points || []).every(p => p.fait || p.bonus);
function uniteMission(t, n, o = {}) {
  return {
    id: t + n,
    t,
    dog: false,
    x: o.x ?? -1,
    y: o.y ?? -1,
    hp: o.hp ?? 2 + (o.mods?.pv || 0) + (rpg() && o.rpg ? Rpg.pvBase(o) : 0),
    armor: o.armor || 0,
    w: o.w || 'Pistolet',
    inv: [...(o.inv || [])],
    loaded: true,
    cad: 0,
    watch: null,
    shield: o.shield ?? (t === s.attack ? 2 : 6),
    blind: 0,
    dope: 0,
    dopeHp: 0,
    tase: 0,
    taseMove: false,
    ...(o.agent ? { agent: o.agent } : {}),
    // campagne RPG : profil (traits, aptitudes…), modification d'arme ou d'armure, visage, comportement de l'IA
    ...Object.fromEntries(['rpg', 'wm', 'am', 'look', 'nom', 'conduite', 'type', 'groupe', 'dort'].filter(k => o[k]).map(k => [k, structuredClone(o[k])])),
    ...(o.mods && Object.keys(o.mods).length ? { mods: { ...o.mods } } : {})
  };
}
// cases libres d'une liste de zones, en alternant les zones (ordre fixe) ; puis, si elles sont pleines, les plus proches
function placesZones(zones) {
  const libre = (x, y) => inside(x, y) && !solid(x, y) && !at(x, y) && !piegeEn(x, y),
    listes = zones.map(z => {
      const out = [];
      for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) if (libre(x, y)) out.push({ x, y });
      const c = { x: z.x + (z.w - 1) / 2, y: z.y + (z.h - 1) / 2 };
      return out.sort((a, b) => man(a, c) - man(b, c) || a.y - b.y || a.x - b.x);
    }),
    out = [];
  for (let i = 0; listes.some(l => i < l.length); i++) for (const l of listes) if (l[i]) out.push(l[i]);
  const pris = new Set(out.map(p => key(p.x, p.y)));
  if (zones.length)
    for (const p of [...routeDistances(zones.flatMap(z => [{ x: z.x, y: z.y }, { x: z.x + z.w - 1, y: z.y + z.h - 1 }])).keys()]) {
      const [x, y] = p.split(',').map(Number);
      if (!pris.has(p) && libre(x, y)) out.push({ x, y });
    }
  return out;
}
// mission : { id, nom, carte: { w, h, segments, caisses, vehicules }, zones: { joueur, ennemi }, ennemis: [unités],
//   renforts: [{ tour, zones, unites }], victoire: [conditions], defaite: [conditions], actions? }
// options : { camp, escouade: [unités], niveau }
function lancerMission(mission, { camp = 'J', escouade, niveau = 'normal' }) {
  const ennemis = mission.ennemis;
  if (!teams.includes(camp)) throw new Error('Camp inconnu.');
  if (!escouade?.length || escouade.length > MISSION_MAX_JOUEUR) throw new Error(`Une escouade compte de 1 à ${MISSION_MAX_JOUEUR} agents.`);
  if ((!ennemis.length && !mission.salles) || ennemis.length > MISSION_MAX_ENNEMIS) throw new Error(`Une mission compte de 1 à ${MISSION_MAX_ENNEMIS} ennemis au départ.`);
  for (const c of [...mission.victoire, ...mission.defaite])
    if (!Object.hasOwn(CONDITIONS_MISSION, c.type)) throw new Error('Condition inconnue : ' + c.type);
  const m = JSON.parse(JSON.stringify(mission)),
    ia = enemy(camp);
  delete m.ennemis;
  moving = false;
  epoch++;
  aiBusy = false;
  paused = false;
  fx = [];
  inspected = null;
  inspectedGround = null;
  s = {
    ai: true,
    adversaire: 'campagne',
    round: 1,
    score: { J: 0, B: 0 },
    money: { J: 0, B: 0 },
    attack: camp,
    turn: camp,
    ap: 2,
    stage: 'deploy',
    shopTeam: camp,
    units: [],
    walls: mursDepuis(m.carte.segments),
    crates: [...m.carte.caisses, ...m.carte.vehicules.flatMap(v => v.cells)],
    effects: [],
    pending: [],
    drops: [],
    pieges: [],
    posees: [],
    brief: false,
    bomb: null,
    clock: { attack: 600, defuse: 600 },
    turnTime: 40,
    logs: [],
    winner: null,
    roundWinner: null,
    walk: null,
    insurance: { seq: 0, lost: [], settled: false },
    mission: { ...m, camp, ia, niveau, tour: 1, numero: ennemis.length, renforts: m.renforts || [], resultat: null }
  };
  s.ap = actionsTour(camp);
  for (const [t, liste, zones] of [
    [camp, escouade, m.zones.joueur],
    [ia, ennemis, m.zones.ennemi]
  ]) {
    const places = placesZones(zones);
    if (places.length < liste.length) throw new Error('Zone de déploiement trop petite.');
    liste.forEach((o, i) => {
      const u = uniteMission(t, i + 1, o);
      if (o.x === undefined) Object.assign(u, places.find(p => !at(p.x, p.y)));
      s.units.push(u);
    });
  }
  if (m.salles) installerSalle(m.ici);
  if (m.groupes || m.salles) s.mission.calme = true;
  rpg()?.debutMission();
  selected = humans(camp)[0].id;
  mode = 'move';
  log('Mission : ' + m.nom + '.');
  render();
}
// GRANDES CARTES (25 décembre, à l'essai) : `mission.groupes`, et chaque ennemi porte `groupe` (un numéro) et `dort`.
//  Un groupe qui dort ne joue pas. Il se réveille en entier s'il voit un agent (6 cases, murs et fumée cachent), s'il
//  entend un tir ou une explosion (8 cases, à travers les murs) ou si l'un d'eux est touché.
//  Tant qu'aucun ennemi n'est réveillé, c'est le calme : rien ne coûte d'action, les tours ne passent pas, et l'équipe
//  marche ensemble (`cheminEquipe`, `pasEquipe`). Le réveil rend un tour complet au joueur : il n'est jamais surpris.
const VUE_GUET = 6,
  BRUIT_TIR = 8;
const guetteurs = () => (s.mission?.groupes ? live(s.mission.ia).filter(u => u.dort) : []);
const enCalme = () => !!(s?.mission?.groupes || s?.mission?.salles) && s.stage === 'play' && !s.mission.bombe && !live(s.mission.ia).some(u => !u.dort);
const repere = (u, p) => ray(u, p, { range: VUE_GUET, through: true, libre: true });
function reveiller(...groupes) {
  const m = s.mission,
    debout = guetteurs().filter(u => groupes.includes(u.groupe));
  if (!debout.length) return;
  for (const u of debout) {
    delete u.dort;
    animate(u, u, 'rpg', 'ALERTE');
  }
  log(`Repérés : ${debout.length} ennemi(s) en alerte.`);
  if (m.calme) debutCombat();
}
// fin du calme : un tour complet pour le joueur
function debutCombat() {
  const m = s.mission;
  m.calme = false;
  m.reveil = m.tour; // la fatigue et le stress des longs combats se comptent à partir d'ici
  walkClose();
  s.ap = actionsTour(m.camp);
  rpg()?.debutTour(m.camp);
}
function reperage() {
  if (!s.mission?.groupes || s.stage !== 'play') return;
  const agents = live(s.mission.camp),
    vus = guetteurs().filter(u => agents.some(a => repere(u, a)));
  if (vus.length) reveiller(...vus.map(u => u.groupe));
}
function bruit(p) {
  const l = guetteurs().filter(u => (u.x - p.x) ** 2 + (u.y - p.y) ** 2 <= BRUIT_TIR * BRUIT_TIR);
  if (l.length) reveiller(...l.map(u => u.groupe));
}
// dernier ennemi en alerte tombé : l'équipe souffle, recharge et repart
function retourAuCalme() {
  const m = s.mission;
  if (!m || m.calme || !enCalme()) return;
  m.calme = true;
  walkClose();
  s.effects = [];
  s.pending = [];
  s.ap = actionsTour(s.turn);
  for (const u of live(m.camp)) {
    Object.assign(u, { watch: null, loaded: true, blind: 0, tase: 0, taseMove: false });
    delete u.epuise;
  }
  log('Plus personne en alerte.');
}
// cases où un groupe qui dort verrait un agent
function casesVues() {
  const out = new Set();
  for (const u of guetteurs())
    for (let y = u.y - VUE_GUET; y <= u.y + VUE_GUET; y++)
      for (let x = u.x - VUE_GUET; x <= u.x + VUE_GUET; x++) if (!out.has(key(x, y)) && !solid(x, y) && repere(u, { x, y })) out.add(key(x, y));
  return out;
}
const evite = (x, y) => !!piegeContre(s.mission?.camp, x, y) || effect(x, y, 'fire');
// Chemin du meneur vers la case touchée, ou la plus proche où l'on peut aller. Il contourne ce que l'ennemi voit ;
// s'il n'y a pas d'autre passage, il s'arrête juste avant (`arret`), sauf si la case touchée est elle-même vue.
function cheminEquipe(u, p, vues = casesVues()) {
  const cout = new Map([[key(u.x, u.y), 0]]),
    avant = new Map(),
    files = [[{ x: u.x, y: u.y }]];
  let but = { x: u.x, y: u.y };
  for (let n = 0; n < files.length; n++)
    for (const q of files[n] || []) {
      const k = key(q.x, q.y);
      if (cout.get(k) !== n) continue;
      if (man(q, p) < man(but, p)) but = q;
      for (const [dx, dy] of orth) {
        const x = q.x + dx,
          y = q.y + dy,
          k2 = key(x, y),
          v = at(x, y);
        if (solid(x, y) || blocked(q.x, q.y, x, y) || evite(x, y) || (v && v.t !== u.t)) continue;
        const c = n + (vues.has(k2) ? 60 : 1);
        if (c >= (cout.get(k2) ?? Infinity)) continue;
        cout.set(k2, c);
        avant.set(k2, q);
        (files[c] ||= []).push({ x, y });
      }
    }
  const chemin = [];
  for (let q = but; q && (q.x !== u.x || q.y !== u.y); q = avant.get(key(q.x, q.y))) chemin.unshift(q);
  if (s.units.some(v => v.aTerre && v.x === but.x && v.y === but.y)) chemin.pop(); // à côté d'un agent à terre, pour le relever
  const rouge = vues.has(key(p.x, p.y)) ? -1 : chemin.findIndex(q => vues.has(key(q.x, q.y)));
  return { chemin: rouge < 0 ? chemin : chemin.slice(0, rouge), arret: rouge >= 0 };
}
// Un pas de l'équipe : le meneur va en q, les autres se rapprochent de lui sans se montrer. Rend [[unité, case]…].
function pasEquipe(u, q, vues) {
  const pas = [[u, q]],
    pris = new Set(s.units.filter(alive).map(v => key(v.x, v.y))),
    devant = at(q.x, q.y, u.id);
  if (devant) pas.push([devant, { x: u.x, y: u.y }]);
  else pris.delete(key(u.x, u.y));
  pris.add(key(q.x, q.y));
  const loin = routeDistances([q]),
    d = v => loin.get(key(v.x, v.y)) ?? 999;
  for (const v of live(u.t).filter(v => v !== u && v !== devant).sort((a, b) => d(a) - d(b))) {
    if (d(v) <= 2) continue;
    const c = orth.map(([dx, dy]) => ({ x: v.x + dx, y: v.y + dy })).filter(c => d(c) < d(v) && !blocked(v.x, v.y, c.x, c.y) && !pris.has(key(c.x, c.y)) && !evite(c.x, c.y) && !vues.has(key(c.x, c.y)))[0];
    if (!c) continue;
    pris.delete(key(v.x, v.y));
    pris.add(key(c.x, c.y));
    pas.push([v, c]);
  }
  return pas;
}
function avancerEquipe(pas) {
  walkClose();
  for (const [v, c] of pas) Object.assign(v, c);
  // personne ne reste sur la case d'un agent à terre : il faut qu'elle soit libre pour le relever
  if (enCalme())
    for (const v of live(s.mission.camp).filter(v => s.units.some(o => o.aTerre && o.x === v.x && o.y === v.y))) {
      const c = [...routeDistances([v]).keys()].map(k => k.split(',').map(Number)).find(([x, y]) => !solid(x, y) && !at(x, y) && !evite(x, y) && !s.units.some(o => o.aTerre && o.x === x && o.y === y));
      if (c) Object.assign(v, { x: c[0], y: c[1] });
    }
  reperage();
  check();
}
// SALLES (25 décembre, à l'essai) : `mission.salles`, un bâtiment fait de petites cartes entières, reliées par des portes.
//  salle : { nom, x, y (place sur le plan), carte, ennemis: [unités avec leur case], etat? }. `mission.ici` : la salle
//  jouée ; `carte` et `s.units` sont toujours ceux de cette salle. Deux salles voisines sur le plan ont une porte de
//  deux cases au milieu de leur mur commun.
//  Une porte se passe au calme seulement, tous ensemble, sans laisser un agent à terre. Entrer dans une salle gardée
//  lance le combat, et le joueur commence. Blessures, armures, objets et capacités suivent l'équipe ; une salle quittée
//  reste comme on l'a laissée.
function portesSalle() {
  const m = s?.mission;
  if (!m?.salles) return [];
  const { w, h } = m.carte,
    ici = m.salles[m.ici];
  return m.salles.flatMap((salle, vers) => {
    const dx = salle.x - ici.x,
      dy = salle.y - ici.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return [];
    const cases = [0, 1].map(i => (dx ? { x: dx > 0 ? w - 1 : 0, y: h / 2 - 1 + i } : { x: w / 2 - 1 + i, y: dy > 0 ? h - 1 : 0 }));
    return [{ vers, dx, dy, cases }];
  });
}
// BOMBE (25 décembre, à l'essai) : un point `genre: 'bombe'` avec un `site` (rectangle au sol). Un agent la pose sur une case
//  du site. L'alarme sonne alors : les gardes de `mission.vagues` arrivent, un groupe tout de suite, les suivants à chaque
//  tour. Elle explose au début du 3e tour qui suit. Si un garde est à côté d'elle (`mission.zone`, 3 × 3) sans aucun
//  agent au début du tour du joueur, il la désamorce : il faut la reposer.
const DUREE_BOMBE = 3;
function poserBombe(u, q) {
  const m = s.mission,
    calme = enCalme();
  q.fait = true;
  m.bombe = { x: u.x, y: u.y, reste: DUREE_BOMBE };
  const x = Math.max(0, u.x - 1),
    y = Math.max(0, u.y - 1);
  m.zone = { x, y, w: Math.min(m.carte.w, u.x + 2) - x, h: Math.min(m.carte.h, u.y + 2) - y };
  m.tenue = m.perdue = 0;
  (m.vagues || []).forEach((v, i) => m.renforts.push({ ...v, tour: m.tour + i }));
  m.vagues = [];
  log('Bombe posée. L’alarme sonne.');
  arriverRenforts();
  if (calme) debutCombat();
}
function minuterBombe() {
  const m = s.mission;
  if (!m.bombe) return;
  if (!m.perdue) {
    m.bombe.reste--;
    if (m.bombe.reste <= 0) animate(m.bombe, m.bombe, 'fire', 'BOUM');
    return;
  }
  animate(m.bombe, m.bombe, 'rpg', 'DÉSAMORCÉE');
  log('Bombe désamorcée. Il faut la reposer.');
  m.points.find(p => p.genre === 'bombe').fait = false;
  m.bombe = m.zone = null;
}
const porteEn = p => portesSalle().find(d => d.cases.some(c => c.x === p.x && c.y === p.y));
const aRelever = () => s.units.find(u => u.t === s.mission.camp && u.aTerre);
function installerSalle(i) {
  const m = s.mission,
    salle = m.salles[i],
    e = salle.etat;
  m.ici = i;
  m.carte = salle.carte;
  s.walls = e?.walls || mursDepuis(m.carte.segments);
  s.crates = e?.crates || [...m.carte.caisses, ...m.carte.vehicules.flatMap(v => v.cells)];
  s.drops = e?.drops || [];
  s.pieges = e?.pieges || [];
  s.posees = e?.posees || [];
  s.effects = [];
  s.pending = [];
  for (const p of m.points || []) Object.assign(p, p.salle === i ? { x: p.la[0], y: p.la[1] } : { x: -9, y: -9 });
  const gardes = e ? e.units : salle.ennemis.map(o => uniteMission(m.ia, ++m.numero, o));
  if (!e) for (const u of gardes) rpg()?.preparer(u);
  salle.vue = true;
  delete salle.etat;
  s.units.push(...gardes);
}
function passerPorte(porte) {
  const m = s.mission;
  if (!enCalme() || !porte || aRelever()) return false;
  const equipe = s.units.filter(u => u.t === m.camp),
    meneur = current(),
    ordre = equipe.filter(alive).sort((a, b) => (b === meneur) - (a === meneur));
  walkClose();
  m.salles[m.ici].etat = { walls: s.walls, crates: s.crates, drops: s.drops, pieges: s.pieges, posees: s.posees, units: s.units.filter(u => u.t !== m.camp) };
  for (const u of equipe) Object.assign(u, { x: -9, y: -9 });
  s.units = equipe;
  m.zones.joueur = []; // la zone de départ n'existe que dans la première salle
  installerSalle(porte.vers);
  const seuil = portesSalle().find(d => d.dx === -porte.dx && d.dy === -porte.dy).cases,
    places = [...routeDistances(seuil).keys()].map(k => k.split(',').map(Number)).filter(([x, y]) => !at(x, y) && !evite(x, y));
  ordre.forEach((u, i) => Object.assign(u, { x: places[i][0], y: places[i][1] }));
  log('Salle : ' + m.salles[m.ici].nom + '.');
  if (!enCalme()) debutCombat();
  check();
  return true;
}
function verifierMission() {
  const m = s.mission;
  // tous les agents encore debout ont quitté la carte : objectif rempli = réussite, sinon repli
  if (!live(m.camp).some(u => !u.dog) && humans(m.camp).some(u => u.evacue)) {
    const reussi = m.extraction && objectifsFaits(m) && (m.points || []).every(p => p.genre !== 'otage' || unit(p.unite)?.evacue);
    return finirMission(reussi ? m.camp : m.ia, reussi ? 'évacuation' : 'repli');
  }
  for (const [conditions, gagnant] of [
    [m.victoire, m.camp],
    [m.defaite, m.ia]
  ])
    for (const c of conditions) if (CONDITIONS_MISSION[c.type](m, c)) return finirMission(gagnant, c.type);
}
function finirMission(t, why) {
  if (s.stage !== 'play') return;
  s.roundWinner = t;
  s.stage = 'missionEnd';
  s.mission.resultat = { victoire: t === s.mission.camp, raison: why };
  log(`${t === s.mission.camp ? 'Mission réussie' : 'Mission échouée'} : ${why}.`);
  selected = null;
}
// Début du tour du joueur : le compte des tours avance et les renforts prévus arrivent (le joueur les voit avant de
// jouer). S'il ne reste aucun ennemi, la vague suivante arrive sans attendre. Au-delà de 15 ennemis présents, le reste
// de la vague attend le tour suivant.
function debutTourMission() {
  const m = s.mission;
  if (s.turn !== m.camp) return;
  m.tour++;
  if (m.zone) {
    const dans = t => live(t).some(u => inZone(m.zone, u.x, u.y));
    m.tenue = dans(m.camp) && !dans(m.ia) ? (m.tenue || 0) + 1 : 0;
    m.perdue = dans(m.ia) && !dans(m.camp) ? (m.perdue || 0) + 1 : 0;
  }
  minuterBombe();
  if (m.bombe?.reste <= 0) return check();
  arriverRenforts();
  check();
}
function arriverRenforts() {
  const m = s.mission,
    vide = !humans(m.ia).some(alive);
  let avance = vide && !m.renforts.some(r => r.tour <= m.tour);
  const reste = [];
  for (const r of m.renforts) {
    if (r.tour > m.tour && !avance) {
      reste.push(r);
      continue;
    }
    avance = false;
    const unites = [...r.unites];
    let arrives = 0;
    while (unites.length && humans(m.ia).filter(alive).length < MISSION_MAX_ENNEMIS) {
      const places = placesZones(r.zones || m.zones.ennemi),
        pres = p => Math.min(...live(m.camp).map(u => man(u, p)));
      // `loin` : jamais au milieu de l'équipe, mais par la porte la plus éloignée d'elle
      const portes = r.loin ? places.filter(p => r.zones.some(z => inZone(z, p.x, p.y))).sort((a, b) => pres(b) - pres(a)) : [];
      const p = portes[0] || places[0];
      if (!p) break;
      const u = uniteMission(m.ia, ++m.numero, { ...unites.shift(), ...p });
      rpg()?.preparer(u);
      s.units.push(u);
      arrives++;
    }
    if (arrives) log(`Renforts ennemis : ${arrives} unité(s).`);
    if (unites.length) reste.push({ ...r, tour: m.tour + 1, unites });
  }
  m.renforts = reste;
}
