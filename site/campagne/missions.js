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
    }
  };
  const ZONES = {
    entrepot: { joueur: [{ x: 0, y: 3, w: 2, h: 5 }], ennemi: [{ x: 10, y: 1, w: 4, h: 9 }] },
    quais: {
      joueur: [{ x: 0, y: 2, w: 2, h: 4 }, { x: 0, y: 10, w: 2, h: 4 }],
      ennemi: [{ x: 17, y: 2, w: 5, h: 12 }]
    }
  };
  const pistolets = n => Array.from({ length: n }, () => ({ w: 'Pistolet' }));
  const FIN = { victoire: [{ type: 'ennemis éliminés' }], defaite: [{ type: 'escouade éliminée' }] };
  // Mission de démonstration, en plusieurs formats. Les récompenses sont provisoires.
  const FORMATS = {
    demo3: { titre: '3 ennemis', detail: 'Petit entrepôt, ennemis au pistolet.', carte: 'entrepot', recompense: 300, ennemis: pistolets(3) },
    demo5: { titre: '5 ennemis', detail: 'Petit entrepôt, ennemis au pistolet.', carte: 'entrepot', recompense: 500, ennemis: pistolets(5) },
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
      nom: 'Démonstration · ' + f.titre,
      recompense: f.recompense,
      carte: CARTES[f.carte],
      zones: ZONES[f.carte],
      ennemis: f.ennemis,
      renforts: f.renforts || [],
      ...FIN
    });
  }
  return { CARTES, ZONES, FORMATS, construire };
})();
