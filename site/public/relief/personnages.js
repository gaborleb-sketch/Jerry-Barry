// PERSONNAGES : Jerry (bleu), Barry (rouge), les agents de l'histoire et le chien robot. Aucune règle du jeu ici.
// Un personnage regarde vers +z, sa main droite est donc du côté -x. Son corps entier est une seule forme animée par des os
// (personnages/os.js) : un dessin et une ombre. La pose (pose.js) est écrite par animations.js, puis traduite ici en os.
import { T, C, M, matiereJouet, piece, maille, ou, borne, mele, doux } from './style.js';
import { creerArme, creerPorte, creerObjet, existe } from './armes.js';
import { ANIMS, REPOS, DUREES, FIGES, melanger } from './animations.js';
import { Squelette, mailleOs, assembler, finesse, pave, O } from './personnages/os.js';
import { FORMES, geoTete, reposVisage } from './personnages/tete.js';
import { geoTorse, geoBras, geoJambe, eclatsArmure } from './personnages/corps.js';
import { Chien } from './personnages/chien.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// ---------- formes partagées : deux agents pareils n'en construisent qu'une ----------
const FORMES_PRETES = new Map();
function prendre(cle, f) { let e = FORMES_PRETES.get(cle); if (!e) FORMES_PRETES.set(cle, e = { g: f(), n: 0 }); e.n++; return e.g; }
function rendre(cle) {
  const e = FORMES_PRETES.get(cle);
  if (e) e.n--;
  if (FORMES_PRETES.size > 24) for (const [k, q] of FORMES_PRETES) if (q.n <= 0) { q.g.dispose(); FORMES_PRETES.delete(k); }
}
// la matière du corps : celle du jeu, plus la suie des brûlés (elle épargne les yeux et les dents)
export function matiereCorps(teinte, options) {
  const m = matiereJouet(options), base = m.onBeforeCompile;
  m.userData.uTeinte = teinte; m.userData.uSuie = { value: 0 };
  m.onBeforeCompile = p => {
    base(p);
    p.uniforms.uSuie = m.userData.uSuie;
    p.fragmentShader = p.fragmentShader.replace('uniform float uLisere;', 'uniform float uLisere;uniform float uSuie;')
      .replace('outgoingLight=mix(outgoingLight,uTeinte', 'outgoingLight=mix(outgoingLight,outgoingLight*.16+vec3(.012,.01,.016),uSuie*(1.-smoothstep(.12,.3,vMat.y)));outgoingLight=mix(outgoingLight,uTeinte');
  };
  return m;
}
// implants posés : { place: id } (fiche du QG) ou liste d'identifiants (combat), comme dans campagne/visages.js
/* global Visages */
export function implantsDe(v) {
  if (typeof Visages !== 'undefined') return Visages.places(v);
  return new Set(Object.entries(v.implants || {}).filter(([, id]) => id).map(([k]) => k));
}

// ---------- personnage ----------
const EPAULE = { J: [0.15, 0.3], B: [0.205, 0.315] }, HANCHE = 0.078, TAILLE = 0.27;
const _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _x = V(), _y = V(), _m = new T.Matrix4(), _n = new T.Matrix4(), _p = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _e = new T.Euler(), _s = V();
const compose = (m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => m.compose(_t.set(x, y, z), _q2.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));

