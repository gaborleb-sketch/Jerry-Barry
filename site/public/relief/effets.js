// EFFETS : particules, projectiles, explosions, feu, fumée, textes qui s'envolent. Voir docs/GRAPHISMES.md.
// Dix dessins au plus, quoi qu'il se passe : volutes, éclats (et leur ombre), images, flammes, nappe de fumée (2), corde, objet lancé.
import { T, C, M, fondre, maille, borne, calme } from './style.js';
import { creerObjet } from './armes.js';
import { Volutes, Eclats, Images, Flammes, Nappe, V, h, hh, IMAGE, ANNEAU, PASTILLE, gamme } from './effets/particules.js';
import { GAMMES } from './effets/couleurs.js';
import { Zones } from './effets/zones.js';
import { TIRS, tempsTir, choc } from './effets/tirs.js';
import { EXPLOSIONS } from './effets/explosions.js';
import { MODELES, etats } from './effets/objets.js';

const teintes = new Map(), modeles = new Map();
const nuance = c => { let g = teintes.get(c); if (!g) { const s = new T.Color(c).lerp(new T.Color('#6b5d86'), 0.38); teintes.set(c, g = gamme([[0, c, '#' + s.getHexString(), 0], [1, c, '#' + s.getHexString(), 0]])); } return g; };

export class Effets {
  // vue : { scene, cam, secouer(force), etiquette(p, lignes, classe), sol(x, y), persos }
  constructor(vue) {
    this.vue = vue; this.g = new T.Group(); this.g.name = 'effets'; vue.scene.add(this.g);
    this.volutes = new Volutes(this.g); this.eclats = new Eclats(this.g); this.images = new Images(this.g); this.flammes = new Flammes(this.g); this.nappe = new Nappe(this.g);
    this.taches = []; this.vols = []; this.temps = 0; this.recentes = new Map(); this.mots = [];
    this.zones = new Zones(this); this.cases = { feu: this.zones.feu, fumee: this.zones.fumee };
  }
  get leger() { return calme.matches; }
  // ce qui bouge vite : la vue s'en sert pour savoir si elle peut ralentir
  get feu() { return { l: this.volutes.l.length ? this.volutes.l : this.eclats.l.length ? this.eclats.l : this.images.l.filter(o => o.t < 4) }; }
  apres(ms, f) { ms > 0 ? this.taches.push({ t: ms / 1000, f }) : f(); }
  maj(dt) {
    const l = this.taches; this.taches = [];
    for (const x of l) (x.t -= dt) <= 1e-6 ? x.f() : this.taches.push(x);
    const w = this.vols; this.vols = [];
    for (const v of w) { v.a += dt; const u = borne(v.a / v.t); v.pas(u, dt); if (u < 1) this.vols.push(v); else { v.o?.removeFromParent(); v.fin?.(); } }
    this.zones.animer(dt); etats(this, dt);
    this.volutes.maj(dt); this.eclats.maj(dt); this.flammes.maj(dt); this.images.maj(dt, this.vue.cam);
  }
  // cases en feu ou enfumées : { feu: [k], fumee: [k] } ; appelé à chaque nouveau dessin de la page
  majCases(c) { this.zones.maj(c); this.surDessin?.(this.vue); }
  vol(o, ms, pas, fin) { if (o) this.g.add(o); this.vols.push({ o, a: 0, t: ms / 1000, pas, fin }); if (o) pas(0, 0); }
  modele(k) { let g = modeles.get(k); if (!g) modeles.set(k, g = fondre(MODELES[k]())); const m = maille(g, M.jouet, false); m.receiveShadow = false; return m; }
  solDe(p) { return this.vue.sol?.(Math.floor(p.x), Math.floor(p.z)) || 0; }

