// PIÈCES MOBILES DES ARMES. a = l'arme, j = ce que demande le geste en cours (vide au repos), o = le personnage (ou rien), dt en secondes.
import { T, borne, mele } from '../style.js';

const vers = (a, b, dt, k = 18) => a + (b - a) * (1 - Math.exp(-k * dt)), M4 = new T.Matrix4(), N4 = new T.Matrix4(), QT = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), U = new T.Vector3(1, 1, 1);

export const ANIME = {
  Pistolet: (a, j) => { a.m.culasse.position.z = -0.11 * (j.culasse || 0); },
  Double: (a, j, o, dt) => { // chaque coup fait tourner le barillet d'un cran
    a.b = vers(a.b || 0, a.cran || 0, dt, 26); if (j.cran) a.cran = (a.cran || 0) + 1.0472;
    a.m.barillet.rotation.z = a.m.barilletG.rotation.z = a.b;
    if (!j.gauche) a.m.gauche.position.set(vers(a.m.gauche.position.x, a.d.ecart, dt), vers(a.m.gauche.position.y, 0, dt), vers(a.m.gauche.position.z, 0, dt));
    if (!j.gauche) for (const k of 'xyz') a.m.gauche.rotation[k] = vers(a.m.gauche.rotation[k], 0, dt);
    a.appui.copy(a.m.gauche.position);
  },
  Pompe: (a, j) => { a.m.pompe.position.z = 0.34 - 0.15 * (j.pompe || 0); a.appui.z = a.m.pompe.position.z; },
  Assaut: (a, j) => { const k = j.chargeur || 0, [x, y, z] = a.m.chargeur.userData.p; a.m.chargeur.position.set(x, y - k * 0.5, z - k * 0.05); a.m.chargeur.rotation.x = k * 0.7; a.m.chargeur.visible = k < 0.98; },
  AWP: (a, j) => { a.m.culasse.rotation.z = 1.1 * (j.levier || 0); a.m.culasse.position.z = -0.04 - 0.13 * (j.tirette || 0); },
  // la roquette est là tant qu'elle n'est pas tirée ; le geste décide de l'instant exact du départ
  Roquettes: (a, j, o, dt) => {
    const m = a.m.roquette, vide = o?.v?.loaded === false;
    a.vide = vide ? (a.vide || 0) + dt : 0;
    m.visible = j.roquette !== undefined ? j.roquette > 0 : !(a.vide > 0.45);
    if (j.main) { m.position.set(...j.main); m.rotation.x = j.main[3] || 0; } else { m.position.set(0, 0.18, 0.4 + (j.roquette !== undefined ? (1 - Math.min(1, j.roquette)) * 0.35 : 0)); m.rotation.x = 0; }
  },
  Flammes: (a, j, o, dt) => { // la veilleuse danse ; elle s'emballe pendant le jet
    a.t = (a.t || 0) + dt; const f = j.feu || 0, s = 1 + Math.sin(a.t * 23) * 0.13 + Math.sin(a.t * 41) * 0.09;
    a.m.veilleuse.scale.set(1 + f * 0.5, s * (1 + f * 0.7), 1 + f * 0.5); a.m.veilleuse.rotation.set(0.15 + Math.sin(a.t * 9) * 0.16 + f * 0.8, 0, Math.sin(a.t * 13) * 0.14);
  },
  Minigun: (a, j, o, dt) => { // les tubes ont de l'élan : ils montent en régime, puis ralentissent tout seuls
    const but = j.tourne ?? (o?.allure === 'garde' ? 5 : 0);
    a.w = vers(a.w || 0, but, dt, but > (a.w || 0) ? 13 : 2.2); a.m.canons.rotation.z += a.w * dt; a.m.canons.position.z = 0.32 - 0.03 * (j.recul || 0);
  },
  // le bouclier reste devant le corps pendant que le pistolet bouge : j.ecu = [x, y, z, rx, ry, rz] dans le repère du corps
  Bouclier: (a, j, o, dt) => {
    a.m.culasse.position.z = -0.11 * (j.culasse || 0);
    const e = j.ecu || [0.0, 0.17, 0.31, -0.06, 0, 0], s = a.ecu ||= [...e];
    for (let i = 0; i < 6; i++) s[i] = vers(s[i], e[i], dt, 30);
    const g = a.groupe.parent; if (!g || !o) return;
    M4.compose(P.set(s[0], s[1], s[2]), QT.setFromEuler(E.set(s[3], s[4], s[5])), U); N4.compose(g.position, g.quaternion, U).invert().multiply(M4);
    N4.decompose(a.m.bouclier.position, a.m.bouclier.quaternion, a.m.bouclier.scale);
    a.appui.set(0, 0.02, -0.1).applyMatrix4(N4);
  }
};
export { borne, mele };
