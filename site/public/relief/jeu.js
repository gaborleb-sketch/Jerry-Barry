// VUE EN RELIEF DU PLATEAU. Lit l'état du jeu (`s`) et le plateau de la page, ne modifie jamais ni l'un ni l'autre.
// Le plateau de la page (boutons .cell) reste là, transparent, exactement posé sur le sol en 3D : il reçoit les touchers
// et reste lisible par les lecteurs d'écran. Si la 3D n'est pas possible, rien n'est branché et l'ancien dessin s'affiche.
/* global s, fx, deployZones, portesSalle, edge, key, live, alive, unit, bord, largeurCarte, hauteurCarte, vehiculesCarte, carteDuel, hallSegments, CASH, pvMax, combatFX, Camera, net, moving, W, nomObjet, selected, objetsPoses */
import { T, C, M, piece, fondre, maille, ou, borne, mele, doux, calme } from './style.js';
import { creerRendu, eclairer } from './moteur.js';
import { creerPerso } from './personnages.js';
import { creerObjet, existe } from './armes.js';
import { Decor } from './decor.js';
import { Effets } from './effets.js';
import { jouerEvenements, jouerGrenade } from './evenements.js';

const U = 50; // une case du plateau de la page mesure 50 px avant projection
const CLE = 'jb-relief', FOV = 22, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const place = k => k.split(',').map(Number), lireCle = k => { try { return localStorage.getItem(k); } catch { return null; } };
const QUALITE = [[2, 2048], [1.5, 2048], [1.25, 1024], [1, 1024]]; // finesse de l'image, taille des ombres

// ---------- surbrillance des cases : lue dans les classes de la page ----------
// [classe, couleur, remplissage, contour] ; la dernière qui correspond gagne pour le remplissage
const MARQUES = [
  ['spawnJ', C.J.clair, 0.35, 0.2], ['spawnB', C.B.clair, 0.35, 0.2], ['caseVue', '#ff5a4a', 0.3, 0], ['caseSortie', '#39d98a', 0.4, 0.8], ['caseZone', C.jaune, 0.35, 0.8], ['caseBombe', C.jaune, 0.45, 0.8],
  ['watchJ', C.J.base, 0.4, 0.3], ['watchB', C.B.base, 0.4, 0.3], ['watchBoth', C.violet, 0.45, 0.3], ['watchOption', '#ffffff', 0.35, 0.3], ['watchPreview', C.jaune, 0.6, 0.9],
  ['shieldZone', C.turquoise, 0.3, 0.5], ['shieldPreviewZone', C.turquoise, 0.55, 0.9], ['range', '#fff3c4', 0.42, 0.3], ['pending', C.orange, 0.5, 0.9],
  ['walkRange', '#6fe08a', 0.42, 0.45], ['walkDanger', C.orange, 0.6, 0.6], ['walkNext', '#3ddc70', 0.75, 1], ['move', '#6fe08a', 0.5, 0.8],
  ['lassoPath', C.orange, 0.5, 0.8], ['lassoTarget', C.jaune, 0.5, 0.9], ['target', '#ff4a3a', 0.62, 1], ['posee', '#ffffff', 0.1, 1], ['aPoser', C.jaune, 0.7, 1], ['invFocus', C.jaune, 0.2, 1], ['selected', '#ffffff', 0.35, 1], ['vise', C.jaune, 0.75, 1]
];
class Marques {
  constructor() {
    const g = new T.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2);
    this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: 0 } },
      vertexShader: 'attribute vec3 teinte;attribute vec2 force;varying vec3 vT;varying vec2 vF,vU;void main(){vT=teinte;vF=force;vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t;varying vec3 vT;varying vec2 vF,vU;void main(){vec2 q=abs(vU)-vec2(.7);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.26,w=fwidth(d);float plein=1.-smoothstep(-w,w,d),trait=smoothstep(-.17-w,-.17+w,d)*plein;float a=max(plein*vF.x*(.85+.15*sin(t*3.)*step(.9,vF.y)),trait*vF.y);if(a<.01)discard;gl_FragColor=vec4(mix(vT,vec3(1.),trait*vF.y*.45),a);\n#include <colorspace_fragment>\n}' });
    this.max = 1200;
    this.i = new T.InstancedMesh(g, this.m, this.max);
    this.t = new T.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.f = new T.InstancedBufferAttribute(new Float32Array(this.max * 2), 2);
    g.setAttribute('teinte', this.t); g.setAttribute('force', this.f);
    this.i.frustumCulled = false; this.i.count = 0; this.i.renderOrder = 2;
  }
  maj(board, hauteur) {
    let n = 0;
    const m = new T.Matrix4(), c = new T.Color();
    for (const b of board.children) {
      if (!b.dataset.pos || n >= this.max) continue;
      let plein = null, bord = 0, col = null;
      for (const [cl, couleur, p, t] of MARQUES) if (b.classList.contains(cl)) { col = couleur; plein = Math.max(p, cl === 'selected' ? plein || 0 : 0); bord = Math.max(t, cl === 'selected' ? 0 : t); }
      if (b.matches(':focus-visible')) { col ??= C.jaune; plein ??= 0.2; bord = 1; }
      if (!col) continue;
      const [x, y] = place(b.dataset.pos);
      this.i.setMatrixAt(n, m.makeTranslation(x + 0.5, hauteur(x, y) + 0.014, y + 0.5));
      c.set(col).toArray(this.t.array, n * 3); this.f.setXY(n++, plein, bord);
    }
    this.i.count = n; this.i.instanceMatrix.needsUpdate = this.t.needsUpdate = this.f.needsUpdate = true;
  }
}

