// OBJETS SUR LE PLATEAU : ramassables, posés, armés, dégoupillés, plus la bombe, les drapeaux et l'armure du milieu.
import { T, C, M, piece as P, fondre, maille, ou, boite, boule, capsule, rouleau, borne, cloche, doux, calme } from '../style.js';
import { V, Q, TAU, K, geo, plat, rond, fil, pave, disque } from './outils.js';
import { OBJETS, ALIAS, mettre, brille, satin, mat, lueur } from './objets.js';
import { ARMES, flamme } from './modeles.js';

export const existe = k => k in OBJETS || k in ARMES || k in SPECIAUX || k in ALIAS;
const repos = d => [d.fixe(), Object.entries(d.mobiles || {}).filter(([k]) => k !== 'veilleuse').map(([, [f, p]]) => mettre(f(), ou(...p)))]; // une arme et toutes ses pièces, à leur place

// ---------- petits mouvements ----------
// un objet à ramasser fait un petit bond de temps en temps : on le remarque sans qu'il s'agite
function sautille(g, m, haut = 0.1) {
  let t = Math.random() * 3.4;
  g.userData.maj = dt => {
    t = (t + dt) % 3.4;
    const u = calme.matches ? 1 : borne(t / 0.62), h = cloche(borne((u - 0.16) / 0.62)), e = u < 0.16 ? -u / 0.16 * 0.22 : u < 0.78 ? h * 0.12 : -cloche((u - 0.78) / 0.22) * 0.16;
    m.position.y = h * haut; m.scale.set(1 - e * 0.5, 1 + e, 1 - e * 0.5); m.rotation.y = (m.userData.ry || 0) + h * 0.35;
  };
}
// bouffées de fumée ou d'étincelles : un seul dessin, sans transparence
const _m = new T.Matrix4(), _q = new T.Quaternion(), _p = V(), _s = V();
export function volutes(n, { r = 0.06, h = 0.4, v = 0.8, couleur = C.fumee, eclat = 0, derive = 0.08 } = {}) {
  const i = new T.InstancedMesh(geo('volute' + couleur + eclat, () => [P(new T.SphereGeometry(1, 8, 6), couleur, null, { brillant: 0, lueur: eclat })]), M.jouet, n);
  i.castShadow = false; i.frustumCulled = false; let t = Math.random() * 5;
  i.userData.maj = (dt, force = 1) => { t += dt; for (let k = 0; k < n; k++) { const u = (t * v + k / n) % 1, a = k * 2.4 + Math.floor(t * v + k / n); i.setMatrixAt(k, _m.compose(_p.set(Math.sin(a + u * 2) * derive * u, u * h, Math.cos(a) * derive * u), _q, _s.setScalar(Math.max(0.001, r * force * Math.sin(Math.PI * Math.sqrt(u)))))); } i.instanceMatrix.needsUpdate = true; };
  i.userData.maj(0);
  return i;
}
// un voyant : deux formes superposées, on montre l'une ou l'autre
function voyant(cle, forme, allume, eteint, matiere) {
  const g = new T.Group(), a = maille(geo('on' + cle, () => [P(forme(), allume, null, { lueur: 1, brillant: 0.4 })]), matiere, false), b = maille(geo('off' + cle, () => [P(forme(), eteint, null, brille)]), matiere, false);
  g.add(a, b); g.userData.on = x => { a.visible = !!x; b.visible = !x; }; g.userData.on(true);
  return g;
}

