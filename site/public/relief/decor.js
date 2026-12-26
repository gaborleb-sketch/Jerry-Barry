// DÉCOR : le plateau posé comme un jeu de société, son terrain, ses murs, caisses, véhicules, objectifs, et la table autour.
// Aucune règle ici : `carte` décrit ce qu'il faut montrer. Les morceaux sont dans decors/ ; voir docs/GRAPHISMES.md.
import { T, C, M, fondre, maille, ou, borne, doux, elan, calme } from './style.js';
import { Lot, Contacts, Eclats, PARTAGE, reglage, hasard, lire } from './decors/outils.js';
import { THEMES, themeDe, nomTheme } from './decors/themes.js';
import { plateau, BORD } from './decors/sols.js';
import { HAUT_BUTTE, trous, boues, buttes, escaliers, pente } from './decors/relief.js';
import { kitMur } from './decors/murs.js';
import { caisse } from './decors/caisses.js';
import { vehicule } from './decors/vehicules.js';
import { autour, vivant } from './decors/autour.js';
import { objet, porte } from './decors/objectifs.js';
export { THEMES, HAUT_BUTTE, nomTheme };

const DE_FACE = new Set(['classeurs', 'copieur', 'labo', 'serveur', 'pharmacie', 'casiers', 'ouverte', 'peche', 'malles']); // ces meubles regardent le joueur
const SURSIS = 0.8; // sans nouvelles du tir, ce qui est détruit tombe au bout de ce temps

// carte : { nom, cle, theme, x0, y0, w, h, murs: ['v,x,y' | 'h,x,y'], caisses: ['x,y'], posees: ['x,y'], vehicules: [{ nom, x, y, w, h, cells }],
//   hauteurs, escaliers, trous, boues: Set, sites: { A: {x,y,w,h} } }
// facultatifs : zones: { attack, defense } (départs), mission: { id, type, ici, lieu, salle, points, zone, sortie, portes, acces },
//   finesse (taille de l'image du sol), nu (sans la table ni les objets), fige (aucune animation)
export class Decor {
  constructor(carte) {
    this.racine = new T.Group(); this.c = carte; this.theme = themeDe(carte); reglage.leger = carte.w * carte.h > 340; this.kit = kitMur(this.theme.mur);
    this.temps = 0; this.anims = []; this.sursis = []; this.murs = new Set(); this.caisses = new Map(); this.vehicules = new Map(); this.objets = new Map(); this.tombes = new Set();
    this.lot = new Lot(this.racine); this.contacts = new Contacts(this.racine); this.fige = carte.fige || calme.matches;
    this.sol = plateau(carte, this.theme, carte.finesse); this.racine.add(this.sol);
    const bas = [...trous(carte), ...boues(carte), ...(carte.nu ? [] : autour(carte, this.theme, this.contacts))], haut = [...buttes(carte), ...escaliers(carte)];
    if (bas.length) this.racine.add(maille(fondre(bas), M.jouet, false));
    if (haut.length) { this.racine.add(maille(fondre(haut))); for (const k of carte.hauteurs) { const [x, y] = lire(k); this.contacts.mettre('h' + k, { x: x + 0.55, z: y + 0.45, l: 1.5, p: 1.5, e: 0.4 }); } }
    this.vie = carte.nu ? [] : vivant(carte, this.theme, this.fige); for (const v of this.vie) this.racine.add(v.o);
    this.maj(carte, true);
    if (!this.fige) { this.pousse = 0; this.lot.maille && (this.lot.maille.scale.y = 0.02); }
  }
  hauteur(x, y) { const k = x + ',' + y; return this.c.hauteurs?.has(k) ? HAUT_BUTTE : this.c.escaliers?.has(k) ? HAUT_BUTTE / 2 : 0; }
  // sens de la montée [dx, dy] sur une case d'escalier, sinon null
  pente(x, y) { return this.c.escaliers?.has(x + ',' + y) ? pente(this.c, x, y) : null; }