// ---------- la vue ----------
class Vue {
  constructor() {
    this.rendu = creerRendu();
    this.toile = this.rendu.domElement;
    this.toile.className = 'reliefToile'; this.toile.setAttribute('aria-hidden', 'true');
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(FOV, 1, 1, 200);
    this.soleil = eclairer(this.scene, 12);
    this.persos = new Map(); this.objets = new Map(); this.file = []; this.vus = new WeakSet();
    this.marques = new Marques(); this.scene.add(this.marques.i);
    this.effets = new Effets(this);
    this.noms = document.createElement('div'); this.noms.className = 'reliefNoms'; this.noms.setAttribute('aria-hidden', 'true');
    this.niveau = Math.min(2, +(lireCle('jb-qualite') || 0)); this.duree = 0; this.images = 0; this.pair = 0;
    this.rendu.shadowMap.autoUpdate = false;
    this.but = { x: 8, z: 8, d: 30, el: 0.9 }; this.ici = null; this.tremble = 0; this.l = this.h = 0; this.avant = 0; this.sig = '';
    this.ecoute = new MutationObserver(() => (this.classes = true));
    requestAnimationFrame(t => this.image(t));
  }
  perso(id) { return this.persos.get(id)?.p; }
  sol(x, y) { return this.decor?.hauteur(x, y) || 0; }
  pos(p, h = 0) { return V3(p.x + 0.5, this.sol(p.x, p.y) + h, p.y + 0.5); }
  secouer(f) { if (!calme.matches) this.tremble = Math.max(this.tremble, f); }

  // ---------- à chaque image ----------
  image(t) {
    requestAnimationFrame(q => this.image(q));
    const board = document.querySelector('.boardPane .board'), pane = board?.closest('.boardPane');
    if (!pane || !s?.units || document.hidden) { if (!pane && this.board) this.quitter(); return; }
    const dt = Math.min(0.06, (t - this.avant) / 1000);
    // au repos, 30 images par seconde suffisent : la batterie dit merci
    if (board === this.board && !this.classes && !this.file.length && this.tranquille() && dt < 0.03) return;
    this.mesurerVitesse(t - this.avant);
    this.avant = t;
    if (board !== this.board) this.accrocher(board, pane);
    else if (moving) this.suivreEtat();
    if (this.file.length) this.evenements();
    if (this.classes) { this.classes = false; this.marques.maj(board, (x, y) => this.sol(x, y)); }
    this.avancer(dt);
    this.cadrer(dt);
    this.rendu.shadowMap.needsUpdate = !(this.pair ^= 1) || this.tout; this.tout = false; // ombres une image sur deux
    this.rendu.render(this.scene, this.cam);
  }
  // appareil trop lent pendant les animations : on baisse la finesse, et on s'en souvient
  mesurerVitesse(ms) {
    if (ms > 200 || this.tranquille() || this.niveau >= QUALITE.length - 1) { this.images = this.duree = 0; return; }
    this.duree += ms;
    if (++this.images < 45) return;
    if (this.duree / this.images > 27) { this.niveau++; try { localStorage.setItem('jb-qualite', this.niveau); } catch {} this.dpr = 0; }
    this.images = this.duree = 0;
  }
  tranquille() { for (const o of this.persos.values()) if (o.file.length || o.p.act || o.vol) return false; return !this.effets.vols.length && !this.effets.taches.length && !this.effets.feu.l.length && !this.tremble && this.calmeCam; }
  quitter() { this.board = null; this.ecoute.disconnect(); this.toile.remove(); this.noms.remove(); }

  // un nouveau dessin de la page : on remet la toile dedans et on compare
  accrocher(board, pane) {
    this.board = board; this.pane = pane;
    pane.classList.add('relief');
    pane.prepend(this.toile); pane.append(this.noms);
    this.ecoute.disconnect(); this.ecoute.observe(board, { subtree: true, attributes: true, attributeFilter: ['class'] });
    this.x0 = bord(); this.y0 = bord(); this.w = largeurCarte(); this.H = hauteurCarte();
    Object.assign(board.style, { width: this.w * U + 'px', height: this.H * U + 'px' });
    this.terrain();
    this.unites();
    this.choses();
    this.etiquettes();
    this.classes = true; this.mesurer(true);
  }

