// FIN DE MANCHE : les vainqueurs font la fête sur leur podium de caisses, les autres sont sonnés à leurs pieds.
// { gagnants, perdants, camp, cause: 'elimine' | 'explosion' | 'desamorce' | 'abandon' | 'drapeau' | 'temps' | 'kit', match, joue, vitesse }
// Sert aussi au compte rendu de mission (histoire) et, avec `presenter`, à montrer une équipe prête à jouer.
import { Scene, Confettis, V, C, T, M, plateau, caisse, forme, piece, boite, boule, rouleau, plaque, ou, calme, hasard, existe, maille } from './base.js';
import { creerObjet } from '../armes.js';

// place des vainqueurs : le premier devant, sur la plus haute caisse
const PLACES = { 1: [[0, 0]], 2: [[-0.55, 0], [0.55, 0]], 3: [[0, 0], [-1.02, 0.1], [1.02, 0.1]], 4: [[-0.5, 0], [0.5, 0], [-1.45, 0.12], [1.45, 0.12]], 5: [[0, 0], [-0.95, 0.08], [0.95, 0.08], [-1.85, 0.25], [1.85, 0.25]] };
const HAUTS = [0.46, 0.24, 0.24, 0, 0];
const fetes = () => ['victoire', 'victoire', 'victoire2', 'victoire3', 'choisi'].filter(existe);
const socle = h => forme('podium' + h, () => [piece(boite(0.98, h, 0.98, 0.05, 2), C.bois, ou(0, h / 2, 0), { brillant: 0.4, haut: C.boisClair }), piece(boite(1.03, 0.09, 1.03, 0.04, 2), C.jaune, ou(0, h - 0.045, 0), { brillant: 0.5 })]);
const drapeau = (t, blanc) => forme('drapeau' + t + blanc, () => [piece(rouleau(0.022, 0.028, 1.15, 10), C.boisFonce, ou(0, 0.42, 0)), piece(boule(0.045, 10), C.jaune, ou(0, 1.02, 0), { brillant: 0.9 }),
  piece(new T.PlaneGeometry(0.62, 0.4, 8, 1).translate(0.32, 0.78, 0), blanc ? '#ffffff' : C[t].base, null, { brillant: 0.2 })]);
function flotter(m) { // le tissu ondule
  const g = m.geometry = m.geometry.clone(), p = g.attributes.position, base = p.array.slice();
  return t => { for (let i = 0; i < p.count; i++) { const x = base[3 * i]; if (x > 0.06) p.array[3 * i + 2] = base[3 * i + 2] + Math.sin(x * 9 - t / 130) * 0.07 * x * 1.6; } p.needsUpdate = true; };
}

