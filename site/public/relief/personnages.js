// PERSONNAGES : Jerry (bleu), Barry (rouge). Commandos en cagoule, gros yeux, membres souples, grands gants.
// Un personnage regarde vers +z. Sa main droite est donc du côté -x. Aucune règle du jeu ici.
import { T, C, M, matiereJouet, piece, fondre, maille, ou, boite, boule, capsule, rouleau, anneau, tour, tuyau, Membres, borne, mele, doux } from './style.js';
import { creerArme, creerPorte } from './armes.js';
import { ANIMS, REPOS, DUREES, melanger } from './animations.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const cache = new Map(), geo = (cle, f) => { let g = cache.get(cle); if (!g) cache.set(cle, g = f()); return g; };

// ---------- modèles ----------
function geoTete(t) {
  const c = C[t], J = t === 'J', large = J ? [1.02, 0.98, 0.96] : [1.13, 0.94, 0.98];
  const l = [
    piece(boule(0.3, 22), c.base, ou(0, 0, 0, 0, 0, 0, large), { haut: c.clair, brillant: 0.22 }),
    // ouverture de la cagoule : la peau, et un bourrelet autour
    piece(boule(0.262, 20), C.peau, ou(0, -0.005, 0.085, 0, 0, 0, J ? [0.96, 0.8, 0.9] : [1.1, 0.76, 0.9]), { brillant: 0.15 }),
    piece(anneau(0.2, 0.026, 26), c.ombre, ou(0, -0.006, 0.192, 0.02, 0, 0, J ? [1.06, 0.88, 1.4] : [1.23, 0.84, 1.4]), { brillant: 0.1 }),
    // blanc des yeux, énormes et collés l'un à l'autre
    ...[-1, 1].map(k => piece(boule(0.108, 16), C.oeil, ou(k * (J ? 0.092 : 0.1), 0.045, 0.235, 0, 0, 0, J ? [0.92, 1.16, 0.8] : [1, 0.98, 0.8]), { brillant: 0.9 })),
    // nez
    piece(boule(0.04, 10), J ? '#ffb98a' : '#ff9c78', ou(0, -0.045, 0.335, 0, 0, 0, J ? [1, 0.9, 1] : [1.35, 1, 1]), { brillant: 0.4 })
  ];
  if (J) { // nœud de bandana derrière, deux pans relevés
    l.push(piece(boule(0.06, 10), c.fonce, ou(0, 0.06, -0.3)), piece(rouleau(0.302, 0.302, 0.075, 26, true), c.fonce, ou(0, 0.11, 0, -0.12, 0, 0, [1.0, 1, 0.95])));
  } else {   // crête de tissu et mâchoire en avant
    for (let i = 0; i < 4; i++) l.push(piece(boule(0.07 - i * 0.007, 10), i % 2 ? c.clair : C.jaune, ou(0, 0.285 - i * i * 0.022, 0.07 - i * 0.105, 0, 0, 0, [0.7, 1.35, 1])));
    l.push(piece(capsule(0.055, 0.16), c.base, ou(0, -0.17, 0.18, 0, 0, Math.PI / 2, [1, 1, 1]), { brillant: 0.2 }));
  }
  return fondre(l);
}
const geoPupilles = t => fondre([-1, 1].flatMap(k => [
  piece(boule(0.05, 12), C.encre, ou(k * (t === 'J' ? 0.072 : 0.078), 0.045, 0.302, 0, 0, 0, [0.85, 1.1, 0.5]), { brillant: 1 }),
  piece(boule(0.015, 8), '#ffffff', ou(k * (t === 'J' ? 0.072 : 0.078) - 0.014, 0.068, 0.325), { lueur: 0.8 })
]));
// paupières : deux calottes, tournées ensemble autour du centre de l'œil
const geoPaupieres = t => fondre([-1, 1].map(k => piece(new T.SphereGeometry(0.124, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), C[t].ombre, ou(k * (t === 'J' ? 0.092 : 0.1), 0, 0, 0, 0, 0, t === 'J' ? [0.94, 1.16, 0.84] : [1.02, 0.99, 0.84]), { brillant: 0.15 })));
const geoSourcil = t => piece(capsule(t === 'J' ? 0.021 : 0.032, 0.1), C[t].fonce, ou(0, 0, 0, 0, 0, Math.PI / 2));
const geoBouche = t => fondre([
  piece(boule(0.07, 14), '#5a1524', ou(0, 0, 0, 0, 0, 0, [1.25, 1, 0.45]), { brillant: 0.1 }),
  piece(boule(0.045, 10), '#ff6f7d', ou(0, -0.035, 0.012, 0, 0, 0, [1.1, 0.6, 0.55])),
  t === 'J' ? piece(boite(0.075, 0.03, 0.02, 0.008), '#ffffff', ou(0, 0.05, 0.026), { brillant: 0.7 })
    : [-1, 1].map(k => piece(boite(0.032, 0.045, 0.02, 0.008), '#ffffff', ou(k * 0.045, -0.045, 0.03), { brillant: 0.7 }))
]);
function geoTorse(t, dope) {
  const c = C[t], J = t === 'J', k = dope ? 1.45 : 1;
  const profil = J ? [[0, 0], [0.11, 0.005], [0.172, 0.06], [0.18, 0.13], [0.158, 0.23], [0.135, 0.31], [0.09, 0.36], [0, 0.375]] : [[0, 0], [0.12, 0.005], [0.17, 0.06], [0.195, 0.15], [0.21, 0.25], [0.185, 0.33], [0.1, 0.375], [0, 0.385]];
  const g = dope ? [[0, 0], [0.11, 0.005], [0.15, 0.06], [0.16, 0.13], [0.24, 0.27], [0.25, 0.34], [0.12, 0.42], [0, 0.43]] : profil;
  return fondre([
    piece(tour(g, 20), c.ombre, ou(0, 0, 0, 0, 0, 0, [1.05, 1, 0.88]), { haut: c.base, brillant: 0.18 }),
    piece(anneau(J ? 0.172 : 0.182, 0.026, 22), C.cuir, ou(0, 0.085, 0, Math.PI / 2, 0, 0, [1.05 * (dope ? 0.92 : 1), 0.9, 1.3]), { brillant: 0.3 }),
    piece(boite(0.075, 0.06, 0.03, 0.012), C.jaune, ou(0, 0.085, (J ? 0.172 : 0.18) * 0.93 * (dope ? 0.92 : 1)), { brillant: 0.9 }),
    dope ? [-1, 1].map(s => piece(boule(0.1, 12), c.base, ou(s * 0.1, 0.29, 0.13, 0, 0, 0, [1.05, 0.85, 0.6]), { brillant: 0.3 })) : null
  ].flat(), k);
}
const geoGant = t => fondre([
  piece(boule(0.085, 12), C.gant, ou(0, 0, 0, 0, 0, 0, [0.95, 0.95, 1.08]), { brillant: 0.35 }),
  ...[-1, 0, 1].map(i => piece(capsule(0.03, 0.04), C.gant, ou(i * 0.043, 0.012, 0.075, 1.35, 0, 0), { brillant: 0.35 })),
  piece(capsule(0.03, 0.035), C.gant, ou(0.075, 0.025, 0.015, 0.7, 0, -0.9), { brillant: 0.35 }),
  piece(anneau(0.056, 0.024, 14), C[t].fonce, ou(0, 0, -0.07))
]);
const geoBotte = (t, rapide) => fondre([
  piece(boule(0.095, 12), rapide ? C.orange : '#6b4a35', ou(0, 0.045, 0.045, 0, 0, 0, [0.92, 0.75, 1.4]), { brillant: 0.45 }),
  piece(rouleau(0.068, 0.075, 0.1, 14), rapide ? C.jaune : '#80593f', ou(0, 0.105, -0.015), { brillant: 0.3 }),
  piece(boite(0.17, 0.035, 0.27, 0.015), rapide ? '#ffffff' : '#3b2a24', ou(0, 0.012, 0.045)),
  rapide ? [-1, 1].map(s => piece(cone3(), '#ffffff', ou(s * 0.085, 0.1, -0.05, -0.9, 0, s * -0.5), { brillant: 0.5 })) : null
]);
const cone3 = () => new T.ConeGeometry(0.04, 0.13, 6);
const geoPan = t => piece(new T.PlaneGeometry(0.09, 0.26, 1, 4).translate(0, -0.13, 0), C[t].fonce);