  // ---------- terrain ----------
  terrain() {
    const m = s.mission, c = m?.carte ?? carteDuel(), tous = [], vivants = new Set(s.walls);
    for (const [x, y, a, b] of c?.segments ?? hallSegments) {
      if (x === a) { for (let i = y; i < b; i++) if (vivants.has(edge(x - 1, i, x, i))) tous.push(`v,${x},${i}`); }
      else for (let i = x; i < a; i++) if (vivants.has(edge(i, y - 1, i, y))) tous.push(`h,${i},${y}`);
    }
    // un plan plus grand que le plateau : on ne garde que ce qui est dessus
    const dans = (v, a, n) => v >= a && v < a + n, murs = tous.filter(k => { const [o, x, y] = k.split(','); return o === 'v' ? dans(+y, this.y0, this.H) && dans(+x, this.x0, this.w + 1) : dans(+x, this.x0, this.w) && dans(+y, this.y0, this.H + 1); });
    const carte = { nom: m?.nom || c?.nom || 'Hangar 17', cle: m ? 'mission' : s.carte?.startsWith?.('{') ? 'perso' : s.carte || 'hangar', theme: m ? m.theme || 'hangar' : s.carte || 'hangar', zones: m ? null : { attack: deployZones.attack, defense: deployZones.defense },
      mission: m ? { id: m.id, type: m.type, ici: m.ici, lieu: m.carteId, salle: m.salles?.[m.ici]?.nom, points: m.points, zone: m.zone, sortie: m.sortie, portes: portesSalle().map(d => ({ ...d, ouverte: !!this.board.querySelector(`[data-pos="${d.cases[0].x},${d.cases[0].y}"] .porte.ouverte, [data-pos="${d.cases[1].x},${d.cases[1].y}"] .porte.ouverte`) })) } : null,
      x0: this.x0, y0: this.y0, w: this.w, h: this.H, murs, caisses: s.crates.slice(), posees: s.posees || [], vehicules: vehiculesCarte().map(v => ({ nom: v.name, x: v.x, y: v.y, w: v.w, h: v.h, cells: v.cells })),
      hauteurs: c?.hauteurs, escaliers: c?.escaliers, trous: c?.trous, boues: c?.boues, sites: m ? null : c?.sites ?? this.sitesHangar() };
    const sig = JSON.stringify([carte.nom, carte.cle, m?.ici, this.x0, this.w, this.H, c?.segments, carte.vehicules.map(v => [v.x, v.y])]) + [...(c?.trous || [])] + [...(c?.hauteurs || [])];
    if (sig !== this.sig) {
      this.sig = sig;
      this.decor?.detruire();
      for (const o of this.persos.values()) o.p.detruire();
      this.persos.clear();
      this.decor = new Decor(carte);
      this.scene.add(this.decor.racine);
      this.scene.background = null;
      this.rayon = Math.hypot(this.w, this.H) * 0.5 + 1; this.soleil.viser(this.x0 + this.w / 2, this.y0 + this.H / 2, this.rayon); this.lumiere = '';
      this.toile.style.background = `linear-gradient(${this.decor.theme.ciel},#fff8e4)`;
      this.ici = null;
    } else for (const q of this.decor.maj(carte)) this.cassures.push(q);
  }
  cassures = [];
  sitesHangar() { const z = {}; for (const b of this.board.querySelectorAll('.cell.site')) { const [x, y] = place(b.dataset.pos), n = /Site (\w)/.exec(b.getAttribute('aria-label'))?.[1]; if (!n) continue; const q = z[n] ||= { a: x, b: y, c: x, d: y }; q.a = Math.min(q.a, x); q.b = Math.min(q.b, y); q.c = Math.max(q.c, x); q.d = Math.max(q.d, y); } return Object.fromEntries(Object.entries(z).map(([n, q]) => [n, { x: q.a, y: q.b, w: q.c - q.a + 1, h: q.d - q.b + 1 }])); }

