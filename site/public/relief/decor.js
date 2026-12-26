// DÉCOR : le plateau posé comme un jeu de société, son terrain, ses murs, caisses, véhicules, trous, boue, buttes.
// (Version de départ, voir docs/GRAPHISMES.md.) Aucune règle ici : `carte` décrit ce qu'il faut montrer.
import { T, C, M, piece, fondre, maille, ou, boite, boule, capsule, rouleau, anneau, cone, tour, tuyau, plaque, alea, doux } from './style.js';

// Ambiances : couleurs du sol, des murs, du cadre et du ciel. Une carte sans nom connu prend « hangar ».
export const THEMES = {
  hangar: { ciel: '#8fd8ff', sol: ['#f0cf8e', '#e8c37d'], trait: '#cf9f58', mur: ['#5f86c9', '#e9f0fb'], cadre: '#a5623a', bord: '#c98445', herbe: '#6cc24a' },
  place: { ciel: '#9be0ff', sol: ['#e9dcc0', '#dccba8'], trait: '#bda880', mur: ['#d9704a', '#ffe3bd'], cadre: '#8a5a3a', bord: '#b97a45', herbe: '#79cf52' }
};
const HAUT = 0.52, EP = 0.13; // hauteur et épaisseur des murs
export const HAUT_BUTTE = 0.42;

