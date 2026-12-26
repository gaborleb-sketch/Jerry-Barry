// EFFETS : particules, projectiles, explosions, feu, fumée, textes qui s'envolent. (Version de départ, voir docs/GRAPHISMES.md.)
import { T, C, M, piece, fondre, maille, boule, ou, borne, mele, cloche, doux, calme } from './style.js';
import { creerObjet } from './armes.js';

const MAX = 700, _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), _d = new T.Color();
// Des centaines de petites boules en un seul dessin. `lueur` : elles brillent (feu, étincelles) ou prennent la lumière (fumée, débris).
class Particules {
  constructor(scene, lueur) {
    const g = piece(new T.IcosahedronGeometry(1, 1), '#ffffff', null, { lueur: lueur ? 1 : 0, brillant: 0 });
    this.m = new T.InstancedMesh(g, M.jouet, MAX);
    this.m.setColorAt(0, _c.set('#fff')); this.m.frustumCulled = false; this.m.count = 0; this.m.castShadow = !lueur; this.l = [];
    scene.add(this.m);
  }
  // o : { p, v, g (gravité), t (durée s), r0, r1 (tailles), c0, c1 (couleurs), frein, retard, sol }
  jeter(o) { if (this.l.length < MAX) this.l.push({ g: 0, t: 0.6, r0: 0.1, r1: 0, c0: '#fff', frein: 0, retard: 0, a: 0, ...o, p: o.p.clone(), v: o.v || new T.Vector3() }); }
  maj(dt) {
    let n = 0;
    this.l = this.l.filter(o => {
      if ((o.retard -= dt) > 0) return true;
      o.a += dt; if (o.a >= o.t) return false;
      o.v.y -= o.g * dt; o.v.multiplyScalar(Math.exp(-o.frein * dt)); o.p.addScaledVector(o.v, dt);
      if (o.p.y < 0.03 && o.v.y < 0) { o.p.y = 0.03; o.v.y *= -0.4; o.v.x *= 0.6; o.v.z *= 0.6; }
      const u = o.a / o.t, r = o.r0 * (1 - u) + o.r1 * u;
      this.m.setMatrixAt(n, _m.compose(o.p, _q, _s.setScalar(Math.max(0.001, r * (o.pousse ? doux(borne(u * 5)) : 1) * (o.fin ? 1 - doux((u - 0.7) / 0.3) : 1)))));
      this.m.setColorAt(n++, _c.set(o.c0).lerp(_d.set(o.c1 || o.c0), u));
      return true;
    });
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true;
  }
}
const h = n => Math.random() * n, hh = n => (Math.random() - 0.5) * 2 * n;