  // ---------- unités ----------
  // la page dit qui est visible (placement secret, manche finie…) ; l'état dit comment il est
  unites() {
    const la = new Map();
    for (const n of this.board.querySelectorAll('.cell>.pawn[data-unit]')) la.set(n.dataset.unit, place(n.parentNode.dataset.pos));
    for (const v of s.units) if (v.aTerre) la.set(v.id, [v.x, v.y]);
    const manche = `${s.round} ${s.mission?.ici ?? ''}`;
    this.anciens = this.copie || []; this.memeManche = manche === this.manche; this.manche = manche;
    this.copie = s.units.map(u => ({ id: u.id, t: u.t, x: u.x, y: u.y, w: u.w, hp: u.hp, armor: u.armor, watch: u.watch, blind: u.blind, dog: u.dog, inv: [...u.inv], aTerre: !!u.aTerre }));
    for (const [id, [x, y]] of la) {
      const v = unit(id);
      let o = this.persos.get(id);
      if (o && (o.dog !== !!v.dog || o.parti)) { o.p.detruire(); this.persos.delete(id); o = null; }
      if (!o) {
        o = { id, p: creerPerso(v), x, y, file: [], dog: !!v.dog, arrive: 0 };
        o.p.racine.position.copy(this.pos({ x, y }));
        this.scene.add(o.p.racine); this.persos.set(id, o);
      } else if (!this.memeManche || s.stage !== 'play') { if (o.x !== x || o.y !== y) { o.x = x; o.y = y; o.file = []; o.vol = null; o.arrive = 0; o.p.racine.position.copy(this.pos({ x, y })); } }
      else this.rejoindre(o, x, y);
      o.p.habiller(v);
      o.sort = v;
    }
    for (const [id, o] of this.persos) if (!la.has(id) && !o.parti) {
      const v = unit(id);
      if (this.memeManche && s.stage === 'play' && v && !alive(v) && !v.evacue) o.parti = { attendre: true, t: 0 };
      else { o.p.detruire(); this.persos.delete(id); if (v?.evacue) this.effets.pouf(this.pos(o, 0.5)); }
    }
  }
  // où il doit aller : à pied s'il est à côté (ou en chemin), sinon il s'y retrouve
  rejoindre(o, x, y) {
    const f = o.file.at(-1) || o;
    if (f.x === x && f.y === y) return;
    if (o.vol) return void (o.x = x, o.y = y);
    const d = Math.abs(f.x - x) + Math.abs(f.y - y);
    if (d <= 2) o.file.push({ x, y }); else if (!this.file.length) { o.file = []; o.x = x; o.y = y; o.p.racine.position.copy(this.pos({ x, y })); } else o.suite = { x, y };
  }
  marcher(id, p) { const o = this.persos.get(id); if (o && !o.parti) this.rejoindre(o, p.x, p.y); }
  // replay : le trajet complet, depuis sa première case
  chemin(id, path) {
    const o = this.persos.get(id);
    if (!o || o.parti || path.length < 2) return;
    Object.assign(o, { x: path[0].x, y: path[0].y, vol: null, suite: null, file: path.slice(1).map(p => ({ x: p.x, y: p.y })) });
    o.p.racine.position.copy(this.pos(o));
  }
  suivreEtat() { if (s.mission) for (const v of s.units) { const o = this.persos.get(v.id); if (o && alive(v) && (v.x !== o.x || v.y !== o.y)) this.rejoindre(o, v.x, v.y); } }
  // jetpack : un arc au-dessus de tout ; lasso : traîné de case en case
  voler(id, a, b, ms) { const o = this.persos.get(id); if (!o) return; o.file = []; o.suite = null; o.vol = { pts: [this.pos(a), this.pos(b)], t: 0, d: ms / 1000, h: 1.7, allure: 'vol' }; o.x = b.x; o.y = b.y; o.p.capVoulu = Math.atan2(b.x - a.x, b.y - a.y); }
  tirer(id, pts, delai) { const o = this.persos.get(id); if (!o) return; o.file = []; o.suite = null; o.vol = { pts: pts.map(p => this.pos(p)), t: -delai / 1000, d: 0.16 * (pts.length - 1), h: 0, allure: 'tire' }; o.x = pts.at(-1).x; o.y = pts.at(-1).y; }

