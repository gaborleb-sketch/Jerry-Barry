// MURS : un panneau par côté de case, un poteau à chaque bout, coin ou croisement. Bas et épais : on voit toujours qui est derrière.
// Chaque style donne { panneau(variante), poteau, bout, eclats } ; le long de x, centré, posé sur y = 0.
import { T, C, piece, ou, boule } from '../style.js';
import { bloc, cub, cyl, rond, forme, hasard } from './outils.js';

export const HAUT_MUR = 0.54, EP = 0.17;
const H = HAUT_MUR;
const chapeau = (c, o = {}) => cub(1, o.h ?? 0.085, o.e ?? 0.23, c, 0, H - (o.h ?? 0.085), 0, { r: 0.03, brillant: 0.3, ...o });
const pilier = (c, c2, l = 0.25, h = H + 0.05) => [cub(l, h, l, c, 0, 0, 0, { r: 0.04 }), cub(l + 0.07, 0.08, l + 0.07, c2, 0, h - 0.03, 0, { r: 0.03, brillant: 0.35 })];
const tuiles = (c, c2) => [-0.4, -0.2, 0, 0.2, 0.4].flatMap((x, i) => [1, -1].map(s => piece(bloc(0.19, 0.075, 0.2, 0.034), i % 2 ? c : c2, ou(x, H - 0.045, s * 0.075, s * 0.62), { brillant: 0.25 })));