export class Perso {
  // options.fin : modèle plus lisse pour un grand portrait (1.6 par exemple)
  constructor(v, { fin = 1 } = {}) {
    this.racine = new T.Group();
    this.matiere = matiereJouet(); // la sienne : elle clignote quand il est touché
    this.peau = matiereCorps(this.matiere.userData.uTeinte);
    this.os = new Squelette();
    this.fin = fin;
    this.leve = 0.27;                       // tête un peu relevée : le jeu se regarde d'en haut
    this.t0 = Math.random() * 10; this.graine = Math.random(); this.depuis = 9; this.avant = null;
    this.allure = 'repos'; this.phase = 0; this.vitesse = 1; this.anims = ANIMS;
    this.act = null; this.pose = { ...REPOS };
    this.cap = v.t === 'B' ? -0.95 : 0.95;  // cap au repos : de trois quarts, l'arme bien visible
    this.angle = this.cap;
    this.gonfle = v.dope > 0 ? 1 : 0;
    this.mou = { x: 0, z: 0, vx: 0, vz: 0 }; this.ici = null;
    this.corps = new T.Group(); this.buste = new T.Group(); this.tete = new T.Group(); this.porteArme = new T.Group();
    this.mains = [0, 1].map(() => new T.Group()); this.pieds = [0, 1].map(() => new T.Group()); // 0 = droite
    this.corps.add(this.buste, this.tete, this.porteArme);
    this.racine.add(this.corps, ...this.mains, ...this.pieds);
    this.eclats = []; this.accessoires = []; this.tenu = [null, null]; this.tenus = new Map();
    this.habiller(v);
  }
  // reconstruit seulement ce qui a changé. Une armure cassée ou un dopant qui agit ne se voient qu'au moment du coup
  habiller(v) {
    const dope = v.dope > 0, armure = v.armor || 0, e = this.etat;
    this.v = v;
    if (!e) this.etat = { dope, armure };
    else {
      if (armure < e.armure) this.casse ??= 1; else { e.armure = armure; this.casse = null; }
      if (dope && !e.dope) { e.dope = true; this.gonfle = 0.02; this.mue = { sens: 1, t: 0 }; }
      else if (!dope && e.dope && this.mue?.sens !== -1) this.mue = { sens: -1, t: 0 };
      else if (dope && this.mue?.sens === -1) this.mue = { sens: 1, t: 0 };
    }
    this.construire();
  }
  construire() {
    const v = this.v, { dope, armure } = this.etat, t = v.t, imp = implantsDe(v), sig = JSON.stringify([v.w, dope, v.inv]), rapide = !!v.inv?.includes('Chaussures rapides'), civil = !!v.vip;
    const cle = JSON.stringify([t, dope, armure, rapide, civil, v.look || 0, [...imp].sort(), this.fin]);
    if (cle !== this.cle) {
      const g = prendre(cle, () => {
        finesse(this.fin);
        const g = assembler([geoTete(t, v.look, imp, dope), geoTorse(t, { dope, armure, implants: imp, civil }), [0, 1].map(i => [geoBras(t, i, { dope, metal: imp.has(i ? 'brasG' : 'brasD') }), geoJambe(t, i, { dope, metal: imp.has('jambes'), rapide, civil })])]);
        finesse(1);
        return g;
      });
      if (this.cle) rendre(this.cle);
      this.cle = cle;
      if (this.chair) this.chair.geometry = g; else this.racine.add(this.chair = mailleOs(g, this.peau, this.os));
      this.dope = dope; this.implants = imp; this.repos = reposVisage(v.look);
    }
    if (sig === this.sig) return;
    this.sig = sig;
    this.porteArme.clear();
    this.arme = dope ? null : creerArme(v.w, this.matiere);
    if (this.arme) this.porteArme.add(this.arme.groupe);
    // tout ce qu'il transporte se voit : sac, ceinture, grenades… (l'armure fait partie du corps)
    this.bagage?.geometry.dispose(); this.bagage?.removeFromParent(); this.bagage = null;
    for (const o of this.accessoires) o.groupe.removeFromParent();
    this.accessoires = creerPorte({ ...v, armor: 0 }, this.matiere, dope).filter(o => o.nom !== 'armure');
    const fixes = [];
    for (const o of this.accessoires) {
      if (dope && o.lieu !== 'tete') { const q = o.groupe.position; if (q.z < -0.15) q.z -= 0.03; q.x *= 0.95; }
      if (!o.maj && o.lieu !== 'tete') fixes.push(o.groupe); else (o.lieu === 'tete' ? this.tete : this.buste).add(o.groupe);
    }
    if (fixes.length) this.buste.add(this.bagage = souder(fixes, this.matiere));
  }
  // act : voir ANIMS. angle : direction (radians) à regarder, ou null
  jouer(act, { delai = 0, duree = DUREES[act] || 600, angle = null, ...plus } = {}) {
    if (!ANIMS[act]) return;
    this.act = { act, t: -delai, duree, angle, ...plus };
  }
  get mort() { return this.act?.fige; }
  relever() { this.act = null; }
  // un geste demande un objet dans la main (0 = droite, 1 = gauche) tant qu'il joue : couteau, trousse, bombe…
  tenir(nom, main = 0, place = null) { this.demande[main] = nom; this.placeTenue ??= []; this.placeTenue[main] = place; }
  // ms = temps écoulé
  maj(ms) {
    const dt = Math.min(ms, 100) / 1000;
    this.t0 += dt;
    this.demande = [null, null];
    const cible = { ...REPOS };
    const allure = this.allure in ANIMS ? this.allure : 'repos';
    if (allure !== this.derniere) { // tomber et se relever se jouent tout seuls ; freiner et atterrir sont dans `repos`
      if (this.derniere) { this.avant = this.derniere; this.depuis = 0; if (!this.act && allure === 'aTerre') this.jouer('tombe'); if (this.avant === 'aTerre' && !this.act) this.jouer('releve'); }
      this.derniere = allure;
    } else this.depuis += dt;
    ANIMS[allure](cible, this.phase += dt * this.vitesse, this);
    let vite = 14;
    const a = this.act;
    if (a) {
      a.t += ms;
      const u = a.t / a.duree;
      if (u >= 0) {
        if (a.angle !== null && !a.tourne) { this.capVoulu = a.angle; a.tourne = true; }
        ANIMS[a.act](cible, borne(u), this, a);
        vite = 38;
        if (u >= 1) { if (FIGES.has(a.act)) a.fige = true; else { this.act = null; this.capVoulu = null; } }
      }
    }
    this.changer(dt);
    melanger(this.pose, cible, 1 - Math.exp(-vite * dt));
    this.balancer(dt);
    this.appliquer();
    this.montrerTenus();
    this.arme?.maj?.(this, dt);
    for (const o of this.accessoires) o.maj?.(this, dt);
    this.volerEclats(dt);
  }
  // armure qui casse, dopant qui gonfle ou dégonfle : au rythme du geste en cours
  changer(dt) {
    const a = this.act, joue = a && a.t >= 0 ? a.act : null;
    if (this.casse !== null && this.casse !== undefined) {
      this.casse -= dt;
      if (this.casse <= 0 || joue === 'armure' || joue === 'touche' || FIGES.has(joue)) { this.briser(this.etat.armure); this.casse = null; this.etat.armure = this.v.armor || 0; this.construire(); }
    }
    const m = this.mue;
    if (!m) return;
    if (m.sens > 0) { // trois coups de pompe, un dépassement, puis il se pose
      if (a?.act === 'dopage') m.t = Math.max(m.t, borne(a.t / a.duree)); else if ((m.attente = (m.attente || 0) + dt) > 0.5) m.t += dt / 0.7;
      const u = borne((m.t - 0.25) / 0.6), p = [0, 0.3, 0.62, 1.12, 1];
      const i = Math.min(3, Math.floor(u * 4)), f = u * 4 - i;
      this.gonfle = Math.max(0.02, mele(p[i], p[i + 1], doux(f * 1.6)));
      if (m.t >= 1) { this.gonfle = 1; this.mue = null; }
    } else { // il se dégonfle comme un ballon
      if (!m.t && !a) this.jouer('degonfle');
      m.t += dt / 0.8;
      this.gonfle = Math.max(0, 1 - doux(m.t * 1.1) + Math.sin(m.t * 38) * 0.06 * (1 - borne(m.t)));
      if (m.t >= 1) { this.gonfle = 0; this.mue = null; this.etat.dope = this.v.dope > 0; this.construire(); this.pose.am = 0; }
    }
  }
  briser(n) {
    if (!n) return;
    const c = eclatsArmure(n);
    for (let i = 0; i < 6; i++) {
      const m = maille(plaqueCassee(c[i % 3]), M.jouet), a = i * 1.05 + 0.3;
      m.position.set(Math.sin(a) * 0.2, 0.5 + (i % 3) * 0.07, Math.cos(a) * 0.2); m.scale.setScalar(0.8 + (i % 2) * 0.5);
      this.racine.add(m); this.eclats.push({ m, v: V(Math.sin(a) * 1.7, 2.2 + (i % 3) * 0.7, Math.cos(a) * 1.7), w: V(9 - i * 2, 6, i * 3 - 7), t: 0 });
    }
  }
  volerEclats(dt) {
    for (const e of this.eclats) {
      e.t += dt; e.v.y -= 9 * dt; e.m.position.addScaledVector(e.v, dt);
      if (e.m.position.y < 0.04 && e.v.y < 0) { e.m.position.y = 0.04; e.v.y *= -0.35; e.v.x *= 0.5; e.v.z *= 0.5; e.w.multiplyScalar(0.4); }
      e.m.rotation.x += e.w.x * dt; e.m.rotation.y += e.w.y * dt; e.m.rotation.z += e.w.z * dt;
      if (e.t > 0.8) e.m.scale.multiplyScalar(Math.exp(-9 * dt));
      if (e.t > 1.2) e.m.removeFromParent();
    }
    if (this.eclats.length) this.eclats = this.eclats.filter(e => e.t <= 1.2);
  }
  montrerTenus() {
    for (const i of [0, 1]) {
      const nom = this.demande[i], a = this.tenu[i];
      if (nom !== (a?.nom ?? null)) {
        a?.g.removeFromParent(); this.tenu[i] = null;
        if (nom && existe(nom)) { const cle = nom + i; let g = this.tenus.get(cle); if (!g) { g = new T.Group(); g.add(creerObjet(nom, this.matiere, 'main')); this.tenus.set(cle, g); } this.mains[i].add(g); this.tenu[i] = { nom, g }; }
      }
      const p = this.placeTenue?.[i], g = this.tenu[i]?.g;
      if (g) { g.position.set(...(p?.p || [0, -0.02, 0.05])); g.rotation.set(...(p?.r || [0, 0, 0])); g.scale.setScalar(p?.s ?? 0.95); }
    }
  }
  // ce qui est mou suit avec du retard : pans du bandana, crête, cheveux, barbe
  balancer(dt) {
    const p = this.racine.position, m = this.mou, i = this.ici, q = this.pose, h = q.by + q.ec * 0.2;
    if (!i || dt <= 0) { this.ici = { x: p.x, z: p.z, y: p.y + h, a: this.angle, hx: q.hx + q.tx, hz: q.hz + q.tz }; return; }
    const vx = (p.x - i.x) / dt, vz = (p.z - i.z) / dt, vy = (p.y + h - i.y) / dt, s = Math.sin(this.angle), c = Math.cos(this.angle);
    let da = this.angle - i.a; da = Math.atan2(Math.sin(da), Math.cos(da)); this.tourne = mele(this.tourne || 0, borne(da / dt, -9, 9), 0.4);
    const avance = vx * s + vz * c, cote = vx * c - vz * s, bx = borne(avance * 0.16 + vy * 0.14 + (q.hx + q.tx - i.hx) / dt * 0.07, -1.1, 1.1), bz = borne(-cote * 0.16 + this.tourne * 0.09 + (q.hz + q.tz - i.hz) / dt * 0.07, -1, 1);
    const n = Math.min(4, Math.ceil(dt / 0.012)), pas = dt / n;
    for (let k = 0; k < n; k++) { m.vx += ((bx - m.x) * 190 - m.vx * 11) * pas; m.vz += ((bz - m.z) * 190 - m.vz * 11) * pas; m.x += m.vx * pas; m.z += m.vz * pas; }
    Object.assign(i, { x: p.x, z: p.z, y: p.y + h, a: this.angle, hx: q.hx + q.tx, hz: q.hz + q.tz });
  }
  appliquer() {
    const p = this.pose, r = this.racine, os = this.os, t = this.v.t, f = FORMES[t], g = this.dope ? this.gonfle : 0, gg = Math.max(0, g), R = this.repos;
    r.rotation.y = this.angle;
    r.scale.setScalar(mele(1, 1.12, gg) * 1.06);
    const e = (1 + p.ec) * (this.dope ? mele(0.84, 1, gg) : 1), l = (1 - p.ec * 0.55) * (1 + p.gt) * (this.dope ? mele(0.64, 1, gg) : 1);
    this.corps.position.set(p.bx, TAILLE + p.by, p.bz);
    this.corps.rotation.set(p.rx, p.ry, p.rz);
    this.corps.updateMatrix();
    this.buste.rotation.set(p.tx, p.ty, p.tz); this.buste.updateMatrix();
    const corps = this.corps.matrix, lb = this.dope ? mele(1, l, 0.4) : l;
    os.poser(O.BAS, _m.multiplyMatrices(corps, compose(_n, 0, 0, 0, 0, 0, 0, lb, e, lb)));
    const buste = _p.multiplyMatrices(corps, this.buste.matrix);
    os.poser(O.HAUT, _m.multiplyMatrices(buste, compose(_n, 0, 0, 0, 0, 0, 0, l, e, l)));
    for (const i of [0, 1]) os.poser(O.PLAQUE + i, _m.multiplyMatrices(buste, compose(_n, (i ? 1 : -1) * (EPAULE[t][0] + 0.055 + gg * 0.12) * l, (EPAULE[t][1] + 0.035 + gg * 0.09) * e, 0, 0, 0, (i ? -1 : 1) * 0.55, 1 + gg * 0.35)));
    // tête
    const k = 1 + p.ec * 0.6, leve = this.leve * (1 + 0.6 * Math.max(0, Math.cos(this.angle))) * (1 - Math.min(1, Math.abs(p.rx)));
    this.tete.position.set(0, 0.36 * e + gg * 0.025, gg * 0.035).applyEuler(this.buste.rotation).add(_a.set(0, 0.235, 0.015 + gg * 0.02));
    this.tete.rotation.set(p.hx - leve, p.hy + borne((this.tourne || 0) * 0.05, -0.5, 0.5), p.hz);
    this.tete.scale.set(2 - k, k, 2 - k).multiplyScalar(1 - gg * 0.12); this.tete.updateMatrix();
    const tete = _p.multiplyMatrices(corps, this.tete.matrix);
    os.poser(O.TETE, tete);
    this.visage(p, tete, f, R);
    // arme : c'est elle qui place les mains
    const pa = this.porteArme;
    pa.position.set(p.ax, p.ay, p.az); pa.rotation.set(p.arx, p.ary, p.arz);
    pa.visible = p.am > 0.02 && !!this.arme; pa.scale.setScalar(Math.max(0.02, p.am)); pa.updateMatrix();
    const [ex, ey] = EPAULE[t], large = 1 + gg * 0.55;
    for (let i = 0; i < 2; i++) {
      const c = i ? 1 : -1, nom = i ? 'mg' : 'md', m = this.mains[i];
      _a.set(c * mele(ex, 0.3, gg) * (1 + p.gt), mele(ey, 0.375, gg) * e, 0).applyEuler(this.buste.rotation).applyMatrix4(corps); // épaule
      // main : sur l'arme, ou libre
      _b.set(p[nom + 'x'] * large + c * gg * 0.12, p[nom + 'y'] - gg * 0.05, p[nom + 'z'] * (1 + gg * 0.35) + gg * 0.02);
      const prise = this.arme && (i ? this.arme.appui : _d.set(0, 0, 0)), colle = prise ? borne(i ? p.cg : p.cd) : 0;
      _q.setFromEuler(_e.set(p[nom + 'r'], c * -0.25 + p[nom + 'l'] * -c, c * 0.3 + p[nom + 't'] * -c));
      if (colle > 0) {
        _c.copy(prise); if (i) _c.y -= 0.035; else _c.x -= 0.022;
        _b.lerp(_c.applyMatrix4(pa.matrix), colle);
        _q2.setFromEuler(i ? _e.set(0.35, -1.75, 2.75) : _e.set(0.15, 0, 1.25)).premultiply(pa.quaternion); _q.slerp(_q2, colle);
      }
      _b.applyMatrix4(corps);
      m.position.copy(_b); m.quaternion.copy(this.corps.quaternion).multiply(_q); m.scale.setScalar(mele(t === 'J' ? 1.12 : 1.24, 1.85, gg)); m.updateMatrix();
      // coude : vers l'extérieur et le bas
      _c.set(c * (0.7 + p.co), -0.8 + p.co * 0.5, -0.45 - gg * 0.1).applyQuaternion(this.corps.quaternion);
      this.anneaux(O.BRAS + i * O.NB, O.NB, _a, _b, _c, mele(0.29, 0.56, gg), this.dope ? mele(0.5, 1, gg) : 1);
      os.poser(O.MAIN + i, m.matrix);
      const plie = borne(mele(p[nom + 'd'], 0.95, colle), -0.15, 1.1);
      os.poser(O.DOIGTS + i, _m.multiplyMatrices(m.matrix, compose(_n, 0, 0.006, 0.05, plie * 1.75, 0, 0)));
      os.poser(O.POUCE + i, _m.multiplyMatrices(m.matrix, compose(_n, -c * 0.066, -0.012, 0.0, plie * 0.9, -c * mele(1.05, -0.35, plie), 0)));
    }
    for (let i = 0; i < 2; i++) {
      const c = i ? 1 : -1, nom = i ? 'pg' : 'pd', m = this.pieds[i];
      _a.set(c * HANCHE, 0.03, 0).applyMatrix4(corps);
      m.position.set(c * (0.102 + gg * 0.03) + p[nom + 'x'], p[nom + 'y'], p[nom + 'z']); m.rotation.set(p[nom + 'r'], c * 0.24, 0); m.scale.setScalar(t === 'J' ? 1.08 : 1.14); m.updateMatrix();
      os.poser(O.PIED + i, m.matrix);
      _b.set(0, 0.17, -0.013).applyMatrix4(m.matrix);
      _c.set(c * 0.35, 0, 1).applyQuaternion(this.corps.quaternion);
      this.anneaux(O.JAMBE + i * O.NJ, O.NJ, _a, _b, _c, 0.15, 1);
    }
    this.matiere.userData.uTeinte.value.w = p.eclat * 0.75;
    this.peau.userData.uSuie.value = p.suie;
  }
  // les anneaux d'un membre : un arc souple de longueur `long` entre a et b, bombé vers `vers` (coude, genou) ; g = grosseur
  anneaux(base, n, a, b, vers, long, g) {
    const d = _d.copy(b).sub(a).length() || 1e-4, x = Math.min(0.995, Math.max(0.3, d / long));
    _d.divideScalar(d);
    _y.copy(vers).addScaledVector(_d, -vers.dot(_d)); if (_y.lengthSq() < 1e-6) _y.set(0, 0, -1).addScaledVector(_d, _d.z); _y.normalize();
    _x.crossVectors(_y, _d).normalize();
    let w = Math.sqrt(6 * (1 - x)); // demi-angle de l'arc : sin(w) / w = x
    for (let i = 0; i < 4; i++) w -= (Math.sin(w) - x * w) / (Math.cos(w) - x || -1e-3);
    const R = d / (2 * Math.sin(w)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2, cw = Math.cos(w);
    for (let i = 0; i < n; i++) {
      const f = w * (2 * i / (n - 1) - 1), s = Math.sin(f), c = Math.cos(f), o = R * (c - cw), l = R * s, M = this.os.boneMatrices, k = (base + i) * 16;
      // côté, dessus (creux du bras : biceps), sens du membre, position
      const tx = _d.x * c - _y.x * s, ty = _d.y * c - _y.y * s, tz = _d.z * c - _y.z * s, ux = -(_y.x * c + _d.x * s), uy = -(_y.y * c + _d.y * s), uz = -(_y.z * c + _d.z * s);
      M[k] = -_x.x * g; M[k + 1] = -_x.y * g; M[k + 2] = -_x.z * g; M[k + 3] = 0;
      M[k + 4] = ux * g; M[k + 5] = uy * g; M[k + 6] = uz * g; M[k + 7] = 0;
      M[k + 8] = tx; M[k + 9] = ty; M[k + 10] = tz; M[k + 11] = 0;
      M[k + 12] = mx + _d.x * l + _y.x * o; M[k + 13] = my + _d.y * l + _y.y * o; M[k + 14] = mz + _d.z * l + _y.z * o; M[k + 15] = 1;
    }
  }
  visage(p, tete, f, R) {
    const os = this.os, o = f.oeil, b = f.bouche, s = f.sourcil, val = n => p[n] + (R[n] || 0), ko = borne(p.ko), so = val('so'), sy = val('sy'), pa = val('pa'), pb = val('pb'), pd = val('pd'), dans = (i, m) => os.poser(i, _m.multiplyMatrices(tete, m));
    for (const i of [0, 1]) {
      const c = i ? 1 : -1, y = Math.max(0.05, (1 + val('yt')) * (1 - ko)), ferme = borne((pa - 0.1) / 0.9 + pd * -c, 0, 1.05), bas = borne(pb + Math.max(0, pd * -c) * 0.6, 0, 1.4);
      compose(_n, c * o.x, o.y, o.z, -(p.yy + this.leve * 0.5) * 0.42, p.yx * 0.5 - c * (0.1 + p.yo * 0.4), 0, 1);
      _n.elements[12] = _n.elements[13] = _n.elements[14] = 0;
      _m.makeScale(...o.R).multiply(_n).multiply(_n.makeScale(y, y, 1)); _m.setPosition(c * o.x, o.y, o.z);
      os.poser(O.PUPILLE + i, _m.premultiply(tete));
      const coque = (a, roulis) => { _m.makeScale(...o.R).multiply(_n.makeRotationFromEuler(_e.set(a, 0, roulis, 'ZXY'))); _e.order = 'XYZ'; _m.setPosition(c * o.x, o.y, o.z); return _m.premultiply(tete); };
      os.poser(O.HAUTL + i, coque(mele(-1.42, 0.92, ferme), c * so * 0.42));
      os.poser(O.BASL + i, coque(mele(0.8, -0.62, bas), c * so * -0.1));
      // sourcil : bout du nez, bout de la tempe
      const Y = s.y + (sy + p.sd * -c) * 0.055 - Math.max(0, ferme - 0.5) * 0.03, d = Math.sin(borne(so, -1.1, 1.1)) * s.l;
      const milieu = f.zDevant(s.x, Math.min(Y, f.R[1] * 0.93)); // le sourcil passe devant l'œil, jamais dedans
      for (const q of [0, 1]) { const x = s.x + (q ? s.l : -s.l), yy = Y + (q ? d : -d); dans(O.SOURCIL + i * 2 + q, compose(_n, c * s.x, yy, Math.max(f.zDevant(x, Math.min(yy, f.R[1] * 0.93)), milieu - (q ? 0.035 : 0.004)) + s.r * 0.6)); }
      dans(O.CROIX + i, compose(_n, c * o.x, o.y - 0.01, o.z + o.R[2] + 0.012, 0, c * 0.12, 0, Math.max(0.001, ko)));
    }
    // bouche
    const bo = Math.max(0, val('bo') - 0.08), hw = b.l * (0.66 + val('bl') * 0.62), H = bo * 0.125, bc = val('bc'), haut = H * 0.36 - bc * 0.02, bas = -H * 0.64 - bc * 0.02, z = (x, y) => f.zFace(x, b.y + y);
    for (const i of [0, 1]) { const c = i ? 1 : -1, y = bc * 0.066 + c * val('ba') * 0.045; dans(O.COIN + i, compose(_n, c * (hw - b.l), b.y + y, z(hw, y))); }
    dans(O.LEVRE, compose(_n, 0, b.y + haut, z(0, haut))); dans(O.LEVRE + 1, compose(_n, 0, b.y + bas, z(0, bas)));
    dans(O.MOUSTACHE, compose(_n, 0, haut * 0.8 + bc * 0.012, 0)); dans(O.MENTON, compose(_n, 0, bas * 0.85, 0));
    const d = mele(haut, bas, borne(0.3 + val('bd') * 0.7)); dans(O.DENTS, compose(_n, 0, b.y + d, z(0, d)));
    const lg = borne(p.lg); dans(O.LANGUE, compose(_n, 0.012, b.y + bas + 0.014 - lg * 0.03, z(0, bas) + 0.012 + lg * 0.02, 0.35, 0, 0, Math.max(0.001, 0.034 * lg), Math.max(0.001, 0.055 * lg), Math.max(0.001, 0.02 * lg)));
    // parties souples
    const m = this.mou, w = this.t0;
    if (this.v.t === 'J') for (const i of [0, 1]) {
      const c = i ? 1 : -1, bat = Math.sin(w * 5 + i * 1.7), v = borne(p.vent + Math.abs(m.x) * 0.4, 0, 1.3), a = -2.15 + v * 0.62 + bat * (0.05 + v * 0.07) + m.x * 0.55;
      compose(_n, c * 0.022, 0.068, -0.325, a, 0, c * (-0.42 + v * 0.16) + m.z * 0.8);
      const base = _p2.multiplyMatrices(tete, _n); os.poser(O.PAN + i * 2, base);
      compose(_n, 0, 0.13, 0, 0.42 - v * 0.3 + Math.sin(w * 5 - 1.1 + i * 1.7) * (0.12 + v * 0.22) + m.x * 0.6, 0, m.z * 0.5); _n.multiply(_n2.makeTranslation(0, -0.13, 0));
      os.poser(O.PAN + i * 2 + 1, _m.multiplyMatrices(base, _n));
    } else for (const i of [0, 1]) dans(O.PAN + i, compose(_n, 0, 0, 0, borne(-m.x * (0.22 + i * 0.1), -0.5, 0.5), 0, borne(m.z * (0.22 + i * 0.1), -0.5, 0.5)));
    dans(O.MOU, compose(_n, 0, 0, 0, borne(-m.x * 0.35, -0.5, 0.5) + Math.sin(w * 2.3) * 0.02, 0, borne(m.z * 0.35, -0.5, 0.5)));
  }
  // position dans le monde d'un point utile : 'canon', 'tete', 'mainD', 'mainG', 'dos', 'coeur'
  ancre(nom, out = V()) {
    this.racine.updateMatrixWorld(true);
    if (nom === 'canon') return this.arme ? this.arme.groupe.localToWorld(out.copy(this.arme.canon)) : this.mains[0].localToWorld(out.set(0, 0, 0.1));
    if (nom === 'mainD') return this.mains[0].getWorldPosition(out);
    if (nom === 'mainG') return this.mains[1].getWorldPosition(out);
    if (nom === 'tete') return this.tete.localToWorld(out.set(0, 0.32, 0));
    if (nom === 'dos') return this.buste.localToWorld(out.set(0, 0.2, -0.24));
    return this.buste.localToWorld(out.set(0, 0.2, 0));
  }
  detruire() {
    rendre(this.cle); this.bagage?.geometry.dispose(); this.os.dispose(); this.matiere.dispose(); this.peau.dispose(); this.racine.removeFromParent();
  }
}
const _p2 = new T.Matrix4(), _n2 = new T.Matrix4();
const plaques = new Map();
const plaqueCassee = c => { let g = plaques.get(c); if (!g) plaques.set(c, g = piece(pave(0.13, 0.11, 0.03, 0.4), c, null, { brillant: 0.7 })); return g; };
// les objets portés qui ne bougent pas deviennent une seule forme : un dessin, une ombre
function souder(groupes, matiere) {
  const l = [];
  let n = 0;
  for (const g of groupes) { g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && o.visible && o.geometry.attributes.matiere) { l.push(o); n += (o.geometry.index || o.geometry.attributes.position).count; } }); }
  const out = new T.BufferGeometry(), v = V(), nm = new T.Matrix3();
  for (const [nom, k] of [['position', 3], ['normal', 3], ['color', 3], ['matiere', 2]]) {
    const a = new Float32Array(n * k);
    let i = 0;
    for (const o of l) {
      const b = o.geometry.attributes[nom], idx = o.geometry.index, c = (idx || b).count, m = o.matrixWorld, inv = m.determinant() < 0;
      nm.getNormalMatrix(m);
      for (let j = 0; j < c; j++) {
        const jj = inv ? j - (j % 3) + [0, 2, 1][j % 3] : j, q = idx ? idx.getX(jj) : jj;
        if (k === 2) { a[i++] = b.getX(q); a[i++] = b.getY(q); continue; }
        v.fromBufferAttribute(b, q);
        if (nom === 'position') v.applyMatrix4(m); else if (nom === 'normal') v.applyMatrix3(nm).normalize();
        a[i++] = v.x; a[i++] = v.y; a[i++] = v.z;
      }
    }
    out.setAttribute(nom, new T.BufferAttribute(a, k));
  }
  return maille(out, matiere);
}

export { Chien };
export const creerPerso = (v, options) => (v.dog ? new Chien(v, options) : new Perso(v, options));
