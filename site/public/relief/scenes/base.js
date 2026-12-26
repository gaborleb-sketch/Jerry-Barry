// SCÈNE DE BASE : un bout de plateau, des personnages qui jouent la comédie, une caméra réglée en points de la page.
import { T, C, M, piece, fondre, maille, ou, boite, plaque, boule, rouleau, calme, borne, alea } from '../style.js';
import { eclairer } from '../moteur.js';
import { creerPerso } from '../personnages.js';
import { ANIMS, DUREES } from '../animations.js';
import { Effets } from '../effets.js';

export { calme };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const existe = g => g in ANIMS;
export const hasard = l => l[Math.floor(Math.random() * l.length)];
const cache = new Map();
export const forme = (cle, f) => { let g = cache.get(cle); if (!g) cache.set(cle, (g = fondre(f()))); return g; };

// un personnage sur scène : il marche, se tourne, joue, tombe
export class Comedien {
  constructor(s, v, x, z, cap = null, y = 0) {
    this.s = s; this.v = { id: 'J1', t: 'J', w: 'Pistolet', armor: 0, hp: 2, dope: 0, ...v, inv: v.inv || [] };
    this.p = creerPerso(this.v); this.g = new T.Group(); this.g.add(this.p.racine);
    this.x = x; this.z = z; this.y = y; this.cap = cap ?? (this.v.t === 'B' ? -0.7 : 0.7); this.p.angle = this.cap; this.p.phase = Math.random() * 9;
    this.but = null; s.scene.add(this.g); s.gens.push(this); this.g.position.set(x, y, z);
  }
  get pris() { return !!this.p.act || !!this.but; }
  jouer(g, o = {}) { if (existe(g)) this.p.jouer(g, o); return this; }
  habiller(plus) { this.p.habiller((this.v = { ...this.v, ...plus })); return this; }
  vers(x, z = 0) { return Math.atan2(x - this.x, z - this.z); }
  aller(x, z, { vit = 2.6, allure = 'course', fin = null, cap = null } = {}) { this.but = { x, z, vit, fin, cap }; this.p.allure = allure; return this; }
  repos(allure = 'repos') { this.p.allure = allure; return this; }
  maj(ms) {
    const b = this.but, dt = ms / 1000;
    let voulu = this.p.capVoulu ?? this.cap;
    if (b) {
      const dx = b.x - this.x, dz = b.z - this.z, d = Math.hypot(dx, dz), pas = b.vit * dt;
      if (d <= pas || !d) { this.x = b.x; this.z = b.z; this.but = null; this.p.allure = 'repos'; if (b.cap != null) this.cap = b.cap; b.fin?.(); }
      else { this.x += dx / d * pas; this.z += dz / d * pas; voulu = Math.atan2(dx, dz); }
    }
    let e = (voulu - this.p.angle) % 6.28319; if (e > Math.PI) e -= 6.28319; if (e < -Math.PI) e += 6.28319;
    this.p.angle += e * (1 - Math.exp(-dt * 12));
    this.g.position.set(this.x, this.y, this.z);
    this.p.maj(ms);
    if (this.etoiles) { const o = this.etoiles.position; this.p.tete ? this.p.tete.getWorldPosition(o) : o.copy(this.p.ancre('tete')); this.g.worldToLocal(o); o.y += 0.44; this.etoiles.rotation.y += dt * 3; }
  }
  // étourdi : trois étoiles tournent au-dessus de la tête
  etourdir() {
    if (this.etoiles) return this;
    this.etoiles = maille(forme('etoiles', () => [0, 1, 2].map(i => piece(plaque(etoile(0.075), 0.03, 0.01), C.jaune, ou(Math.cos(i * 2.0944) * 0.27, 0, Math.sin(i * 2.0944) * 0.27, 0, -i * 2.0944 + 1.57, 0.2), { brillant: 0.8, lueur: 0.25 }))), M.jouet, false);
    this.g.add(this.etoiles);
    return this;
  }
  ancre(n) { return this.p.ancre(n); }
  detruire() { this.p.detruire(); this.g.removeFromParent(); }
}
const etoile = r => s => { for (let i = 0; i < 10; i++) { const a = i * 0.62832 + 1.5708, q = i % 2 ? r * 0.48 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); };

