// CAMPAGNE « Guerre secrète » — cartes et missions (des données seulement, aucune règle).
// Le format d'une mission est décrit au-dessus de `lancerMission` dans regles/regles.js.
const Missions = (() => {
  // Cartes de tailles différentes. segments : murs [x1, y1, x2, y2] sur les lignes de la grille.
  const CARTES = {
    entrepot: {
      nom: 'Entrepôt',
      w: 14,
      h: 11,
      segments: [[5, 0, 5, 4], [5, 7, 5, 11], [9, 0, 9, 2], [9, 3, 9, 6], [9, 8, 9, 11]],
      caisses: ['3,2', '3,8', '6,5', '7,2', '10,4', '11,8'],
      vehicules: [{ x: 7, y: 7, w: 1, h: 2, asset: 'car.svg', name: 'Voiture de service', cells: ['7,7', '7,8'] }]
    },
    quais: {
      nom: 'Quais de chargement',
      w: 22,
      h: 16,
      segments: [
        [6, 0, 6, 3], [6, 4, 6, 10], [6, 12, 6, 16], [12, 2, 12, 7], [12, 9, 12, 13],
        [6, 5, 9, 5], [6, 11, 9, 11], [16, 0, 16, 4], [16, 6, 16, 10], [16, 12, 16, 16]
      ],
      caisses: ['3,2', '4,5', '3,11', '4,14', '8,2', '10,4', '8,13', '10,11', '14,5', '14,10', '18,4', '18,11'],
      vehicules: [
        { x: 8, y: 7, w: 3, h: 1, asset: 'truck.svg', name: 'Camionnette de livraison', cells: ['8,7', '9,7', '10,7'] },
        { x: 2, y: 7, w: 1, h: 2, asset: 'car.svg', name: 'Voiture de service', cells: ['2,7', '2,8'] },
        { x: 13, y: 14, w: 3, h: 1, asset: 'van.svg', name: 'Fourgon de maintenance', cells: ['13,14', '14,14', '15,14'] }
      ]
    },
    bureaux: {
      nom: 'Bureau des formulaires',
      w: 17,
      h: 12,
      segments: [
        [4, 0, 4, 2], [4, 3, 4, 5], [4, 7, 4, 9], [4, 10, 4, 12], [4, 5, 7, 5], [8, 5, 11, 5], [4, 7, 6, 7], [7, 7, 10, 7], [11, 7, 13, 7],
        [8, 0, 8, 3], [8, 4, 8, 5], [8, 7, 8, 10], [8, 11, 8, 12], [12, 0, 12, 2], [12, 3, 12, 5], [12, 7, 12, 9], [12, 10, 12, 12]
      ],
      caisses: ['5,1', '6,9', '9,2', '10,10', '13,4', '14,8', '2,5'],
      vehicules: []
    },
    labo: {
      nom: 'Laboratoire 9 ¾',
      w: 18,
      h: 14,
      segments: [
        [5, 0, 5, 3], [5, 4, 5, 6], [5, 8, 5, 10], [5, 11, 5, 14], [9, 3, 9, 6], [9, 8, 9, 11], [9, 3, 13, 3], [9, 11, 13, 11],
        [13, 3, 13, 6], [13, 8, 13, 11]
      ],
      caisses: ['3,3', '3,10', '7,2', '7,6', '7,11', '10,5', '11,8', '15,2', '15,11'],
      vehicules: [{ x: 7, y: 8, w: 1, h: 2, asset: 'car.svg', name: 'Cuve sur roulettes', cells: ['7,8', '7,9'] }]
    },
    gare: {
      nom: 'Gare de triage',
      w: 20,
      h: 11,
      segments: [[6, 0, 6, 2], [6, 9, 6, 11], [13, 0, 13, 2], [13, 9, 13, 11], [6, 5, 8, 5], [11, 6, 13, 6]],
      caisses: ['3,1', '3,9', '5,4', '8,7', '9,1', '10,9', '14,4', '15,7', '16,2'],
      vehicules: [
        { x: 8, y: 3, w: 3, h: 1, asset: 'truck.svg', name: 'Draisine', cells: ['8,3', '9,3', '10,3'] },
        { x: 9, y: 6, w: 1, h: 2, asset: 'car.svg', name: 'Voiture de service', cells: ['9,6', '9,7'] }
      ]
    }
  };
  // joueur : départ ; ennemi : départ adverse ; renforts : arrivées ; sortie : cases d'évacuation (côté ennemi) ;
  // coeur : zone à tenir ; points : emplacements d'objectifs
  const ZONES = {
    entrepot: {
      joueur: [{ x: 0, y: 3, w: 2, h: 5 }], ennemi: [{ x: 10, y: 1, w: 4, h: 9 }], renforts: [{ x: 12, y: 0, w: 2, h: 3 }, { x: 12, y: 8, w: 2, h: 3 }],
      sortie: [{ x: 13, y: 4, w: 1, h: 3 }], coeur: { x: 6, y: 3, w: 3, h: 3 }, points: [[12, 2], [12, 9], [7, 4], [6, 9]]
    },
    quais: {
      joueur: [{ x: 0, y: 2, w: 2, h: 4 }, { x: 0, y: 10, w: 2, h: 4 }], ennemi: [{ x: 17, y: 2, w: 5, h: 12 }], renforts: [{ x: 20, y: 0, w: 2, h: 3 }, { x: 20, y: 13, w: 2, h: 3 }],
      sortie: [{ x: 21, y: 6, w: 1, h: 4 }], coeur: { x: 13, y: 7, w: 3, h: 3 }, points: [[19, 2], [19, 13], [14, 3], [9, 12], [9, 3]]
    },
    bureaux: {
      joueur: [{ x: 0, y: 4, w: 2, h: 5 }], ennemi: [{ x: 12, y: 0, w: 5, h: 12 }], renforts: [{ x: 15, y: 0, w: 2, h: 3 }, { x: 15, y: 9, w: 2, h: 3 }],
      sortie: [{ x: 16, y: 5, w: 1, h: 2 }], coeur: { x: 8, y: 5, w: 4, h: 2 }, points: [[15, 1], [15, 10], [10, 1], [10, 8], [6, 2]]
    },
    labo: {
      joueur: [{ x: 0, y: 4, w: 2, h: 6 }], ennemi: [{ x: 13, y: 1, w: 5, h: 12 }], renforts: [{ x: 16, y: 0, w: 2, h: 3 }, { x: 16, y: 11, w: 2, h: 3 }],
      sortie: [{ x: 17, y: 6, w: 1, h: 2 }], coeur: { x: 10, y: 6, w: 3, h: 3 }, points: [[12, 4], [10, 10], [16, 3], [16, 10], [7, 12]]
    },
    gare: {
      joueur: [{ x: 0, y: 3, w: 2, h: 5 }], ennemi: [{ x: 14, y: 1, w: 6, h: 9 }], renforts: [{ x: 18, y: 0, w: 2, h: 3 }, { x: 18, y: 8, w: 2, h: 3 }],
      sortie: [{ x: 19, y: 4, w: 1, h: 3 }], coeur: { x: 10, y: 4, w: 3, h: 3 }, points: [[17, 1], [17, 9], [12, 1], [11, 8], [7, 8]]
    }
  };
  // GRANDE CARTE (à l'essai) : ennemis en groupes qui dorment, règle `groupes` de regles/regles.js.
  // À part des autres : le tirage des missions ne la propose pas.
  const COMPLEXE = {
    nom: 'Grand complexe',
    w: 36,
    h: 30,
    segments: [
      // cour, à l'ouest : trois entrées
      [9, 0, 9, 5], [9, 7, 9, 14], [9, 16, 9, 24], [9, 26, 9, 30],
      // bâtiment du milieu : réserve, hall, bureaux
      [9, 10, 13, 10], [15, 10, 20, 10], [21, 10, 23, 10], [9, 20, 12, 20], [13, 20, 18, 20], [20, 20, 23, 20],
      [14, 0, 14, 3], [14, 5, 14, 7], [16, 20, 16, 23], [16, 25, 16, 27], [12, 24, 16, 24],
      // aile est
      [23, 0, 23, 3], [23, 5, 23, 14], [23, 16, 23, 25], [23, 27, 23, 30],
      [23, 10, 25, 10], [27, 10, 36, 10], [23, 20, 30, 20], [32, 20, 36, 20], [29, 10, 29, 13], [29, 17, 29, 20], [30, 5, 36, 5], [27, 24, 27, 30]
    ],
    caisses: [
      '3,3', '7,2', '6,8', '2,9', '4,20', '7,22', '3,26', '6,27', '11,2', '11,7', '16,6', '19,2', '20,7', '17,8', '12,13', '12,17', '15,16', '18,13', '20,17',
      '11,22', '13,27', '18,23', '20,28', '21,24', '25,2', '28,7', '33,7', '26,13', '26,17', '31,12', '31,17', '34,13', '25,22', '29,26', '32,23', '33,28'
    ],
    vehicules: [
      { x: 4, y: 11, w: 3, h: 1, asset: 'truck.svg', name: 'Camionnette de livraison', cells: ['4,11', '5,11', '6,11'] },
      { x: 6, y: 17, w: 1, h: 2, asset: 'car.svg', name: 'Voiture de service', cells: ['6,17', '6,18'] },
      { x: 25, y: 7, w: 1, h: 2, asset: 'car.svg', name: 'Voiture de service', cells: ['25,7', '25,8'] },
      { x: 29, y: 22, w: 3, h: 1, asset: 'van.svg', name: 'Fourgon de maintenance', cells: ['29,22', '30,22', '31,22'] }
    ]
  };
  const GROUPES = [
    [['recrue', 4, 4], ['recrue', 5, 6]],
    [['recrue', 16, 2], ['vigile', 18, 4], ['fantassin', 20, 4]],
    [['fantassin', 16, 14], ['recrue', 19, 15], ['recrue', 16, 18]],
    [['cogneur', 18, 26], ['grenadier', 21, 26], ['recrue', 19, 22]],
    [['veteran', 32, 14], ['lourdaud', 33, 16], ['medecin', 34, 15], ['recrue', 31, 15]]
  ];
  function grande() {
    const terminal = (nom, x, y) => ({ genre: 'terminal', nom: 'Terminal ' + nom, x, y, fait: false, cout: 1 });
    return structuredClone({
      id: 'grande', type: 'sabotage', difficulte: 2, nom: 'Le grand complexe', objectif: 'Saboter les 3 terminaux.', carteId: 'complexe', recompense: 620, xp: 20, ordres: 3,
      carte: COMPLEXE, groupes: true, zones: { joueur: [{ x: 0, y: 12, w: 3, h: 6 }], ennemi: [{ x: 35, y: 15, w: 1, h: 1 }] },
      // réveillé, tout le monde se bat : un garde qui resterait dans son coin bloquerait le retour au calme
      ennemis: GROUPES.flatMap((g, i) => g.map(([k, x, y]) => ({ ...ennemi(k), x, y, groupe: i + 1, dort: true }))).map(u => (['defenseur', 'prudent'].includes(u.conduite) ? { ...u, conduite: 'soldat' } : u)),
      renforts: [], points: [terminal('A', 18, 2), terminal('B', 20, 26), terminal('C', 34, 16)], secondaires: [], limite: 40,
      victoire: [{ type: 'objectifs remplis' }], defaite: [PERTE]
    });
  }
  // BÂTIMENT EN SALLES (à l'essai), règle `salles` de regles/regles.js : le même lieu en salles de 12 × 12 ou de 10 × 10.
  // Portes au milieu des murs : cases 5 et 6 en 12, 4 et 5 en 10. Les gardes sont loin de toutes les portes de leur salle.
  const voiture = (x, y) => ({ x, y, w: 1, h: 2, asset: 'car.svg', name: 'Voiture de service', cells: [`${x},${y}`, `${x},${y + 1}`] }),
    camion = (x, y) => ({ x, y, w: 3, h: 1, asset: 'truck.svg', name: 'Camionnette de livraison', cells: [0, 1, 2].map(i => `${x + i},${y}`) });
  // Chaque salle a un point d'intérêt au centre. Le chemin court (le hall) est le plus gardé ; le long rapporte des
  // gilets, des soins, et l'alarme coupée : moins de renforts quand la bombe est posée.
  const SALLES = [
    ['Réserve', 0, 0, ['recrue', 'recrue'], ['gilets', 'Gilets']],
    ['Infirmerie', 1, 0, ['vigile', 'fantassin', 'recrue'], ['soins', 'Armoire à pharmacie']],
    ['Sécurité', 2, 0, ['veteran', 'recrue', 'recrue'], ['alarme', 'Alarme']],
    ['Cour', 0, 1, []],
    ['Hall', 1, 1, ['fantassin', 'cogneur', 'recrue', 'grenadier', 'recrue'], ['coffre', 'Coffre']],
    ['Serveurs', 2, 1, ['lourdaud', 'medecin', 'fantassin', 'vigile'], ['bombe', 'Site de la bombe']]
  ];
  // Par salle : murs, caisses, véhicules, cases des gardes, case du point d'intérêt. Règles suivies (docs/DECISIONS.md) :
  // un centre qui coupe la vue et s'ouvre de trois ou quatre côtés décalés, un anneau autour pour le contourner, un abri
  // près de chaque porte, et des caisses au centre qui protègent de deux côtés, jamais de tous.
  const PLANS = {
    12: [
      [
        [[4, 4, 7, 4], [8, 4, 8, 7], [5, 8, 8, 8], [4, 5, 4, 8], [7, 0, 7, 2], [5, 10, 5, 12], [11, 5, 12, 5], [0, 7, 1, 7]],
        ['6,6', '4,9', '7,2', '2,4', '9,7', '1,4', '10,7', '3,1', '8,10', '6,8', '5,3', '8,2', '3,9', '6,7', '5,4'],
        [], [[0, 0], [3, 0], [1, 2], [0, 4], [6, 0]], [5, 5]
      ],
      [
        [[4, 1, 4, 4], [8, 8, 8, 11], [5, 4, 9, 4], [3, 8, 7, 8], [4, 5, 4, 7], [8, 5, 8, 7], [5, 11, 5, 12], [7, 0, 7, 1], [10, 8, 12, 8], [0, 4, 2, 4], [0, 9, 2, 9], [10, 3, 12, 3]],
        ['5,5', '9,5', '2,6', '6,7', '5,4', '4,1', '7,10', '6,8', '5,3', '3,1', '8,10', '8,2', '3,9', '9,2', '2,9', '2,7', '9,4'],
        [], [[5, 0], [8, 0], [6, 2], [2, 0], [3, 2]], [6, 6]
      ],
      [
        [[4, 4, 6, 4], [4, 4, 4, 6], [6, 8, 8, 8], [8, 6, 8, 8], [10, 9, 12, 9], [0, 3, 2, 3], [11, 3, 12, 3], [0, 9, 1, 9], [5, 0, 5, 2], [7, 10, 7, 12]],
        ['5,6', '1,7', '10,4', '9,4', '2,7', '8,4', '3,7', '9,5', '2,6', '4,9', '7,2', '5,8', '6,3', '5,9', '6,2'],
        [], [[11, 0], [8, 0], [10, 2], [11, 4], [5, 0]], [6, 5]
      ],
      [
        [[5, 0, 5, 2], [7, 10, 7, 12], [11, 7, 12, 7], [0, 5, 1, 5]],
        ['5,6', '6,5', '1,7', '10,4', '4,2', '7,9', '8,7', '3,4', '2,7', '9,4', '4,6', '7,5'],
        [camion(3, 3), camion(6, 8)], [], []
      ],
      [
        [[5, 4, 8, 4], [8, 5, 8, 8], [4, 8, 7, 8], [4, 4, 4, 7], [11, 7, 12, 7], [0, 5, 1, 5], [7, 11, 7, 12], [5, 0, 5, 1]],
        ['6,6', '3,8', '8,3', '10,4', '1,7', '7,3', '4,8', '2,10', '9,1', '8,10', '3,1', '7,9', '4,2', '9,0', '2,11', '9,4', '2,7', '3,2', '8,9'],
        [], [[5, 11], [6, 9], [8, 11], [3, 10], [0, 0]], [5, 5]
      ],
      [
        [[4, 3, 8, 3], [3, 4, 3, 9], [9, 4, 9, 9], [3, 9, 5, 9], [7, 9, 9, 9], [7, 10, 7, 12], [5, 10, 5, 12], [0, 7, 2, 7], [10, 7, 12, 7], [3, 0, 3, 1], [9, 0, 9, 1]],
        ['4,5', '7,5', '5,7', '8,5', '3,5', '9,5', '2,5', '5,3', '6,3', '10,1', '1,1', '5,2', '6,2', '8,9', '3,9', '8,10', '3,10', '6,7', '10,2', '1,2'],
        [], [[5, 11], [6, 9], [8, 11], [2, 11], [4, 8]], [5, 5]
      ]
    ],
    10: [
      [
        [[3, 3, 6, 3], [7, 3, 7, 6], [4, 7, 7, 7], [3, 4, 3, 7], [8, 4, 10, 4], [0, 6, 2, 6]],
        ['5,5', '7,2', '2,7', '2,0', '7,9', '3,8', '6,1', '8,6', '1,3', '8,7', '1,2', '2,8', '7,1', '9,0', '0,9'],
        [], [[0, 0], [3, 0], [0, 3], [2, 2], [6, 0]], [4, 4]
      ],
      [
        [[3, 0, 3, 3], [7, 7, 7, 10], [4, 3, 8, 3], [2, 7, 6, 7], [3, 4, 3, 6], [7, 4, 7, 6], [8, 6, 10, 6], [0, 4, 2, 4]],
        ['4,4', '4,3', '5,6', '9,0', '0,9', '2,5', '7,4', '3,5', '6,4', '3,8', '6,1', '8,0', '1,9', '5,7', '4,2'],
        [], [[4, 0], [7, 0], [5, 2], [0, 0], [2, 1]], [5, 5]
      ],
      [
        [[3, 3, 5, 3], [3, 3, 3, 5], [5, 7, 7, 7], [7, 5, 7, 7], [4, 9, 4, 10], [6, 0, 6, 1], [0, 4, 1, 4], [9, 6, 10, 6]],
        ['4,5', '7,3', '2,6', '6,8', '3,1', '4,7', '5,2', '8,3', '1,6', '6,6', '3,3', '6,5', '3,4', '2,1', '7,8'],
        [], [[9, 0], [6, 0], [8, 2], [9, 4], [3, 0]], [5, 4]
      ],
      [
        [[4, 8, 4, 10], [6, 0, 6, 2], [0, 6, 2, 6], [8, 4, 10, 4]],
        ['4,5', '5,4', '7,6', '2,3', '1,7', '8,2', '3,3', '6,6'],
        [camion(2, 2), camion(5, 7)], [], []
      ],
      [
        [[4, 3, 7, 3], [7, 4, 7, 7], [3, 7, 6, 7], [3, 3, 3, 6], [9, 4, 10, 4], [0, 6, 1, 6], [6, 0, 6, 1], [4, 9, 4, 10]],
        ['5,5', '8,6', '1,3', '2,3', '7,6', '3,1', '6,8', '3,7', '6,2', '7,2', '2,7', '5,6', '4,3'],
        [], [[4, 9], [5, 7], [7, 9], [9, 0], [2, 8]], [4, 4]
      ],
      [
        [[4, 3, 6, 3], [3, 4, 3, 7], [7, 4, 7, 7], [3, 7, 4, 7], [6, 7, 7, 7], [6, 8, 6, 10], [4, 8, 4, 10], [2, 0, 2, 2], [8, 0, 8, 2], [0, 4, 1, 4], [9, 4, 10, 4]],
        ['3,5', '6,5', '4,3', '5,3', '1,7', '8,7', '7,6', '2,6', '4,2', '5,2', '8,6', '1,6', '6,6', '3,6'],
        [], [[4, 9], [5, 7], [7, 9], [2, 8]], [4, 4]
      ]
    ]
  };
  function batiment(cote) {
    const plans = PLANS[cote],
      m = cote / 2 - 1; // première des deux cases du milieu : portes et site
    return structuredClone({
      id: 'salles' + cote, type: 'bombe', difficulte: 2, nom: 'Le bâtiment 17', objectif: 'Faire sauter la salle des serveurs.', carteId: 'batiment', recompense: 620, xp: 20, ordres: 3,
      salles: SALLES.map(([nom, x, y, gardes], i) => {
        const [segments, caisses, vehicules, cases] = plans[i];
        return { nom, x, y, carte: { nom, w: cote, h: cote, segments, caisses, vehicules }, ennemis: gardes.map((k, j) => ({ ...attaquant(k), x: cases[j][0], y: cases[j][1] })) };
      }),
      ici: 3, carte: { nom: 'Cour', w: cote, h: cote, segments: [], caisses: plans[3][1], vehicules: plans[3][2] },
      zones: { joueur: [{ x: 0, y: cote - 4, w: 2, h: 3 }], ennemi: [] }, ennemis: [], renforts: [],
      // les renforts : d'abord par les portes, puis par l'accès de service, à l'est, que l'alarme coupée garde fermé
      vagues: [
        { loin: true, zones: [{ x: m, y: 0, w: 2, h: 1 }, { x: 0, y: m, w: 1, h: 2 }], unites: ['fantassin', 'recrue'].map(attaquant) },
        { zones: [{ x: cote - 1, y: m, w: 1, h: 2 }], unites: ['cogneur', 'recrue'].map(attaquant) },
        { zones: [{ x: cote - 1, y: m, w: 1, h: 2 }], unites: ['veteran', 'recrue'].map(attaquant) }
      ],
      points: SALLES.flatMap(([, , , , point], i) =>
        point ? [{ genre: point[0], nom: point[1], salle: i, la: plans[i][4], x: -9, y: -9, fait: false, cout: point[0] === 'bombe' ? 2 : 1, ...(point[0] === 'bombe' ? { site: { x: m, y: m, w: 2, h: 2 } } : { bonus: true }) }] : []
      ),
      secondaires: ['coffre'], limite: 40, victoire: [{ type: 'bombe explosée' }], defaite: [PERTE]
    });
  }
  // réveillé, un garde qui resterait dans son coin ferait durer le combat pour rien
  const attaquant = k => {
    const u = ennemi(k);
    return ['defenseur', 'prudent'].includes(u.conduite) ? { ...u, conduite: 'soldat' } : u;
  };
  const pistolets = n => Array.from({ length: n }, () => ({ w: 'Pistolet' }));
  // introduction : ils réfléchissent comme les autres, mais n'ont qu'un PV
  const stagiaires = n => Array.from({ length: n }, () => ({ w: 'Pistolet', type: 'stagiaire', nom: 'Stagiaire', mods: { pv: -1 } }));
  const PERTE = { type: 'escouade éliminée' };
  const FIN = { victoire: [{ type: 'ennemis éliminés' }], defaite: [PERTE] };
  // Mission de démonstration, en plusieurs formats (introduction, laboratoire et tests).
  const FORMATS = {
    demo3: { nom: 'Premier contact', titre: '3 ennemis', detail: 'Petit entrepôt, stagiaires au pistolet.', carte: 'entrepot', recompense: 300, ennemis: stagiaires(3) },
    demo5: { nom: 'Ils sont revenus', titre: '5 ennemis', detail: 'Petit entrepôt, stagiaires au pistolet.', carte: 'entrepot', recompense: 500, ennemis: stagiaires(5) },
    renforts: {
      titre: '4 ennemis + renforts',
      detail: '3 ennemis de plus arrivent au tour 4.',
      carte: 'entrepot',
      recompense: 600,
      ennemis: pistolets(4),
      renforts: [{ tour: 4, zones: [{ x: 12, y: 0, w: 2, h: 3 }], unites: pistolets(3) }]
    },
    demo10: {
      titre: '10 ennemis',
      detail: 'Grande carte, deux zones de départ.',
      carte: 'quais',
      recompense: 900,
      ennemis: [...pistolets(8), { w: 'Assaut' }, { w: 'Pompe' }]
    },
    demo15: {
      titre: '15 ennemis',
      detail: 'Grande carte, deux zones de départ.',
      carte: 'quais',
      recompense: 1400,
      ennemis: [...pistolets(11), { w: 'Assaut' }, { w: 'Assaut' }, { w: 'Pompe' }, { w: 'Pompe', armor: 1 }]
    }
  };
  function construire(id) {
    const f = Object.hasOwn(FORMATS, id) && FORMATS[id];
    if (!f) throw new Error('Mission inconnue : ' + id);
    return structuredClone({
      id,
      nom: f.nom || 'Démonstration : ' + f.titre,
      recompense: f.recompense,
      carte: CARTES[f.carte],
      zones: ZONES[f.carte],
      ennemis: f.ennemis,
      renforts: f.renforts || [],
      ...FIN
    });
  }

  // ---------- missions du tableau d'opérations ----------
  const TYPES = {
    elimination: { nom: 'Élimination', objectif: 'Éliminer tous les ennemis.', secours: true },
    assaut: { nom: 'Prise de zone', objectif: 'Tenir la zone marquée 2 tours de suite, sans ennemi dedans.', secours: true },
    defense: { nom: 'Défense', objectif: 'Tenir jusqu’à la fin sans perdre la zone 2 tours de suite.', secours: true },
    extraction: { nom: 'Percée', objectif: 'Traverser la carte et évacuer par la sortie.', secours: false },
    recuperation: { nom: 'Récupération', objectif: 'Prendre le dossier, puis évacuer par la zone de départ.', secours: false },
    survie: { nom: 'Vagues', objectif: 'Éliminer toutes les vagues.', secours: true },
    sauvetage: { nom: 'Libération', objectif: 'Libérer l’otage et le ramener à la zone de départ.', secours: false },
    sabotage: { nom: 'Sabotage', objectif: 'Saboter tous les terminaux.', secours: true }
  };
  const NOMS = {
    elimination: ['Opération Coup de balai', 'Opération Table rase', 'Opération Mouche', 'Opération Aspirateur'],
    assaut: ['Opération Chaise musicale', 'Opération Squat', 'Opération Propriétaire'],
    defense: ['Opération Paillasson', 'Opération Porte close', 'Opération Heures supplémentaires'],
    extraction: ['Opération Sortie des classes', 'Opération Courant d’air', 'Opération Filer à l’anglaise'],
    recuperation: ['Opération Formulaire 27-B', 'Opération Agrafeuse', 'Opération Post-it'],
    survie: ['Opération Soldes d’hiver', 'Opération Heure de pointe', 'Opération Marée montante'],
    sauvetage: ['Opération Beau-frère', 'Opération Colis fragile', 'Opération Objet trouvé'],
    sabotage: ['Opération Tournevis', 'Opération Court-circuit', 'Opération Mise à jour']
  };
  // `min` : ennemis au moins ; ordres : actions communes des ennemis par tour (2 partout jusqu'au 22 décembre : à quinze,
  // ils n'agissaient pas plus qu'à deux) ; xp : prime d'expérience. Réglés sur des missions jouées des deux côtés par l'IA de campagne
  // (voir docs/CAMPAGNE-RPG.md, « Difficulté »).
  const DIFF = [
    { nom: 'Tranquille', budget: 1.8, min: 3, max: 4, ordres: 2, elites: 0, prime: 260, xp: 0 },
    { nom: 'Sérieuse', budget: 6, min: 3, max: 6, ordres: 2, elites: 0, prime: 420, xp: 0 },
    { nom: 'Tendue', budget: 12, min: 3, max: 9, ordres: 3, elites: 1, prime: 620, xp: 20 },
    { nom: 'Dangereuse', budget: 20, min: 3, max: 11, ordres: 4, elites: 2, prime: 880, xp: 40 },
    { nom: 'Suicidaire', budget: 34, min: 3, max: 15, ordres: 5, elites: 3, prime: 1300, xp: 70 }
  ];
  // objectifs secondaires : jugés sur l'état final de la mission
  const agents = m => m.units.filter(u => u.agent);
  const SECONDAIRES = {
    rapide: { nom: m => `Finir en ${m.limite} tours au plus`, fait: e => e.mission.tour <= e.mission.limite },
    sansPerte: { nom: () => 'Aucun agent à terre ni mort', fait: e => agents(e).every(u => (u.hp > 0 || u.evacue) && !u.rpg?.stats?.aTerre) },
    couteau: { nom: () => 'Une élimination au couteau', fait: e => agents(e).some(u => u.rpg?.stats?.couteau > 0) },
    intact: { nom: () => 'Pas plus de 2 PV perdus au total', fait: e => agents(e).reduce((n, u) => n + (u.rpg?.stats?.subis || 0), 0) <= 2 },
    coffre: { nom: () => 'Ouvrir le coffre', fait: e => (e.mission.points || []).some(p => p.genre === 'coffre' && p.fait) }
  };
  const POINTS = { terminal: 'Terminal', dossier: 'Dossier', otage: 'Otage', coffre: 'Coffre' };
  const PRIMES_SEC = { rapide: 100, sansPerte: 120, couteau: 80, intact: 120, coffre: 180 };
  // r : hasard à graine ; difficulte 0 à 4 ; type et carte facultatifs ; reglages : { recompense, ennemis }
  function generer(r, { difficulte = 1, type = null, carte = null, reglages = { recompense: 1, ennemis: 1 }, unique = false } = {}) {
    const pris = l => l[Math.floor(r() * l.length)],
      D = DIFF[difficulte];
    type ||= pris(Object.keys(TYPES));
    carte ||= difficulte >= 3 ? pris(['quais', 'labo', 'gare', 'quais']) : pris(['entrepot', 'bureaux', 'labo', 'gare']);
    const Z = ZONES[carte];
    // composition : on dépense le budget de danger
    let budget = D.budget * reglages.ennemis * ({ extraction: 0.85, recuperation: 0.9, sauvetage: 0.9, survie: 1.1, defense: 1.5 }[type] || 1),
      elites = D.elites;
    const troupe = [];
    const normaux = Object.keys(ENNEMIS).filter(k => !ENNEMIS[k].elite && (difficulte > 0 ? ENNEMIS[k].d >= 1 : ENNEMIS[k].d <= 1.6)),
      max = Math.min(D.max, MISSION_MAX_ENNEMIS);
    if (difficulte >= 3 && r() < (difficulte - 2) * 0.35) {
      const k = pris(Object.keys(ENNEMIS).filter(k => ENNEMIS[k].figure));
      troupe.push(k);
      budget -= ENNEMIS[k].d;
      elites--;
    }
    while (elites-- > 0 && budget > 8) {
      const k = pris(Object.keys(ENNEMIS).filter(k => ENNEMIS[k].elite && !ENNEMIS[k].figure));
      troupe.push(k);
      budget -= ENNEMIS[k].d;
    }
    while (budget >= (difficulte ? 1 : 0.6) && troupe.length < max) {
      const l = normaux.filter(k => ENNEMIS[k].d <= budget);
      // jamais plus d'une moitié de spécialistes identiques
      const k = difficulte === 0 && r() < 0.7 ? 'stagiaire' : r() < 0.3 ? 'recrue' : pris(l);
      if (!['recrue', 'stagiaire'].includes(k) && troupe.filter(x => x === k).length >= 2) continue;
      troupe.push(k);
      budget -= ENNEMIS[k].d;
    }
    while (troupe.length < D.min) troupe.push(difficulte ? 'recrue' : 'stagiaire');
    // répartition : présents au départ, puis renforts
    const n = troupe.length,
      vagues = [];
    let depart = n;
    if (type === 'survie') depart = Math.max(2, Math.ceil(n * 0.45));
    else if (type === 'defense') depart = Math.max(2, Math.ceil(n * 0.6));
    else if (difficulte >= 2 && r() < 0.4) depart = Math.max(3, n - 2);
    const suite = troupe.splice(depart);
    const pas = type === 'defense' ? 3 : 4;
    const paquets = suite.length > 3 ? 2 : suite.length ? 1 : 0;
    for (let i = 0; i < paquets; i++) vagues.push({ tour: 2 + pas * (i + 1) - (type === 'defense' ? 1 : 0), zones: Z.renforts, unites: suite.filter((_, j) => j % paquets === i).map(ennemi) });
    const point = (genre, [x, y], plus = {}) => ({ genre, nom: POINTS[genre], x, y, fait: false, cout: 1, ...plus });
    const places = Z.points.filter(([x, y]) => !(x < 5));
    const m = {
      type, difficulte, nom: pris(NOMS[type]), objectif: TYPES[type].objectif, carteId: carte, recompense: Math.round((D.prime * reglages.recompense) / 10) * 10, xp: D.xp, ordres: D.ordres,
      carte: CARTES[carte], zones: { joueur: Z.joueur, ennemi: Z.ennemi }, ennemis: troupe.map(ennemi), renforts: vagues,
      victoire: [], defaite: [PERTE], points: [], secondaires: [], limite: 6 + difficulte * 2 + (type === 'survie' ? 4 : 0)
    };
    if (type === 'elimination' || type === 'survie') m.victoire = [{ type: 'ennemis éliminés' }];
    if (type === 'assaut') Object.assign(m, { zone: Z.coeur, victoire: [{ type: 'zone tenue', tours: 2 }] });
    if (type === 'defense') {
      // l'escouade tient déjà la position, l'assaut vient du fond de la carte (avant : l'ennemi partait plus près de la
      // zone que toi, et la mission se perdait au 3e tour sans combat)
      const z = Z.coeur;
      m.zones = { joueur: [{ x: z.x - 1, y: z.y, w: z.w, h: z.h }], ennemi: Z.renforts };
      const tours = 8 + Math.min(2, difficulte);
      // tout le monde attaque : personne ne monte la garde au fond
      for (const u of [...m.ennemis, ...m.renforts.flatMap(v => v.unites)]) if (['defenseur', 'prudent'].includes(u.conduite)) u.conduite = 'soldat';
      Object.assign(m, { zone: Z.coeur, objectif: `Tenir ${tours} tours sans perdre la zone 2 tours de suite.`, victoire: [{ type: 'tenir', tours }, { type: 'ennemis éliminés' }], defaite: [PERTE, { type: 'zone perdue' }] });
    }
    if (type === 'extraction') Object.assign(m, { extraction: true, sortie: Z.sortie });
    if (type === 'recuperation') Object.assign(m, { extraction: true, sortie: Z.joueur, points: [point('dossier', places[0])] });
    if (type === 'sauvetage') Object.assign(m, { extraction: true, sortie: Z.joueur, points: [point('otage', places[1])], defaite: [PERTE, { type: 'otage perdu' }] });
    if (type === 'sabotage') Object.assign(m, { points: places.slice(0, difficulte >= 2 ? 3 : 2).map((p, i) => point('terminal', p, { nom: 'Terminal ' + 'ABC'[i] })), victoire: [{ type: 'objectifs remplis' }] });
    // secondaires : deux, tirés sans doublon
    const possibles = Object.keys(SECONDAIRES).filter(k => k !== 'rapide' || type !== 'defense');
    while (m.secondaires.length < 2) {
      const k = pris(possibles);
      if (m.secondaires.includes(k)) continue;
      m.secondaires.push(k);
      if (k === 'coffre') m.points.push(point('coffre', places.at(-1), { bonus: true }));
    }
    // butin annoncé
    const objets = [...Object.keys(OBJETS), 'Explosive', 'Flashbang', 'Molotov', 'Légère', 'Double', 'Pompe', 'Assaut'];
    if (difficulte >= 1 && r() < 0.5) m.butin = { k: pris(objets) };
    if (unique && difficulte >= 2) {
      const u = pris(Object.values(MODIFS).filter(x => x.unique));
      m.butin = { k: u.pour[0], mod: u.id };
    }
    return structuredClone(m);
  }
  return { CARTES, ZONES, FORMATS, TYPES, DIFF, SECONDAIRES, PRIMES_SEC, construire, generer, grande, batiment };
})();