  // court arrêt sur image au moment d'un gros choc
  figer(ms) { if (!calme.matches) this.gel = Math.max(this.gel || 0, ms / 1000); }
  avancer(dt) {
    if (this.gel > 0) { this.gel -= dt; dt *= 0.08; }
    this.effets.maj(dt); this.decor?.animer(dt);
    this.marques.m.uniforms.t.value += dt;
    for (const o of this.objets.values()) o.maj?.(dt);
    for (const [id, o] of this.persos) {
      const p = o.p, q = p.racine.position, v = o.sort;
      let allure = v?.aTerre ? 'aTerre' : v?.watch != null ? 'garde' : 'repos', cap = v?.watch != null && !v.dog ? [0, 1, 2, 3, 4, 5, 6, 7].map(d => Math.PI - d * Math.PI / 4)[v.watch] : v?.w === 'Bouclier' && v.shield != null ? Math.PI - v.shield * Math.PI / 4 : p.cap;
      if (o.suite && !this.file.length) { o.x = o.suite.x; o.y = o.suite.y; q.copy(this.pos(o)); o.suite = null; }
      if (o.vol) {
        const w = o.vol, n = w.pts.length - 1; w.t += dt;
        const u = borne(w.t / w.d) * n, i = Math.min(n - 1, Math.floor(u)), f = n === 1 ? doux(u - i) : u - i;
        q.lerpVectors(w.pts[i], w.pts[i + 1], f); if (w.h) q.y += w.h * Math.sin(Math.PI * f);
        if (w.t > 0) allure = w.allure;
        if (w.t >= w.d) { o.vol = null; this.effets.poussiere(q.clone()); p.capVoulu = null; if (o.file.length) o.file = []; }
      } else if (o.file.length) {
        const b = o.file[0], c = this.pos(b), dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz), v2 = (o.file.length > 1 ? 7.5 : 5.4) * dt;
        allure = 'course'; if (d > 0.02) o.dir = Math.atan2(dx, dz);
        cap = o.dir; p.capVoulu = null;
        if (d <= v2) { q.copy(c); o.x = b.x; o.y = b.y; o.file.shift(); o.pas = 0.12; }
        else { q.x += dx / d * v2; q.z += dz / d * v2; q.y += (c.y - q.y) * Math.min(1, v2 / d); }
        if ((o.poudre = (o.poudre || 0) - dt) < 0) { o.poudre = 0.13; this.effets.poussiere(q.clone(), 2); }
      } else if (o.pas > 0) { o.pas -= dt; allure = 'course'; cap = o.dir; }
      // il arrive en tombant du ciel, l'un après l'autre
      if (o.arrive !== undefined) { o.arrive += dt; const u = borne(o.arrive / 0.42); if (u < 1) q.y = this.sol(o.x, o.y) + (1 - u * u) * 3; else { q.y = this.sol(o.x, o.y); delete o.arrive; p.pose.ec = -0.35; this.effets.poussiere(q.clone(), 5); } }
      p.allure = allure;
      cap = p.capVoulu ?? cap;
      let e = ((cap - p.angle + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      p.angle += e * (1 - Math.exp(-16 * dt));
      p.maj(dt * 1000);
      if (o.parti) this.partir(id, o, dt);
    }
    this.placerNoms();
  }
  // mis hors de combat : il tombe au moment de l'impact, reste un instant, puis disparaît
  partir(id, o, dt) {
    if (o.parti.attendre) { if (this.file.length) return; o.parti.attendre = false; o.p.jouer(o.parti.geste || 'mort', { delai: o.parti.delai || 0 }); }
    if (o.p.mort || o.dog && (o.parti.t += dt * 0.5) > 1) o.parti.t += dt;
    if (o.parti.t > 1.1) { this.effets.pouf(this.pos(o, 0.3)); o.p.detruire(); this.persos.delete(id); o.nom?.remove(); }
  }

  // ---------- ce qui se passe ----------
  recevoir(events, network) { const l = events.filter(e => !this.vus.has(e) && Date.now() - e.time < 1500); l.forEach(e => this.vus.add(e)); if (l.length) this.file.push({ lot: l, network }); }
  evenements() {
    const f = this.file; this.file = [];
    let fin = 0;
    for (const x of f) {
      if (x.grenade) { jouerGrenade(this, ...x.grenade); fin = Math.max(fin, x.grenade[3] ? 800 : 0); continue; }
      const { morts, duree } = jouerEvenements(this, x.lot, this.anciens || [], this.copie || [], { feu: this.effets.cases.feu, reseau: x.network });
      fin = Math.max(fin, duree);
      for (const [id, m] of morts) { const o = this.persos.get(id); if (o?.parti?.attendre) Object.assign(o.parti, m); else if (o && x.network) o.parti = { ...m, attendre: true, t: 0 }; }
    }
    for (const q of this.cassures.splice(0)) this.effets.apres(fin, () => { q.tomber?.(); this.effets.debris(V3(q.x, 0.3, q.z), q.couleurs, q.quoi === 'caisse' ? 14 : 24); });
  }

  // ---------- objets au sol, pièges, bombe, feu, fumée ----------
  choses() {
    const voulu = new Map(), met = (cle, k, x, y, o = {}) => voulu.set(cle, { k, x, y, ...o }), cache = ['pose', 'deploy'].includes(s.stage);
    if (!cache) (s.drops || []).forEach(o => met(`d${o.k}${o.x},${o.y}`, o.k, o.x, o.y, { sol: 1 }));
    if (s.test?.armure) { if (!s.armureMilieu) met('milieu', 'Armure du milieu', CASH.x, CASH.y, { sol: 1, grand: 1 }); }
    else if (s.brief && !s.mission) met('mallette', 'Mallette', CASH.x, CASH.y, { sol: 1 });
    for (const p of s.pieges || []) met(`p${p.k}${p.x},${p.y}${p.owner}`, p.k, p.x, p.y, { camp: p.owner, piege: 1, arme: p.arme });
    for (const t of ['J', 'B']) { const d = s.drapeaux?.[t]; if (d && !d.p) met('drapeau' + t + d.x + ',' + d.y, 'Drapeau ' + t, d.x, d.y, { grand: 1 }); }
    const f = this.board.querySelector('.cell.aPoser[data-objet]');
    if (f) { const [x, y] = place(f.dataset.pos); met('fantome' + f.dataset.objet + x + ',' + y, f.dataset.objet, x, y, { piege: 1 }); }
    if (s.bomb) met('bombe', 'Bombe', s.bomb.x, s.bomb.y, { grand: 1.5 });
    for (const e of s.pending || []) met(`g${e.type}${e.x},${e.y}`, e.type, e.x, e.y, { attente: 1 });
    for (const [k, o] of this.objets) if (!voulu.has(k)) { this.scene.remove(o.g); this.objets.delete(k); }
    for (const [cle, o] of voulu) {
      const a = this.objets.get(cle);
      if (a && a.o.arme === o.arme) continue;
      if (a) this.scene.remove(a.g); // la mine vient de s'armer : elle change d'aspect
      const etat = cle === 'bombe' ? 'bombe' : o.attente ? 'attente' : o.piege ? (o.arme ? 'arme' : 'piege') : 'sol', g = new T.Group(), m = creerObjet(existe(o.k) ? o.k : 'Kit', M.jouet, etat);
      m.scale.setScalar(o.grand || (o.piege ? 2.2 : 1.35));
      g.add(m); g.position.copy(this.pos(o));
      if (o.camp) { const r = new T.Mesh(new T.RingGeometry(0.36, 0.44, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: C[o.camp].base })); r.position.y = 0.02; g.add(r); }
      this.scene.add(g); this.objets.set(cle, { g, o, maj: m.userData.maj });
    }
    const cases = type => (s.effects || []).filter(e => e.type === type).flatMap(e => e.cells).filter(k => { const [x, y] = place(k); return x >= this.x0 && y >= this.y0 && x < this.x0 + this.w && y < this.y0 + this.H; });
    this.effets.majCases({ feu: cases('fire'), fumee: cases('smoke') });
  }