// ---------- armes au sol ---------- couchées de profil, le canon vers la droite, un peu relevées vers le joueur
const COUCHE = ou(0, 0, 0, 0, 0.32).multiply(ou(0, 0, 0, 0.42)).multiply(ou(0, 0, 0, 0, Q)).multiply(ou(0, 0, 0, 0, 0, -Q));
function armeCouchee(k) {
  const d = ARMES[k];
  let l = repos(d);
  if (k === 'Double') l = [mettre(l, ou(0, 0, -0.06, 0.42, 0, 0)), mettre(repos(d), ou(0.1, 0.02, 0.36, Math.PI - 0.42, 0, 0, [1, 1, 1]))]; // croisés
  if (k === 'Bouclier') l = [mettre(ARMES.Pistolet.fixe(), ou(-0.1, -0.2, 0.34)), mettre(ARMES.Pistolet.mobiles.culasse[0](), ou(-0.1, -0.2, 0.34)), mettre(d.mobiles.bouclier[0](), ou(0, 0.12, -0.05, 0, -Q, 0))];
  const g = fondre(l); g.computeBoundingBox();
  const b = g.boundingBox, c = b.getCenter(V()), s = Math.min(1, 0.74 / Math.max(b.max.z - b.min.z, b.max.y - b.min.y));
  g.applyMatrix4(COUCHE.clone().multiply(ou(0, 0, 0, 0, 0, 0, s)).multiply(ou(-c.x, -c.y, -c.z)));
  g.computeBoundingBox(); return [g.translate(0, 0.005 - g.boundingBox.min.y, 0)];
}

// ---------- drapeaux ---------- le tissu ondule : on déplace les points d'une copie de la forme
const rondelle = (x, y, z, k, rx, ry, c, n = 14) => P(disque(1, n), c, ou(x, y, z, 0, k > 0 ? 0 : Math.PI, 0, [rx, ry, 1]), satin); // k = 1 devant, -1 derrière
const trait = (x, y, z, l, h, r, c) => P(pave(l, h, 0.006), c, ou(x, y, z, 0, 0, r), mat);
const ECUSSON = { // les yeux de la bande : le bandana de Jerry, les gros sourcils et la crête de Barry
  J: (k, z) => [...[-1, 1].flatMap(s => [rondelle(0.21 + s * 0.047, 0, z, k, 0.05, 0.075, '#ffffff'), rondelle(0.21 + s * 0.034, -0.012, z + k * 0.004, k, 0.022, 0.032, C.encre, 10)]), trait(0.21, 0.098, z, 0.22, 0.034, 0, C.J.fonce), ...[-1, 1].map(s => trait(0.35, 0.1 + s * 0.02, z, 0.085, 0.026, s * 0.45, C.J.fonce))],
  B: (k, z) => [...[-1, 1].flatMap(s => [rondelle(0.21 + s * 0.056, -0.02, z, k, 0.06, 0.056, '#ffffff'), rondelle(0.21 + s * 0.038, -0.026, z + k * 0.004, k, 0.024, 0.028, C.encre, 10), trait(0.21 + s * 0.058, 0.045, z + k * 0.004, 0.11, 0.034, s * 0.35, C.B.fonce)]), ...[-1, 0, 1].map(s => rondelle(0.21 + s * 0.046, 0.108 - Math.abs(s) * 0.014, z, k, 0.024, 0.042, C.jaune, 10))]
};
export function tissu(t, matiere = M.jouet) { // hampe à x = 0, le tissu part vers +x
  const c = C[t], pan = cote => { const g = new T.PlaneGeometry(0.44, 0.31, 12, 3).translate(0.22, 0, 0); if (cote < 0) g.rotateY(Math.PI).translate(0.44, 0, 0); return P(g, c.base, ou(0, 0, cote * 0.006), { haut: c.clair, brillant: 0.12 }); };
  const g = geo('tissu' + t, () => [pan(1), pan(-1), ECUSSON[t](1, 0.01), ECUSSON[t](-1, -0.01)]).clone(), m = maille(g, matiere), a = g.attributes.position, z0 = a.array.slice();
  let h = Math.random() * 5; m.frustumCulled = false;
  m.userData.maj = (dt, vent = 0) => { h += dt * (1 + vent); const q = a.array; for (let i = 0; i < q.length; i += 3) { const x = z0[i], y = z0[i + 1], w = x / 0.44; q[i] = x * (0.96 - 0.03 * Math.sin(h * 6)); q[i + 1] = y - w * w * (0.07 - 0.05 * vent) + Math.sin(h * 5 - w * 4) * 0.012 * w; q[i + 2] = z0[i + 2] + Math.sin(h * 6.5 - w * 6.2 + y * 2) * 0.05 * w; } a.needsUpdate = true; };
  m.userData.maj(0);
  return m;
}
const hampe = (h, r = 0.02) => [P(rouleau(r, r * 1.15, h, 8), C.boisClair, ou(0, h / 2, 0), satin), P(boule(r * 2.2, 8), C.jaune, ou(0, h + r, 0), brille)];
function drapeau(t, matiere) {
  const g = new T.Group(), f = tissu(t, matiere), c = C[t];
  g.add(maille(geo('mat' + t, () => [hampe(0.86), P(rond([[0, 0], [0.17, 0], [0.18, 0.012], [0.16, 0.04], [0.07, 0.065], [0.04, 0.1], [0, 0.1]], 18), c.fonce, null, satin), P(rond([[0.165, 0.028], [0.172, 0.034], [0.15, 0.052], [0.14, 0.045]], 18), c.clair, null, satin)]), matiere));
  f.position.set(0.012, 0.68, 0); g.add(f); g.rotation.y = -0.15; g.userData.maj = dt => f.userData.maj(dt);
  return g;
}

