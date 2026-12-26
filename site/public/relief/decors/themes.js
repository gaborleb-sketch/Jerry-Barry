// THÈMES : un lieu par carte. Que des couleurs et des noms ; ce qui est dessiné se trouve dans les fichiers voisins.
//  ciel : bord de la table au loin ; cadre : bois du plateau, arête claire, coins ; sol : type et couleurs (telles qu'on les voit au soleil) ;
//  mur : style et couleurs (murs.js) ; caisses : sortes tirées au hasard (caisses.js) ; vehicules : peinture ; table et autour : autour.js
// Bleu et rouge francs sont réservés aux camps : jamais ici.
const BOIS = { bois: '#a9683a', clair: '#d3935a', coin: '#f3c35a' }, PIN = { bois: '#c08a4e', clair: '#eabf83', coin: '#6f9c86' }, NOYER = { bois: '#7d5139', clair: '#b07d58', coin: '#e8bf6a' }, MENTHE = { bois: '#6fa694', clair: '#a7d3c1', coin: '#fff0cf' };
const VEHICULES = { camion: '#ff9d2e', fourgon: '#59b592', voiture: '#ffc933' };

export const THEMES = {
  // Hangar 17 : béton clair, tôle verte, bandes jaunes ; posé sur l'établi
  hangar: { ciel: '#a87447', cadre: BOIS, sol: { type: 'beton', a: '#f1e8d6', b: '#e8dcc5', joint: '#c9b896', trait: '#f0b32c', decor: 'hangar' },
    mur: { style: 'tole', corps: '#7fa796', clair: '#97bcaa', sombre: '#5e7f74', socle: '#56696c', chapeau: '#ffeecb', accent: '#ffbf1f' }, caisses: ['bois', 'bois', 'double', 'cartons'], vehicules: VEHICULES, table: 'planches', autour: 'etabli' },
  // Le Carrefour : rues claires et trottoirs, maisons de brique ; posé sur le tapis de jeu
  carrefour: { ciel: '#8fbf7a', cadre: PIN, sol: { type: 'dalles', a: '#f3e8d3', b: '#eadcc1', joint: '#cdbb99', trait: '#ffffff', route: '#cfc9c0', route2: '#c6c0b6', decor: 'carrefour' },
    mur: { style: 'briques', corps: '#c97c50', clair: '#d98f61', sombre: '#b56a42', joint: '#8d5233', chapeau: '#f7e4c3', accent: '#f7e4c3' }, caisses: ['cartons', 'pneus', 'bois', 'carton1'], vehicules: { camion: '#4fae9c', fourgon: '#ff9d2e', voiture: '#ffc933' }, table: 'tapis', autour: 'ville' },
  // Les Trois Voies : trois quais, trois voies ferrées ; un petit train tourne autour du plateau
  voies: { ciel: '#c69a68', cadre: { bois: '#3f8a70', clair: '#74bd9f', coin: '#f1c052' }, sol: { type: 'planches', a: '#f0dfbd', b: '#e7d2aa', joint: '#c4a878', trait: '#f0b32c', decor: 'voies' },
    mur: { style: 'cadre', corps: '#f2dfb5', clair: '#fff0cf', sombre: '#3c876e', socle: '#a87b50', chapeau: '#62ad91', accent: '#e3a83c' }, caisses: ['malles', 'malles', 'bois', 'sacs'], vehicules: VEHICULES, table: 'parquet', autour: 'train' },
  // La Place : pavés en rond autour du soleil de pierre, marché et fleurs ; posée sur une nappe de pique-nique
  place: { ciel: '#f3c56a', cadre: { bois: '#b98458', clair: '#e6b98a', coin: '#8cc46d' }, sol: { type: 'paves', a: '#f3e5c8', b: '#ead7b2', joint: '#ccb58a', trait: '#dba45c', decor: 'place' },
    mur: { style: 'haie', corps: '#5da24a', clair: '#86c869', sombre: '#4a8a3c', socle: '#e0cfab', chapeau: '#f2e4c4', accent: '#ffc2d2' }, caisses: ['marche', 'jardiniere', 'marche', 'bois'], vehicules: VEHICULES, table: 'nappe', autour: 'piquenique' },
  // Terrain 1 : la cour de récré, craie et billes, la maison au milieu
  terrain1: { ciel: '#c9a27a', cadre: { bois: '#d99a3e', clair: '#f8cf7c', coin: '#5aa588' }, sol: { type: 'dalles', a: '#f6dfc3', b: '#efd2b0', joint: '#d2ad86', trait: '#ffffff', decor: 'recre' },
    mur: { style: 'crepi', corps: '#ead3a9', clair: '#fff0d2', socle: '#bd9468', chapeau: '#cf7643', accent: '#e18e59', sombre: '#8f6240' }, caisses: ['plinth', 'bois', 'cartons', 'pneus'], vehicules: { camion: '#4fae9c', fourgon: '#59b592', voiture: '#ffc933' }, table: 'pupitre', autour: 'ecole' },
  // La butte : colline en fleurs, pierres sèches et foin ; posée dans l'herbe
  butte: { ciel: '#8cc063', cadre: { bois: '#9b7048', clair: '#cda170', coin: '#8cc46d' }, sol: { type: 'terre', a: '#f1e0b4', b: '#e9d4a0', joint: '#cfb67c', trait: '#8cbf5c', decor: 'colline' },
    mur: { style: 'pierres', corps: '#c0b397', clair: '#d8ccb1', sombre: '#a59679', joint: '#7d705a', chapeau: '#a5dc7e', accent: '#6bb04c' }, caisses: ['foin', 'foin', 'bois', 'sacs'], vehicules: { camion: '#7fae55', fourgon: '#ff9d2e', voiture: '#ffc933' }, table: 'herbe', autour: 'jardin' },
  // Les trous : le chantier, palissades et parpaings ; posé sur la terre retournée
  gouffre: { ciel: '#c08a52', cadre: { bois: '#c98f45', clair: '#f0c078', coin: '#41465a' }, sol: { type: 'terre', a: '#f3d9a6', b: '#ebcb90', joint: '#cda668', trait: '#ffbf1f', decor: 'chantier' },
    mur: { style: 'planches', corps: '#c98f4f', clair: '#dca766', sombre: '#b27a3e', socle: '#83582f', chapeau: '#ffbf1f', accent: '#41465a' }, caisses: ['parpaings', 'sacs', 'bois', 'pneus'], vehicules: { camion: '#ffb52e', fourgon: '#59b592', voiture: '#f6e3bb' }, table: 'chantier', autour: 'chantier' },
  // terrains des joueurs : carton, ruban et papier quadrillé, sur la table à dessin
  perso: { ciel: '#7fb3a2', cadre: { bois: '#cf9a60', clair: '#edc594', coin: '#f4e6bf' }, sol: { type: 'papier', a: '#fbf6e8', b: '#f4ecd8', joint: '#a9cdd0', trait: '#7b8794', decor: 'dessin' },
    mur: { style: 'carton', corps: '#cf9a5d', clair: '#e4b782', sombre: '#a8743c', socle: '#7b4f28', chapeau: '#e4b782', accent: '#58b9a5' }, caisses: ['carton1', 'cartons', 'bois', 'double'], vehicules: VEHICULES, table: 'decoupe', autour: 'dessin' },

  // ---------- histoire : un lieu par carte de mission ----------
  entrepot: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'beton', a: '#eee4d0', b: '#e4d7bf', joint: '#c2b08e', trait: '#f0b32c', decor: 'entrepot' },
    mur: { style: 'tole', corps: '#bd9558', clair: '#d2ac70', sombre: '#94733f', socle: '#6a5a42', chapeau: '#ffedc8', accent: '#ffbf1f' }, caisses: ['cartons', 'bois', 'double', 'carton1', 'sacs'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  quais: { ciel: '#3f9fa6', cadre: { bois: '#8f6a45', clair: '#c39a6c', coin: '#fff0cf' }, sol: { type: 'planches', a: '#f0dcb4', b: '#e6cea0', joint: '#b8986a', trait: '#ffffff', decor: 'quais' },
    mur: { style: 'quai', corps: '#b5834c', clair: '#caa06c', sombre: '#80592f', socle: '#80592f', chapeau: '#f4deb2', accent: '#fff3da' }, caisses: ['peche', 'bois', 'tonneau', 'peche', 'double'], vehicules: { camion: '#ff9d2e', fourgon: '#ffc933', voiture: '#59b592' }, table: 'mer', autour: 'port' },
  bureaux: { ciel: '#a77f58', cadre: NOYER, sol: { type: 'moquette', a: '#e9e6cd', b: '#dfdcbd', joint: '#c5c29c', trait: '#8fb08c', decor: 'bureaux' },
    mur: { style: 'cloison', corps: '#e6d4b4', clair: '#f3e6cc', socle: '#ab8a60', accent: '#6cae92', chapeau: '#fff3da', sombre: '#ffd052', vitre: '#bfe6e2' }, caisses: ['classeurs', 'copieur', 'cartons', 'classeurs'], vehicules: VEHICULES, table: 'bureau', autour: 'bureau' },
  labo: { ciel: '#8fb9ab', cadre: MENTHE, sol: { type: 'carrelage', a: '#f1f6ec', b: '#e4eee2', joint: '#bcd3c6', trait: '#5fcf96', decor: 'labo' },
    mur: { style: 'cloison', corps: '#e8f0e8', clair: '#ffffff', socle: '#8fb3a6', accent: '#5ee39a', lueur: 0.55, chapeau: '#ffffff', sombre: '#ffd052', vitre: '#a9f0dc' }, caisses: ['labo', 'labo', 'pharmacie', 'cartons'], vehicules: VEHICULES, table: 'paillasse', autour: 'labo' },
  gare: { ciel: '#c69a68', cadre: { bois: '#8d5f43', clair: '#c4906b', coin: '#f1c052' }, sol: { type: 'gravier', a: '#eee0c6', b: '#e5d4b4', joint: '#c5ad84', trait: '#f0b32c', decor: 'gare' },
    mur: { style: 'briques', corps: '#b88a63', clair: '#c99d76', sombre: '#a37650', joint: '#7f5a3c', chapeau: '#f7e4c3', accent: '#f1c052' }, caisses: ['malles', 'sacs', 'bois', 'malles', 'double'], vehicules: VEHICULES, table: 'parquet', autour: 'train' },
  complexe: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'beton', a: '#efe7d6', b: '#e6dbc6', joint: '#c6b697', trait: '#f0b32c', decor: 'complexe' },
    mur: { style: 'cadre', corps: '#e2ddc8', clair: '#f3eedc', sombre: '#64818a', socle: '#596b70', chapeau: '#8fb0b3', accent: '#ffbf1f' }, caisses: ['bois', 'cartons', 'classeurs', 'tonneau', 'double'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  // le bâtiment en salles
  reserve: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'beton', a: '#efe3cb', b: '#e6d6b8', joint: '#c4ae86', trait: '#f0b32c', decor: 'entrepot' },
    mur: { style: 'planches', corps: '#c08a52', clair: '#d3a069', sombre: '#a97642', socle: '#7a5230', chapeau: '#f2dcae', accent: '#6cae92' }, caisses: ['cartons', 'bois', 'sacs', 'double', 'carton1'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  infirmerie: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'carrelage', a: '#f6f5ea', b: '#e2f1e6', joint: '#bfd6c6', trait: '#52b788', decor: 'infirmerie' },
    mur: { style: 'cloison', corps: '#f4f1e2', clair: '#ffffff', socle: '#8cc4a8', accent: '#52b788', chapeau: '#ffffff', sombre: '#9fd8bd', vitre: '#c8f0dd' }, caisses: ['pharmacie', 'pharmacie', 'cartons', 'classeurs'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  securite: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'dalles', a: '#ebe4cf', b: '#dfd7bd', joint: '#bdb292', trait: '#e3a83c', decor: 'securite' },
    mur: { style: 'cadre', corps: '#d9d4ba', clair: '#ebe6cf', sombre: '#66745f', socle: '#525d4e', chapeau: '#93a386', accent: '#ffb52e' }, caisses: ['casiers', 'casiers', 'classeurs', 'bois'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  cour: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'paves', a: '#f0e4c9', b: '#e6d6b3', joint: '#c5b188', trait: '#ffffff', decor: 'cour' },
    mur: { style: 'haie', corps: '#5da24a', clair: '#86c869', sombre: '#4a8a3c', socle: '#d9c8a2', chapeau: '#f2e4c4', accent: '#ffc2d2' }, caisses: ['jardiniere', 'bois', 'pneus', 'sacs'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  hall: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'marbre', a: '#f7efe0', b: '#ecd9b8', joint: '#cbb488', trait: '#d99a4a', decor: 'hall' },
    mur: { style: 'crepi', corps: '#e6cd9f', clair: '#fbe9c6', socle: '#9a6a44', chapeau: '#a3663c', accent: '#bd7f50', sombre: '#7a5036' }, caisses: ['jardiniere', 'malles', 'classeurs', 'bois'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' },
  serveurs: { ciel: '#7f8f86', cadre: NOYER, sol: { type: 'carrelage', a: '#e6ebe6', b: '#d6dfdb', joint: '#a9bab6', trait: '#3fc7c0', decor: 'serveurs' },
    mur: { style: 'cloison', corps: '#7f93a0', clair: '#a3b4be', socle: '#56687a', accent: '#6ff2f0', lueur: 0.8, chapeau: '#c5d3d8', sombre: '#45566a', vitre: '#a4e4e6' }, caisses: ['serveur', 'serveur', 'serveur', 'tonneau'], vehicules: VEHICULES, table: 'bureau', autour: 'agent' }
};

