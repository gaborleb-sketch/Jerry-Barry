// ZONES QUI DURENT : le feu et la fumée posés sur les cases. La zone dessinée est exactement celle des règles : une case est touchée ou ne l'est pas.
import { T, borne, elan, doux } from '../style.js';
import { V, h, hh, CASE_FEU, CASE_FUMEE, IMAGE, FEU } from './particules.js';
import { GAMMES } from './couleurs.js';

// où sont les flammes dans une case : hautes au fond, basses devant, le milieu libre pour voir qui s'y trouve [x, z, largeur, hauteur]
const FLAMMES = [[-0.27, -0.3, 0.44, 0.62], [0.06, -0.36, 0.52, 0.8], [0.34, -0.24, 0.42, 0.56], [-0.38, 0.06, 0.32, 0.42], [0.39, 0.12, 0.34, 0.46], [-0.2, 0.36, 0.28, 0.32], [0.17, 0.38, 0.3, 0.34]];
const BOULES = [[0, 0.36, -0.02, 0.44, 0.4], [-0.25, 0.23, -0.25, 0.29, 0.32], [0.26, 0.25, -0.24, 0.28, 0.33], [-0.26, 0.22, 0.25, 0.28, 0.3], [0.25, 0.21, 0.26, 0.29, 0.3]];
const VOISINS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

export class Zones {
  constructor(E) { this.E = E; this.feu = new Map(); this.fumee = new Map(); this.fin = []; this.change = true; }
  // cases en feu ou enfumées voulues par le jeu
  maj(c) {
    for (const q of ['feu', 'fumee']) {
      const v = new Set(c[q]), map = this[q];
      for (const [k, o] of map) if (!v.has(k)) { map.delete(k); if (o.a > 0) this.fin.push({ ...o, q, mort: 0 }); this.change = true; }
      for (const k of v) if (!map.has(k)) { const [x, y] = k.split(',').map(Number); map.set(k, { x, y, a: 0, neuf: true, graine: (x * 7.13 + y * 3.71) % 20 }); this.change = true; }
      if (this.change) for (const [k, o] of map) o.voisins = VOISINS.reduce((m, [dx, dy], i) => m + (map.has(o.x + dx + ',' + (o.y + dy)) ? 1 << i : 0), 0);
    }
  }
  // les cases qui viennent d'apparaître attendent le projectile, puis s'allument de proche en proche
  retenir(q, p, delai, pas = 90) { for (const o of this[q].values()) if (o.neuf) { o.a = -(delai + pas * Math.hypot(o.x - p.x, o.y - p.y)) / 1000; o.neuf = false; } }
  // le feu fait monter des braises et un peu de suie, la fumée respire
  animer(dt) {
    const E = this.E, sol = (o, y = 0) => V(o.x + 0.5, (E.vue.sol?.(o.x, o.y) || 0) + y, o.y + 0.5);
    let bouge = this.change;
    const feu = (o, k) => {
      const p = sol(o, 0.021), g = o.graine;
      if (k > 0.05) E.images.fixes.push({ i: CASE_FEU, p, sol: 1, r: 1, alpha: 0.86 * borne(k * 1.4), epais: o.voisins || 0, c0: '#ff4a14', c1: '#ffd23c' });
      FLAMMES.forEach(([x, z, r, ht], i) => { const n = Math.sin(g * 3.1 + i * 2.7), e = borne(k * 1.5 - i * 0.07); E.flammes.fixes.push({ p: V(p.x + x + n * 0.05, p.y - 0.02, p.z + z + n * 0.03), r: r * elan(e), ht: ht * elan(e) * (0.94 + 0.12 * n), graine: g + i * 1.9, teinte: FEU }); });
    };
    for (const o of this.feu.values()) {
      o.neuf = false; if ((o.a += dt) <= 0) continue;
      feu(o, borne(o.a / 0.4));
      if (E.leger) continue;
      if ((o.b = (o.b ?? h(0.4)) - dt) < 0) { o.b = 0.28 + h(0.35); E.images.jeter({ i: IMAGE.disque, p: sol(o, 0.3).add(V(hh(0.35), 0, hh(0.35))), v: V(hh(0.15), 0.9 + h(0.6), hh(0.1)), t: 0.7, r: 0.09, r1: 0.02, c0: '#ff5a1a', c1: '#ffe27a' }); }
      if ((o.s = (o.s ?? h(1.1)) - dt) < 0) { o.s = 0.8 + h(0.8); E.volutes.jeter({ p: sol(o, 0.75).add(V(hh(0.25), 0, -0.2 + hh(0.15))), v: V(0.12, 0.55, 0), t: 1.1, r: 0.09, gonfle: 2, use: 0.35, teintes: GAMMES.suie }); }
    }
    const boules = [];
    const fumee = (o, k) => BOULES.forEach(([x, y, z, r, hy], i) => { const e = elan(borne(k * 1.35 - i * 0.07)); if (e > 0.02) boules.push({ p: sol(o, y * (0.5 + 0.5 * e)).add(V(x, 0, z)), r: [r * e, hy * e, r * e], graine: o.graine + i * 1.31 }); });
    for (const o of this.fumee.values()) {
      o.neuf = false; if (o.a < 0.7) bouge = true;
      if ((o.a += dt) <= 0) continue;
      const k = borne(o.a / 0.55);
      E.images.fixes.push({ i: CASE_FUMEE, p: sol(o, 0.022), sol: 1, r: 1, alpha: 0.9 * k, epais: o.voisins || 0, c0: '#dfe7f5', c1: '#ffffff' });
      fumee(o, k);
    }
    this.fin = this.fin.filter(o => {
      if ((o.mort += dt) > 0.55) { bouge = true; return false; }
      const k = 1 - doux(o.mort / 0.55);
      if (o.q === 'feu') feu(o, k * 0.66); else { bouge = true; fumee(o, k * 0.75); }
      return true;
    });
    if (bouge) E.nappe.poser(boules);
    this.change = false;
    E.nappe.maj(dt);
  }
  vider() { this.feu.clear(); this.fumee.clear(); this.fin = []; this.change = true; }
}