// carte : { x0, y0, w, h, murs: ['v,x,y' | 'h,x,y'], caisses: ['x,y'], vehicules: [{ nom, x, y, w, h, cells }], hauteurs, escaliers, trous, boues: Set, sites: { A: {x,y,w,h} }, theme }
export class Decor {
  constructor(carte) {
    this.racine = new T.Group();
    this.caisses = new Map(); this.murs = new Map(); this.vehicules = new Map(); this.morceaux = [];
    this.theme = THEMES[carte.theme] || THEMES.hangar;
    this.c = carte;
    this.sol(); this.relief(); this.cadre(); this.sites();
    this.maj(carte, true);
  }
  hauteur(x, y) { const k = x + ',' + y; return this.c.hauteurs?.has(k) ? HAUT_BUTTE : this.c.escaliers?.has(k) ? HAUT_BUTTE / 2 : 0; }
  sol() {
    const { x0, y0, w, h, trous, boues, hauteurs } = this.c, t = this.theme, l = [], r = alea(w * 31 + h);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const k = x + ',' + y;
      if (trous?.has(k)) { l.push(piece(new T.BoxGeometry(1, 0.05, 1), '#2a2140', ou(x + 0.5, -0.85, y + 0.5))); continue; }
      const c = new T.Color(t.sol[(x + y) & 1]).offsetHSL(0, 0, (r() - 0.5) * 0.025);
      l.push(piece(boite(0.985, 0.12, 0.985, 0.03, 1), boues?.has(k) ? C.boue : '#' + c.getHexString(), ou(x + 0.5, -0.06 - (boues?.has(k) ? 0.03 : 0), y + 0.5), { brillant: boues?.has(k) ? 0.9 : 0.08 }));
      if (boues?.has(k)) for (let i = 0; i < 3; i++) l.push(piece(boule(0.1 + r() * 0.08, 10), '#8f5a35', ou(x + 0.25 + r() * 0.5, -0.06, y + 0.25 + r() * 0.5, 0, 0, 0, [1.3, 0.25, 1]), { brillant: 1 }));
      if (hauteurs?.has(k)) l.push(piece(boite(1, HAUT_BUTTE, 1, 0.05, 1), C.herbeFonce, ou(x + 0.5, HAUT_BUTTE / 2, y + 0.5), { haut: C.herbe }));
    }
    this.racine.add(maille(fondre(l)));
  }
  relief() {
    const { escaliers, hauteurs } = this.c, l = [];
    for (const k of escaliers || []) {
      const [x, y] = k.split(',').map(Number), [dx, dz] = [[0, -1], [0, 1], [-1, 0], [1, 0]].find(([u, v]) => hauteurs.has(x + u + ',' + (y + v))) || [0, -1];
      for (let i = 0; i < 4; i++) { const hh = HAUT_BUTTE * (i + 1) / 4, d = (i - 1.5) * 0.25; l.push(piece(boite(dx ? 0.26 : 0.86, hh, dx ? 0.86 : 0.26, 0.025, 1), i % 2 ? C.pierre : C.pierreOmbre, ou(x + 0.5 + dx * d, hh / 2, y + 0.5 + dz * d))); }
    }
    if (l.length) this.racine.add(maille(fondre(l)));
  }
  cadre() {
    const { x0, y0, w, h } = this.c, t = this.theme, b = 0.62, H = 0.5, l = [], cx = x0 + w / 2, cy = y0 + h / 2;
    for (const s of [-1, 1]) {
      l.push(piece(boite(w + 2 * b, H, b, 0.09), t.cadre, ou(cx, -H / 2 + 0.05, cy + s * (h + b) / 2), { haut: t.bord, brillant: 0.35 }));
      l.push(piece(boite(b, H, h + 0.1, 0.09), t.cadre, ou(cx + s * (w + b) / 2, -H / 2 + 0.05, cy), { haut: t.bord, brillant: 0.35 }));
    }
    this.racine.add(maille(fondre(l)));
    // lettres et numéros peints sur le cadre
    const P = 48, cv = document.createElement('canvas'); cv.width = (w + 2 * b) * P; cv.height = (h + 2 * b) * P;
    const g = cv.getContext('2d'); g.fillStyle = '#fff1d0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${P * 0.42}px "JB Titre",sans-serif`;
    for (let i = 0; i < w; i++) for (const y of [b / 2, h + 1.5 * b]) g.fillText(i < 26 ? String.fromCharCode(65 + i) : 'A' + String.fromCharCode(39 + i), (b + i + 0.5) * P, y * P);
    for (let i = 0; i < h; i++) for (const x of [b / 2, w + 1.5 * b]) g.fillText(i + 1, x * P, (b + i + 0.5) * P);
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w + 2 * b, h + 2 * b).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(cx, 0.056, cy); this.racine.add(m); this.peintures = [tx];
  }
  sites() {
    for (const [nom, z] of Object.entries(this.c.sites || {})) {
      const cv = document.createElement('canvas'), n = cv.width = cv.height = 256, g = cv.getContext('2d');
      g.strokeStyle = g.fillStyle = '#e8432e'; g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.font = '900 150px "JB Titre","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nom, 128, 138);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const c = Math.min(z.w, z.h) * 0.9;
      const m = new T.Mesh(new T.PlaneGeometry(c, c).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.position.set(z.x + z.w / 2, 0.012, z.y + z.h / 2); this.racine.add(m); this.peintures.push(tx);
    }
  }
  // met à jour ce qui peut disparaître ou apparaître ; rend les cases où quelque chose vient d'être détruit
  maj(c, neuf = false) {
    const casse = [];
    const diff = (map, cles, creer, quoi) => {
      const v = new Set(cles);
      for (const [k, m] of map) if (!v.has(k)) { map.delete(k); this.racine.remove(m); casse.push({ quoi, k, x: m.position.x, z: m.position.z }); }
      for (const k of v) if (!map.has(k)) { const m = creer(k); map.set(k, m); this.racine.add(m); if (!neuf) m.userData.naissance = 0; }
    };
    const auto = new Set((c.vehicules || []).flatMap(v => v.cells));
    diff(this.caisses, c.caisses.filter(k => !auto.has(k)), k => { const [x, y] = k.split(',').map(Number), m = maille(caisse()); m.position.set(x + 0.5, this.hauteur(x, y), y + 0.5); m.rotation.y = ((x * 7 + y * 13) % 5 - 2) * 0.05; return m; }, 'caisse');
    diff(this.vehicules, (c.vehicules || []).filter(v => v.cells.every(k => c.caisses.includes(k))).map(v => [v.nom, v.x, v.y, v.w, v.h].join('|')), k => { const [nom, x, y, w, h] = k.split('|'), m = maille(vehicule(nom, +w, +h)); m.position.set(+x + w / 2, 0, +y + h / 2); return m; }, 'vehicule');
    diff(this.murs, c.murs, k => { const [s, x, y] = k.split(','), m = maille(mur(this.theme, s)); m.position.set(+x + (s === 'h' ? 0.5 : 0), 0, +y + (s === 'v' ? 0.5 : 0)); return m; }, 'mur');
    return casse;
  }
  animer(dt) { for (const map of [this.caisses, this.murs, this.vehicules]) for (const m of map.values()) if (m.userData.naissance < 1) { m.userData.naissance = Math.min(1, m.userData.naissance + dt * 3); m.scale.setScalar(0.2 + 0.8 * doux(m.userData.naissance)); } }
  detruire() { this.racine.traverse(o => { if (o.geometry && !PARTAGE.has(o.geometry)) o.geometry.dispose(); }); this.peintures?.forEach(t => t.dispose()); this.racine.removeFromParent(); }
}
const memo = new Map(), PARTAGE = new Set(), geo = (k, f) => { let g = memo.get(k); if (!g) { memo.set(k, g = fondre(f())); PARTAGE.add(g); } return g; };
const mur = (t, s) => geo('mur' + s + t.mur.join(), () => { const [a, b] = t.mur, g = [piece(boite(1.0 + EP, HAUT, EP, 0.03), a, ou(0, HAUT / 2, 0), { brillant: 0.2 }), piece(boite(1.04 + EP, 0.09, EP + 0.06, 0.03), b, ou(0, HAUT, 0), { brillant: 0.3 })]; if (s === 'v') g.forEach(q => q.rotateY(Math.PI / 2)); return g; });
const caisse = () => geo('caisse', () => [piece(boite(0.74, 0.62, 0.74, 0.03), C.bois, ou(0, 0.31, 0)), ...[0.05, 0.57].flatMap(y => [0, 1].map(k => piece(boite(0.82, 0.1, 0.1, 0.02), C.boisClair, ou(0, y, 0.36, 0, 0, 0)).applyMatrix4(ou(0, 0, 0, 0, k * Math.PI)))), ...[0, 1, 2, 3].map(k => piece(boite(0.1, 0.62, 0.1, 0.02), C.boisClair, ou(0.36, 0.31, 0.36)).applyMatrix4(ou(0, 0, 0, 0, k * Math.PI / 2))), piece(boite(0.1, 0.74, 0.06, 0.02), C.boisFonce, ou(0, 0.31, 0.36, 0, 0, 0.8))]);
const vehicule = (nom, w, h) => geo('veh' + nom + w + h, () => {
  const l = Math.max(w, h), larg = Math.min(w, h), camion = l > 2, coul = camion ? '#ff9d2e' : '#36b9c9', g = [
    piece(boite(l - 0.16, 0.34, larg - 0.18, 0.1, 3), coul, ou(0, 0.34, 0), { brillant: 0.8 }),
    camion ? piece(boite(l * 0.62, 0.62, larg - 0.14, 0.06), '#fff1d0', ou(l * 0.13, 0.62, 0), { brillant: 0.3 }) : piece(boite(l * 0.48, 0.34, larg - 0.28, 0.13, 3), '#d8f4ff', ou(0.05, 0.62, 0), { brillant: 1 }),
    camion ? piece(boite(0.62, 0.5, larg - 0.18, 0.12, 3), coul, ou(-l / 2 + 0.42, 0.6, 0), { brillant: 0.8 }) : null, camion ? piece(boite(0.1, 0.2, larg - 0.36, 0.04), '#d8f4ff', ou(-l / 2 + 0.12, 0.7, 0), { brillant: 1 }) : null,
    ...[-1, 1].flatMap(s => [-1, 1].map(k => piece(rouleau(0.17, 0.17, 0.14, 16), '#2b3044', ou(s * (l / 2 - 0.42), 0.17, k * (larg / 2 - 0.13), Math.PI / 2)))),
    ...[-1, 1].map(k => piece(boule(0.07), '#fff6c0', ou(-l / 2 + 0.09, 0.38, k * 0.24), { lueur: 0.6 }))].filter(Boolean);
  if (h > w) g.forEach(q => q.rotateY(-Math.PI / 2));
  return g;
});