export class Victoire extends Scene {
  constructor(o) {
    super(o, { rayon: 4, ombre: 1024, pente: 0.24 });
    const { gagnants: g, perdants: p = [], camp, joue } = o, n = Math.min(5, g.length), lieux = PLACES[n] || [];
    this.poser(plateau(-8, 8, -3, 2, { graine: 5 }), 0, 0, 0);
    this.fete = false;
    this.gagnants = g.slice(0, 5).map((v, i) => {
      const [x, z] = lieux[i], h = o.presenter ? 0 : n > 2 ? HAUTS[i] : n === 1 ? 0.3 : 0.24;
      if (h) this.poser(socle(h), x, 0, z - 0.35);
      const q = this.qui({ ...v, hp: Math.max(1, v.hp) }, x, z - 0.35, -x * 0.12 + (camp === 'B' ? -0.22 : 0.22), h);
      return q;
    });
    // les perdants devant, en vrac
    const LA = [[-1.25, 0.95, 1.25], [1.3, 0.98, -1.3], [0.02, 1.25, 1.75], [-2.35, 0.55, 0.9], [2.4, 0.6, -0.9]];
    const VOIR = [[-1.62, 0.85, 0.5], [1.62, 0.85, -0.5], [-2.45, 0.35, 0.6], [2.45, 0.35, -0.6], [2.5, -1.5, -0.4]]; // encore debout : on doit voir leur tête
    this.perdants = p.slice(0, 5).map((v, i) => { const [x, z, a] = (v.hp > 0 && !['explosion', 'elimine'].includes(o.cause) ? VOIR : LA)[i], q = this.qui(v, x, z, a); q.rang = i; return q; });
    this.confettis = new Confettis(this.scene, camp === 'B' ? [C.B.base, C.B.clair, C.jaune, '#ffffff'] : [C.J.base, C.J.clair, C.jaune, '#ffffff']);
    if (o.cause === 'drapeau' && this.gagnants[0]) {
      const m = maille(drapeau(camp === 'J' ? 'B' : 'J', false), M.double), f = flotter(m); this.scene.add(m);
      this.anime.push(t => { const a = this.gagnants[0].ancre('mainG'); m.position.copy(a); m.position.y -= 0.12; m.rotation.z = Math.sin(t / 260) * 0.16; m.rotation.y = 0.2; f(t); });
    }
    if (o.presenter) { this.fete = true; this.suivant = this.gagnants.map((_, i) => 500 + i * 900); this.gerbe = Infinity; this.avancer(400); return; }
    const vivre = existe('defaite') ? 'defaite' : 'aveugle', debout = v => v.hp > 0 && !['explosion', 'elimine'].includes(o.cause);
    const tomber = (q, geste = 'mort') => { q.jouer(geste, { angle: null }); this.apres(700, () => q.etourdir()); };
    this.abattu = (q, geste) => {
      if (!debout(q.v)) return tomber(q, geste);
      q.dépit = true; q.jouer(vivre, { duree: 1500 });
      if (o.cause === 'abandon' && q.rang === 0) { // le drapeau blanc
        const m = maille(drapeau('J', true), M.double), f = flotter(m); m.scale.setScalar(0.85); this.scene.add(m);
        this.anime.push(t => { m.position.copy(q.ancre('mainD')); m.position.y -= 0.1; m.rotation.z = Math.sin(t / 200) * 0.3; f(t); });
      }
    };
    this.suivant = this.gagnants.map((_, i) => 200 + i * 170); this.gerbe = 900;
    if (joue && !calme.matches) this.raconter(o.cause, tomber);
    else { this.perdants.forEach(q => this.abattu(q)); this.fete = true; this.avancer(2600); if (calme.matches) { this.gagnants.forEach((q, i) => { q.p.jouer('victoire'); }); this.confettis.jeter(V(-1.2, 1.6, 0.4), 45, 2.4); this.confettis.jeter(V(1.2, 1.6, 0.4), 45, 2.4); this.avancer(480); } }
  }
  bombe(etat) { const b = creerObjet('Bombe', M.jouet, etat); b.scale.setScalar(1.25); this.scene.add(b); this.anime.push((t, dt) => b.userData.maj?.(dt)); return b; }
  raconter(cause, tomber) {
    const v = this.o.vitesse || 1, G = this.gagnants, P = this.perdants;
    this.vitesse = v;
    if (cause === 'explosion') { // le compte à rebours, le grand boum, puis l'équipe accourt
      const b = this.bombe('bombe'); b.position.set(0, 0, 0.7);
      G.forEach((q, i) => { q.arrive = [q.x, q.z, q.y]; q.x = (i % 2 ? 1 : -1) * (5 + i * 0.4); q.y = 0; });
      P.forEach(q => q.jouer('aveugle', { duree: 400 }));
      this.apres(160, () => { b.removeFromParent(); this.effet(e => e.explosion(V(0, 0.3, 0.7), 'Bombe')); this.secouer(0.3); P.forEach(q => tomber(q, 'souffle')); });
      G.forEach((q, i) => this.apres(620 + i * 60, () => { const [x, z, y] = q.arrive; q.aller(x, z, { vit: 9, fin: () => { q.y = y; q.jouer('choisi'); this.effet(e => e.poussiere(V(x, y, z), 6)); } }); }));
      this.apres(1150, () => this.lancer());
    } else if (cause === 'desamorce') { // le démineur au travail, tout le monde retient son souffle
      const h = G[0], b = this.bombe('bombe'); b.position.set(h.x, h.y, h.z + 0.62);
      this.poseurZ = h.z; h.cap = 0; h.jouer('desamorce', { duree: 1060 }); G.slice(1).forEach(q => { q.cap = q.vers(h.x, h.z + 0.4); q.repos('garde'); });
      this.apres(1060, () => { this.effet(e => { e.etincelles(b.position.clone().setY(h.y + 0.4), C.vert, 16, 2); e.pouf(b.position.clone(), '#ffffff'); }); b.position.set(-0.75, 0, 1.0); b.rotation.set(0, 0.5, 0.35); G.forEach((q, i) => { q.cap = -q.x * 0.12; q.repos(); }); this.lancer(); });
      this.apres(1000, () => P.forEach(q => this.abattu(q)));
    } else { // la dernière salve
      G.forEach((q, i) => { q.cap = -q.x * 0.1; if (cause === 'elimine') this.apres(i * 50, () => { q.jouer('tir'); this.apres(180, () => this.effet(e => e.etincelles(q.ancre('canon'), C.feuClair, 6, 1.4))); }); });
      P.forEach((q, i) => { if (q.v.hp > 0 || cause !== 'elimine') this.apres(260, () => this.abattu(q)); else if (i < 2) this.apres(120 + i * 90, () => tomber(q, i ? 'souffle' : 'mort')); else { tomber(q); for (let t = 0; t < 1100; t += 16) q.p.maj(16); } });
      this.apres(420, () => this.lancer());
    }
  }
  lancer() { this.fete = true; for (const x of [-1.9, 1.9]) this.confettis.jeter(V(x, 0.2, 0.6), 40, 5.2, 0.9); }
  jouer(ms) {
    this.confettis.maj(ms / 1000);
    if (!this.fete || calme.matches) return;
    this.gagnants.forEach((q, i) => {
      if ((this.suivant[i] -= ms) > 0 || q.pris) return;
      const f = this.o.presenter ? hasard(['choisi', 'recharge', 'garde', 'ramasse'].filter(existe)) : hasard(fetes()); q.jouer(f, { angle: q.cap + (Math.random() - 0.5) * 0.5 });
      this.suivant[i] = (this.o.match ? 900 : this.o.presenter ? 3200 : 1700) + Math.random() * (this.o.presenter ? 5000 : 1700);
    });
    this.perdants.forEach(q => { if (q.dépit && !q.pris && Math.random() < ms / 2600) q.jouer(existe('defaite') ? 'defaite' : 'aveugle', { duree: 1500 }); });
    if ((this.gerbe -= ms) < 0) { this.gerbe = this.o.match ? 1500 : 4200; this.confettis.jeter(V((Math.random() - 0.5) * 3.4, 0.4, 0.2), this.o.match ? 34 : 22, 4.6, 1); }
  }
  // tout le monde tient dans l'image ; le bas laisse voir la tranche du plateau
  disposer(L, H) {
    const n = this.gagnants.length, large = Math.max(n > 3 ? 4.9 : n > 1 ? 3.7 : 2.6, this.perdants.length > 3 ? 5.6 : this.perdants.length ? 4 : 0), haut = (this.perdants.length ? 3.15 : this.o.presenter ? 2.25 : 2.55) + (['drapeau', 'abandon'].includes(this.o.cause) ? 0.35 : 0);
    const ppu = Math.min(L / large, H / haut);
    this.viser({ ppu, x: 0.5, y: (H - ppu * (this.perdants.length ? 1.0 : 0.6)) / H }, true);
  }
}