// ---------- barbelés posés ---------- deux chevalets de bois et de gros rouleaux de fil, d'un bord à l'autre de la case
function barbeles() {
  const f = 1 / ECH.piege, helice = (z, y, r, n, d) => Array.from({ length: n * 10 + 1 }, (_, i) => { const a = i / 10 * TAU + d; return [(-0.43 + 0.86 * i / (n * 10)) * f, (y + Math.sin(a) * r) * f, (z + Math.cos(a) * r) * f]; }), l = [];
  for (const [z, d, n] of [[-0.17, 0, 5], [0.17, 1.9, 5]]) {
    const h = helice(z, 0.2, 0.175, n, d);
    l.push(P(fil(h, 0.017 * f, n * 10, 3), '#8b9bb0', null, brille));
    for (let i = 3; i < h.length - 2; i += 4) l.push(P(new T.OctahedronGeometry(1), '#f4f8fb', ou(...h[i], i, i * 0.7, 0, [0.014 * f, 0.062 * f, 0.014 * f]), brille), P(new T.OctahedronGeometry(1), '#f4f8fb', ou(...h[i], i + 1.4, i * 0.7, 0.9, [0.014 * f, 0.055 * f, 0.014 * f]), brille));
  }
  for (const x of [-0.41, 0.41]) for (const s of [-1, 1]) l.push(P(new T.CylinderGeometry(0.032 * f, 0.036 * f, 0.62 * f, 6), s > 0 ? C.bois : C.boisClair, ou((x + s * 0.02) * f, 0.24 * f, 0, s * 0.72), mat));
  l.push(P(rouleau(0.024 * f, 0.024 * f, 0.88 * f, 6), C.bois, ou(0, 0.275 * f, 0, 0, 0, Q), mat), P(boite(0.3 * f, 0.13 * f, 0.02 * f, 0.01 * f, 1), C.jaune, ou(0, 0.24 * f, 0.03 * f, 0.1), satin), P(plat([[-0.05, -0.036], [0.05, -0.036], [0, 0.05]].map(q => q.map(v => v * f)), 0.016 * f, { rond: 0.002, coin: 0.004, n: 1 }), C.encre, ou(0, 0.236 * f, 0.044 * f, 0.1), mat));
  return l;
}
const ECH = { piege: 2.2 };