  // ---------- briques communes ----------
  etincelles(p, couleur = C.feuClair, n = 10, force = 2.2) { if (this.leger) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const w = V(hh(), 0.3 + h(0.9), hh()).normalize(); this.images.jeter({ i: IMAGE.trait, p, v: w.clone().multiplyScalar(force * (0.8 + h(0.8))), g: 6, frein: 1.5, axe: w, long: 0.2 + 0.05 * force, r: 0.07, t: 0.2 + h(0.2), nait: 0, rentre: 1, avance: 0.5, c0: couleur, c1: '#ffffff' }); } }
  anneau(p, r, { c0 = '#ffffff', c1 = '#ffffff', t = 0.3, epais = 0.3, sol = 0, retard = 0, avance = 0, alpha = 1 } = {}) { this.images.jeter({ i: ANNEAU, p, sol, t, retard, r: r * 0.3, r1: r, sort: 1, nait: 0, meurt: 0.4, epais, mince: 0.06, avance: sol ? 0 : avance, alpha, c0, c1 }); }
  choc(p, quoi, d, f) { choc(this, p, quoi, d, f); }
  // sur la boue, un pas éclabousse
  poussiere(p, n = 6, couleur = null) {
    const k = Math.floor(p.x) + ',' + Math.floor(p.z), c = this.vue.decor?.c;
    if (c?.boues?.has?.(k)) {
      for (let i = 0; i < n + 1; i++) this.images.jeter({ i: IMAGE.goutte, p, v: V(hh(1.3), 1.4 + h(1.1), hh(1.1)), g: 8, t: 0.38, r: 0.11 + h(0.06), avance: 0.1, c0: '#5e3620', c1: '#b87a48' });
      this.images.jeter({ i: ANNEAU, p: p.clone().setY(this.solDe(p) + 0.02), sol: 1, t: 0.4, r: 0.15, r1: 0.62, sort: 1, nait: 0, epais: 0.3, mince: 0.1, c0: '#6b4026', c1: '#c08a58' });
      if (n > 2) this.images.jeter({ i: IMAGE.tache, p: p.clone().setY(this.solDe(p) + 0.018), sol: 1, t: 1.6, r: 0.7, meurt: 0.5, angle: h(6), c0: '#5e3620', c1: '#a86c3e' });
      return;
    }
    const g = couleur ? nuance(couleur) : c?.hauteurs?.has?.(k) ? GAMMES.herbe : GAMMES.sable;
    for (let i = 0; i < n; i++) this.volutes.jeter({ p: p.clone().add(V(hh(0.1), 0.03, hh(0.1))), v: V(hh(1.2), 0.25 + h(0.5), hh(1.2)), frein: 3.4, t: 0.42 + h(0.16), r: 0.075 + h(0.045), gonfle: 1.7, use: 0.3, teintes: g });
  }
  debris(p, couleurs = [C.bois, C.boisClair, C.boisFonce], n = 14) {
    const bois = couleurs[0] === C.bois; if (this.leger) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) this.eclats.jeter({ p: p.clone().add(V(hh(0.3), h(0.45), hh(0.3))), v: V(hh(2.6), 2 + h(2.8), hh(2.6)), t: 1 + h(0.6), couleur: couleurs[i % couleurs.length], e: bois ? (i % 4 ? [0.3 + h(0.2), 0.045, 0.1] : [0.1, 0.1, 0.1]) : [0.12 + h(0.12), 0.1, 0.1 + h(0.08)], brille: bois ? 0 : 0.4, sol: this.solDe(p) });
    for (let i = 0; i < Math.min(9, n / 2); i++) this.volutes.jeter({ p: p.clone().add(V(hh(0.25), 0, hh(0.25))), v: V(hh(1.6), 0.5 + h(0.7), hh(1.6)), frein: 3.6, t: 0.65, r: 0.17, gonfle: 1.7, use: 0.35, teintes: bois ? GAMMES.sable : GAMMES.grise });
  }
  pouf(p, couleur = null) {
    const g = couleur ? nuance(couleur) : GAMMES.blanche;
    for (let i = 0; i < 9; i++) { const a = i * 0.7; this.volutes.jeter({ p, v: V(Math.cos(a) * 1.5, 0.3 + h(0.9), Math.sin(a) * 1.5), frein: 3.6, t: 0.6 + h(0.12), r: 0.17 + h(0.06), gonfle: 1.3, use: 0.32, teintes: g }); }
    this.anneau(p, 1.2, { c0: couleur || '#c9d6ee', c1: '#ffffff', epais: 0.25, t: 0.28 });
  }
  // brûlure au sol : elle s'efface doucement
  marque(p, r, t = 5) { this.images.jeter({ i: IMAGE.brulure, p: p.clone().setY(this.solDe(p) + 0.016), sol: 1, t: this.leger ? t / 2 : t, r, nait: 0.02, meurt: 0.35, alpha: 0.72, angle: h(6), c0: '#2a1c24', c1: '#6b4330' }); }

  // ---------- tirs, explosions, lancers ----------
  // temps (ms) entre le départ du coup et l'impact, pour une distance en cases
  tempsTir(arme, d) { return tempsTir(arme, d); }
  // o : { quoi: corps, armure, lourde, bouclier, mur, caisse, sol ; n: balles ; canon(), gauche(): bouts des canons ; fin: bout du jet de flammes }
  tir(arme, de, vers, o = {}) { const d = vers.clone().sub(de); d.lengthSq() < 1e-6 ? d.set(0, 0, 1) : d.normalize(); (TIRS[arme] || TIRS.Pistolet)(this, de, vers, { quoi: 'corps', ...o, d }); }
  explosion(p, k = 'Explosive', delai = 0) { this.recentes.set(k + Math.floor(p.x) + ',' + Math.floor(p.z), this.temps + delai / 1000); this.apres(delai, () => (EXPLOSIONS[k] || EXPLOSIONS.Explosive)(this, p.clone())); }
  // la même explosion peut être annoncée deux fois (coup joué en ligne, grenade en attente)
  dejaVue(p, k, duree = 4) { const t = this.recentes.get(k + Math.floor(p.x) + ',' + Math.floor(p.z)); return t !== undefined && this.temps - t < duree; }
  // un objet lancé en cloche, avec son ombre et son sillage ; `fini` à l'arrivée
  lancer(k, de, vers, ms, delai, fini) {
    this.apres(delai, () => {
      const o = creerObjet(k), a = (typeof de === 'function' ? de() : de).clone(), haut = 0.75 + a.distanceTo(vers) * 0.2, c = { Explosive: '#7fa85a', Fumigène: '#7cc4ee', Flashbang: '#ffffff', Molotov: '#ff9a2a' }[k] || '#ffffff';
      let g = 0; o.traverse?.(m => { m.castShadow = false; }); o.scale.setScalar(1.7);
      this.vol(o, ms, (u, dt) => {
        const r = Math.min(1, u / 0.8), q = u > 0.8 ? (u - 0.8) / 0.2 : 0, y = r < 1 ? haut * 4 * r * (1 - r) : Math.sin(q * Math.PI) * 0.16;
        o.position.lerpVectors(a, vers, r); o.position.y += y; o.rotation.set(u * 13, u * 5, 0);
        this.images.fixes.push({ i: PASTILLE, p: o.position.clone().setY(this.solDe(o.position) + 0.025), sol: 1, r: 0.52 - 0.2 * Math.min(1, y / 2), alpha: 0.42, epais: 0.35, c0: '#3a2214', c1: '#3a2214' });
        if (k === 'Molotov') this.flammes.fixes.push({ p: o.position.clone().add(V(0, 0.3, 0)), r: 0.3, ht: 0.55, graine: 2 });
        if (dt && r < 1 && (g -= dt) < 0) { g = 0.028; this.images.jeter({ i: IMAGE.disque, p: o.position, t: 0.24, r: 0.2, r1: 0.05, nait: 0, meurt: 0, alpha: 0.55, c0: c, c1: '#ffffff' }); }
        if (q && !o.userData.bond) { o.userData.bond = 1; this.poussiere(vers.clone().setY(this.solDe(vers) + 0.04), 4); }
      }, fini);
    });
  }
  // deux textes au même endroit ne se couvrent pas : le second monte d'un cran
  texte(p, lignes, delai = 0, classe = '') {
    this.apres(delai, () => {
      this.mots = this.mots.filter(m => this.temps - m.t < 0.95);
      const q = p.clone(), pris = () => this.mots.find(m => Math.abs(m.x - q.x) < 0.9 && Math.abs(m.z - q.z) < 0.5 && Math.abs(m.y - q.y) < 0.4 * m.n);
      for (let i = 0; i < 6 && pris(); i++) q.y += 0.5;
      this.mots.push({ x: q.x, y: q.y, z: q.z, n: lignes.length, t: this.temps });
      this.vue.etiquette(q, lignes, classe);
    });
  }
  // nombre de dessins et de particules en cours : sert aux essais
  compte() { return { dessins: this.g.children.reduce((n, m) => n + (m.visible ? 1 + (m.castShadow ? 1 : 0) : 0), 0), objets: this.g.children.length, vols: this.vols.length, taches: this.taches.length, volutes: this.volutes.l.length, eclats: this.eclats.l.length, images: this.images.l.length, flammes: this.flammes.l.length }; }
}