// SALON EN LIGNE : un joueur attend l'autre à côté de sa place vide. { camp }
export class Attente extends Scene {
  constructor(o) {
    super(o, { rayon: 2.4, ombre: 1024, pente: 0.24 });
    const autre = o.camp === 'B' ? 'J' : 'B', k = o.camp === 'B' ? 1 : -1;
    this.poser(plateau(-8, 8, -2, 1, { graine: 9 }));
    this.poser(forme('place' + autre, () => [piece(rouleau(0.5, 0.52, 0.07, 36), C[autre].base, ou(0, 0.035, 0), { brillant: 0.6 }), piece(rouleau(0.4, 0.4, 0.075, 36), '#fff4dc', ou(0, 0.04, 0), { brillant: 0.3 })]), -k * 0.85, 0, 0);
    this.k = k; this.h = this.qui({ id: o.camp + '1', t: o.camp || 'J', w: 'Pistolet' }, k * 0.7, 0, k * -0.5); this.suivant = 1500; this.i = 0;
    this.avancer(400);
  }
  jouer(ms) {
    if (calme.matches || (this.suivant -= ms) > 0 || this.h.pris) return;
    const { h, k } = this, x = -k * 0.85;
    [ // il regarde la place vide, en fait le tour, tape du pied, vérifie son arme
      () => { h.cap = h.vers(x); this.suivant = 1700; },
      () => { h.aller(x + k * 0.1, 0.72, { vit: 1.1, allure: 'marche', fin: () => h.aller(x - k * 0.75, 0.05, { vit: 1.1, allure: 'marche', cap: k * 0.9, fin: () => { h.jouer('choisi'); } }) }); this.suivant = 3600; },
      () => { h.aller(x, -0.75, { vit: 1.1, allure: 'marche', fin: () => h.aller(k * 0.7, 0, { vit: 1.1, allure: 'marche', cap: -k * 0.3 }) }); this.suivant = 3600; },
      () => { h.jouer('recharge'); this.suivant = 2200; },
      () => { h.cap = -k * 0.2; h.jouer('choisi'); this.suivant = 2400; }
    ][this.i++ % 5]();
  }
  disposer(L, H) { const ppu = Math.min(L / 3.3, H / 2.3); this.viser({ ppu, x: 0.5, y: (H - ppu * 0.62) / H }, true); }
}
