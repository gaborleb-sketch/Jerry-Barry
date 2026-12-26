// ÉCRAN-TITRE ET ACCUEIL : Jerry et Barry face à face sur un plateau fendu par l'éclair. Ils se provoquent, se tirent
// dessus, essaient toutes leurs armes ; derrière, leurs équipes s'agitent. Toucher un personnage le fait réagir.
import { Scene, V, C, plateau, caisse, sacs, calme, hasard, existe } from './base.js';

const ARMES = ['Assaut', 'Pompe', 'AWP', 'Roquettes', 'Flammes', 'Minigun', 'Bouclier', 'Double', 'Pistolet'];
const QUI = { J: { id: 'J1', t: 'J', w: 'Assaut', armor: 0, inv: ['Explosive'] }, B: { id: 'B1', t: 'B', w: 'Pompe', armor: 0, inv: ['Molotov'] } };

export class Accueil extends Scene {
  constructor(o) {
    super(o, { rayon: 4.6, ombre: 1024 });
    this.ecart = 0.8;
    this.moities = { J: this.poser(plateau(-8, 0, -3, 1)), B: this.poser(plateau(0, 8, -3, 1, { graine: 8 })) };
    this.J = this.qui(QUI.J, -5, 0.1, 0.8); this.B = this.qui(QUI.B, 5, 0.1, -0.8);
    // les équipes, derrière leurs abris
    this.fond = { J: [this.qui({ id: 'J2', t: 'J', w: 'AWP' }, -2, -2, 0.7), this.qui({ id: 'J3', t: 'J', w: 'Pistolet', armor: 1 }, -3, -1.5, 0.8)], B: [this.qui({ id: 'B2', t: 'B', w: 'Minigun' }, 2, -2, -0.7), this.qui({ id: 'B3', t: 'B', w: 'Double', armor: 1 }, 3, -1.5, -0.8)] };
    this.abris = [this.poser(caisse(0.7), -2.4, 0, -1.3, 0.2), this.poser(sacs(), 2.3, 0, -1.25, -0.2), this.poser(caisse(0.55), 3.3, 0, -0.7, 0.5), this.poser(sacs(), -3.5, 0, -0.75, 0.3)];
    this.suite = []; this.arme = { J: 0, B: 1 };
    if (o.ouvre && !calme.matches) this.entree(); else { this.J.x = -this.ecart; this.B.x = this.ecart; this.pret = true; this.prochain = 1400; this.avancer(600); }
  }
  // tout le monde à sa place, selon la largeur de l'écran
  placer({ ecart = this.ecart, serre = false } = {}) {
    this.ecart = ecart;
    if (this.pret) { this.J.aller(-ecart, 0.1, { vit: 3, cap: 0.8 }); this.B.aller(ecart, 0.1, { vit: 3, cap: -0.8 }); }
    const l = serre ? [[ecart + 0.42, -2.3], [9, -2]] : [[ecart + 1.15, -1.9], [ecart + 2.2, -1.45]];
    for (const t of ['J', 'B']) this.fond[t].forEach((g, i) => { g.x = l[i][0] * (t === 'J' ? -1 : 1); g.z = l[i][1]; });
    const a = serre ? [[-ecart - 0.75, -1.3], [ecart + 0.75, -1.3], [9, 0], [-9, 0]] : [[-ecart - 1.2, -1.2], [ecart + 1.2, -1.2], [ecart + 2.3, -0.8], [-ecart - 2.3, -0.8]];
    this.abris.forEach((m, i) => { m.position.x = a[i][0]; m.position.z = a[i][1]; });
    if (calme.matches) { this.J.x = -ecart; this.B.x = ecart; this.J.but = this.B.but = null; this.avancer(200); }
    this.change = true;
  }
  entree() {
    this.pret = false;
    for (const [g, k] of [[this.J, -1], [this.B, 1]]) g.aller(k * this.ecart, 0.1, { vit: (5 - this.ecart) / 0.78, cap: -k * 0.8, fin: () => { this.effet(e => e.poussiere(V(g.x, 0.05, g.z), 10)); g.repos('garde'); } });
    this.apres(950, () => { this.duel(); this.secouer(0.12); });
    this.apres(1900, () => { this.pret = true; this.J.repos(); this.B.repos(); this.prochain = 1300; });
  }
  jouer(ms) {
    // les deux moitiés du plateau respirent un peu de part et d'autre de la faille
    for (const [t, k] of [['J', -1], ['B', 1]]) { const m = this.moities[t]; m.position.x = k * 0.05; m.rotation.z = k * (0.012 + Math.sin(this.t / 1700 + k) * 0.004); }
    if (!this.pret || calme.matches) return;
    if ((this.prochain -= ms) > 0 || this.J.pris || this.B.pris) return;
    if (!this.suite.length) this.suite = ['tirs', 'armes', 'grenade', 'poings', 'derriere', 'tirs', 'derriere', 'dopage', 'bravade', 'armes', 'recharge'].sort(() => Math.random() - 0.5);
    this.prochain = this[this.suite.pop()]() || 2600;
  }
  // l'un tire, l'autre encaisse
  feu(a, b, retard = 0) {
    a.jouer('tir', { delai: retard });
    this.apres(retard + 180, () => {
      const de = a.ancre('canon'), vers = b.ancre('coeur');
      this.effet(e => { e.tir(a.v.w, de, vers); this.apres(e.tempsTir(a.v.w, de.distanceTo(vers)), () => { if (a.v.w === 'Roquettes') e.explosion(vers, 'Roquettes'); b.jouer(b.v.w === 'Bouclier' ? 'armure' : 'touche'); b.x += (b === this.J ? -1 : 1) * 0.1; b.aller(b === this.J ? -this.ecart : this.ecart, b.z, { vit: 0.5, allure: 'garde' }); }); });
    });
  }
  duel() { this.feu(this.J, this.B); this.feu(this.B, this.J, 60); }
  tirs() { const [a, b] = Math.random() < 0.5 ? [this.J, this.B] : [this.B, this.J]; this.feu(a, b); this.feu(b, a, 1150); return 4200; }
  // une arme neuve à essayer
  armes() {
    const g = hasard([this.J, this.B]), autre = g === this.J ? this.B : this.J;
    this.arme[g.v.t] = (this.arme[g.v.t] + 1 + Math.floor(Math.random() * 3)) % ARMES.length;
    g.jouer('choisi'); this.apres(200, () => { g.habiller({ w: ARMES[this.arme[g.v.t]] }); this.effet(e => e.pouf(g.ancre('coeur'), '#fff6e2')); });
    this.apres(1500, () => this.feu(g, autre));
    return 4400;
  }
  grenade() {
    const g = hasard([this.J, this.B]), autre = g === this.J ? this.B : this.J;
    g.jouer('lancer');
    this.apres(400, () => this.effet(e => e.lancer('Explosive', g.ancre('mainD'), V(autre.x, 0.08, autre.z + 0.25), 620, 0, () => {
      autre.jouer('aveugle', { duree: 500 });
      this.apres(520, () => { e.explosion(V(autre.x, 0.2, autre.z + 0.2), 'Explosive'); autre.jouer('souffle'); this.apres(1900, () => { autre.p.relever(); autre.jouer('choisi'); }); this.apres(700, () => g.jouer('victoire')); });
    })));
    return 6200;
  }
  poings() {
    const m = 0.36;
    this.J.aller(-m, 0.1, { vit: 2.4, cap: 1.2 }); this.B.aller(m, 0.1, { vit: 2.4, cap: -1.2 });
    const [a, b] = Math.random() < 0.5 ? [this.J, this.B] : [this.B, this.J];
    this.apres(900, () => a.jouer('poing')); this.apres(1120, () => b.jouer('touche')); this.apres(1650, () => b.jouer('poing')); this.apres(1870, () => { a.jouer('touche'); this.secouer(0.05); });
    this.apres(2700, () => { this.J.aller(-this.ecart, 0.1, { vit: 1.4, allure: 'marche', cap: 0.8 }); this.B.aller(this.ecart, 0.1, { vit: 1.4, allure: 'marche', cap: -0.8 }); });
    return 4600;
  }
  // une dose de stéroïde, un seul coup de poing
  dopage() {
    const g = hasard([this.J, this.B]), autre = g === this.J ? this.B : this.J, k = g === this.J ? 1 : -1;
    g.jouer('dopage'); this.apres(320, () => { g.habiller({ dope: 2 }); this.effet(e => e.pouf(g.ancre('coeur'), '#fff6e2')); });
    this.apres(1100, () => g.aller(autre.x - k * 0.85, 0.1, { vit: 2.2, allure: 'marche', cap: k * 1.2 }));
    this.apres(1900, () => { g.jouer('poing'); this.apres(230, () => { autre.jouer('souffle'); autre.aller(autre.x + k * 0.5, 0.1, { vit: 2 }); this.secouer(0.1); }); });
    this.apres(3300, () => { g.habiller({ dope: 0 }); g.jouer('choisi'); g.aller(-k * this.ecart, 0.1, { vit: 1.6, allure: 'marche', cap: k * 0.8 }); });
    this.apres(3900, () => { autre.p.relever(); autre.aller(k * this.ecart, 0.1, { vit: 1.2, allure: 'marche', cap: -k * 0.8 }); });
    return 6000;
  }
  bravade() { const g = hasard([this.J, this.B]), autre = g === this.J ? this.B : this.J; g.jouer(hasard(['victoire', 'victoire2', 'victoire3'].filter(existe))); this.apres(1100, () => autre.jouer('poing')); return 3200; }
  recharge() { this.J.jouer('recharge'); this.apres(350, () => this.B.jouer('recharge')); return 2600; }
  // au fond : un petit tour des troupes
  troupe(g) { if (g.pris) return; const x = g.x, z = g.z, k = g.v.t === 'J' ? 1 : -1; g.aller(x + k * 0.7, z, { vit: 1.8, fin: () => { g.jouer('tir'); this.effet(e => e.etincelles(g.ancre('canon'), C.feuClair, 5, 1)); this.apres(1100, () => g.aller(x, z, { vit: 1.6, cap: k * 0.7 })); } }); }
  derriere() { this.troupe(hasard([...this.fond.J, ...this.fond.B])); return 1400; }
  toucher(x) { // x : place dans la largeur, de 0 à 1
    const g = x < this.vers.x ? this.J : this.B;
    if (!this.pret || g.p.mort) return;
    g.jouer(hasard(['touche', 'choisi', 'aveugle', 'victoire'])); this.effet(e => e.etincelles(g.ancre('tete'), C.jaune, 8, 1.6)); this.change = true;
  }
}
