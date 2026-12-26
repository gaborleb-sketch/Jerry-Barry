// POSE : la liste des réglages d'un personnage et les outils pour les écrire. Partagé par animations.js et animations-armes.js.
import { mele, doux } from './style.js';

// bassin (b), rotation du corps (r), torse (t), tête (h), écrasement (ec), mains (md = droite, mg = gauche), pieds (pd, pg),
// arme (a : position et rotation, am = sortie ou rangée), cd/cg = main collée à l'arme, visage : yeux (y), paupières (pa), sourcils (so, sy), bouche (bo, bl)
export const REPOS = {
  bx: 0, by: 0, bz: 0, rx: 0, ry: 0, rz: 0, tx: 0, tz: 0, hx: 0, hy: 0, hz: 0, ec: 0,
  mdx: -0.26, mdy: 0.12, mdz: 0.1, mdr: 0.4, mgx: 0.26, mgy: 0.12, mgz: 0.1, mgr: 0.4, cd: 1, cg: 1,
  pdx: 0, pdy: 0, pdz: 0, pdr: 0, pgx: 0, pgy: 0, pgz: 0, pgr: 0,
  ax: -0.12, ay: 0.16, az: 0.2, arx: 0, ary: 0, arz: 0, am: 1,
  yx: 0, yy: 0, pa: 0.12, so: 0, sy: 0, bo: 0.1, bl: 0.4, eclat: 0, vent: 0
};
const CLES = Object.keys(REPOS);
export function melanger(p, c, k) { for (const n of CLES) p[n] += (c[n] - p[n]) * k; }

export const place = (p, t) => { [p.ax, p.ay, p.az] = t.p; [p.arx, p.ary, p.arz] = t.r; };
export const entre = (p, a, b, k) => { p.ax = mele(a.p[0], b.p[0], k); p.ay = mele(a.p[1], b.p[1], k); p.az = mele(a.p[2], b.p[2], k); p.arx = mele(a.r[0], b.r[0], k); p.ary = mele(a.r[1], b.r[1], k); p.arz = mele(a.r[2], b.r[2], k); };
export const etapes = (u, ...l) => { for (let i = 1; i < l.length; i++) if (u <= l[i][0]) return mele(l[i - 1][1], l[i][1], doux((u - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); return l.at(-1)[1]; };
export const poings = (p, h = 0.2, z = 0.16) => { p.am = 0; p.cd = p.cg = 0; p.mdx = -0.2; p.mgx = 0.2; p.mdy = p.mgy = h; p.mdz = p.mgz = z; };
// place(p, tenue) : pose l'arme ; entre(p, a, b, k) : entre deux tenues ; etapes(u, [temps, valeur]…) : suite d'étapes adoucies ; poings(p) : range l'arme et lève les poings