// ---------- états particuliers ---------- (g, matiere) => remplit g et peut poser g.userData.maj
const SPECIAUX = {
  'Drapeau J': (g, m) => { const d = drapeau('J', m); g.add(d); g.userData.maj = d.userData.maj; },
  'Drapeau B': (g, m) => { const d = drapeau('B', m); g.add(d); g.userData.maj = d.userData.maj; },
  'Armure du milieu': (g, m, etat) => {
    g.add(maille(geo('socle', () => [P(rond([[0, 0], [0.27, 0], [0.28, 0.015], [0.27, 0.05], [0.2, 0.07], [0, 0.07]], 24), C.pierre, null, satin), P(rond([[0.271, 0.048], [0.262, 0.056], [0.215, 0.069], [0.208, 0.066]], 24), C.jaune, null, { lueur: 0.25, brillant: 0.6 }), P(rouleau(0.022, 0.03, 0.1, 8), C.boisFonce, ou(0, 0.11, 0), mat)]), m));
    const a = maille(geo('armureMilieu', () => [mettre(OBJETS.Lourde(), ou(0, 0.13, 0))]), m), e = volutes(3, { r: 0.028, h: 0.34, v: 0.5, couleur: '#fff3b0', eclat: 1, derive: 0.42 }); e.position.y = 0.1; let t = Math.random() * 6;
    a.visible = e.visible = etat !== 'attente'; g.add(a, e); // en attente : le socle vide
    g.userData.maj = dt => { t += dt; a.rotation.y = Math.sin(t * 0.9) * 0.55; a.position.y = calme.matches ? 0 : (Math.sin(t * 2.1) + 1) * 0.014; e.userData.maj(dt); };
  }
};
const ETATS = {
  'piege:Barbelés': (g, m) => { // ils frémissent, comme un ressort
    const x = maille(geo('barbelesPoses', barbeles), m); let t = Math.random() * 4; g.add(x);
    g.userData.maj = dt => { t = (t + dt) % 4.6; const k = t < 0.7 && !calme.matches ? Math.sin(t * 38) * (1 - t / 0.7) * 0.02 : 0; x.scale.set(1, 1 + k * 1.6, 1 + k); };
  },
  'piege:Mine': (g, m) => { // posée, pas encore active : le voyant orange est fixe
    const v = voyant('mineP', () => boule(0.05, 10).scale(1, 0.7, 1), C.orange, '#8a5320', m); g.add(maille(geo('minePosee', OBJETS.Mine), m), v); v.position.y = 0.078; let t = 0;
    g.userData.maj = dt => { t += dt; v.userData.on(t % 2.4 < 1.5); };
  },
  'arme:Mine': (g, m) => { // active : le bouton est sorti, quatre cornes, il clignote rouge deux fois par seconde et demie
    const v = voyant('mineA', () => boule(0.062, 10).scale(1, 0.85, 1), '#ff3b2a', '#7d1a16', m), h = maille(geo('minehalo', () => [P(new T.RingGeometry(0.062, 0.082, 20).rotateX(-Q), '#ff7a5a', null, { lueur: 1 })]), m, false);
    g.add(maille(geo('mineArmee', () => [OBJETS.Mine(), ...[0, 1, 2, 3].map(i => P(capsule(0.011, 0.035, 5), C.acierClair, ou(Math.cos(i * Q + 0.785) * 0.1, 0.085, Math.sin(i * Q + 0.785) * 0.1, Math.sin(i * Q + 0.785) * 0.5, 0, -Math.cos(i * Q + 0.785) * 0.5), brille))]), m), v, h); v.position.y = 0.088; h.position.y = 0.1; let t = Math.random() * 1.4;
    g.userData.maj = dt => { t = (t + dt) % 1.4; const on = t < 0.16 || (t > 0.3 && t < 0.46), k = t < 0.3 ? t / 0.3 : (t - 0.3) / 0.5; v.userData.on(on); v.scale.setScalar(on ? 1.15 : 1); h.visible = k < 1; h.scale.setScalar(1 + k * 0.7); h.position.y = 0.098 - k * 0.03; };
  },
  bombe: (g, m) => { // le réveil bat, de plus en plus vite. userData.urgence (0 à 1) peut être réglé de dehors ; sinon elle monte toute seule
    const c = new T.Group(), a = maille(geo('aiguille', () => [P(new T.BoxGeometry(0.018, 0.082, 0.008).translate(0, 0.032, 0), K.alerte, null, mat), P(rouleau(0.018, 0.018, 0.012, 10), C.encre, ou(0, 0, 0.002, Q), mat)]), m, false), v = voyant('bombe', () => boule(0.042, 10), '#ff3b2a', '#7d1a16', m), o = maille(geo('onde', () => [P(new T.RingGeometry(0.9, 1, 32).rotateX(-Q), '#ff5a3a', null, { lueur: 1 })]), m, false), f = volutes(4, { r: 0.022, h: 0.12, v: 2.6, couleur: '#fff2a8', eclat: 1, derive: 0.1 });
    c.add(maille(geo('bombePosee', () => [OBJETS.Bombe(), P(rouleau(0.009, 0.012, 0.2, 6), C.acierClair, ou(0, 0.4, -0.03), brille), P(rouleau(0.02, 0.026, 0.03, 8), C.canon, ou(0, 0.305, -0.03), satin)]), m), a, v, f);
    a.position.set(0, 0.165, 0.123); v.position.set(0, 0.52, -0.03); f.position.set(0.19, 0.31, -0.03); o.position.y = 0.012; g.add(c, o);
    let t = 0, bat = 0, u = 0;
    g.userData.maj = dt => {
      t += dt; const x = u = g.userData.urgence ?? Math.min(0.75, t / 70), pas = 1.15 - 0.85 * x; bat += dt / pas;
      const k = bat % 1, coup = Math.exp(-k * pas * 11) + 0.6 * (k > 0.24 ? Math.exp(-(k - 0.24) * pas * 11) : 0), e = calme.matches ? 0 : coup * (0.09 + 0.07 * x);
      c.scale.set(1 + e, 1 + e * 0.6, 1 + e); c.rotation.z = calme.matches ? 0 : Math.sin(t * 34) * 0.05 * x * coup;
      v.userData.on(k < 0.42); v.scale.setScalar(1 + coup * 0.4); a.rotation.z = -Math.floor(bat * 1) * 0.5236 - doux(borne(k * 6)) * 0.5236;
      const w = 0.3 + 0.16 * Math.sqrt(k); o.scale.set(w, 1, w * 0.9); o.visible = k < 0.5; f.userData.maj(dt, 0.7 + x);
    };
  }
};
// grenade dégoupillée : elle fume, tremble et clignote de plus en plus
function attente(k, g, m) {
  const c = new T.Group(), flash = k === 'Flashbang', x = maille(geo('attente' + k, () => mettre(OBJETS[k](true), ou(0, 0, 0))), m), f = volutes(5, flash ? { r: 0.045, h: 0.42, v: 1.3, couleur: '#fff7c0', eclat: 0.9, derive: 0.16 } : { r: 0.085, h: 0.62, v: 0.75, couleur: k === 'Explosive' ? '#d8d2cb' : C.fumee, derive: 0.14 }), v = voyant('att' + (flash ? 'F' : ''), () => boule(0.036, 9), flash ? '#fffbe0' : '#ff3b2a', flash ? '#a9b4c2' : '#7d1a16', m);
  c.add(x, v); f.position.y = 0.3; v.position.y = 0.315; c.rotation.z = -0.32; c.position.x = -0.04; g.add(c, f); let t = 0;
  g.userData.maj = dt => { t += dt; const vite = 1 + Math.min(2.5, t * 0.12); v.userData.on((t * vite * 1.6) % 1 < 0.45); f.userData.maj(dt); if (!calme.matches) { c.rotation.y = Math.sin(t * 29) * 0.09; c.rotation.z = -0.32 + Math.sin(t * 37) * 0.05; } };
}