  // met à jour ce qui peut disparaître ou apparaître ; rend ce qui vient d'être détruit : { quoi, k, x, z, couleurs, tomber() }
  // `tomber()` fait voler la pièce en éclats : à appeler quand le coup touche. Sans appel, elle tombe seule un peu après.
  maj(c, neuf = false) {
    this.c = c; reglage.leger = c.w * c.h > 340;
    for (const f of this.sursis.splice(0)) f.tomber(true);
    const casse = [], neufs = [], perdu = (quoi, k, x, z, y, boite, couleurs, oter, n) => { let fait = false; const o = { quoi, k, x, z, couleurs, t: SURSIS, tomber: vite => { if (fait) return; fait = true; oter(); if (!vite && !this.fige) (this.eclats ||= new Eclats(this.racine)).jeter(x, y, z, boite, couleurs, n); this.sursis = this.sursis.filter(q => q !== o); this.finir(); } }; casse.push(o); this.sursis.push(o); };
    const mettre = (k, g, m, ombre) => { this.lot.mettre(k, g, m); if (ombre) this.contacts.mettre(k, ombre); if (!neuf) neufs.push({ k, g, m }); }, oter = k => { this.lot.oter(k); this.contacts.oter(k); };

    // murs : seuls ceux qui sont sur le plateau
    const { x0, y0, w, h } = c, dedans = k => { const [s, a, b] = k.split(','), x = +a - x0, y = +b - y0; return s === 'v' ? x > 0 && x < w && y >= 0 && y < h : y > 0 && y < h && x >= 0 && x < w; };
    const murs = new Set(c.murs.filter(dedans)), change = murs.size !== this.murs.size || [...murs].some(k => !this.murs.has(k));
    if (change || neuf) {
      for (const k of this.murs) if (!murs.has(k)) { const [s, x, y] = k.split(',').map((v, i) => (i ? +v : v)); perdu('mur', k, x + (s === 'h' ? 0.5 : 0), y + (s === 'v' ? 0.5 : 0), 0, s === 'h' ? [0.9, 0.4, 0.1] : [0.1, 0.4, 0.9], this.kit.eclats, () => { this.murs.delete(k); this.tombes.add(k); this.poserMurs(); }, 11); }
      const nes = [...murs].filter(k => !this.murs.has(k)); for (const k of nes) { this.murs.add(k); this.tombes.delete(k); }
      if (nes.length) { this.poserMurs(); if (!neuf) nes.length > 3 ? (this.pousse = 0) : nes.forEach(k => { const e = this.lot.l.get(k); if (e) neufs.push({ k, ...e }); }); }
    }
    // caisses et véhicules
    const posees = new Set(c.posees || []), autos = (c.vehicules || []).filter(v => v.cells.every(k => c.caisses.includes(k))), prises = new Set((c.vehicules || []).flatMap(v => v.cells)), voulues = new Map(c.caisses.filter(k => !prises.has(k)).map(k => [k, posees.has(k)]));
    for (const [k, o] of this.caisses) if (!voulues.has(k)) { const [x, y] = lire(k); this.caisses.delete(k); perdu('caisse', k, x + 0.5, y + 0.5, this.hauteur(x, y), [0.6, 0.5, 0.6], o.eclats, () => oter('c' + k), 10); }
    for (const [k, p] of voulues) if (!this.caisses.has(k)) {
      const [x, y] = lire(k), l = this.theme.caisses, sorte = p ? 'posee' : l[Math.floor(hasard(x, y, 5) * l.length)], q = caisse(sorte), z = this.hauteur(x, y);
      this.caisses.set(k, q); mettre('c' + k, q.g, ou(x + 0.5, z, y + 0.5, 0, (DE_FACE.has(sorte) ? 0 : Math.floor(hasard(x, y, 8) * 4) * Math.PI / 2) + (hasard(x, y, 9) - 0.5) * 0.16), { x: x + 0.54, y: z, z: y + 0.47, l: 1.12, p: 1.12, e: 0.26 });
    }
    const voulus = new Map(autos.map(v => [[v.nom, v.x, v.y, v.w, v.h].join('|'), v]));
    for (const [k, o] of this.vehicules) if (!voulus.has(k)) { const [, x, y, w2, h2] = k.split('|').map(Number); this.vehicules.delete(k); perdu('vehicule', k, x + w2 / 2, y + h2 / 2, 0, [w2 * 0.8, 0.6, h2 * 0.8], o.eclats, () => oter('v' + k), 20); }
    for (const [k, v] of voulus) if (!this.vehicules.has(k)) { const q = vehicule(v.nom, v.w, v.h, this.theme.vehicules); this.vehicules.set(k, q); mettre('v' + k, q.g, ou(v.x + v.w / 2, 0, v.y + v.h / 2), { x: v.x + v.w / 2 + 0.06, z: v.y + v.h / 2 - 0.05, l: v.w + 0.2, p: v.h + 0.2, e: 0.32 }); }
    // histoire : objectifs, portes, drapeaux
    const m = c.mission || {}, obj = new Map();
    (m.points || []).forEach((p, i) => { if (p.site || p.x < 0 || (p.genre === 'dossier' && p.fait && p.porteur)) return; const g = objet(p.genre, !!p.fait); if (g) obj.set(`o${i}|${p.x},${p.y}|${p.fait ? 1 : 0}`, [g, ou(p.x + 0.5, 0, p.y + 0.27), { x: p.x + 0.52, z: p.y + 0.25, l: 0.85, p: 0.62, e: 0.2 }]); });
    if (m.zone) for (const [i, x, y] of [[0, m.zone.x + 0.12, m.zone.y + 0.12], [1, m.zone.x + m.zone.w - 0.12, m.zone.y + 0.12]]) obj.set('z' + i + x, [objet('drapeau'), ou(x, 0, y, 0, i ? Math.PI : 0)]);
    for (const [i, z] of (m.sortie || []).entries()) for (const [j, x, y] of [[0, z.x + 0.1, z.y + 0.1], [1, z.x + 0.1, z.y + z.h - 0.1]]) obj.set(`s${i}${j}`, [objet('fanion'), ou(z.x > w / 2 ? x + z.w - 0.2 : x, 0, y, 0, z.x > w / 2 ? 0 : Math.PI)]);
    for (const p of [...(m.portes || []), ...(m.acces ? [{ ...m.acces, service: true }] : [])]) { const [a, b] = p.cases, cote = p.dx > 0 ? 'est' : p.dx < 0 ? 'ouest' : p.dy > 0 ? 'sud' : 'nord', x = (a.x + b.x) / 2 + 0.5 + (p.dx || 0) * (0.5 + BORD / 2), y = (a.y + b.y) / 2 + 0.5 + (p.dy || 0) * (0.5 + BORD / 2); obj.set(`p${cote}|${!!p.ouverte}`, [porte(cote, !!p.ouverte, !!p.service), ou(x, 0.09, y, 0, { nord: 0, sud: Math.PI, est: -Math.PI / 2, ouest: Math.PI / 2 }[cote])]); }
    for (const k of this.objets.keys()) if (!obj.has(k)) { this.objets.delete(k); oter(k); }
    for (const [k, [g, mat, ombre]] of obj) if (!this.objets.has(k)) { this.objets.set(k, 1); mettre(k, g, mat, ombre); }

    if (this.fige) for (const f of this.sursis.splice(0)) f.tomber(true);
    else if (neufs.length > 24) this.pousse = 0; else for (const n of neufs) this.naitre(n);
    this.finir();
    return casse;
  }
  finir() { this.lot.refaire(); this.contacts.refaire(); }
  // un panneau par côté de case ; aux nœuds : rien en ligne droite, un poteau aux coins et croisements, une borne au bout, des dents là où ça a cassé
  poserMurs() {
    reglage.leger = this.c.w * this.c.h > 340;
    for (const k of [...this.lot.l.keys()]) if (/^[vhn],|^g[vh],/.test(k)) { this.lot.oter(k); this.contacts.oter(k); }
    const { x0, y0, w, h } = this.c, noeuds = new Map(), noter = (x, y, d, vrai) => { const k = x + ',' + y, n = noeuds.get(k) || noeuds.set(k, { x, y, v: [0, 0, 0, 0], t: [0, 0, 0, 0] }).get(k); n[vrai ? 'v' : 't'][d] = 1; };
    for (const [set, vrai] of [[this.murs, true], [this.tombes, false]]) for (const k of set) {
      const [s, a, b] = k.split(','), x = +a, y = +b, q = s === 'h', cx = x + (q ? 0.5 : 0), cy = y + (q ? 0 : 0.5);
      noter(x, y, q ? 0 : 1, vrai); q ? noter(x + 1, y, 2, vrai) : noter(x, y + 1, 3, vrai); // directions : 0 est, 1 sud, 2 ouest, 3 nord
      const v = hasard(x, y, q ? 1 : 2);
      this.lot.mettre(vrai ? k : 'g' + k, vrai ? this.kit.panneau(v < 0.6 ? 0 : v < 0.8 ? 1 : 2) : this.kit.gravats(), ou(cx, 0, cy, 0, q ? 0 : Math.PI / 2));
      if (vrai) this.contacts.mettre(k, { x: cx + 0.05, z: cy - 0.05, l: 1, p: 0.62, a: q ? 0 : Math.PI / 2, bande: 1 });
    }
    for (const n of noeuds.values()) {
      const nb = n.v[0] + n.v[1] + n.v[2] + n.v[3], droit = nb === 2 && n.v[0] === n.v[2], auBord = n.x === x0 || n.y === y0 || n.x === x0 + w || n.y === y0 + h;
      if (!nb || droit || (auBord && nb === 1)) continue;
      const t = n.t.indexOf(1), k = `n,${n.x},${n.y}`;
      if (nb === 1 && t >= 0) this.lot.mettre(k, this.kit.casse(), ou(n.x, 0, n.y, 0, -(n.v.indexOf(1) + 2) * Math.PI / 2)); else this.lot.mettre(k, nb === 1 ? this.kit.bout() : this.kit.poteau(), ou(n.x, 0, n.y));
    }
  }
  // une pièce arrive : elle tombe, s'écrase, rebondit. Les murs sortent du sol
  naitre({ k, g, m }) {
    if (this.fige) return;
    this.lot.oter(k); const o = maille(g), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); m.decompose(p, q, s); o.position.copy(p); o.quaternion.copy(q); o.scale.setScalar(0.001); this.racine.add(o);
    this.anims.push({ t: 0, k, o, y: p.y, mur: /^[vh],/.test(k), fin: () => { o.removeFromParent(); this.lot.mettre(k, g, m); this.finir(); } });
  }
  animer(dt) {
    this.temps += dt;
    for (const f of [...this.sursis]) if ((f.t -= dt) <= 0) f.tomber();
    if (this.pousse < 1) { this.pousse = Math.min(1, this.pousse + dt * 2.1); if (this.lot.maille) this.lot.maille.scale.y = Math.max(0.02, elan(this.pousse)); }
    this.anims = this.anims.filter(a => {
      a.t += dt; const u = a.t / 0.5;
      if (u >= 1 || !(this.lot && a.o.parent)) { a.fin(); return false; }
      if (a.mur) a.o.scale.set(1, Math.max(0.02, elan(u)), 1);
      else { const c = borne(u / 0.42), r = borne((u - 0.42) / 0.58), e = Math.sin(r * Math.PI * 2.2) * (1 - r) * 0.34; a.o.position.y = a.y + (1 - c * c) * 1.9; const l = doux(borne(u * 5)); a.o.scale.set(l * (1 + e * 0.7), l * (u < 0.42 ? 1.12 : 1 - e), l * (1 + e * 0.7)); }
      return true;
    });
    this.eclats?.maj(dt);
    for (const v of this.vie) v.maj?.(this.temps);
  }
  detruire() { this.racine.traverse(o => { if (o.geometry && !PARTAGE.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.sol.userData.liberer(); this.racine.removeFromParent(); }
}