const STYLES = {
  // tôle peinte d'atelier : nervures, chapeau clair, bornes jaunes et noires
  tole: m => ({
    panneau: v => [cub(1, 0.42, 0.1, m.corps, 0, 0.05, 0), cub(1, 0.11, EP + 0.03, m.socle, 0, 0, 0), ...[-0.36, -0.12, 0.12, 0.36].map(x => cub(0.1, 0.34, 0.16, m.clair, x, 0.1, 0, { r: 0.045 })), chapeau(m.chapeau), v === 1 ? cub(0.34, 0.2, 0.19, m.chapeau, 0, 0.19, 0, { r: 0.03 }) : null, v === 1 ? cub(0.22, 0.05, 0.205, m.accent, 0, 0.265, 0, { r: 0.02 }) : null],
    poteau: () => pilier(m.socle, m.chapeau),
    bout: () => [cyl(0.115, 0.13, H + 0.02, m.accent, 0, 0, 0, { n: 14, brillant: 0.5 }), cyl(0.126, 0.13, 0.11, C.encre, 0, 0.17, 0, { n: 14 }), piece(boule(0.13, 8), m.accent, ou(0, H + 0.02, 0, 0, 0, 0, [1, 0.6, 1]), { brillant: 0.7 })]
  }),
  // gros blocs de brique, chapeau de pierre claire
  briques: m => ({
    panneau: v => [cub(0.98, H - 0.1, EP - 0.05, m.joint, 0, 0.01, 0, { r: 0.01 }),
      ...[[-0.25, 0.485, 0], [0.25, 0.485, 0], [-0.375, 0.235, 1], [0, 0.485, 1], [0.375, 0.235, 1], [-0.25, 0.485, 2], [0.25, 0.485, 2]].map(([x, l, i], k) => cub(l, 0.145, EP, [m.corps, m.clair, m.sombre][(k + v) % 3], x, 0.005 + i * 0.152, 0, { r: 0.028 })), chapeau(m.chapeau)],
    poteau: () => pilier(m.chapeau, m.chapeau, 0.24),
    bout: () => [...pilier(m.corps, m.chapeau, 0.24), piece(boule(0.085, 8), m.chapeau, ou(0, H + 0.13, 0), { brillant: 0.4 })]
  }),
  // muret de gare : panneau crème dans un cadre vert, poteau de fonte
  cadre: m => ({
    panneau: v => [cub(1, 0.13, EP + 0.03, m.socle, 0, 0, 0), cub(1, 0.36, 0.09, m.corps, 0, 0.12, 0), ...[-0.47, 0.47, ...(v === 2 ? [] : [0])].map(x => cub(0.07, 0.36, EP - 0.02, m.sombre, x, 0.12, 0, { r: 0.02 })), v === 2 ? cub(0.46, 0.2, 0.13, m.accent, 0, 0.2, 0, { r: 0.03 }) : null, v === 2 ? cub(0.34, 0.045, 0.15, m.corps, 0, 0.275, 0, { r: 0.015 }) : null, chapeau(m.chapeau)],
    poteau: () => pilier(m.sombre, m.chapeau, 0.22),
    bout: () => [rond(0.14, 0.14, m.sombre, 0, 0, 0), cyl(0.075, 0.09, H - 0.05, m.sombre, 0, 0.1, 0), rond(0.12, 0.07, m.sombre, 0, H - 0.01, 0), piece(boule(0.09, 8), m.accent, ou(0, H + 0.11, 0), { brillant: 0.9 })]
  }),
  // mur de maison : crépi, petites tuiles sur le dessus
  crepi: m => ({
    panneau: v => [cub(1, H - 0.08, EP, m.corps, 0, 0, 0, { r: 0.02, haut: m.clair }), cub(1, 0.12, EP + 0.04, m.socle, 0, 0, 0, { r: 0.025 }), ...tuiles(m.chapeau, m.accent), cub(1, 0.06, 0.09, m.chapeau, 0, H - 0.03, 0, { r: 0.028, brillant: 0.3 }),
      ...(v === 1 ? [cub(0.36, 0.22, EP + 0.035, m.sombre, 0, 0.17, 0, { r: 0.03 }), cub(0.27, 0.14, EP + 0.05, '#ffe9a8', 0, 0.21, 0, { r: 0.02, lueur: 0.25 }), cub(0.03, 0.15, EP + 0.06, m.sombre, 0, 0.205, 0, { r: 0.01 })] : []), ...(v === 2 ? [cub(0.17, 0.08, EP + 0.02, m.socle, -0.2, 0.26, 0, { r: 0.02 }), cub(0.13, 0.07, EP + 0.02, m.socle, 0.22, 0.17, 0, { r: 0.02 })] : [])],
    poteau: () => [cub(0.24, H + 0.02, 0.24, m.clair, 0, 0, 0), cub(0.31, 0.07, 0.31, m.chapeau, 0, H - 0.01, 0, { r: 0.03, brillant: 0.3 }), piece(bloc(0.24, 0.07, 0.24, 0.03, 0.4), m.accent, ou(0, H + 0.08, 0), { brillant: 0.3 })],
    bout: () => [cub(0.24, H + 0.02, 0.24, m.clair, 0, 0, 0), cub(0.31, 0.07, 0.31, m.chapeau, 0, H - 0.01, 0, { r: 0.03, brillant: 0.3 })]
  }),
  // pierres sèches, mousse sur le dessus
  pierres: m => {
    const P = [[-0.33, 0.33, 0.2, 0], [0.02, 0.36, 0.2, 0], [0.35, 0.29, 0.19, 0], [-0.38, 0.23, 0.17, 1], [-0.1, 0.32, 0.18, 1], [0.24, 0.37, 0.17, 1], [-0.28, 0.42, 0.15, 2], [0.2, 0.52, 0.15, 2]];
    return {
      panneau: v => [cub(0.96, 0.38, 0.08, m.joint, 0, 0.01, 0, { r: 0.01 }), ...P.map(([x, l, h, i], k) => piece(bloc(l, h, EP + 0.05 - (k % 3) * 0.02, 0.06, 0.9), [m.corps, m.clair, m.sombre][(k * 2 + v) % 3], ou((v === 1 ? -1 : 1) * x, 0.1 + i * 0.165, 0, 0, 0, (k % 3 - 1) * 0.04))),
        ...(v === 2 ? [piece(bloc(0.4, 0.07, 0.25, 0.034), m.accent, ou(-0.2, H - 0.02, 0), { haut: m.chapeau })] : [piece(bloc(0.26, 0.06, 0.24, 0.03), m.accent, ou(0.27, H - 0.03, 0.01), { haut: m.chapeau })])],
      poteau: () => [piece(bloc(0.29, 0.3, 0.29, 0.07, 0.94), m.sombre, ou(0, 0.15, 0, 0, 0.1)), piece(bloc(0.28, 0.28, 0.28, 0.07, 0.9), m.clair, ou(0, 0.43, 0, 0, -0.12))],
      bout: () => [piece(bloc(0.29, 0.3, 0.29, 0.07, 0.94), m.sombre, ou(0, 0.15, 0, 0, 0.1)), piece(bloc(0.27, 0.22, 0.27, 0.07, 0.85), m.clair, ou(0, 0.4, 0, 0, -0.2)), piece(bloc(0.2, 0.06, 0.2, 0.03), m.accent, ou(0, 0.53, 0))]
    };
  },
  // palissade de chantier : planches inégales, lisse rayée
  planches: m => ({
    panneau: v => [...[-0.375, -0.125, 0.125, 0.375].map((x, i) => cub(0.225, [0.5, 0.46, 0.52, 0.48][(i + v) % 4], 0.075, [m.corps, m.clair, m.sombre, m.clair][(i + v) % 4], x, 0, 0, { r: 0.025, rz: (i % 2 ? 1 : -1) * 0.012 })), ...[1, -1].map(s => cub(1, 0.075, 0.045, m.socle, 0, 0.1, s * 0.055, { r: 0.018 })),
      cub(1, 0.1, 0.19, m.chapeau, 0, H - 0.16, 0, { r: 0.03, brillant: 0.4 }), ...[-0.32, 0.02, 0.36].map(x => cub(0.13, 0.104, 0.196, m.accent, x, H - 0.162, 0, { r: 0.02, brillant: 0.4 }))],
    poteau: () => [cub(0.2, H + 0.05, 0.2, m.socle, 0, 0, 0), cub(0.23, 0.06, 0.23, m.chapeau, 0, H + 0.02, 0, { r: 0.025 })],
    bout: () => [cub(0.19, H + 0.04, 0.19, m.socle, 0, 0, 0), rond(0.12, 0.06, m.accent, 0, H + 0.03, 0, { brillant: 0.5 }), piece(boule(0.085, 8), '#ffb020', ou(0, H + 0.13, 0), { brillant: 1, lueur: 0.45 })]
  }),
  // carton plié tenu au ruban adhésif
  carton: m => ({
    panneau: v => [cub(0.985, H - 0.05, 0.12, m.corps, 0, 0, 0, { r: 0.02 }), ...[-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42].map(x => cub(0.075, 0.03, 0.115, m.sombre, x, H - 0.06, 0, { r: 0.012 })), ...[1, -1].map(s => cub(0.985, 0.035, 0.03, m.clair, 0, H - 0.06, s * 0.062, { r: 0.012 })), ...[1, -1].map(s => cub(0.985, 0.03, 0.1, m.clair, 0, 0, s * 0.09, { r: 0.012 })),
      v === 0 ? cub(0.16, H - 0.04, 0.142, m.accent, 0.22, 0, 0, { r: 0.012, brillant: 0.6 }) : null, ...(v === 1 ? [cub(0.3, 0.05, 0.135, m.socle, -0.1, 0.3, 0, { r: 0.01 }), cub(0.2, 0.05, 0.135, m.socle, -0.05, 0.19, 0, { r: 0.01 })] : []), v === 2 ? cub(0.3, 0.05, 0.135, m.socle, 0, 0.23, 0, { r: 0.01, rz: 0.7 }) : null, v === 2 ? cub(0.3, 0.05, 0.136, m.socle, 0, 0.23, 0, { r: 0.01, rz: -0.7 }) : null],
    poteau: () => [cub(0.2, H + 0.01, 0.2, m.clair, 0, 0, 0, { r: 0.02 }), cub(0.215, 0.12, 0.215, m.accent, 0, 0.2, 0, { r: 0.015, brillant: 0.6 }), cub(0.12, 0.012, 0.12, m.sombre, 0, H + 0.005, 0, { r: 0.004 })],
    bout: () => [cyl(0.12, 0.12, H + 0.02, m.clair, 0, 0, 0, { n: 14 }), cyl(0.127, 0.127, 0.12, m.accent, 0, 0.2, 0, { n: 14, brillant: 0.6 }), cyl(0.075, 0.075, 0.012, m.sombre, 0, H + 0.015, 0)]
  }),
  // cloison : bas plein, vitre bombée en haut. `accent` éclaire la baguette (salles de machines)
  cloison: m => ({
    panneau: v => [cub(1, 0.27, 0.13, m.corps, 0, 0, 0, { r: 0.02 }), cub(1, 0.08, EP + 0.01, m.socle, 0, 0, 0, { r: 0.02 }), cub(1, 0.045, 0.16, m.accent, 0, 0.255, 0, { r: 0.018, lueur: m.lueur || 0 }), v === 2 ? cub(0.94, 0.19, 0.12, m.corps, 0, 0.29, 0, { r: 0.02 }) : cub(0.94, 0.19, 0.055, m.vitre || '#bfeaf0', 0, 0.29, 0, { r: 0.02, brillant: 1, lueur: 0.12 }), ...[-0.475, 0.475].map(x => cub(0.05, 0.25, 0.14, m.chapeau, x, 0.27, 0, { r: 0.015 })), chapeau(m.chapeau, { h: 0.065, e: 0.19 }), v === 1 ? cub(0.3, 0.13, 0.15, m.sombre, 0.12, 0.09, 0, { r: 0.02 }) : null],
    poteau: () => pilier(m.chapeau, m.chapeau, 0.2),
    bout: () => [cub(0.2, H + 0.03, 0.2, m.chapeau, 0, 0, 0), cub(0.21, 0.05, 0.21, m.accent, 0, H - 0.09, 0, { r: 0.02, lueur: m.lueur || 0 })]
  }),
  // haie taillée en boule sur un muret, quelques fleurs
  haie: m => ({
    panneau: v => [cub(1, 0.13, EP + 0.05, m.socle, 0, 0, 0), piece(bloc(1, 0.4, 0.23, 0.09), m.corps, ou(0, 0.32, 0), { haut: m.clair, brillant: 0.05 }), ...[-0.36, -0.12, 0.13, 0.37].map((x, i) => piece(new T.IcosahedronGeometry(0.15, 1), i % 2 ? m.clair : m.corps, ou(x, H - 0.09, (i % 2 ? 1 : -1) * 0.03, i, i * 2, 0, [1, 0.7, 0.95]), { brillant: 0.05 })), ...[[-0.3, 0.36, 0.12], [0.1, 0.27, 0.13], [0.34, 0.41, 0.1], [-0.05, H, 0]].slice(0, v ? 4 : 2).map(([x, y, z], i) => piece(new T.IcosahedronGeometry(0.042, 0), i % 2 ? '#fff6dd' : m.accent, ou(x, y, z), { brillant: 0.2 }))],
    poteau: () => [cub(0.3, 0.14, 0.3, m.socle, 0, 0, 0), piece(new T.IcosahedronGeometry(0.22, 2), m.clair, ou(0, 0.4, 0, 0, 0, 0, [1, 1.05, 1]), { brillant: 0.05 })],
    bout: () => [cub(0.28, 0.2, 0.28, m.socle, 0, 0, 0, { pince: 1.12 }), piece(new T.IcosahedronGeometry(0.19, 2), m.clair, ou(0, 0.39, 0, 0, 0, 0, [1, 1.1, 1]), { brillant: 0.05 })]
  }),
  // rambarde de quai : gros pieux, planches et cordage
  quai: m => ({
    panneau: v => [cub(0.97, 0.15, 0.09, m.corps, 0, 0.06, 0, { r: 0.03, rz: v ? 0.015 : -0.012 }), cub(0.97, 0.15, 0.09, m.clair, 0, 0.25, 0, { r: 0.03, rz: v ? -0.015 : 0.01 }), chapeau(m.chapeau, { e: 0.2 }), cub(0.13, 0.45, 0.15, m.sombre, 0, 0.01, 0, { r: 0.03 })],
    poteau: () => [cyl(0.125, 0.14, H + 0.05, m.sombre, 0, 0, 0, { n: 12 }), rond(0.14, 0.05, m.chapeau, 0, H + 0.03, 0, { n: 12 })],
    bout: () => [cyl(0.125, 0.14, H + 0.03, m.sombre, 0, 0, 0, { n: 12 }), rond(0.14, 0.05, m.chapeau, 0, H + 0.01, 0, { n: 12 }), ...[0.3, 0.36, 0.42].map(y => piece(new T.TorusGeometry(0.135, 0.032, 6, 14).rotateX(Math.PI / 2), m.accent, ou(0, y, 0)))]
  })
};

