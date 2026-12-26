// PORTRAITS ET VIGNETTES : les personnages, les armes et les objets en relief, partout ailleurs que sur le plateau.
// Un seul moteur de rendu pour toute l'interface ; chaque dessin est recopié dans un canevas ordinaire et gardé en mémoire.
//   portrait(v, { largeur, hauteur, cadrage: 'corps' | 'buste' | 'tete', geste, u, vivant })    vignette(nom, { taille })
// La page passe par `Reliefs` (stick.js), qui sait attendre ce module et revenir au dessin à plat. Voir docs/GRAPHISMES.md.
import { T, M, calme, borne } from './style.js';
import { creerRendu, eclairer } from './moteur.js';
import { creerPerso } from './personnages.js';
import { creerObjet, creerArme } from './armes.js';
import { ANIMS, DUREES } from './animations.js';

// ---------- le moteur de rendu partagé ----------
const scenes = new Set();
let R = null, RL = 0, RH = 0, repos = 0;
const PAS = 256, GRAND = 2560;
function moteur(l, h) {
  if (!R) { R = creerRendu({ stencil: false }); R.setPixelRatio(1); R.setClearColor(0, 0); R.domElement.addEventListener('webglcontextlost', e => e.preventDefault()); }
  if (l > RL || h > RH) { RL = Math.max(RL, Math.ceil(l / PAS) * PAS); RH = Math.max(RH, Math.ceil(h / PAS) * PAS); R.setSize(RL, RH, false); }
  clearTimeout(repos); // après une grande scène, on rend la mémoire
  if (RL * RH > 1.2e6) repos = setTimeout(() => { if (!scenes.size) { RL = RH = 512; R.setSize(RL, RH, false); } }, 4000);
  return R;
}
export const mesures = { dessins: 0, triangles: 0, rendus: 0 };
// rend une scène puis la recopie dans `c`, en l × h points. `fin` : rendu plus fin que la copie, pour des bords lisses
export function imprimer(ctx, scene, cam, l, h, fin = 1) {
  fin = Math.min(fin, GRAND / l, GRAND / h);
  const L = Math.round(l * fin), H = Math.round(h * fin), r = moteur(L, H);
  // on efface un peu plus large que l'image : sans ça, le bord recopié garde une trace de l'image d'avant
  r.setScissorTest(true); r.setScissor(0, 0, Math.min(RL, L + 4), Math.min(RH, H + 4)); r.setViewport(0, 0, L, H); r.clear();
  r.render(scene, cam);
  mesures.dessins = r.info.render.calls; mesures.triangles = r.info.render.triangles; mesures.rendus++;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(r.domElement, 0, RH - H, L, H, 0, 0, l, h);
}