const CARTES = { hangar: 'hangar', carrefour12: 'carrefour', carrefour10: 'carrefour', voies12: 'voies', voies10: 'voies', place13: 'place', place11: 'place', terrain1: 'terrain1', butte1: 'butte', gouffre1: 'gouffre' };
const SALLES = { 'Réserve': 'reserve', 'Infirmerie': 'infirmerie', 'Sécurité': 'securite', 'Cour': 'cour', 'Hall': 'hall', 'Serveurs': 'serveurs' };
// sans le nom du lieu, la taille de la carte suffit : toutes celles de l'histoire sont différentes
const TAILLES = { '14x11': 'entrepot', '22x16': 'quais', '17x12': 'bureaux', '18x14': 'labo', '20x11': 'gare', '36x30': 'complexe' };
export function nomTheme(c) {
  const m = c.mission;
  if (m) return SALLES[m.salle] || (/^salles/.test(m.id) && Object.values(SALLES)[m.ici]) || (THEMES[m.lieu] ? m.lieu : null) || TAILLES[`${c.w}x${c.h}`] || 'entrepot';
  if (c.cle === 'perso') return 'perso';
  return CARTES[c.cle] || CARTES[c.theme] || (THEMES[c.theme] ? c.theme : 'hangar');
}
export const themeDe = c => THEMES[nomTheme(c)];
