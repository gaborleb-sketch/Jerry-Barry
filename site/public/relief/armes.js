// ARMES ET OBJETS : ce que les personnages tiennent, portent, lancent, et ce qu'on trouve au sol.
// Une arme : origine = poignée (main droite), canon vers +z. (Version de départ, voir docs/GRAPHISMES.md.)
import { T, C, M, piece, fondre, maille, ou, boite, boule, capsule, rouleau, anneau, cone, tuyau } from './style.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const cache = new Map(), geo = (cle, f) => { let g = cache.get(cle); if (!g) cache.set(cle, g = fondre(f())); return g; };
const rot = Math.PI / 2;
const TENUE = { p: [-0.13, 0.15, 0.2], r: [0.35, 0.5, 0] }, VISEE = { p: [-0.09, 0.3, 0.26], r: [0, 0, 0] };
const canonDe = (r, l, z, y = 0.05, c = C.canon) => piece(rouleau(r, r, l, 14), c, ou(0, y, z + l / 2, rot), { brillant: 0.7 });

const ARMES = {
  Pistolet: { canon: [0, 0.07, 0.27], recul: { z: 0.09, r: 0.6 }, pieces: () => [piece(boite(0.075, 0.09, 0.28, 0.025), C.acier, ou(0, 0.075, 0.12), { brillant: 0.8 }), piece(boite(0.06, 0.14, 0.075, 0.025), C.boisFonce, ou(0, -0.01, 0, 0.2), { brillant: 0.3 }), piece(rouleau(0.032, 0.032, 0.04), C.canon, ou(0, 0.075, 0.27, rot), { brillant: 0.8 })] },
  Double: { canon: [0, 0.07, 0.27], recul: { z: 0.09, r: 0.6 }, pieces: () => ARMES.Pistolet.pieces(), double: true },
  Pompe: { canon: [0, 0.06, 0.52], appui: [0, 0.01, 0.3], recul: { z: 0.17, r: 0.5 }, pieces: () => [canonDe(0.045, 0.42, 0.08), piece(boite(0.075, 0.085, 0.24, 0.03), C.bois, ou(0, 0.01, -0.12, -0.18), { brillant: 0.4 }), piece(boite(0.085, 0.1, 0.16, 0.025), C.acierFonce, ou(0, 0.045, 0.03), { brillant: 0.7 }), piece(rouleau(0.052, 0.052, 0.14), C.boisClair, ou(0, 0.005, 0.3, rot), { brillant: 0.4 })] },
  Assaut: { canon: [0, 0.06, 0.52], appui: [0, 0.0, 0.27], recul: { z: 0.08, r: 0.2 }, pieces: () => [piece(boite(0.085, 0.11, 0.34, 0.03), C.acierFonce, ou(0, 0.055, 0.1), { brillant: 0.6 }), canonDe(0.026, 0.24, 0.26), piece(boite(0.06, 0.18, 0.08, 0.02), C.jaune, ou(0, -0.07, 0.15, -0.3), { brillant: 0.6 }), piece(boite(0.07, 0.1, 0.16, 0.03), C.canon, ou(0, 0.04, -0.15)), piece(boite(0.04, 0.05, 0.12, 0.015), C.canon, ou(0, 0.14, 0.08))] },
  AWP: { canon: [0, 0.06, 0.78], appui: [0, 0.0, 0.3], recul: { z: 0.2, r: 0.45 }, pieces: () => [piece(boite(0.075, 0.1, 0.42, 0.03), C.vertFonce, ou(0, 0.04, 0.08), { brillant: 0.4 }), canonDe(0.022, 0.5, 0.26), piece(rouleau(0.04, 0.04, 0.07), C.canon, ou(0, 0.05, 0.75, rot), { brillant: 0.8 }), piece(boite(0.07, 0.12, 0.18, 0.03), C.vertFonce, ou(0, 0.01, -0.2)), piece(rouleau(0.045, 0.045, 0.2), C.canon, ou(0, 0.16, 0.1, rot), { brillant: 0.9 }), piece(boule(0.04), C.turquoise, ou(0, 0.16, 0.2, 0, 0, 0, [1, 1, 0.3]), { lueur: 0.6 })] },
  Roquettes: { canon: [0, 0.12, 0.5], appui: [0.02, 0.02, 0.22], recul: { z: 0.16, r: 0.25 }, tenue: { p: [-0.18, 0.3, 0.14], r: [-0.25, 0.25, 0] }, visee: { p: [-0.17, 0.36, 0.16], r: [0, 0, 0] }, pieces: () => [piece(rouleau(0.085, 0.085, 0.72, 16), '#7f9a4a', ou(0, 0.12, 0.08, rot), { brillant: 0.4 }), piece(rouleau(0.085, 0.13, 0.12, 16), C.acierFonce, ou(0, 0.12, -0.32, rot)), piece(cone(0.075, 0.18), C.orange, ou(0, 0.12, 0.5, rot), { brillant: 0.7 }), piece(boite(0.05, 0.13, 0.06, 0.02), C.canon, ou(0, 0, 0))] },
  Flammes: { canon: [0, 0.05, 0.5], appui: [0, 0.0, 0.26], recul: { z: 0.03, r: 0.05 }, pieces: () => [piece(boite(0.08, 0.1, 0.3, 0.03), '#d94c2e', ou(0, 0.04, 0.08), { brillant: 0.5 }), canonDe(0.035, 0.26, 0.2), piece(rouleau(0.065, 0.035, 0.08), C.canon, ou(0, 0.05, 0.46, rot), { brillant: 0.8 }), piece(boule(0.03), C.feuClair, ou(0, 0, 0.5), { lueur: 1 })] },
  Minigun: { canon: [0, 0.02, 0.56], appui: [0.04, 0.14, 0.16], recul: { z: 0.05, r: 0.08 }, tenue: { p: [-0.1, 0.02, 0.2], r: [0.15, 0.35, 0] }, visee: { p: [-0.06, 0.08, 0.22], r: [0, 0, 0] }, pieces: () => [piece(rouleau(0.12, 0.12, 0.2, 18), C.acierFonce, ou(0, 0.02, 0.06, rot), { brillant: 0.6 }), ...[0, 1, 2, 3, 4, 5].map(i => canonDe(0.026, 0.38, 0.16, 0).translate(Math.cos(i * 1.047) * 0.065, 0.02 + Math.sin(i * 1.047) * 0.065, 0)), piece(anneau(0.09, 0.025), C.jaune, ou(0, 0.02, 0.46), { brillant: 0.7 }), piece(boite(0.14, 0.13, 0.12, 0.03), C.jaune, ou(-0.13, -0.05, 0.05), { brillant: 0.5 }), piece(tuyau([[0, 0.12, 0], [0, 0.2, 0.05], [0, 0.2, 0.15], [0, 0.12, 0.2]], 0.02), C.canon)] },
  Bouclier: { canon: [0, 0.1, 0.15], recul: { z: 0.05, r: 0 }, tenue: { p: [-0.12, 0.16, 0.26], r: [0, 0.25, 0] }, visee: { p: [-0.05, 0.2, 0.32], r: [0, 0, 0] }, pieces: () => [piece(boite(0.46, 0.68, 0.05, 0.02, 3), C.acierFonce, ou(0.05, 0.04, 0.06), { brillant: 0.7 }), piece(boite(0.36, 0.13, 0.03, 0.01), C.turquoise, ou(0.05, 0.24, 0.085), { brillant: 1, lueur: 0.3 }), piece(boite(0.4, 0.08, 0.03, 0.01), C.jaune, ou(0.05, -0.08, 0.085), { brillant: 0.5 })] },
  Nonos: { canon: [0, 0.05, 0.4], recul: { z: 0, r: 0 }, pieces: () => [piece(capsule(0.04, 0.3), C.creme, ou(0, 0.03, 0.1, rot)), ...[-1, 1].flatMap(s => [-1, 1].map(k => piece(boule(0.06), C.creme, ou(k * 0.045, 0.03, 0.1 + s * 0.19))))] }
};
export function creerArme(nom, matiere = M.jouet) {
  const d = ARMES[nom] || ARMES.Pistolet, groupe = new T.Group();
  groupe.add(maille(geo('arme' + nom, d.pieces), matiere));
  if (d.double) { const m = maille(geo('arme' + nom, d.pieces), matiere); m.position.x = 0.24; groupe.add(m); }
  return { nom, groupe, canon: V(...d.canon), appui: d.double ? V(0.24, 0, 0) : d.appui ? V(...d.appui) : null, tenue: d.tenue || TENUE, visee: d.visee || VISEE, recul: d.recul };
}