// ---------- personnage ----------
const EPAULE = { J: [0.165, 0.3], B: [0.2, 0.31] }, HANCHE = 0.075, TAILLE = 0.27;
const _a = V(), _b = V(), _c = V(), _d = V(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler();

export class Perso {
  constructor(v) {
    this.racine = new T.Group();
    this.matiere = matiereJouet();          // la sienne : elle clignote quand il est touché
    this.t0 = Math.random() * 10;
    this.allure = 'repos'; this.phase = 0; this.vitesse = 1; this.anims = ANIMS;
    this.act = null; this.pose = { ...REPOS };
    this.cap = v.t === 'B' ? -0.95 : 0.95;  // cap au repos : de trois quarts, l'arme bien visible
    this.angle = this.cap;
    this.habiller(v);
  }
  // reconstruit seulement ce qui a changé
  habiller(v) {
    const sig = JSON.stringify([v.w, v.dope > 0, v.armor, v.inv, v.look || 0, v.implants || 0]);
    this.v = v;
    if (sig === this.sig) return;
    this.sig = sig;
    const t = v.t, dope = v.dope > 0, mat = this.matiere, X = (g, o = true) => maille(g, mat, o);
    this.racine.clear();
    this.dope = dope;
    this.taille = dope ? 1.12 : 1;
    this.membres?.maille.geometry.dispose();
    const c = C[t];
    this.membres = new Membres([ // bras droit, bras gauche, jambe droite, jambe gauche
      ...[0, 1].map(() => ({ couleur: c.base, couleur2: c.ombre, manche: 0.8, r1: dope ? 0.085 : 0.05, r2: dope ? 0.1 : 0.043 })),
      ...[0, 1].map(() => ({ couleur: c.fonce, r1: dope ? 0.08 : 0.06, r2: 0.05 }))
    ], { matiere: mat });
    this.corps = new T.Group();
    this.torse = X(geo('torse' + t + dope, () => geoTorse(t, dope)));
    this.tete = new T.Group();
    this.crane = X(geo('tete' + t, () => geoTete(t)));
    this.pupilles = X(geo('pup' + t, () => geoPupilles(t)), false);
    this.paupieres = X(geo('pau' + t, () => geoPaupieres(t)), false);
    this.paupieres.position.set(0, 0.045, 0.235);
    this.sourcils = [-1, 1].map(k => { const m = X(geo('sou' + t, () => geoSourcil(t)), false); m.position.set(k * 0.095, 0.185, 0.27); return m; });
    this.bouche = X(geo('bou' + t, () => geoBouche(t)), false);
    this.bouche.position.set(0, -0.125, t === 'J' ? 0.285 : 0.3);
    this.tete.add(this.crane, this.pupilles, this.paupieres, ...this.sourcils, this.bouche);
    this.pans = t === 'J' ? [-1, 1].map(k => { const m = maille(geo('pan' + t, () => geoPan(t)), M.double); m.position.set(k * 0.03, 0.06, -0.33); this.tete.add(m); return m; }) : [];
    this.mains = [0, 1].map(i => { const m = X(geo('gant' + t, () => geoGant(t))); if (!i) m.scale.x = -1; m.scale.multiplyScalar(dope ? 1.5 : 1.12); return m; }); // 0 = droite
    const rapide = v.inv?.includes('Chaussures rapides');
    this.pieds = [0, 1].map(() => X(geo('botte' + t + !!rapide, () => geoBotte(t, rapide))));
    this.arme = dope ? null : creerArme(v.w, mat);
    this.porteArme = new T.Group();
    if (this.arme) this.porteArme.add(this.arme.groupe);
    this.corps.add(this.torse, this.tete, this.porteArme);
    // tout ce qu'il transporte se voit : sac, ceinture, armure…
    this.accessoires = creerPorte(v, mat, dope);
    for (const o of this.accessoires) (o.lieu === 'tete' ? this.tete : this.corps).add(o.groupe);
    this.racine.add(this.corps, this.membres.maille, ...this.mains, ...this.pieds);
  }
  // act : voir ANIMS. cible : angle (radians) à regarder, ou null
  jouer(act, { delai = 0, duree = DUREES[act] || 600, angle = null, ...plus } = {}) {
    if (!ANIMS[act]) return;
    this.act = { act, t: -delai, duree, angle, ...plus };
  }
  get mort() { return this.act?.fige; }
  relever() { this.act = null; }
  // ms = temps écoulé
  maj(ms) {
    const dt = ms / 1000;
    this.t0 += dt;
    let cible = { ...REPOS };
    ANIMS[this.allure in ANIMS ? this.allure : 'repos'](cible, this.phase += dt * this.vitesse, this);
    let vite = 14;
    const a = this.act;
    if (a) {
      a.t += ms;
      const u = a.t / a.duree;
      if (u >= 0) {
        if (a.angle !== null && !a.tourne) { this.capVoulu = a.angle; a.tourne = true; }
        ANIMS[a.act](cible, borne(u), this, a);
        vite = 38;
        if (u >= 1) { if (['mort', 'souffle', 'brule'].includes(a.act)) a.fige = true; else { this.act = null; this.capVoulu = null; } }
      }
    }
    melanger(this.pose, cible, 1 - Math.exp(-vite * dt));
    this.appliquer();
    this.arme?.maj?.(this, dt);
    for (const o of this.accessoires) o.maj?.(this, dt);
  }
  appliquer() {
    const p = this.pose, r = this.racine, s = this.taille * 1.06, t = this.v.t;
    r.rotation.y = this.angle;
    const e = 1 + p.ec, l = 1 - p.ec * 0.55;
    this.corps.position.set(p.bx, TAILLE + p.by, p.bz);
    this.corps.rotation.set(p.rx, p.ry, p.rz);
    this.torse.scale.set(l, e, l);
    this.torse.rotation.set(p.tx, 0, p.tz);
    const cou = 0.36 * e + (this.dope ? 0.05 : 0);
    _e.set(p.tx, 0, p.tz);
    this.tete.position.set(0, cou, 0).applyEuler(_e).add(_a.set(0, 0.235, 0.015));
    this.tete.rotation.set(p.hx, p.hy, p.hz);
    const k = 1 + p.ec * 0.6;
    this.tete.scale.set(2 - k, k, 2 - k);
    // visage
    this.pupilles.position.set(p.yx * 0.035, p.yy * 0.03, 0);
    this.pupilles.scale.set(1, borne(1 - p.pa * 0.5, 0.3, 1) , 1);
    this.paupieres.rotation.x = mele(-1.05, 1.3, borne(p.pa));
    this.sourcils.forEach((m, i) => { m.rotation.z = (i ? 1 : -1) * p.so; m.position.y = 0.185 + p.sy * 0.05; });
    this.bouche.scale.set(0.75 + p.bl * 0.6, 0.12 + p.bo * 1.1, 0.8);
    this.pans.forEach((m, i) => { m.rotation.set(1.15 + Math.sin(this.t0 * 5 + i * 1.7) * 0.18 - p.vent * 0.9, (i ? 1 : -1) * 0.35, 0); });
    // arme : c'est elle qui place les mains
    this.porteArme.position.set(p.ax, p.ay, p.az);
    this.porteArme.rotation.set(p.arx, p.ary, p.arz);
    this.porteArme.visible = p.am > 0.02;
    this.porteArme.scale.setScalar(Math.max(0.02, p.am));
    this.corps.updateMatrix(); this.porteArme.updateMatrix();
    const [ex, ey] = EPAULE[t], monde = q => q.applyMatrix4(this.corps.matrix);
    for (let i = 0; i < 2; i++) {
      const c = i ? 1 : -1, nom = i ? 'mg' : 'md';
      // épaule
      _a.set(c * ex * (this.dope ? 1.3 : 1), ey * e + (this.dope ? 0.05 : 0), 0).applyEuler(_e); monde(_a);
      // main : sur l'arme, ou libre
      _b.set(p[nom + 'x'], p[nom + 'y'], p[nom + 'z']);
      const prise = this.arme && (i ? this.arme.appui : _d.set(0, 0, 0)), colle = i ? p.cg : p.cd;
      if (prise && colle > 0) { _c.copy(prise).applyMatrix4(this.porteArme.matrix); _b.lerp(_c, colle); }
      monde(_b);
      const d = _a.distanceTo(_b), mou = Math.sqrt(Math.max(0, 0.34 * 0.34 - d * d)) * 0.75;
      _c.copy(_a).add(_b).multiplyScalar(0.5);
      _c.x += c * (0.05 + mou * 0.75); _c.y -= 0.03 + mou * 0.8;
      this.membres.poser(i, _a, _b, _c);
      const m = this.mains[i];
      m.position.copy(_b);
      if (prise && colle > 0.5) { _q.setFromRotationMatrix(this.porteArme.matrix); m.quaternion.setFromRotationMatrix(this.corps.matrix).multiply(_q); if (i) m.rotateZ(-1.2); else m.rotateZ(0.5); }
      else { m.quaternion.setFromRotationMatrix(this.corps.matrix).multiply(_q.setFromEuler(_e.set(p[nom + 'r'], 0, c * 0.3))); _e.set(p.tx, 0, p.tz); }
    }
    for (let i = 0; i < 2; i++) {
      const c = i ? 1 : -1, nom = i ? 'pg' : 'pd';
      _a.set(c * HANCHE, 0.02, 0); monde(_a);
      const f = this.pieds[i];
      f.position.set(c * 0.1 + p[nom + 'x'], p[nom + 'y'], p[nom + 'z']);
      f.rotation.set(p[nom + 'r'], c * 0.22, 0);
      _b.set(0, 0.13, -0.015).applyEuler(f.rotation).add(f.position);
      _c.copy(_a).add(_b).multiplyScalar(0.5); _c.z += 0.05; _c.x += c * 0.02;
      this.membres.poser(2 + i, _a, _b, _c);
    }
    r.scale.setScalar(s);
    this.matiere.userData.uTeinte.value.w = p.eclat * 0.75;
  }
  // position dans le monde d'un point utile : 'canon', 'tete', 'mainD', 'mainG', 'dos', 'coeur'
  ancre(nom, out = V()) {
    this.racine.updateMatrixWorld(true);
    if (nom === 'canon' && this.arme) return this.arme.groupe.localToWorld(out.copy(this.arme.canon));
    if (nom === 'mainD') return this.mains[0].getWorldPosition(out);
    if (nom === 'mainG') return this.mains[1].getWorldPosition(out);
    if (nom === 'tete') return this.tete.localToWorld(out.set(0, 0.32, 0));
    if (nom === 'dos') return this.corps.localToWorld(out.set(0, 0.2, -0.24));
    return this.corps.localToWorld(out.set(0, 0.2, 0));
  }
  detruire() { this.membres?.maille.geometry.dispose(); this.matiere.dispose(); this.racine.removeFromParent(); }
}

// ---------- chien ---------- (version de départ, voir docs/GRAPHISMES.md)
export class Chien {
  constructor(v) {
    this.racine = new T.Group(); this.matiere = matiereJouet(); this.allure = 'repos'; this.phase = Math.random() * 5; this.vitesse = 1; this.act = null; this.cap = v.t === 'B' ? -0.95 : 0.95; this.angle = this.cap; this.accessoires = [];
    const c = C[v.t], X = g => maille(g, this.matiere);
    this.corps = X(fondre([
      piece(capsule(0.13, 0.24), c.base, ou(0, 0.3, 0, Math.PI / 2, 0, 0), { haut: c.clair }),
      piece(boule(0.17, 14), c.base, ou(0, 0.48, 0.24)), piece(boule(0.1, 12), C.creme, ou(0, 0.43, 0.38, 0, 0, 0, [1, 0.8, 1.1])), piece(boule(0.035), C.encre, ou(0, 0.47, 0.48), { brillant: 1 }),
      ...[-1, 1].flatMap(k => [piece(boule(0.055, 12), '#ffffff', ou(k * 0.062, 0.54, 0.35)), piece(boule(0.026), C.encre, ou(k * 0.055, 0.545, 0.395), { brillant: 1 }), piece(capsule(0.05, 0.1), c.ombre, ou(k * 0.17, 0.5, 0.2, 0, 0, k * 0.4))]),
      piece(anneau(0.13, 0.025), C.jaune, ou(0, 0.38, 0.17, 0.9, 0, 0), { brillant: 0.8 }), piece(capsule(0.03, 0.16), c.clair, ou(0, 0.44, -0.26, -0.7, 0, 0))
    ]));
    this.pattes = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const m = X(fondre([piece(capsule(0.045, 0.14), c.ombre, ou(0, -0.1, 0)), piece(boule(0.06, 10), C.creme, ou(0, -0.2, 0.02, 0, 0, 0, [1, 0.7, 1.2]))])); m.position.set(x * 0.09, 0.24, z * 0.14); return m; });
    this.racine.add(this.corps, ...this.pattes);
    this.v = v;
  }
  habiller(v) { this.v = v; }
  jouer(act, o = {}) { this.act = { act, t: -(o.delai || 0), duree: o.duree || DUREES[act] || 600, angle: o.angle ?? null }; }
  relever() { this.act = null; }
  maj(ms) {
    const dt = ms / 1000, marche = this.allure !== 'repos';
    this.phase += dt * this.vitesse;
    const w = this.phase * 14, a = this.act;
    let saut = 0, chute = 0, e = 0;
    if (a) { a.t += ms; const u = borne(a.t / a.duree); if (a.t >= 0) { if (a.angle !== null && !a.tourne) { this.capVoulu = a.angle; a.tourne = true; } if (['mort', 'souffle', 'brule'].includes(a.act)) chute = doux(u * 2); else if (['tir', 'couteau'].includes(a.act)) saut = Math.sin(Math.PI * u); e = a.act === 'touche' ? 1 - u : 0; } if (a.t >= a.duree && !chute) { this.act = null; this.capVoulu = null; } }
    this.pattes.forEach((m, i) => { m.rotation.x = marche ? Math.sin(w + (i % 3 ? Math.PI : 0)) * 0.8 : 0; });
    this.corps.position.y = marche ? Math.abs(Math.sin(w)) * 0.05 : Math.sin(this.phase * 3) * 0.008;
    this.racine.rotation.set(0, this.angle, chute * 1.5);
    this.corps.position.z = saut * 0.35; this.corps.rotation.x = -saut * 0.35;
    this.matiere.userData.uTeinte.value.w = e * 0.7;
  }
  ancre(nom, out = V()) { return this.racine.localToWorld(out.set(0, nom === 'tete' ? 0.75 : 0.4, nom === 'canon' ? 0.4 : 0)); }
  detruire() { this.matiere.dispose(); this.racine.removeFromParent(); }
}
export const creerPerso = v => (v.dog ? new Chien(v) : new Perso(v));