export function kitMur(m) {
  const st = (STYLES[m.style] || STYLES.tole)(m), id = m.style + [m.corps, m.clair, m.chapeau, m.accent, m.lueur].join();
  return {
    panneau: v => forme(`mur${id}p${v}`, () => st.panneau(v)),
    poteau: () => forme(`mur${id}c`, st.poteau),
    bout: () => forme(`mur${id}b`, st.bout),
    // reste d'un mur soufflé : dents cassées au bout du mur voisin (vers +x), gravats bas sur la ligne
    casse: () => forme(`mur${id}x`, () => [piece(bloc(0.2, 0.4, EP, 0.04, 0.8), m.corps, ou(0.05, 0.2, 0, 0, 0, -0.06)), piece(bloc(0.15, 0.25, EP - 0.03, 0.04, 0.7), m.clair, ou(0.17, 0.12, 0.01, 0, 0.1, -0.14)), piece(bloc(0.12, 0.12, EP - 0.05, 0.03, 0.8), m.sombre, ou(0.28, 0.06, -0.01, 0, 0.3, 0.1)), piece(bloc(0.21, 0.07, EP + 0.04, 0.03, 0.9), m.chapeau, ou(0.02, 0.41, 0, 0, 0, -0.1))]),
    gravats: () => forme(`mur${id}g`, () => [0, 1, 2, 3, 4, 5, 6].map(i => { const h = 0.05 + 0.05 * hasard(i, 1); return piece(bloc(0.09 + 0.1 * hasard(i, 2), h, 0.07 + 0.07 * hasard(i, 3), 0.02, 0.8), [m.corps, m.clair, m.sombre, m.chapeau][i % 4], ou(-0.3 + 0.1 * i, h / 2 - 0.005, 0.16 * (hasard(i, 4) - 0.5), 0, i * 1.7)); })),
    eclats: [m.corps, m.clair, m.chapeau, m.sombre]
  };
}