// l'objet k dans un état donné, posé sur y = 0
export function creerObjet(k, matiere = M.jouet, etat = 'sol') {
  k = ALIAS[k] || k;
  const g = new T.Group(); g.name = k;
  if (SPECIAUX[k]) { SPECIAUX[k](g, matiere, etat); return g; }
  if (ARMES[k]) { const m = maille(geo('couche' + k, () => armeCouchee(k)), matiere); g.add(m); sautille(g, m, 0.06); return g; }
  if (!OBJETS[k]) k = 'Kit';
  const f = etat === 'bombe' ? ETATS.bombe : ETATS[etat + ':' + k];
  if (f) { f(g, matiere); return g; }
  if (etat === 'attente') { attente(k, g, matiere); return g; }
  const m = maille(geo('objet' + k + (etat === 'vol' ? 'vol' : ''), () => OBJETS[k](etat === 'vol')), matiere); g.add(m);
  if (etat === 'vol') { // lancé : dégoupillé, le chiffon du Molotov brûle
    if (k === 'Molotov') { const q = maille(geo('chiffon', () => flamme(0.055, 0.2)), matiere, false); q.position.y = 0.3; g.add(q); let t = 0; g.userData.maj = dt => { t += dt; q.scale.set(1, 1 + Math.sin(t * 31) * 0.2, 1); q.rotation.z = Math.sin(t * 17) * 0.25; }; }
  } else sautille(g, m);
  return g;
}