// ---------- le bout de plateau ----------
export const SOL = ['#fbd08a', '#f3bd71'];
// cases épaisses de x0 à x1 et de z0 à z1 (nombres entiers), le dessus à y = 0 ; `cadre` : la baguette de bois du devant
export function plateau(x0, x1, z0, z1, { cadre = true, teintes = SOL, graine = 3 } = {}) {
  return forme(['plateau', x0, x1, z0, z1, cadre, teintes, graine].join(), () => {
    const l = [], r = alea(graine), c = new T.Color(), d = new T.Color('#ffffff');
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) l.push(piece(boite(0.965, 0.3, 0.965, 0.045, 1), '#' + c.set(teintes[(x + z) & 1]).lerp(d, r() * 0.12).getHexString(), ou(x + 0.5, -0.15, z + 0.5), { brillant: 0.25 }));
    l.push(piece(boite(x1 - x0 - 0.05, 0.2, z1 - z0 - 0.05, 0.02, 1), '#b9743c', ou((x0 + x1) / 2, -0.2, (z0 + z1) / 2), { brillant: 0 })); // le bois sous les joints
    if (cadre) l.push(piece(boite(x1 - x0 + 0.02, 0.34, 0.3, 0.07, 2), C.bois, ou((x0 + x1) / 2, -0.12, z1 + 0.17), { brillant: 0.4, haut: C.boisClair }));
    return l;
  });
}
export const caisse = (t = 0.62) => forme('caisse' + t, () => { const e = t * 0.12, q = t / 2 - e / 2; return [piece(boite(t * 0.94, t * 0.94, t * 0.94, 0.02, 1), C.bois, ou(0, t / 2, 0)), ...[-q, q].flatMap(a => [-q, q].flatMap(b => [piece(boite(t, e, e, 0.015, 1), C.boisClair, ou(0, t / 2 + a, b), { brillant: 0.3 }), piece(boite(e, t, e, 0.015, 1), C.boisClair, ou(a, t / 2, b), { brillant: 0.3 }), piece(boite(e, e, t, 0.015, 1), C.boisClair, ou(a, t / 2 + b, 0), { brillant: 0.3 })]))]; });
export const sacs = () => forme('sacs', () => [[-0.42, 0, 0], [0, 0, 0.03], [0.42, 0, 0], [-0.21, 1, 0], [0.21, 1, 0.02]].map(([x, h, z], i) => piece(boule(0.2, 10), i % 2 ? '#d9bd84' : '#e6cc96', ou(x, 0.11 + h * 0.17, z, 0, i * 0.3, 0, [1.12, 0.6, 0.72]))));