// ---------- cadrage ----------
const _v = new T.Vector3(), _m = new T.Matrix4(), _z = new T.Matrix4();
// place occupée à l'image par un objet, en unités de l'image (-1 à 1)
export function place(objet, cam) {
  objet.updateMatrixWorld(true); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const vue = _z.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).clone(), r = { x0: 9, x1: -9, y0: 9, y1: -9 };
  objet.traverseVisible(o => {
    const p = o.isMesh && !o.userData.horsCadre && o.geometry.attributes.position;
    if (!p) return;
    _m.multiplyMatrices(vue, o.matrixWorld);
    for (let i = 0, pas = Math.max(1, Math.floor(p.count / 700)); i < p.count; i += pas) {
      _v.fromBufferAttribute(p, i).applyMatrix4(_m);
      if (_v.x < r.x0) r.x0 = _v.x; if (_v.x > r.x1) r.x1 = _v.x; if (_v.y < r.y0) r.y0 = _v.y; if (_v.y > r.y1) r.y1 = _v.y;
    }
  });
  return r;
}
// ne garde de l'image que le rectangle centré en (cx, cy), de demi-hauteur `dh`, à la forme du canevas
function serrer(cam, cx, cy, dh, forme) {
  cam.updateProjectionMatrix();
  const sy = 1 / dh, sx = sy / forme;
  cam.projectionMatrix.premultiply(_z.set(sx, 0, 0, -cx * sx, 0, sy, 0, -cy * sy, 0, 0, 1, 0, 0, 0, 0, 1));
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

// ---------- le petit studio de photo ----------
let studio = null;
function ouvrir() {
  if (studio) return studio;
  const scene = new T.Scene(), soleil = eclairer(scene, 1.5, 512), cam = new T.PerspectiveCamera(20, 1, 0.1, 30);
  // un grain invisible garde la matière prête : sans lui, elle serait recompilée à chaque portrait
  const grain = new T.Mesh(new T.BufferGeometry(), M.jouet); grain.frustumCulled = false; scene.add(grain);
  return (studio = { scene, soleil, cam });
}
const vise = (cam, y, r, haut) => { cam.position.set(0, y + Math.sin(haut) * r, Math.cos(haut) * r); cam.lookAt(0, y, 0); };
const pose = (p, ms) => { for (let t = 0; t < ms; t += 16) p.maj(16); };
// un personnage dans l'attitude demandée ; u = avancement du geste
function figurer(d) {
  const v = { id: 'J1', t: 'J', w: 'Pistolet', armor: 0, hp: 2, dope: 0, ...d.v, inv: d.v.inv || [] }, p = creerPerso(v);
  p.angle = d.cap ?? Math.sign(p.cap) * 0.62; // un peu plus de face que sur le plateau : on doit voir le visage p.phase = 0.4; p.t0 = 1;
  if (d.geste && !DUREES[d.geste] && ANIMS[d.geste]) p.allure = d.geste;
  pose(p, 480);
  if (DUREES[d.geste] && d.u != null) { p.jouer(d.geste); const n = (p.act?.duree || 600) * borne(d.u, 0, 0.999); for (let t = 0; t < n; t += 8) p.maj(8); }
  return p;
}
// Le cadre garde la même échelle pour toute une équipe ; il ne s'élargit que si l'arme ou le geste dépasse.
const HAUT = 1.46;
function cadrerPerso(p, cam, cadrage, forme, large = 0, souple = null) {
  vise(cam, 0.7, 6, 0.2);
  const u = 1 / (6 * Math.tan(Math.PI / 18)), r = place(p.racine, cam); // u : une case, en unités de l'image
  if (p.v.dog) { const dh = Math.max(0.42 * u, (r.x1 - r.x0) / 2 / forme, (r.y1 - r.y0) / 2) * 1.06; return serrer(cam, (r.x0 + r.x1) / 2, Math.max((r.y0 + r.y1) / 2, r.y0 + dh * 0.94), dh, forme); }
  if (cadrage === 'corps') {
    let dh = Math.max(HAUT / 2 * u, (r.y1 - r.y0) / 2, (r.x1 - r.x0) / 2 / forme) * (1.05 + large), cx = (r.x0 + r.x1) / 2, y0 = r.y0;
    if (souple) { // en mouvement, le cadre suit doucement
      const k = souple.cadre ||= { dh, cx, y0 };
      k.dh += (Math.max(dh, k.dh * 0.99) - k.dh) * (dh > k.dh ? 0.5 : 0.1); dh = k.dh; cx = k.cx; y0 = k.y0;
    }
    return serrer(cam, cx, y0 + dh * 0.96, dh, forme);
  }
  const t = _v.set(0, 0, 0), tete = p.tete ? p.tete.getWorldPosition(t) : p.ancre('tete', t); if (!p.tete) tete.y -= 0.3;
  tete.project(cam);
  const x = tete.x, y = tete.y;
  if (cadrage === 'tete') return serrer(cam, x, y + 0.02 * u, 0.42 * u * Math.max(1, 1 / forme), forme);
  // buste : la tête et ce qu'il tient
  const dh = 0.52 * u * Math.max(1, 1 / forme), cx = borne((r.x0 + r.x1) / 2, x - 0.22 * u, x + 0.22 * u);
  serrer(cam, cx, y - 0.12 * u, dh, forme);
}
export const cles = v => [v.t, v.w, v.dope > 0, v.armor, v.inv, v.dog && 1, v.look, v.implants, v.rpg?.i];
const ARMES = ['Pistolet', 'Double', 'Pompe', 'Assaut', 'AWP', 'Roquettes', 'Flammes', 'Minigun', 'Bouclier', 'Nonos'];
function modele(nom) {
  const g = new T.Group();
  let o;
  if (ARMES.includes(nom)) {
    o = creerArme(nom, M.jouet).groupe;
    if (nom === 'Bouclier') o.rotation.y = -0.5;
    else { o.rotation.y = Math.PI / 2 - 0.3; g.rotation.z = nom === 'Nonos' ? 0.35 : 0.1; } // canon vers la droite
  } else { o = creerObjet(nom, M.jouet, 'vignette'); o.rotation.y = -0.45; }
  g.add(o);
  return g;
}

// photographie une demande dans un canevas neuf de l × h points
function photo(d, l, h) {
  const c = document.createElement('canvas'), { scene, cam } = ouvrir();
  c.width = l; c.height = h;
  const ctx = c.getContext('2d');
  let p = null, o;
  if (d.nom) {
    o = modele(d.nom); scene.add(o); vise(cam, 0.1, 6, 0.36);
    const r = place(o, cam), dh = Math.max((r.y1 - r.y0) / 2, (r.x1 - r.x0) / 2 * h / l) * 1.08;
    serrer(cam, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, dh, l / h);
  } else { p = figurer(d); o = p.racine; scene.add(o); cadrerPerso(p, cam, d.cadrage || 'corps', l / h); }
  imprimer(ctx, scene, cam, l, h, Math.max(l, h) < 200 ? 3 : Math.max(l, h) < 420 ? 2 : 1.25);
  scene.remove(o);
  p?.detruire();
  const petit = Math.max(l, h) / densite();
  return !d.nom && petit <= 96 ? decouper(c, (petit < 50 ? 1 : 1.5) * densite()) : c;
}
// un liseré clair autour de la silhouette, comme un pion en carton découpé
function decouper(c, e) {
  const o = document.createElement('canvas'), x = o.getContext('2d'); o.width = c.width; o.height = c.height;
  for (let i = 0; i < 20; i++) x.drawImage(c, Math.cos(i * 0.31416) * e, Math.sin(i * 0.31416) * e);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff6e2'; x.fillRect(0, 0, o.width, o.height);
  x.globalCompositeOperation = 'source-over'; x.drawImage(c, 0, 0);
  return o;
}

// ---------- images gardées en mémoire ----------
const images = new Map(), RESERVE = 9e6;
let poids = 0;
const nom = d => d.cle ??= JSON.stringify(d.nom ? d.nom : [cles(d.v), d.cadrage, d.geste, d.u, d.cap]);
function image(d, l, h, seulementPrete) {
  const k = nom(d) + l + 'x' + h;
  let c = images.get(k);
  if (c) { images.delete(k); images.set(k, c); return c; }
  if (seulementPrete) return null;
  c = photo(d, l, h);
  images.set(k, c); poids += l * h;
  for (const [q, x] of images) { if (poids < RESERVE || q === k) break; images.delete(q); poids -= x.width * x.height; }
  return c;
}

// ---------- les canevas de la page ----------
const demandes = new Map(), file = new Set(); // canevas suivis → { d, l, h } ; ceux qui attendent leur photo
let prevu = 0;
const densite = () => Math.min(3, devicePixelRatio || 1);
function montrer(c, img) {
  if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; } else c.getContext('2d').clearRect(0, 0, c.width, c.height);
  c.getContext('2d').drawImage(img, 0, 0);
  c.dataset.pret = '1';
}
function servir() {
  prevu = 0;
  const fin = performance.now() + 14;
  for (const c of file) {
    file.delete(c);
    const x = demandes.get(c);
    if (x?.l && x.h) try { montrer(c, image(x.d, x.l, x.h)); } catch (e) { console.error('Portrait en relief', e); }
    if (performance.now() > fin) break;
  }
  if (file.size) prevu = requestAnimationFrame(servir);
}
function demander(c) {
  const x = demandes.get(c), v = vivants.get(c);
  if (!x?.l || !x.h) return;
  if (v) return animer(c, v, 0.01);
  const prete = image(x.d, x.l, x.h, true);
  if (prete) { file.delete(c); return montrer(c, prete); }
  file.add(c); prevu ||= requestAnimationFrame(servir);
}
// Le canevas prend la taille que la feuille de style lui donne : le dessin y est toujours net et jamais déformé.
const taille = new ResizeObserver(l => {
  for (const e of l) {
    const c = e.target, x = demandes.get(c), k = densite(), w = Math.min(1100, Math.round(e.contentRect.width * k)), h = Math.min(1100, Math.round(e.contentRect.height * k));
    if (!x) continue;
    if (!w || !h) { if (!c.isConnected) { taille.unobserve(c); demandes.delete(c); file.delete(c); } continue; }
    if (x.l === w && x.h === h && c.dataset.pret) continue;
    x.l = w; x.h = h; x.css = e.contentRect.width; demander(c);
  }
  // tout ce qui tient dans le temps d'une image est prêt avant que l'écran ne s'affiche
  if (file.size) { cancelAnimationFrame(prevu); servir(); }
});
// d : { v } ou { nom }, et le cadrage
export function suivre(c, d) {
  const x = demandes.get(c);
  if (x) { x.d = { ...d }; return demander(c); }
  demandes.set(c, { d: (d = { ...d }), l: 0, h: 0 }); taille.observe(c);
  if (d.vivant && !calme.matches) vie(c, d);
}
export const pret = () => !file.size;

