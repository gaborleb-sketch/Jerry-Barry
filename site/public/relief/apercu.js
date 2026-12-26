// APERÇU D'UNE CARTE pour les menus : le même décor qu'en jeu, vu de biais, rendu une fois puis gardé en mémoire.
// apercu(carte, { largeur, hauteur, cle, bord }) → <canvas>, ou null sans WebGL (garder alors le dessin plat).
// `carte` : ce que rend carteDe(...) ; null = Hangar 17 (`bord` : 1 pour le petit plateau).
import { T } from './style.js';
import { creerRendu, eclairer } from './moteur.js';
import { Decor } from './decor.js';

/* global hallSegments, baseCrates, vehicles, zonesParBord, CARTES */
let atelier; // un seul rendu et une seule scène pour tous les aperçus
const memo = new Map();
function ouvrir() {
  if (atelier !== undefined) return atelier;
  try { const rendu = creerRendu({ alpha: false }), scene = new T.Scene(); rendu.setPixelRatio(1); atelier = { rendu, scene, soleil: eclairer(scene, 10, 1024), camera: new T.PerspectiveCamera(22, 1, 1, 300) }; } catch { atelier = null; }
  return atelier;
}
// du format des règles à celui du décor
export function versDecor(c, { cle, bord = 0 } = {}) {
  const b = c ? c.bord : bord, n = c ? c.taille : 17 - 2 * b, segs = c ? c.segments : hallSegments, murs = [];
  for (const [x, y, u, v] of segs) if (x === u) for (let i = y; i < v; i++) murs.push(`v,${x},${i}`); else for (let i = x; i < u; i++) murs.push(`h,${i},${y}`);
  const autos = c ? c.vehicules : vehicles, dedans = k => k.split(',').every(v => +v >= b && +v < b + n), connue = c && typeof CARTES !== 'undefined' ? Object.keys(CARTES).find(k => CARTES[k] === c) : null;
  return { nom: c?.nom || 'Hangar 17', cle: cle || (c ? connue || 'perso' : 'hangar'), x0: b, y0: b, w: n, h: n, murs, caisses: c ? [...c.caisses, ...autos.flatMap(v => v.cells)] : baseCrates.filter(dedans),
    vehicules: autos.map(v => ({ nom: v.name, x: v.x, y: v.y, w: v.w, h: v.h, cells: v.cells })), hauteurs: c?.hauteurs, escaliers: c?.escaliers, trous: c?.trous, boues: c?.boues,
    sites: c ? c.sites : { A: { x: 13, y: 3, w: 3, h: 3 }, B: { x: 1, y: 12, w: 3, h: 3 } }, zones: c ? c.zones : zonesParBord[b], finesse: 1024, fige: true };
}
export function apercu(carte, { largeur = 320, hauteur = 240, cle, bord } = {}) {
  const a = ouvrir();
  if (!a) return null;
  const p = Math.min(2, globalThis.devicePixelRatio || 1), L = Math.round(largeur * p), H = Math.round(hauteur * p), c = versDecor(carte, { cle, bord });
  const nom = JSON.stringify([L, H, c.cle, c.nom, c.x0, c.w, c.murs, c.caisses, c.sites, c.zones, ...[c.hauteurs, c.escaliers, c.trous, c.boues].map(s => [...(s || [])])]);
  let vu = memo.get(nom);
  if (!vu) {
    const d = new Decor(c), { rendu, scene, soleil, camera } = a, x = c.x0 + c.w / 2, z = c.y0 + c.h / 2, m = 0.9, el = 0.86, v = new T.Vector3();
    rendu.setSize(L, H, false); rendu.setClearColor(d.theme.ciel); scene.add(d.racine); soleil.viser(x, z, c.w * 0.66 + 1); camera.aspect = L / H; camera.updateProjectionMatrix();
    let bas = 5, haut = 200; // on recule jusqu'à voir tout le cadre
    for (let i = 0; i < 20; i++) { const D = (bas + haut) / 2; camera.position.set(x, Math.sin(el) * D, z + 0.25 + Math.cos(el) * D); camera.lookAt(x, 0, z + 0.25); camera.updateMatrixWorld(); [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([i, j]) => { v.set(x + i * (c.w / 2 + m), 0, z + j * (c.h / 2 + m)).project(camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }) ? haut = D : bas = D; }
    rendu.render(scene, camera);
    vu = document.createElement('canvas'); vu.width = L; vu.height = H; vu.getContext('2d').drawImage(rendu.domElement, 0, 0); d.detruire();
    if (memo.size > 40) memo.delete(memo.keys().next().value); memo.set(nom, vu);
  }
  const t = document.createElement('canvas'); t.width = L; t.height = H; t.style.cssText = `width:${largeur}px;height:${hauteur}px;max-width:100%`; t.getContext('2d').drawImage(vu, 0, 0);
  return t;
}