  // ---------- noms, vie, textes : de la page, au-dessus de la 3D ----------
  etiquettes() {
    const garde = new Set();
    for (const [id, o] of this.persos) {
      const v = unit(id); if (!v || o.parti) continue;
      const n = o.nom ||= document.createElement('div'), pion = this.board.querySelector(`.cell>.pawn[data-unit="${CSS.escape(id)}"]`);
      n.className = `reliefNom ${v.t}${id === selected ? ' choisi' : ''}`;
      const b = document.createElement('b'), vie = document.createElement('i');
      b.textContent = v.dog ? 'C' + id.slice(-1) : id;
      const tmp = v.dopeHp || 0;
      for (let i = 0; i < pvMax(v); i++) vie.append(Object.assign(document.createElement('u'), { className: i < v.hp - tmp ? 'plein' : '' }));
      for (let i = 0; i < tmp; i++) vie.append(Object.assign(document.createElement('u'), { className: 'bonus' }));
      for (let i = 0; i < v.armor; i++) vie.append(Object.assign(document.createElement('u'), { className: 'armure' }));
      const total = pvMax(v) + tmp + v.armor;
      if (total > 6) vie.replaceChildren(Object.assign(document.createElement('s'), { textContent: v.hp }), ...[...vie.children].filter(e => e.className === 'plein').slice(0, 1), ...(v.armor ? [Object.assign(document.createElement('s'), { textContent: v.armor }), vie.lastChild] : []));
      n.style.setProperty('--n', total > 6 ? 5 : total);
      n.classList.toggle('epuise', !!v.epuise);
      const etats = v.dope > 0 ? [Object.assign(document.createElement('em'), { textContent: Math.min(2, v.dope) })] : [];
      n.replaceChildren(b, vie, ...etats, ...[...(pion?.querySelectorAll('.nomPion,.paPion,.alerteStress,.marqueCible,.dazzled,.stressPion,.watchArrow') || [])].map(e => e.cloneNode(true)), ...[...(pion?.parentNode.querySelectorAll(':scope>.prevision') || [])].map(e => e.cloneNode(true)));
      if (v.aTerre) n.append(Object.assign(document.createElement('em'), { textContent: v.aTerre.reste }));
      if (!n.isConnected) this.noms.append(n);
      garde.add(n);
    }
    for (const n of [...this.noms.querySelectorAll('.reliefNom')]) if (!garde.has(n)) n.remove();
    // portes et repères de mission
    for (const n of this.noms.querySelectorAll('.reliefRepere')) n.remove();
    for (const e of this.board.querySelectorAll('.cell>.porte,.cell>.marqueur,.cell>.groundIcon .lootCount,.cell .retourArmure')) {
      const n = document.createElement('div'), [x, y] = place(e.closest('.cell').dataset.pos), c = e.cloneNode(true), cote = e.dataset.cote;
      n.className = 'reliefRepere'; n.append(c);
      n.p = V3(x + (cote === 'est' ? 1.1 : cote === 'ouest' ? -0.1 : cote ? 1 : 0.5), 0.35, y + (cote === 'sud' ? 1.1 : cote === 'nord' ? -0.1 : cote ? 1 : 0.5));
      this.noms.append(n);
    }
    // feu et fumée : le nombre de tours qui restent, une fois par nuage
    for (const e of s.effects || []) {
      const l = e.cells.map(place).filter(([x, y]) => x >= this.x0 && y >= this.y0 && x < this.x0 + this.w && y < this.y0 + this.H);
      if (!l.length) continue;
      const n = document.createElement('div'), m = i => l.reduce((t, c) => t + c[i], 0) / l.length + 0.5;
      n.className = 'reliefRepere'; n.append(Object.assign(document.createElement('span'), { className: 'effectCount', textContent: e.left }));
      n.p = V3(m(0), 0.5, m(1)); this.noms.append(n);
    }
  }
  etiquette(p, lignes, classe) {
    const n = document.createElement('div'); n.className = 'reliefTexte ' + classe; n.p = p.clone();
    for (const [t, c] of lignes) n.append(Object.assign(document.createElement('span'), { textContent: t, style: `color:${c}` }));
    this.noms.append(n);
    n.animate(calme.matches ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 0, translate: '0 14px', scale: 0.4 }, { opacity: 1, translate: '0 -6px', scale: 1.25, offset: 0.14 }, { translate: '0 0', scale: 1, offset: 0.26 }, { opacity: 1, translate: '0 -8px', offset: 0.76 }, { opacity: 0, translate: '0 -26px' }], { duration: 1150 }).onfinish = () => n.remove();
  }
  ecran(p) { const q = p.clone().project(this.cam); return { x: (q.x * 0.5 + 0.5) * this.l, y: (0.5 - q.y * 0.5) * this.h }; }
  placerNoms() {
    for (const [, o] of this.persos) if (o.nom) { const q = o.p.racine.position, e = this.ecran(V3(q.x, q.y - 0.02, q.z + 0.42)); o.nom.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px) translate(-50%,-50%)`; o.nom.hidden = !!o.parti; }
    for (const n of this.noms.children) if (n.p) { const e = this.ecran(n.p); n.style.left = e.x + 'px'; n.style.top = e.y + 'px'; }
  }

  // ---------- caméra ----------
  mesurer(force) {
    const l = this.pane.clientWidth, h = this.pane.clientHeight, [fin, ombre] = QUALITE[this.niveau], dpr = Math.min(devicePixelRatio || 1, fin);
    if (!force && l === this.l && h === this.h && this.dpr) return;
    if (l !== this.l || h !== this.h || dpr !== this.dpr) { this.l = l; this.h = h; this.dpr = dpr; this.tout = true; this.rendu.setPixelRatio(dpr); this.soleil.finesse(ombre); this.rendu.setSize(l, h, true); this.cam.aspect = l / h; this.cam.updateProjectionMatrix(); this.ici = null; }
    this.noms.style.setProperty('--case', '0px');
    this.viser();
  }
  // ce qu'on regarde : tout le plateau, ou la zone choisie par camera.js (vue rapprochée, très grande carte)
  viser() {
    if (!this.l || !this.h) return;
    const vue = Camera.lire();
    if (vue.k) { const el = 0.92; this.but = { x: vue.x, z: vue.y, el, d: this.h / (2 * Math.tan(FOV * Math.PI / 360) * vue.k) }; return; }
    const m = 0.66, a = this.x0 - m, b = this.x0 + this.w + m, c = this.y0 - m, d = this.y0 + this.H + m, cam = this.cam.clone(), pts = [[a, -0.4, d], [b, -0.4, d], [a, 0, c], [b, 0, c], [this.x0 + 0.5, 1.5, this.y0 + 0.5], [this.x0 + this.w - 0.5, 1.5, this.y0 + 0.5]].map(p => V3(...p));
    // plus la fenêtre est haute, plus on regarde d'en haut
    const r = this.h / this.l, ratio = (this.H + 2 * m) / (this.w + 2 * m), el = borne(Math.asin(borne(r / ratio * 0.92, 0.6, 0.93)), 0.72, 1.2);
    let x = (a + b) / 2, z = (c + d) / 2, bas = 4, haut = 220;
    const regler = D => { this.poserCam(cam, { x, z, d: D, el }); return pts.map(p => p.clone().project(cam)); };
    for (let i = 0; i < 26; i++) {
      const D = (bas + haut) / 2, q = regler(D), ys = q.map(p => p.y), xs = q.map(p => Math.abs(p.x)), my = (Math.max(...ys) + Math.min(...ys)) / 2;
      z -= my * D * Math.tan(FOV * Math.PI / 360) / Math.sin(el) * 0.6;
      if (Math.max(...xs) > 0.985 || (Math.max(...ys) - Math.min(...ys)) / 2 > 0.975) bas = D; else haut = D;
      if (i === 12) { bas *= 0.7; haut *= 1.4; }
    }
    this.but = { x, z, d: haut, el };
  }
  poserCam(cam, b) { cam.position.set(b.x, Math.sin(b.el) * b.d, b.z + Math.cos(b.el) * b.d); cam.lookAt(b.x, 0, b.z); cam.updateMatrixWorld(); }
  cadrer(dt) {
    this.mesurer();
    if (Camera.lire().k) this.viser();
    const b = this.but;
    if (!this.ici) this.ici = { ...b };
    const k = calme.matches ? 1 : 1 - Math.exp(-9 * dt), i = this.ici;
    let reste = 0;
    for (const n of ['x', 'z', 'd', 'el']) { reste += Math.abs(b[n] - i[n]); i[n] += (b[n] - i[n]) * k; }
    this.calmeCam = reste < 0.01;
    this.poserCam(this.cam, i);
    this.cam.near = Math.max(0.5, i.d - 40); this.cam.far = i.d + 60; this.cam.updateProjectionMatrix();
    this.projeter();
    this.eclairerVue(i);
    if (this.tremble > 0.002) { const f = this.tremble; this.cam.position.x += (Math.random() - 0.5) * f; this.cam.position.y += (Math.random() - 0.5) * f; this.cam.updateMatrixWorld(); this.tremble *= Math.exp(-8 * dt); } else this.tremble = 0;
  }
  // sur une grande carte, les ombres ne sont calculées que là où l'on regarde
  eclairerVue(i) {
    const r = Math.ceil(i.d * Math.tan(FOV * Math.PI / 360) * Math.max(1.35, this.l / this.h) + 2), cle = r < this.rayon * 0.8 ? [Math.round(i.x / 2) * 2, Math.round(i.z / 2) * 2, r + 1] : [this.x0 + this.w / 2, this.y0 + this.H / 2, this.rayon];
    if (cle.join() !== this.lumiere) { this.lumiere = cle.join(); this.soleil.viser(...cle); this.tout = true; }
  }
  // pose le plateau de la page exactement sur le sol : chaque bouton couvre sa case
  projeter() {
    const m = new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse).elements, { l, h, x0, y0 } = this;
    const col = (a, b, c) => { const X = m[a] * b, Y = m[a + 1] * b, W = m[a + 3] * b; return [0.5 * l * (X + W), 0.5 * h * (W - Y), 0, W]; };
    const px = col(0, 1 / U), py = col(8, 1 / U), o = [0, 1, 3].map(i => m[i] * x0 + m[8 + i] * y0 + m[12 + i]);
    const e = [0.5 * l * (o[0] + o[2]), 0.5 * h * (o[2] - o[1]), 0, o[2]], v = [...px, ...py, 0, 0, 1, 0, ...e].map(n => +(n / o[2]).toPrecision(9));
    const t = `matrix3d(${v.join()})`;
    if (t !== this.derniere || this.board.style.transform !== t) this.board.style.transform = this.derniere = t;
    this.noms.style.setProperty('--case', Math.abs(this.ecran(V3(this.but.x + 1, 0, this.but.z)).x - this.ecran(V3(this.but.x, 0, this.but.z)).x).toFixed(1) + 'px');
  }
  // ---------- toucher un personnage plutôt que la case derrière lui ----------
  toucher(ev) {
    const bouton = ev.target.closest?.('.board>.cell');
    if (!bouton || bouton.parentNode !== this.board || ev.detail === 0) return null;
    const r = this.toile.getBoundingClientRect(), X = ev.clientX - r.left, Y = ev.clientY - r.top, [cx, cy] = place(bouton.dataset.pos);
    let mieux = null;
    for (const [id, o] of this.persos) {
      if (o.parti || (o.x === cx && o.y === cy)) { if (!o.parti) return null; continue; }
      const q = o.p.racine.position, b = this.ecran(q), h = this.ecran(V3(q.x, q.y + 1.35, q.z)), large = Math.abs(this.ecran(V3(q.x + 0.34, q.y, q.z)).x - b.x);
      if (Math.abs(X - b.x) < large && Y < b.y && Y > h.y && (!mieux || q.z > mieux.z)) mieux = { z: q.z, x: o.x, y: o.y, id };
    }
    const vers = mieux && this.board.querySelector(`[data-pos="${mieux.x},${mieux.y}"]`);
    if (!vers || bouton.matches('.walkRange,.walkNext,.move,.target,.lassoPath,.watchOption')) return this.colline(X, Y, bouton);
    return vers;
  }
  colline(X, Y, bouton) { // le dessus d'une butte est plus haut que le plateau de la page
    if (!this.decor.c.hauteurs?.size) return null;
    const p = V3(X / this.l * 2 - 1, 1 - Y / this.h * 2, 0.5).unproject(this.cam), d = p.sub(this.cam.position).normalize(), t = (0.42 - this.cam.position.y) / d.y, q = this.cam.position.clone().addScaledVector(d, t), k = `${Math.floor(q.x)},${Math.floor(q.z)}`;
    return this.decor.c.hauteurs.has(k) && k !== bouton.dataset.pos ? this.board.querySelector(`[data-pos="${k}"]`) : null;
  }
}

// ---------- branchement ----------
const permis = () => { try { return localStorage.getItem(CLE) !== 'plat'; } catch { return true; } };
function possible() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } }
if (permis() && possible()) try {
  const vue = new Vue(), ancien = { draw: combatFX.draw, reset: combatFX.reset, grenade: combatFX.grenade };
  document.body.classList.add('enRelief');
  combatFX.draw = (board, events, state, network = false) => vue.recevoir(events, network);
  combatFX.grenade = (board, a, b, k, vol) => { vue.file.push({ grenade: [{ x: a.x, y: a.y, id: a.id }, { x: b.x, y: b.y }, k, vol] }); };
  combatFX.reset = () => { vue.file = []; };
  let renvoi = false;
  document.addEventListener('click', ev => {
    if (renvoi || !vue.board) return;
    const vers = vue.toucher(ev);
    if (!vers) return;
    ev.stopPropagation(); ev.preventDefault();
    renvoi = true; try { vers.click(); } finally { renvoi = false; }
  }, true);
  vue.toile.addEventListener('webglcontextlost', e => { e.preventDefault(); });
  window.Relief = { actif: true, vue, marcher: (id, p) => vue.marcher(id, p), chemin: (id, l) => requestAnimationFrame(() => vue.chemin(id, l)), regler };
  if (s?.units && document.querySelector('.board')) window.render?.();
} catch (e) { console.warn('Vue en relief indisponible', e); document.body.classList.remove('enRelief'); }
window.Relief ||= { actif: false, marcher() {}, chemin() {}, regler };
function regler(v) { try { localStorage.setItem(CLE, v); } catch {} location.reload(); }