// ---------- ce qui bouge : gestes joués une fois, grands portraits vivants, scènes ----------
const vivants = new Map(); // canevas → { p, d, cadre, reste }
let tourne = 0, avant = 0;
const visibles = new IntersectionObserver(l => { for (const e of l) e.target.cache3d = !e.isIntersecting; });
function tourner(t) {
  const dt = Math.min(60, t - avant); avant = t; tourne = 0;
  for (const [c, x] of vivants) { x.dt += dt; if (x.dt > 30) { animer(c, x, x.dt); x.dt = 0; } }
  for (const x of scenes) jouerScene(x, dt);
  if (vivants.size || scenes.size) tourne = requestAnimationFrame(tourner);
}
const lancer = () => { if (!tourne) { avant = performance.now(); tourne = requestAnimationFrame(tourner); } };
const finir = (c, x) => { x.p.detruire(); vivants.delete(c); if (!x.d.vivant) visibles.unobserve(c); };
function animer(c, x, dt) {
  const q = demandes.get(c);
  if (!c.isConnected) return void ((x.perdu += dt) > 300 && finir(c, x));
  if (!q?.l || c.cache3d) return;
  const { scene, cam } = ouvrir(), p = x.p, ctx = c.getContext('2d');
  p.maj(dt);
  if (x.duree && (x.duree -= dt) <= 0) { x.duree = 0; if (!x.d.vivant) { finir(c, x); return demander(c); } }
  scene.add(p.racine);
  cadrerPerso(p, cam, x.d.cadrage || 'corps', q.l / q.h, 0, x);
  if (c.width !== q.l || c.height !== q.h) { c.width = q.l; c.height = q.h; } else ctx.clearRect(0, 0, q.l, q.h);
  imprimer(ctx, scene, cam, q.l, q.h, 1.5);
  scene.remove(p.racine);
}
function vie(c, d) {
  let x = vivants.get(c);
  if (x) return x;
  // la page vient d'être redessinée : le même agent continue son mouvement dans son nouveau canevas
  for (const [q, y] of vivants) if (!q.isConnected && y.d.v.id === d.v.id && nom(y.d) === nom(d)) { vivants.delete(q); visibles.unobserve(q); x = y; break; }
  x ||= { p: figurer({ ...d, geste: null }), dt: 40, duree: 0, cadre: null };
  x.d = d; x.perdu = 0;
  vivants.set(c, x); visibles.observe(c); lancer();
  return x;
}
// joue un geste une fois : jouer(canevas, 'victoire', { delai, duree })
export function jouer(c, geste, { delai = 0, duree = DUREES[geste] || 600 } = {}) {
  const x = demandes.get(c);
  if (!x || calme.matches || !ANIMS[geste]) return;
  const v = vie(c, x.d);
  v.p.jouer(geste, { delai, duree }); v.duree = delai + duree + 250;
}

