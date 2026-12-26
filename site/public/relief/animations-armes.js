// GESTES DES ARMES : comment chaque arme se tient, tire et se recharge. (Version de départ : un seul geste de tir pour toutes.)
import { borne, mele, cloche } from './style.js';
import { entre, etapes } from './pose.js';

// p = pose à remplir, u = 0 à 1, o = le personnage (o.arme, o.v.w), a = { angle, arme }. Le coup part à u = DEPART.
export const DEPART = 0.28;
export const GESTES_ARMES = {
  tir(p, u, o, a) {
    const m = o.arme;
    if (!m) return o.anims.poing(p, u, o, a);
    const v = etapes(u, [0, 0], [0.22, 1], [0.75, 1], [1, 0]), c = u < 0.28 ? 0 : Math.exp(-(u - 0.28) * 9), r = m.recul;
    entre(p, m.tenue, m.visee, v);
    p.az -= c * r.z; p.arx -= c * r.r; p.ay += c * r.z * 0.3; p.tx = v * 0.12 - c * r.z * 1.6; p.ec += -c * 0.08; p.bz -= c * r.z * 0.5;
    p.pdz = -0.1 * v; p.pgz = 0.1 * v; p.pa = mele(0.2, 0.5, v); p.so = 0.45 * v; p.hx = -c * 0.3; p.bo = c * 0.8; p.bl = 0.4 + c * 0.5;
  },
  recharge(p, u) { const k = cloche(u); p.arx = -k * 0.6; p.ay += k * 0.06; p.cg = 1 - k; p.mgx = 0.1; p.mgy = 0.05 + k * 0.12; p.mgz = 0.2; p.yy = -0.5; }
};
