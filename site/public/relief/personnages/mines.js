// MIMIQUES : un visage = quelques réglages de la pose. mine(p, 'colere', 0.7) mélange la mimique à la pose en cours.
// pa / pb : paupières du haut et du bas ; pd : clin d'œil (+ droit, − gauche) ; so : sourcils froncés (+) ou tristes (−) ; sy : hauteur ;
// sd : un sourcil plus haut ; bo : ouverture ; bl : largeur ; bc : coins ; ba : bouche de travers ; bd : dents serrées ; lg : langue ;
// yt : taille des pupilles ; yo : il louche ; ko : yeux en croix ; yx, yy : regard
import { mele } from '../style.js';

export const MINES = {
  neutre: { pa: 0.12, so: 0.05, bo: 0.1, bl: 0.4, bc: 0.12 },
  malin: { pa: 0.32, pb: 0.15, so: 0.2, sd: 0.7, bo: 0.1, bl: 0.5, bc: 0.4, ba: 0.75 },
  determine: { pa: 0.3, pb: 0.12, so: 0.6, sy: -0.3, bo: 0.1, bl: 0.35, bc: -0.2 },
  colere: { pa: 0.28, pb: 0.25, so: 0.95, sy: -0.5, bo: 0.42, bd: 1, bl: 0.75, bc: -0.5 },
  rage: { pa: 0.1, pb: 0.1, so: 1.05, sy: -0.2, bo: 1.05, bl: 0.85, bc: -0.35, yt: -0.35 },
  effort: { pa: 0.5, pb: 0.5, so: 0.75, sy: -0.4, bo: 0.38, bd: 1, bl: 0.7, bc: -0.25 },
  concentre: { pa: 0.38, pb: 0.2, so: 0.35, sy: -0.1, lg: 0.75, bo: 0.17, bl: 0.35, bc: 0.15 },
  joie: { pa: 0.1, pb: 0.5, so: -0.15, sy: 0.6, bo: 0.65, bl: 0.8, bc: 0.85 },
  rire: { pa: 0.1, pb: 1.3, so: -0.1, sy: 0.75, bo: 1.05, bl: 0.9, bc: 0.95 },
  fier: { pa: 0.62, pb: 0.1, so: -0.05, sy: 0.7, bo: 0.1, bl: 0.7, bc: 0.8 },
  surprise: { pa: 0.05, so: -0.1, sy: 1.35, bo: 0.75, bl: -0.1, bc: 0, yt: -0.2 },
  peur: { pa: 0.02, so: -0.7, sy: 0.9, bo: 0.4, bd: 1, bl: 0.7, bc: -0.6, yt: -0.45 },
  panique: { pa: 0, so: -0.6, sy: 1.4, bo: 1.15, bl: 0.6, bc: -0.35, yt: -0.55 },
  douleur: { pa: 1, pb: 0.9, so: 0.55, sy: -0.35, bo: 0.75, bl: 0.75, bc: -0.6, bd: 0.6 },
  tristesse: { pa: 0.42, so: -0.95, sy: 0.4, bo: 0.12, bl: 0.12, bc: -1, yy: -0.5, yt: 0.25 },
  degout: { pa: 0.45, pb: 0.4, so: 0.35, sd: 0.5, bo: 0.24, bl: 0.4, ba: -0.8, bc: -0.7, lg: 0.8 },
  sommeil: { pa: 0.95, so: -0.15, sy: 0.2, bo: 0.24, bl: -0.05 },
  assomme: { ko: 1, pa: 0.12, pb: 0, so: -0.3, sy: 0.4, bo: 0.36, bl: 0.35, bc: -0.2, lg: 1 },
  etourdi: { pa: 0.3, pb: 0.1, so: -0.35, sd: 0.5, sy: 0.3, yo: 0.9, bo: 0.3, bl: 0.4, ba: 0.6, bc: -0.1 },
  clin: { pa: 0.12, pb: 0.1, pd: 1.1, sd: 0.7, sy: 0.3, bo: 0.4, bl: 0.6, bc: 0.7, ba: 0.4 },
  nargue: { pa: 0.2, pb: 0.45, so: 0.1, sd: 0.6, bo: 0.34, bl: 0.55, bc: 0.55, lg: 1 },
  mefiant: { pa: 0.5, pb: 0.4, so: 0.3, sd: 0.7, bo: 0.1, bl: 0.25, bc: -0.25, ba: 0.35 },
  soulage: { pa: 0.95, pb: 0.25, so: -0.45, sy: 0.55, bo: 0.34, bl: 0.05, bc: 0.4 },
  ebloui: { pa: 1, pb: 1, so: -0.25, sy: 0.7, bo: 0.7, bl: 0.85, bc: -0.5, bd: 0.5 },
  doute: { pa: 0.2, so: -0.25, sd: 1.1, bo: 0.1, bl: 0.15, bc: -0.3, ba: 0.5 },
  fou: { pa: 0, pb: 0, so: 0.95, sy: 0.35, bo: 0.95, bd: 1, bl: 1, bc: 0.45, yt: -0.55, yo: 0.45 },
  beat: { pa: 0.7, pb: 0.5, so: -0.3, sy: 0.7, bo: 0.35, bl: 0.8, bc: 0.95, yt: 0.3 }
};
export function mine(p, nom, k = 1) { const m = MINES[nom]; for (const n in m) p[n] = mele(p[n], m[n], k); }
