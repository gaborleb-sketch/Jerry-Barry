// PIÈCES MOBILES DES ARMES. a = l'arme, j = ce que demande le geste en cours (vide au repos), o = le personnage (ou rien), dt en secondes.
import { T } from '../style.js';

const vers = (a, b, dt, k = 18) => a + (b - a) * (1 - Math.exp(-k * dt));
const A = new T.Matrix4(), B = new T.Matrix4(), QT = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), U = new T.Vector3(1, 1, 1);
// une pièce de l'arme doit rester à un endroit du corps, quoi que fasse la main droite : e = [x, y, z, rx, ry, rz] dans le repère du corps
function dansLeCorps(a, objet, cle, e, dt, k = 30) {
  const s = a[cle] ||= [...e], g = a.groupe.parent;
  for (let i = 0; i < 6; i++) s[i] = vers(s[i], e[i], dt, k);
  if (!g) return null;
  A.compose(P.set(s[0], s[1], s[2]), QT.setFromEuler(E.set(s[3], s[4], s[5])), U); B.compose(g.position, g.quaternion, U).invert().multiply(A);
  B.decompose(objet.position, objet.quaternion, objet.scale); return B;
}

// armure ou ceinture d'explosifs : le torse est plus épais, l'arme se tient un peu plus loin
export function ajuster(a, o) {
  const v = o?.v; if (!v) return;
  const e = (v.armor > 1 ? 0.055 : v.armor ? 0.035 : 0) + (v.inv?.includes('Ceinture explosive') ? 0.05 : 0);
  if (e === (a.epais || 0)) return;
  a.epais = e;
  for (const k of ['tenue', 'visee']) { const { p: [x, y, z], r } = a.d[k]; a[k] = { p: [x - e * 0.8, y + (a.nom === 'Roquettes' ? e * 1.3 : 0), z + e], r }; }
}

export const ANIME = {
  Pistolet: (a, j) => { a.m.culasse.position.z = -0.11 * (j.culasse || 0); },
  Double: (a, j, o, dt) => { // chaque coup fait tourner le barillet d'un cran ; sans ordre contraire, la main gauche fait comme la droite
    if (j.cran && !a.vu) a.cran = (a.cran || 0) + 1.0472; a.vu = j.cran;
    a.b = vers(a.b || 0, a.cran || 0, dt, 26); a.m.barillet.rotation.z = a.m.barilletG.rotation.z = a.b + (j.barillet || 0);
    const p = o?.pose; if (!p) return;
    dansLeCorps(a, a.m.mainG, 'g', j.gauche || [-p.ax, p.ay, p.az, p.arx, -p.ary, -p.arz], dt);
    a.appui.copy(a.m.mainG.position); if (j.tourG) a.m.mainG.rotateX(j.tourG);
  },
  Pompe: (a, j) => { a.m.pompe.position.z = 0.34 - 0.16 * (j.pompe || 0); if (!j.appui) a.appui.z = a.m.pompe.position.z; },
  Assaut: (a, j) => { // le chargeur tombe, un autre arrive dans la main gauche
    const m = a.m.chargeur, [x, y, z] = m.userData.p, k = j.chargeur || 0;
    if (j.neuf) { m.position.set(...j.neuf); m.rotation.x = j.neuf[3] || 0; } else { m.position.set(x, y - k * k * 0.7, z - k * 0.05); m.rotation.x = k * 0.9; }
    m.visible = k < 0.98;
  },
  AWP: (a, j) => { a.m.culasse.rotation.z = 1.1 * (j.levier || 0); a.m.culasse.position.z = -0.04 - 0.14 * (j.tirette || 0); },
  Roquettes: (a, j, o, dt) => { // la roquette est là tant qu'elle n'est pas tirée ; le geste décide de l'instant exact du départ
    const m = a.m.roquette, [x, y, z] = m.userData.p;
    a.vide = o?.v?.loaded === false ? (a.vide || 0) + dt : 0;
    m.visible = j.roquette !== undefined ? !!j.roquette : !(a.vide > 0.5);
    if (j.neuve) { m.position.set(...j.neuve); m.rotation.x = j.neuve[3] || 0; } else { m.position.set(x, y, z); m.rotation.x = 0; }
  },
  Flammes: (a, j, o, dt) => { // la veilleuse danse ; elle s'emballe pendant le jet
    a.t = (a.t || 0) + dt; const f = j.feu || 0, s = 1 + Math.sin(a.t * 23) * 0.13 + Math.sin(a.t * 41) * 0.09;
    a.m.veilleuse.scale.set(1 + f * 0.5, s * (1 + f * 0.8) * (j.souffle ?? 1), 1 + f * 0.5); a.m.veilleuse.rotation.set(0.15 + Math.sin(a.t * 9) * 0.16 + f * 0.8, 0, Math.sin(a.t * 13) * 0.14);
  },
  Minigun: (a, j, o, dt) => { // les tubes ont de l'élan : ils montent en régime, puis ralentissent tout seuls
    const but = j.tourne ?? (o?.allure === 'garde' ? 5 : 0);
    a.w = vers(a.w || 0, but, dt, but > (a.w || 0) ? 13 : 2.2); a.m.canons.rotation.z += a.w * dt; a.m.canons.position.z = 0.32 - 0.035 * (j.recul || 0);
  },
  // le bouclier reste devant le corps pendant que le pistolet bouge ; la main gauche tient sa poignée
  Bouclier: (a, j, o, dt) => {
    a.m.culasse.position.z = -0.11 * (j.culasse || 0);
    const m = o && dansLeCorps(a, a.m.bouclier, 'e', j.ecu || [0, 0.13, 0.42 + (a.epais || 0), -0.06, 0, 0], dt);
    if (m) a.appui.set(0, 0.02, -0.19).applyMatrix4(m);
  }
};
