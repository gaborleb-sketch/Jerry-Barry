// COULEURS DES EFFETS : une famille par arme et par explosion, pour qu'aucune ne ressemble à une autre.
import { gamme } from './particules.js';

// [instant, clair, sombre, lueur] : la boule passe du feu à la fumée, puis se déchire
export const GAMMES = {
  jaune: gamme([[0, '#ffffff', '#fff0a0', 1], [0.13, '#fff2a0', '#ff9a1e', 1], [0.33, '#ffb42e', '#d62f1b', 1], [0.5, '#94748a', '#493859', 0.1], [1, '#d9cdd3', '#8c7b95', 0]]),
  rouge: gamme([[0, '#ffffff', '#ffd48a', 1], [0.14, '#ffdf86', '#ff4d1c', 1], [0.36, '#ff7430', '#a4132e', 1], [0.52, '#5a4a62', '#2b2338', 0.1], [1, '#9a8fa4', '#564b66', 0]]),
  noire: gamme([[0, '#ff8a3a', '#8f1a2e', 1], [0.16, '#5c4c66', '#2b2338', 0.1], [1, '#a398ad', '#5f5470', 0]]),
  terre: gamme([[0, '#fff3c4', '#ffab3a', 1], [0.12, '#c4793f', '#66351d', 0.2], [1, '#d09a68', '#80512f', 0]]),
  rose: gamme([[0, '#ffffff', '#ffd1da', 1], [0.16, '#ffe2a8', '#ff3355', 1], [0.42, '#ff5a50', '#8f1540', 1], [0.6, '#b48aa0', '#6d4a70', 0], [1, '#e6cdd6', '#a384a4', 0]]),
  bombe: gamme([[0, '#ffffff', '#fff3b0', 1], [0.1, '#fff4b0', '#ffab22', 1], [0.3, '#ffbe3a', '#e23a18', 1], [0.46, '#d9562c', '#5d1f3d', 0.75], [0.6, '#7f6a80', '#3d3150', 0], [1, '#c4b7c4', '#796a88', 0]]),
  lance: gamme([[0, '#fff2a0', '#ff8a1a', 1], [0.25, '#ffd83a', '#f4521a', 1], [0.62, '#ff9a24', '#d92a16', 1], [0.8, '#8d5560', '#4a3048', 0.2], [1, '#9b8a98', '#5d4d66', 0]]),
  blanche: gamme([[0, '#eef3fc', '#9db0d6', 0], [1, '#f4f7fd', '#a9b9da', 0]]),
  grise: gamme([[0, '#f3ece6', '#a99db0', 0], [1, '#f8f3ef', '#bcb0bf', 0]]),
  suie: gamme([[0, '#6f5f73', '#352b42', 0], [1, '#a89cab', '#6b5d76', 0]]),
  sable: gamme([[0, '#fff4d8', '#d8b27c', 0], [1, '#fffaee', '#e6cfa8', 0]]),
  boue: gamme([[0, '#a8693c', '#5e3620', 0], [1, '#a8693c', '#5e3620', 0]]),
  herbe: gamme([[0, '#c9f07e', '#5aa83c', 0], [1, '#e2f7b0', '#86c75c', 0]]),
  bleue: gamme([[0, '#ffffff', '#bfeaff', 1], [0.2, '#d8f6ff', '#4fb4ff', 1], [0.5, '#eaf8ff', '#9cc6ee', 0.3], [1, '#ffffff', '#c3d6ee', 0]]),
  verte: gamme([[0, '#f0ffe0', '#86e88a', 0.7], [1, '#ffffff', '#9fe6a8', 0.3]]),
  violette: gamme([[0, '#ffffff', '#ffb0e8', 1], [0.3, '#ffc0ee', '#c03ae0', 1], [1, '#e6c4f4', '#8b4fc4', 0.4]])
};