// ---------- petits objets : au sol, dans la main, sur le personnage ----------
const OBJETS = {
  Explosive: () => [piece(boule(0.09, 12), '#5f8a3c', ou(0, 0.09, 0, 0, 0, 0, [1, 1.1, 1]), { brillant: 0.5 }), piece(rouleau(0.035, 0.045, 0.05), C.acier, ou(0, 0.2, 0)), piece(anneau(0.035, 0.009), C.jaune, ou(0.06, 0.2, 0), { brillant: 0.9 })],
  Fumigène: () => [piece(rouleau(0.06, 0.06, 0.18), '#4aa3d8', ou(0, 0.09, 0), { brillant: 0.5 }), piece(rouleau(0.063, 0.063, 0.04), '#ffffff', ou(0, 0.1, 0)), piece(rouleau(0.03, 0.03, 0.04), C.acier, ou(0, 0.2, 0))],
  Flashbang: () => [piece(rouleau(0.055, 0.055, 0.18), '#ffffff', ou(0, 0.09, 0), { brillant: 0.6 }), piece(rouleau(0.058, 0.058, 0.03), C.jaune, ou(0, 0.14, 0)), piece(rouleau(0.03, 0.03, 0.04), C.acier, ou(0, 0.2, 0))],
  Molotov: () => [piece(rouleau(0.05, 0.06, 0.14), '#55b06a', ou(0, 0.07, 0), { brillant: 1 }), piece(rouleau(0.022, 0.05, 0.08), '#55b06a', ou(0, 0.18, 0), { brillant: 1 }), piece(boule(0.035), C.feuClair, ou(0, 0.25, 0, 0, 0, 0, [1, 1.5, 1]), { lueur: 1 })],
  Kit: () => [piece(boite(0.26, 0.17, 0.12, 0.03), '#e2a53a', ou(0, 0.085, 0), { brillant: 0.4 }), piece(boite(0.1, 0.1, 0.02, 0.005), C.turquoise, ou(0, 0.085, 0.065), { lueur: 0.4 })],
  Bombe: () => [piece(boite(0.24, 0.24, 0.13, 0.03), '#454e6b', ou(0, 0.12, 0), { brillant: 0.4 }), ...[-1, 0, 1].map(i => piece(rouleau(0.035, 0.035, 0.22), '#e8432e', ou(i * 0.075, 0.12, 0.07), { brillant: 0.5 })), piece(boite(0.12, 0.07, 0.03, 0.01), C.encre, ou(0, 0.15, 0.11)), piece(boite(0.09, 0.035, 0.01, 0.003), '#ff5a3a', ou(0, 0.15, 0.128), { lueur: 1 })],
  Dopant: () => [piece(rouleau(0.035, 0.035, 0.16), '#c9f6ff', ou(0, 0.12, 0), { brillant: 1 }), piece(rouleau(0.03, 0.03, 0.09), '#ae49ff', ou(0, 0.1, 0), { lueur: 0.6 }), piece(rouleau(0.05, 0.05, 0.015), '#ffffff', ou(0, 0.21, 0)), piece(cone(0.008, 0.08), C.acier, ou(0, 0, 0, Math.PI))],
  'Trousse de soins': () => [piece(boite(0.24, 0.17, 0.11, 0.035), '#ff4d4d', ou(0, 0.09, 0), { brillant: 0.4 }), piece(boite(0.11, 0.035, 0.02, 0.005), '#ffffff', ou(0, 0.09, 0.055)), piece(boite(0.035, 0.11, 0.02, 0.005), '#ffffff', ou(0, 0.09, 0.055))],
  Lasso: () => [0, 1, 2].map(i => piece(anneau(0.1 - i * 0.008, 0.02), i % 2 ? C.boisClair : C.bois, ou(0, 0.11 + i * 0.01, -0.02 + i * 0.02))),
  Barbelés: () => [piece(anneau(0.1, 0.015), C.acier, ou(0, 0.11, 0), { brillant: 0.7 }), piece(anneau(0.08, 0.015), C.acierClair, ou(0, 0.11, 0.03), { brillant: 0.7 })],
  Mine: () => [piece(rouleau(0.11, 0.13, 0.06, 18), C.acierFonce, ou(0, 0.03, 0), { brillant: 0.5 }), piece(boule(0.045), '#ff4433', ou(0, 0.065, 0), { lueur: 0.7 })],
  Caisse: () => [piece(boite(0.22, 0.2, 0.2, 0.02), C.bois, ou(0, 0.1, 0)), piece(boite(0.23, 0.03, 0.21, 0.01), C.boisClair, ou(0, 0.18, 0))],
  'Outil de brèche': () => [piece(rouleau(0.02, 0.02, 0.3), C.orange, ou(0, 0.15, 0), { brillant: 0.4 }), piece(boite(0.16, 0.06, 0.05, 0.02), C.acier, ou(0, 0.3, 0), { brillant: 0.8 })],
  Jetpack: () => [...[-1, 1].flatMap(k => [piece(capsule(0.07, 0.16), '#4db7f0', ou(k * 0.085, 0.16, 0), { brillant: 0.7 }), piece(cone(0.06, 0.07), C.canon, ou(k * 0.085, 0.0, 0))]), piece(boite(0.1, 0.16, 0.06, 0.02), C.acierFonce, ou(0, 0.16, 0))],
  Taser: () => [piece(boite(0.06, 0.08, 0.2, 0.02), C.jaune, ou(0, 0.12, 0.05), { brillant: 0.6 }), piece(boite(0.05, 0.12, 0.06, 0.02), C.canon, ou(0, 0.05, 0))],
  'Ceinture explosive': () => [-2, -1, 0, 1, 2].map(i => piece(rouleau(0.03, 0.03, 0.13), '#e8432e', ou(i * 0.07, 0.07, 0), { brillant: 0.5 })),
  'Chaussures rapides': () => [-1, 1].map(k => piece(boule(0.07), C.orange, ou(k * 0.08, 0.05, 0, 0, 0, 0, [0.8, 0.7, 1.4]), { brillant: 0.5 })),
  Légère: () => [piece(boite(0.3, 0.3, 0.2, 0.06), '#4fb9f2', ou(0, 0.15, 0), { brillant: 0.4 })],
  Lourde: () => [piece(boite(0.34, 0.34, 0.24, 0.07), '#5a6f9c', ou(0, 0.17, 0), { brillant: 0.7 }), piece(boite(0.2, 0.05, 0.26, 0.02), C.jaune, ou(0, 0.2, 0))],
  Mallette: () => [piece(boite(0.36, 0.26, 0.13, 0.03), '#2fa35c', ou(0, 0.14, 0), { brillant: 0.5 }), piece(boite(0.1, 0.05, 0.02, 0.01), C.jaune, ou(0, 0.2, 0.07), { brillant: 0.9 }), piece(tuyau([[-0.06, 0.27, 0], [-0.05, 0.32, 0], [0.05, 0.32, 0], [0.06, 0.27, 0]], 0.015), C.canon)]
};
export const existe = k => k in OBJETS || k in ARMES;
export function creerObjet(k, matiere = M.jouet, etat = 'sol') { // debout sur y = 0
  if (ARMES[k]) { const g = new T.Group(), a = creerArme(k, matiere); a.groupe.rotation.set(0, 0, rot); a.groupe.position.set(-0.05, 0.06, -0.2); g.add(a.groupe); return g; }
  return maille(geo('objet' + k, OBJETS[k] || OBJETS.Kit), matiere);
}
// tout ce que porte un personnage : [{ groupe, lieu: 'corps' | 'tete', maj? }], repère du corps (bassin à y = 0, dos vers -z)
export function creerPorte(v, matiere, dope) {
  const l = [], pose = (k, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, lieu = 'corps') => { const g = new T.Group(), o = creerObjet(k, matiere); g.add(o); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); l.push({ nom: k, groupe: g, lieu }); };
  const inv = [...(v.inv || [])], dos = ['Bombe', 'Jetpack', 'Kit'];
  if (v.armor) l.push({ nom: 'armure', lieu: 'corps', groupe: maille(geo('gilet' + (v.armor > 1), () => [piece(tour2(v.armor > 1), v.armor > 1 ? '#5a6f9c' : '#4fb9f2', ou(0, 0.12, 0), { brillant: 0.6 })]), matiere) });
  if (v.w === 'Flammes') pose('Jetpack', 0, 0.02, -0.22, 0, 0, 0, 1);
  const surDos = inv.find(k => dos.includes(k));
  if (surDos) pose(surDos, 0, 0.04, -0.24, 0, Math.PI, 0, surDos === 'Jetpack' ? 1.15 : 1);
  let i = 0;
  const places = [[0.2, 0.0, 0.02, 0, 1.2], [-0.2, 0.0, -0.06, 0, -1.2], [0.12, 0.0, -0.17, 0, 2.4], [-0.12, 0.0, -0.17, 0, -2.4]];
  for (const k of inv) { if (k === surDos || k === 'Chaussures rapides' || !OBJETS[k]) continue; if (k === 'Ceinture explosive') { pose(k, 0, 0.02, 0.17); continue; } const q = places[i++ % 4]; pose(k, ...q, 0, 0.75); }
  return l;
}
const tour2 = lourd => new T.LatheGeometry([[0.185, 0], [0.205, 0.05], [0.225, 0.15], [0.19, 0.24]].map(([x, y]) => new T.Vector2(x * (lourd ? 1.1 : 1.02), y)), 18);
