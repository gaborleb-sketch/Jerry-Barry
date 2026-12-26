// ATELIER : planches d'essai pour travailler les modèles et les animations sans lancer de partie. Voir docs/GRAPHISMES.md.
//   ?planche=[{"t":"J","w":"Pompe","act":"tir","u":0.3,"allure":"repos","inv":["Kit"],"armor":1,"dope":2,"cap":0.95}, …]&col=5&taille=220&fond=8fd8ff&angle=0.95
//   ?objets=Pistolet,Mine&col=6        ?film={"t":"J","w":"AWP","act":"tir"}&images=8
import { T, C, M, maille } from './style.js';
import { creerPerso } from './personnages.js';
import { creerObjet } from './armes.js';
import { eclairer, creerRendu } from './moteur.js';
const q = new URLSearchParams(location.search), taille = +(q.get('taille') || 220), S = +(q.get('dpr') || 1);
let l = q.has('planche') ? JSON.parse(q.get('planche')) : [];
if (q.has('film')) { const f = JSON.parse(q.get('film')), n = +(q.get('images') || 8); l = Array.from({ length: n }, (_, i) => ({ ...f, u: i / (n - 1) })); }
if (q.has('objets')) l = q.get('objets').split(',').map(objet => ({ objet }));
const col = +(q.get('col') || Math.min(6, l.length)), lig = Math.ceil(l.length / col);
const rendu = creerRendu(); rendu.setPixelRatio(S); rendu.setSize(col * taille, lig * taille); rendu.setClearColor('#' + (q.get('fond') || 'a9d8ee'));
document.body.append(rendu.domElement);
const scene = new T.Scene(), incline = +(q.get('haut') || 0.42), cam = new T.PerspectiveCamera(24, 1, 0.1, 50), soleil = eclairer(scene, 6);
const sol = maille(new T.CircleGeometry(0.62, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#e9dfc4' }), false); scene.add(sol);
rendu.setScissorTest(true);
l.forEach((d, i) => {
  let o, x;
  if (d.objet) { o = creerObjet(d.objet); x = 0.28; o.rotation.y = 0.5; }
  else {
    const v = { id: d.t + '1', t: 'J', w: 'Pistolet', armor: 0, inv: [], hp: 2, dope: 0, ...d }, p = creerPerso(v);
    p.angle = d.cap ?? (v.t === 'B' ? -0.7 : 0.7); if (d.allure) p.allure = d.allure; p.phase = d.phase ?? 0.4; p.t0 = 1;
    for (let k = 0; k < 30; k++) p.maj(16);
    if (d.act) { p.jouer(d.act, { duree: d.duree }); const D = p.act.duree * (d.u ?? 0.3); for (let t = 0; t < D; t += 8) p.maj(8); }
    o = p.racine; x = 0.72;
  }
  scene.add(o);
  const r = d.objet ? 1.6 : 4.4;
  cam.position.set(0, x + Math.sin(incline) * r, Math.cos(incline) * r); cam.lookAt(0, x, 0);
  const cx = (i % col) * taille, cy = (lig - 1 - Math.floor(i / col)) * taille;
  rendu.setViewport(cx, cy, taille, taille); rendu.setScissor(cx, cy, taille, taille); rendu.render(scene, cam);
  scene.remove(o);
});
document.title = 'pret ' + rendu.info.render.calls + ' dessins';