export class Effets {
  // vue : { scene, secouer(force), etiquette(p, lignes, classe) }
  constructor(vue) {
    this.vue = vue; this.g = new T.Group(); vue.scene.add(this.g);
    this.feu = new Particules(this.g, true); this.mat = new Particules(this.g, false);
    this.taches = []; this.vols = []; this.cases = { feu: new Map(), fumee: new Map() };
  }
  apres(ms, f) { ms > 0 ? this.taches.push({ t: ms / 1000, f }) : f(); }
  maj(dt) {
    const l = this.taches; this.taches = [];
    for (const x of l) (x.t -= dt) <= 0 ? x.f() : this.taches.push(x);
    this.vols = this.vols.filter(v => { v.a += dt; const u = borne(v.a / v.t); v.pas(u, dt); if (u < 1) return true; v.fin?.(); v.o?.removeFromParent(); return false; });
    for (const [k, o] of this.cases.feu) if ((o.t -= dt) < 0) { o.t = 0.06; const [x, y] = k.split(',').map(Number); this.feu.jeter({ p: new T.Vector3(x + 0.15 + h(0.7), 0.05, y + 0.15 + h(0.7)), v: new T.Vector3(0, 1 + h(0.8), 0), t: 0.55, r0: 0.17, r1: 0.02, c0: C.feuClair, c1: C.feu }); }
    for (const [k, o] of this.cases.fumee) if ((o.t -= dt) < 0) { o.t = 0.22; const [x, y] = k.split(',').map(Number); this.mat.jeter({ p: new T.Vector3(x + h(1), 0.15 + h(0.5), y + h(1)), v: new T.Vector3(hh(0.1), 0.12, hh(0.1)), t: 2.2, r0: 0.42, r1: 0.5, c0: C.fumee, c1: '#dfe6ea', pousse: 1, fin: 1 }); }
    this.feu.maj(dt); this.mat.maj(dt);
  }
  // cases en feu ou enfumées : { feu: [k], fumee: [k] }
  majCases(c) { for (const q of ['feu', 'fumee']) { const v = new Set(c[q]); for (const k of this.cases[q].keys()) if (!v.has(k)) this.cases[q].delete(k); for (const k of v) if (!this.cases[q].has(k)) this.cases[q].set(k, { t: 0 }); } }
  vol(o, ms, pas, fin) { if (o) this.g.add(o); this.vols.push({ o, a: 0, t: ms / 1000, pas, fin }); }
  etincelles(p, couleur = C.feuClair, n = 10, force = 2.2) { for (let i = 0; i < n; i++) this.feu.jeter({ p, v: new T.Vector3(hh(force), h(force), hh(force)), g: 5, t: 0.25 + h(0.25), r0: 0.05, r1: 0.01, c0: '#ffffff', c1: couleur }); }
  poussiere(p, n = 6, couleur = '#e8d9b8') { for (let i = 0; i < n; i++) this.mat.jeter({ p, v: new T.Vector3(hh(1.1), h(0.5), hh(1.1)), t: 0.5, r0: 0.12, r1: 0.02, c0: couleur, frein: 3 }); }
  debris(p, couleurs = [C.bois, C.boisClair], n = 14) { for (let i = 0; i < n; i++) this.mat.jeter({ p: p.clone().add(new T.Vector3(hh(0.3), h(0.4), hh(0.3))), v: new T.Vector3(hh(2.4), 1.5 + h(2.5), hh(2.4)), g: 9, t: 0.8 + h(0.4), r0: 0.09, r1: 0.05, c0: couleurs[i % couleurs.length], fin: 1 }); }
  pouf(p, couleur = C.fumee) { for (let i = 0; i < 9; i++) this.mat.jeter({ p, v: new T.Vector3(hh(1.4), h(1), hh(1.4)), t: 0.55, r0: 0.24, r1: 0.03, c0: couleur, frein: 3.5, pousse: 1 }); }
  // temps (ms) entre le départ du coup et l'impact, pour une distance en cases : `tir` doit le respecter
  tempsTir(arme, d) { return arme === 'Flammes' ? 260 : arme === 'Roquettes' ? 60 * d + 120 : 90; }
  tir(arme, de, vers) {
    const d = de.distanceTo(vers);
    if (arme === 'Flammes') { for (let i = 0; i < 34; i++) this.feu.jeter({ p: de, v: vers.clone().sub(de).multiplyScalar(2.4).add(new T.Vector3(hh(0.5), h(0.5), hh(0.5))), t: 0.42, r0: 0.08, r1: 0.24, c0: C.feuClair, c1: C.feu, retard: i * 0.012 }); return; }
    this.etincelles(de, C.feuClair, 8, 1.4);
    if (arme === 'Roquettes') { const o = creerObjet('Mine'), a = de.clone(); this.vol(o, this.tempsTir(arme, d), u => { o.position.lerpVectors(a, vers, u); this.mat.jeter({ p: o.position, t: 0.5, r0: 0.09, r1: 0.18, c0: '#fff', c1: '#c9c4bd', fin: 1 }); }); return; }
    const n = arme === 'Minigun' ? 7 : arme === 'Pompe' ? 6 : arme === 'Assaut' || arme === 'Double' ? 3 : 1, ms = 90;
    for (let i = 0; i < n; i++) { const b = vers.clone().add(new T.Vector3(hh(0.12), hh(0.12), hh(0.12))); this.feu.jeter({ p: de, v: b.sub(de).multiplyScalar(1000 / ms), t: ms / 1000, r0: 0.06, r1: 0.05, c0: C.feuClair, retard: arme === 'Pompe' ? 0 : i * 0.055 }); }
    this.apres(ms, () => this.etincelles(vers));
  }
  explosion(p, k = 'Explosive', delai = 0) {
    this.apres(delai, () => {
      const flash = k === 'Flashbang', n = flash ? 14 : 26;
      this.vue.secouer(flash ? 0.05 : 0.16);
      for (let i = 0; i < n; i++) this.feu.jeter({ p, v: new T.Vector3(hh(3.4), h(3), hh(3.4)), t: 0.35 + h(0.2), r0: 0.36, r1: 0.05, c0: '#ffffff', c1: flash ? '#fff7c0' : C.feu, frein: 4 });
      if (!flash) for (let i = 0; i < 14; i++) this.mat.jeter({ p, v: new T.Vector3(hh(2.4), 0.6 + h(2), hh(2.4)), t: 1 + h(0.5), r0: 0.3, r1: 0.1, c0: '#6b6470', c1: '#d9d2cc', frein: 3, retard: 0.08, pousse: 1, fin: 1 });
    });
  }
  // un objet lancé en cloche ; `fini` à l'arrivée
  lancer(k, de, vers, ms, delai, fini) { this.apres(delai, () => { const o = creerObjet(k), a = de.clone(), ht = 0.7 + a.distanceTo(vers) * 0.22; this.vol(o, ms, u => { o.position.lerpVectors(a, vers, u); o.position.y += ht * 4 * u * (1 - u); o.rotation.set(u * 11, u * 4, 0); }, fini); }); }
  texte(p, lignes, delai = 0, classe = '') { this.apres(delai, () => this.vue.etiquette(p, lignes, classe)); }
}