// ---------- confettis : un seul dessin ----------
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = V(), _s = V(), _c = new T.Color();
export class Confettis {
  constructor(scene, couleurs, n = 130) {
    this.m = new T.InstancedMesh(piece(new T.PlaneGeometry(0.075, 0.12), '#ffffff', null, { brillant: 0.3, lueur: 0.35 }), M.double, n);
    this.m.frustumCulled = false; this.m.castShadow = false; this.l = Array.from({ length: n }, (_, i) => { this.m.setColorAt(i, _c.set(couleurs[i % couleurs.length])); return null; });
    this.i = 0; scene.add(this.m); this.maj(0);
  }
  // une gerbe : n morceaux partent de p vers le haut
  jeter(p, n = 30, force = 3.4, ouvre = 1.6) { for (let k = 0; k < n; k++) this.l[this.i++ % this.l.length] = { p: p.clone(), v: V((Math.random() - 0.5) * 2 * ouvre, force * (0.55 + Math.random() * 0.6), (Math.random() - 0.5) * 1.4), a: Math.random() * 6, w: 4 + Math.random() * 7, t: 0, d: 2.6 + Math.random() * 1.6 }; }
  maj(dt) {
    this.l.forEach((o, i) => {
      let e = 0;
      if (o && (o.t += dt) < o.d) {
        o.v.y -= 5.2 * dt; if (o.v.y < -0.85) o.v.y = -0.85; o.v.x *= 1 - dt * 0.9; o.p.addScaledVector(o.v, dt); o.p.x += Math.sin(o.t * o.w * 0.6 + i) * dt * 0.35;
        if (o.p.y < 0.02) { o.p.y = 0.02; o.v.set(0, 0, 0); o.w = 0; }
        e = Math.min(1, (o.d - o.t) * 3);
      } else this.l[i] = null;
      if (o && e) this.m.setMatrixAt(i, _m.compose(o.p, _q.setFromEuler(_e.set(o.a + o.t * o.w, i, o.t * o.w * 0.7)), _s.setScalar(e))); else this.m.setMatrixAt(i, _m.compose(_p.set(0, -9, 0), _q.identity(), _s.setScalar(0.001)));
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
  detruire() { this.m.geometry.dispose(); this.m.dispose(); }
}

// ---------- la scène ----------
export class Scene {
  constructor(o = {}, { rayon = 3.4, ombre = 1024, pente = 0.17, champ = 24 } = {}) {
    this.o = o; this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(champ, 1, 0.5, 80); this.pente = pente;
    this.soleil = eclairer(this.scene, rayon, ombre); this.soleil.viser(0, 0, rayon);
    this.gens = []; this.taches = []; this.t = 0; this.tremble = 0; this.anime = [];
    // vue : pixels de page par case, et point de la page où tombe le milieu de la scène (x = 0, y = 0, z = 0)
    this.vue = null; this.vers = { ppu: 120, x: 0.5, y: 0.9 };
    try { this.effets = new Effets(this); } catch { this.effets = null; }
  }
  secouer(f) { if (!calme.matches) this.tremble = Math.max(this.tremble, f); }
  etiquette() {}
  effet(f) { if (this.effets && !calme.matches) try { f(this.effets); } catch (e) { console.warn('Effet', e); } }
  poser(geo, x = 0, y = 0, z = 0, ry = 0, s = 1) { const m = maille(geo, M.jouet); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); this.scene.add(m); return m; }
  qui(v, x, z, cap, y) { return new Comedien(this, v, x, z, cap, y); }
  apres(ms, f) { this.taches.push({ t: ms, f }); }
  // réglage de la vue ; `net` : sans glisser
  viser(vers, net) { Object.assign(this.vers, vers); if (net || !this.vue || calme.matches) this.vue = { ...this.vers }; this.change = true; }
  regler() {
    const { L, H } = this, c = this.cam, v = this.vue ||= { ...this.vers };
    if (!L) return;
    const d = H / 2 / (Math.tan(c.fov * 0.0087266) * v.ppu), a = this.pente;
    c.aspect = L / H; c.near = Math.max(0.3, d - 14); c.far = d + 24; c.updateProjectionMatrix();
    c.position.set(0, Math.sin(a) * d, Math.cos(a) * d); c.lookAt(0, 0, 0);
    if (this.tremble > 0.001) { c.position.x += Math.sin(this.t * 0.09) * this.tremble * 0.5; c.position.y += Math.sin(this.t * 0.13) * this.tremble * 0.5; }
    c.projectionMatrix.premultiply(_m.makeTranslation(0, 0, 0).set(1, 0, 0, 2 * v.x - 1, 0, 1, 0, 1 - 2 * v.y, 0, 0, 1, 0, 0, 0, 0, 1));
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  // l'écran a changé de taille (l × h points du dessin, L × H points de la page)
  cadrer(l, h, L, H) { this.L = L; this.H = H; this.disposer?.(L, H); this.regler(); }
  maj(ms) {
    const dt = ms / 1000;
    this.t += ms;
    const l = this.taches; this.taches = [];
    for (const x of l) (x.t -= ms) <= 0 ? x.f() : this.taches.push(x);
    if (this.vue) { const k = 1 - Math.exp(-dt * 5); for (const q of ['ppu', 'x', 'y']) this.vue[q] += (this.vers[q] - this.vue[q]) * k; }
    this.jouer?.(ms);
    for (const g of [...this.gens]) g.maj(ms || 0.001);
    for (const f of this.anime) f(this.t, dt);
    this.tremble *= Math.exp(-dt * 7);
    this.effet(e => e.maj(dt));
    this.regler();
  }
  // laisse passer du temps d'un coup (image fixe, ou scène déjà commencée)
  avancer(ms) { for (let t = 0; t < ms; t += 32) this.maj(32); if (this.vue) Object.assign(this.vue, this.vers); this.regler(); }
  retirer(g) { g.detruire(); this.gens = this.gens.filter(x => x !== g); }
  detruire() { this.finie = true; this.gens.forEach(g => g.detruire()); this.gens = []; this.confettis?.detruire(); this.effets?.detruire?.(); this.soleil.shadow.map?.dispose(); this.soleil.dispose?.(); }
}
export { T, C, M, piece, fondre, maille, ou, boite, plaque, boule, rouleau, borne, alea, DUREES };