// Une scène : { scene, cam, maj(dt, l, h), cadrer(l, h), detruire() }. Elle est rendue par le moteur partagé, seulement quand on la voit.
const cadre = new ResizeObserver(l => { for (const e of l) { const x = [...scenes].find(q => q.c === e.target); if (x) { x.L = e.contentRect.width; x.H = e.contentRect.height; mesurerScene(x); jouerScene(x, 0, true); } } });
function mesurerScene(x) {
  const k = Math.min(densite(), 2, Math.sqrt(2.2e6 / Math.max(1, x.L * x.H))) * x.q;
  x.l = Math.round(x.L * k); x.h = Math.round(x.H * k);
  if (x.l && x.h) x.s.cadrer?.(x.l, x.h, x.L, x.H);
}
function jouerScene(x, dt, force) {
  const c = x.c;
  if (!c.isConnected) { if (x.vue) { scenes.delete(x); cadre.unobserve(c); visibles.unobserve(c); x.s.detruire?.(); } return; }
  x.vue = true;
  if (!x.l || !x.h || (c.cache3d && !force) || document.hidden) return;
  if (dt && calme.matches && !x.s.change) return;
  // l'appareil peine : on allège l'image plutôt que de saccader
  if (dt) { x.temps += dt; if (++x.n === 40) { if (x.temps / 40 > 27 && x.q > 0.6 && !x.fixe) { x.q *= 0.85; mesurerScene(x); } x.temps = x.n = 0; } }
  x.s.change = false;
  x.s.maj(calme.matches ? 0 : dt);
  const ctx = c.getContext('2d');
  if (c.width !== x.l || c.height !== x.h) { c.width = x.l; c.height = x.h; } else ctx.clearRect(0, 0, x.l, x.h);
  imprimer(ctx, x.s.scene, x.s.cam, x.l, x.h, calme.matches || x.l < 500 ? 1.5 : 1);
}
export function brancherScene(c, sc) {
  const x = { c, s: sc, q: 1, n: 0, temps: 0, L: 0, H: 0 };
  scenes.add(x); cadre.observe(c); visibles.observe(c); lancer();
  return x;
}

const canevas = (classe, l, h) => { const c = document.createElement('canvas'); c.className = classe; c.width = c.height = 1; c.setAttribute('aria-hidden', 'true'); if (l) c.style.width = l + 'px'; if (h) c.style.height = h + 'px'; return c; };
export function portrait(v, { largeur, hauteur, ...o } = {}) { const c = canevas('actor', largeur, hauteur); suivre(c, { v, cadrage: 'corps', ...o }); return c; }
export function vignette(nom, { taille: t } = {}) { const c = canevas('objetIcon', t, t); suivre(c, { nom }); return c; }
