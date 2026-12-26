// ÉVÉNEMENTS : traduit ce que le moteur de jeu annonce (tirs, dégâts, objets…) en gestes et en effets.
// Remplace combat-fx.js quand la vue en relief est active. `v` = la vue (jeu.js) : v.effets, v.perso(id), v.pos(p, hauteur).
// Un coup se lit dans cet ordre : alerte → geste → départ → trajet → choc → texte et réaction → chute.
/* global s, net, watchCells */
import { T, C } from './style.js';
import { Effets } from './effets.js';
import { IMAGE } from './effets/particules.js';
import * as O from './effets/objets.js';

const cle = p => p.x + ',' + p.y, meme = (p, q) => p.x === q.x && p.y === q.y, angle = (a, b) => (meme(a, b) ? null : Math.atan2(b.x - a.x, b.y - a.y)), loin = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const partie = () => (typeof s !== 'undefined' && s?.units ? s : null), enLigne = () => !!(typeof net !== 'undefined' && net?.replaying);
const V3 = (x, y, z) => new T.Vector3(x, y, z);
// couleurs des textes ; la classe donnée à v.etiquette permet à relief.css de les grossir
const ARM = '#83d5ff', PV = '#ff8675', INFO = '#fff2cd', VERT = '#9fe6b0', ROUGE = '#ffb49a';
const COULEURS = { dope: VERT, heal: VERT, taser: '#ffe066', wire: '#d4dbe0', belt: PV, beltShot: PV, mine: '#ff8b38', mineSet: '#ffbd60', wireSet: '#d4dbe0', crateSet: '#e3b23c', crateOff: '#e3b23c', breach: '#c3ccd4', blocked: '#d7f0ff' };
const SIGNES = { ALERTE: ['alerte', '#d6201c', '#fff3a0'], 'DRAPEAU PRIS': ['etoile', '#e07a08', '#ffe14d'], 'DRAPEAU SAUVÉ': ['coche', '#1f9f58', '#eaffea'], 'RELEVÉ': ['coeur', '#e0264a', '#ffb3c0'], 'ÉVACUÉ': ['coche', '#1f9f58', '#eaffea'], 'VA CRAQUER': ['foudre', '#7a3fb0', '#f0d9ff'], CRAQUE: ['foudre', '#7a3fb0', '#f0d9ff'] };
// certains gestes viennent d'un autre fichier : on prend le premier qui existe
const GESTES = { lasso: ['lasso', 'lancer'], piege: ['piege', 'pose'], breche: ['breche', 'pose'], soigner: ['soigner', 'donner', 'ramasse'], donner: ['donner', 'ramasse'], electrocute: ['electrocute', 'taser'], bloque: ['bloque', 'armure'] };
const tombes = new WeakSet(), comptes = new WeakMap(), TEINTES = { J: [C.J.clair, C.J.ombre], B: [C.B.clair, C.B.ombre] };

// ---------- petites aides ----------
const bout = (v, id, nom, p, h) => { const o = id && v.perso(id); return o ? o.ancre(nom) : v.pos(p, h); };
const corps = (v, id, p) => { const o = id && v.persos.get(id); if (!o) return v.pos(p, 0.55); const q = o.p.racine.position; return V3(q.x, q.y + (o.dog ? 0.36 : 0.62), q.z); };
function geste(v, id, nom, delai = 0, o = {}) {
  const p = id && v.perso(id); if (!p) return;
  v.effets.apres(delai, () => { if (tombes.has(p) || p.mort) return; const n = p.anims ? (GESTES[nom] || [nom]).find(k => k in p.anims) : nom === 'electrocute' ? 'touche' : nom; if (n) p.jouer(n, o); });
}
const texte = (v, id, p, lignes, delai, classe) => v.effets.apres(delai, () => { const q = v.persos.get(id)?.p.racine.position; v.effets.texte(q ? V3(q.x, q.y + 1.5, q.z) : v.pos(p, 1.5), lignes, 0, classe); });
const objet = (v, debut) => { for (const [k, o] of v.objets || []) if (k.startsWith(debut)) return o; };
const cacher = (v, g, delai, f) => { if (!g) return; g.visible = false; v.effets.apres(delai, () => { g.visible = true; f?.(g); }); };
const ENTRE = new Set(['damage', 'blocked', 'rpg', 'fire']); // ce qui découle d'une cause

// lot : événements d'un même coup. avant / apres : copies des unités (identiques en ligne, où l'état n'est pas encore à jour).
// Rend { morts: Map(id → { delai, geste }), duree : moment où les caisses cassent }
export function jouerEvenements(v, lot, avant, apres, enAttente = {}) {
  const E = v.effets, S = partie(), reseau = enAttente.reseau ?? enLigne(), morts = new Map(), doubles = new Map(), faits = new Map(), unites = new Map();
  const tour = v.tourAvant ?? S?.turn, debut = E.lance || 0; E.lance = 0;

  // ---------- qui est où, avec combien de vie ----------
  if (reseau) {
    let m = comptes.get(avant); if (!m) comptes.set(avant, m = new Map());
    for (const [id, o] of v.persos) { const u = o.sort || {}, p = o.file?.at(-1) || o; if (!m.has(id)) m.set(id, { id, t: u.t || id[0], w: u.w, dog: u.dog || o.dog, watch: u.watch, hp: u.hp || 0, armor: u.armor || 0 }); const z = m.get(id); z.x = p.x; z.y = p.y; if (z.hp > 0) unites.set(id, z); }
  } else {
    const partants = lot.filter(e => e.kind === 'jetpack' || e.kind === 'lasso').map(e => (e.kind === 'lasso' ? e.b : e.a));
    for (const a of avant) if (a.hp > 0 || a.aTerre) { const z = apres.find(u => u.id === a.id), p = z && !partants.some(q => meme(q, a)) ? z : a; unites.set(a.id, { ...a, x: p.x, y: p.y, fin: z, perd: z ? Math.max(0, a.armor - z.armor) : 0 }); }
    for (const z of apres) if (!unites.has(z.id) && z.hp > 0) unites.set(z.id, { ...z, fin: z, perd: 0 });
  }
  const qui = p => { let r; for (const u of unites.values()) if (meme(u, p) && (!r || r.tombe || (!r.perd && u.perd))) r = u; return r; };
  for (const e of lot) if (e.kind === 'shot') { const k = cle(e.a), l = doubles.get(k) || []; if (!l.some(p => meme(p, e.b))) l.push(e.b); doubles.set(k, l); }

  // ---------- la chaîne des causes ----------
  // cause = ce qui vient de se passer : { type, fin (moment du choc), quand(case) } ; la suivante attend que l'œil ait suivi
  let cause = null, casse = 0, pas = 0, porteur = null, corde = null;
  const trajet = lot.filter(e => e.kind === 'drag');
  const depart = (ecart = 260) => (!cause ? debut : ['lasso', 'jetpack'].includes(cause.type) ? cause.fin : cause.fin + ecart);
  const pose = (type, fin, o = {}) => { casse = Math.max(casse, fin); return (cause = { type, fin, quand: () => fin, ...o }); };
  const suites = i => { const l = []; for (let j = i + 1; j < lot.length && ENTRE.has(lot[j].kind); j++) l.push(lot[j]); return l; };
  const pare = i => suites(i).some(q => q.txt === 'BLOQUÉ');
  const tuer = (u, d, g) => {
    if (u.tombe) return; u.tombe = true; u.hp = 0;
    const p = v.perso(u.id), nom = p?.anims && !(g in p.anims) ? 'mort' : g;
    morts.set(u.id, { delai: d, geste: nom });
    if (p) E.apres(d, () => { tombes.add(p); p.jouer(nom); O.fin(E, p, g, u.t, !!u.dog); v.figer?.(90); });
    texte(v, u.id, u, [['ÉLIMINÉ', ROUGE]], d + 380, 'mort');
  };
  const vers = (a, q) => q.clone().sub(v.pos(a, 0.6)).setY(0).normalize();

  function tir(e, i) {
    const { a, b } = e, c = cle(a) + '>' + cle(b); if (faits.has(c)) return void (cause = faits.get(c));
    const u = qui(a), z = qui(b), w = e.kind === 'flameJet' ? 'Flammes' : u?.dog ? 'Chien' : u?.w || 'Pistolet', cibles = doubles.get(cle(a)) || [b], deux = w === 'Double' && cibles.length > 1, rang = deux ? cibles.findIndex(q => meme(q, b)) : 0;
    let t = rang > 0 && cause?.t !== undefined ? cause.t : depart();
    // il surveillait : un signe au-dessus de la tête avant que le coup parte
    if (rang < 1 && u && u.watch != null && u.t !== tour) { E.apres(t, () => O.guet(E, bout(v, u.id, 'tete', a, 1.1), corps(v, z?.id, b))); t += 340; }
    const sur = suites(i).filter(q => meme(q.b, b)), bloque = sur.some(q => q.txt === 'BLOQUÉ'), coup = sur.find(q => q.kind === 'damage'), n = coup ? +coup.txt.replace(/\D/g, '') || 1 : 0;
    const rate = !coup && !bloque && w !== 'Flammes' && !sur.some(q => q.txt === 'BOUM'), d = t + 180 + Math.max(0, rang) * 95;
    if (rang < 1) geste(v, u?.id, 'tir', t, { angle: angle(a, b), arme: w });
    const quoi = bloque ? 'bouclier' : rate ? 'sol' : !z ? (v.decor?.caisses?.has(cle(b)) ? 'caisse' : 'sol') : z.armor > 0 && z.perd !== 0 && w !== 'Flammes' ? (z.armor > 1 ? 'lourde' : 'armure') : 'corps';
    const canon = () => bout(v, u?.id, w === 'Chien' ? 'tete' : 'canon', a, 0.7), gauche = () => bout(v, u?.id, 'mainG', a, 0.6), l = loin(a, b) || 1;
    const vise = () => (rate ? v.pos({ x: b.x + (b.x - a.x) / l * 0.7, y: b.y + (b.y - a.y) / l * 0.7 }, 0.06) : corps(v, z?.id, b));
    let jet = b; // le jet de flammes va jusqu'à la dernière case brûlée
    if (w === 'Flammes') { const f = !reseau && u && [...(S?.effects || [])].reverse().find(q => q.flame && q.source === u.id); for (const k of f?.cells || []) { const [x, y] = k.split(',').map(Number); if (loin({ x, y }, a) > loin(jet, a)) jet = { x, y }; } E.zones.retenir('feu', a, d + 60, 90); }
    const o = { quoi, canon, gauche, n: w === 'Assaut' ? (n >= 3 ? 7 : 3) : w === 'Minigun' ? [6, 6, 10, 14][Math.min(3, n)] : undefined, fin: w === 'Flammes' ? v.pos(jet, 0.35) : undefined, seul: deux ? Math.max(0, rang) : undefined };
    E.apres(d, () => E.tir(w, o.seul === 1 ? gauche() : canon(), vise(), o));
    const fin = d + E.tempsTir(w, loin(a, b));
    if (rate) texte(v, z?.id, b, [['RATÉ', '#ffffff']], fin + 60, 'rate');
    faits.set(c, pose('tir', fin, { w, t, vers: b, brule: w === 'Flammes', perce: w === 'Flammes', quand: w === 'Flammes' ? q => d + 90 + 95 * loin(a, q) : () => fin }));
    if (n >= 2) E.apres(fin, () => v.figer?.(50));
  }

  function explosion({ a, b }) {
    const m = S?.mission?.bombe;
    let k = 'Explosive', t = cause?.fin;
    if (cause?.type === 'tir' && cause.w === 'Roquettes' && meme(cause.vers, b)) k = 'Roquettes';
    else if (cause?.type === 'mine') k = 'Mine';
    else if (cause?.type === 'ceinture') k = 'Ceinture';
    else if (!meme(a, b)) { k = 'Petard'; t = depart(); const u = qui(a); geste(v, u?.id, 'lancer', t, { angle: angle(a, b) }); E.lancer('Explosive', () => bout(v, u?.id, 'mainD', a, 0.9), v.pos(b, 0.3), 380, t + 360); t += 740; }
    else { if (m && meme(m, b) && m.reste <= 0) k = 'Bombe'; t = depart(cause?.type === 'souffle' ? 200 : 260); }
    E.explosion(v.pos(b, 0.3), k, t); E.apres(t, () => v.figer?.(k === 'Bombe' ? 120 : 60));
    pose('souffle', t, { centre: b, quand: q => t + 45 * loin(b, q) });
    if (porteur && k === 'Ceinture') { tuer(porteur, t, 'souffle'); porteur = null; }
  }

  function blessure(e, i) {
    const u = qui(e.b), n = +e.txt.replace(/\D/g, '') || 0;
    cause ||= { type: 'feu', fin: debut, quand: () => debut, brule: true };
    const d = cause.quand(e.b), perce = cause.perce || cause.type === 'couteau';
    let arm = 0;
    if (u) { arm = perce ? 0 : Math.min(reseau ? u.armor : u.perd, n); if (!reseau) u.perd -= arm; u.armor -= arm; u.hp -= n - arm; }
    if (cause.type === 'feu') E.apres(d, () => { const q = corps(v, u?.id, e.b); for (let k = 0; k < 6; k++) E.flammes.jeter({ p: q.clone().add(V3((Math.random() - 0.5) * 0.4, -0.35, (Math.random() - 0.5) * 0.3)), v: V3(0, 1.1, 0), t: 0.45, r: 0.26, ht: 0.5, graine: k }); E.choc(q, 'corps', V3(0, 0, 1), 0.4); });
    const l = arm ? [['−' + arm + ' ARM', ARM]] : []; if (n > arm || !l.length) l.push(['−' + (n - arm) + ' PV', PV]);
    const encore = lot.slice(i + 1).some(q => q.kind === 'damage' && meme(q.b, e.b)), fatal = u && !encore && (reseau ? u.hp <= 0 : u.fin?.hp <= 0 && !u.fin.aTerre);
    texte(v, u?.id, e.b, l, d + 40, 'damage' + (fatal ? ' fatal' : n >= 2 ? ' fort' : ''));
    if (!u) return;
    if (fatal && lot[i + 1]?.kind === 'beltShot') { porteur = u; return geste(v, u.id, 'touche', d); } // la ceinture l'emportera
    if (fatal) return tuer(u, d, cause.type === 'souffle' ? 'souffle' : cause.brule ? 'brule' : 'mort');
    geste(v, u.id, arm ? 'armure' : 'touche', d, { force: n });
  }

  function corpsACorps(e, i, nom) {
    const { a, b } = e, u = qui(a), z = qui(b), t = depart(), d = t + 215, quoi = pare(i) ? 'bouclier' : nom === 'poing' && z?.armor > 0 ? 'armure' : 'corps';
    geste(v, u?.id, nom, t, { angle: angle(a, b) });
    if (nom === 'couteau') E.apres(d - 55, () => { const q = corps(v, z?.id, b); O.couteau(E, v.pos(a, 0.6), q, vers(a, q), quoi, TEINTES[z?.t]); });
    else E.apres(d, () => { const q = corps(v, z?.id, b); O.poing(E, v.pos(a, 0.6), q, vers(a, q), quoi); v.figer?.(70); });
    pose(nom, d);
  }
  function poserPiege({ a, b, kind, txt }) {
    const u = qui(a), k = kind === 'mineSet' ? 'Mine' : 'Barbelés', t = depart(), d = t + 420, o = objet(v, `p${k}${cle(b)}`);
    geste(v, u?.id, 'piege', t, { angle: angle(a, b), duree: 760 }); cacher(v, o?.g, d, () => O.sursaut(E, o, 420, 0.5));
    E.apres(d, () => O.piegePose(E, v.pos(b, 0.05), k)); texte(v, null, b, [[txt || (k === 'Mine' ? 'MINE POSÉE' : 'BARBELÉS'), COULEURS[kind]]], d, kind); pose('pose', d);
  }
  function ouvrir({ a, b, kind, txt }) {
    const u = qui(a), t = depart(), d = t + 260, caisse = !txt || ['BRÈCHE', 'DÉMONTÉE'].includes(txt); geste(v, u?.id, 'breche', t, { angle: angle(a, b), duree: 620 });
    E.apres(d, () => O.breche(E, v.pos(b, 0.05), caisse)); texte(v, null, b, [[txt || (kind === 'breach' ? 'BRÈCHE' : 'DÉMONTÉE'), COULEURS[kind]]], d + 60, kind); pose('breche', d);
  }
  function ceinture(b, txt, kind, t, ms) { // un voyant rouge qui s'affole, puis tout part
    for (const k of [0, 0.4, 0.7]) E.apres(t + ms * k, () => { const p = v.pos(b, 0.5); O.pulsation(E, p, '#ff2a1a', 1 + k); E.etincelles(p, '#ffd23a', 4, 2); });
    texte(v, null, b, [[txt, PV]], t, kind); pose('ceinture', t + ms);
  }

  const JOUER = {
    shot: tir, flameJet: tir, damage: blessure, mineSet: poserPiege, wireSet: poserPiege, breach: ouvrir, crateOff: ouvrir,
    knife: (e, i) => corpsACorps(e, i, 'couteau'), punch: (e, i) => corpsACorps(e, i, 'poing'),
    fire(e) {
      if (e.txt === 'BOUM') return explosion(e);
      const t = depart(), u = qui(e.b); // relecture d'une partie : « BOMBE POSÉE »
      bombePosee(v, u?.id, e.b, t); texte(v, u?.id, e.b, [[e.txt, COULEURS.mine]], t + 480, 'fire'); pose('info', t);
    },
    blocked({ a, b, txt }) {
      const u = qui(b), d = cause ? cause.quand(b) : debut, c = cause;
      if (txt === 'RECHARGE') return recharge(v, u?.id, d);
      if (txt === 'DÉSAMORÇAGE') { geste(v, u?.id, 'desamorce', d); E.apres(d + 900, () => O.desamorce(E, v.pos(b, 0.3))); return texte(v, u?.id, b, [[txt, VERT]], d + 900, 'blocked'); }
      if (c?.type === 'souffle') E.apres(d, () => { const q = corps(v, u?.id, b); E.choc(q, 'bouclier', q.clone().sub(v.pos(c.centre, 0.6)).setY(0.01).normalize(), 1.2); });
      geste(v, u?.id, 'bloque', d); texte(v, u?.id, b, [[txt || 'BLOQUÉ', COULEURS.blocked]], d + 40, 'blocked');
    },
    wire({ b, txt }) {
      const u = qui(b), t = depart(160), o = objet(v, `pBarbelés${cle(b)}`);
      E.apres(t, () => { O.barbeles(E, v.pos(b, 0.3), TEINTES[u?.t]); O.sursaut(E, o); }); texte(v, u?.id, b, [[txt || 'BARBELÉS', COULEURS.wire]], t, 'wire'); pose('barbeles', t + 60);
    },
    mine({ b, txt }) {
      const t = depart(160); E.apres(t, () => { O.pulsation(E, v.pos(b, 0.05), '#ff2a1a', 1.1); O.signe(E, v.pos(b, 0.75), 'alerte', '#d6201c', '#fff3a0', { r: 0.5, t: 0.3 }); });
      if (txt) texte(v, null, b, [[txt, COULEURS.mine]], t, 'mine'); pose('mine', t + 230);
    },
    crateSet({ a, b, txt }) {
      const u = qui(a), t = depart(), d = t + 330; if (!meme(a, b)) geste(v, u?.id, 'piege', t, { angle: angle(a, b) });
      cacher(v, v.decor?.caisses?.get(cle(b)), d, () => O.caissePosee(E, v.pos(b, 0.05))); texte(v, null, b, [[txt || 'CAISSE', COULEURS.crateSet]], d + 60, 'crateSet'); pose('pose', d);
    },
    dope({ b, txt }) { const u = qui(b), t = depart(); geste(v, u?.id, 'dopage', t); E.apres(t, () => O.dopage(E, () => bout(v, u?.id, 'coeur', b, 0.5), () => bout(v, u?.id, 'tete', b, 1))); texte(v, u?.id, b, [[txt || '+1 PV', VERT]], t + 280, 'dope'); pose('objet', t + 280); },
    heal({ a, b, txt }) {
      const u = qui(a), z = qui(b), t = depart(); if (!meme(a, b)) geste(v, u?.id, 'soigner', t, { angle: angle(a, b) }); geste(v, z?.id, 'soin', t + 220);
      E.apres(t + 60, () => O.soin(E, bout(v, u?.id, 'mainD', a, 0.6), bout(v, z?.id, 'coeur', b, 0.5))); texte(v, z?.id, b, [[txt || '+1 PV', VERT]], t + 330, 'heal'); pose('objet', t + 330);
    },
    taser({ a, b }, i) {
      const u = qui(a), z = qui(b), t = depart(), d = t + 190, bloque = pare(i); geste(v, u?.id, 'poing', t, { angle: angle(a, b), duree: 620 });
      E.apres(d, () => O.taser(E, () => bout(v, u?.id, 'mainD', a, 0.6), () => corps(v, z?.id, b), bloque));
      if (!bloque) { geste(v, z?.id, 'electrocute', d + 60); texte(v, z?.id, b, [['NEUTRALISÉ', COULEURS.taser]], d + 200, 'taser'); }
      pose('taser', d + 60);
    },
    lasso({ a, b }, i) {
      const u = qui(a), z = qui(b), t = depart(), n = trajet.length, bloque = pare(i), base = t + 630;
      geste(v, u?.id, 'lasso', t, { angle: angle(a, b), duree: 630 + 160 * n });
      E.apres(t, () => O.lasso(E, () => bout(v, u?.id, 'mainD', a, 0.6), () => bout(v, z?.id, 'coeur', b, 0.45), { tire: 160 * n, bloque }));
      if (n && z) { v.tirer(z.id, [b, ...trajet.map(q => q.b)], base); Object.assign(z, { x: trajet[0].b.x, y: trajet[0].b.y }); }
      pas = 0; corde = pose('lasso', base + (n ? 160 : 0), { z, base });
    },
    drag({ b }) { // un pas de plus au bout de la corde : ce qui suit arrive à la case suivante
      if (!corde) return;
      const q = trajet[++pas]?.b || b; if (corde.z) Object.assign(corde.z, { x: q.x, y: q.y }); const f = corde.base + 160 * Math.min(trajet.length, pas + 1); cause = corde = { ...corde, fin: f, quand: () => f };
    },
    jetpack({ a, b }) {
      const u = qui(a), p = u && v.perso(u.id), ms = Math.min(860, 360 + 75 * loin(a, b)); pose('jetpack', ms); if (!p) return;
      v.voler(u.id, a, b, ms); O.jets(E, p, ms, v.pos(a), v.pos(b)); u.x = b.x; u.y = b.y;
    },
    belt({ b, txt }) { porteur = qui(b); ceinture(b, txt || 'CEINTURE', 'belt', depart(), 460); },
    beltShot({ b, txt }) { porteur ||= qui(b); ceinture(b, txt || 'CEINTURE !', 'beltShot', cause ? cause.quand(b) + 120 : debut, 280); },
    rpg({ b, txt }) {
      const u = qui(b), t = cause ? cause.quand(b) + 160 : debut, g = SIGNES[txt];
      if (txt === 'DÉSAMORCÉE') E.apres(t, () => O.desamorce(E, v.pos(b, 0.3)));
      else if (txt === 'BOMBE POSÉE') bombePosee(v, u?.id, b, t);
      else if (g) E.apres(t, () => O.signe(E, bout(v, u?.id, 'tete', b, 1.1), ...g, { r: 0.55, t: 0.9 }));
      else if (txt !== 'À TERRE') E.apres(t, () => E.images.jeter({ i: IMAGE.rayons, p: corps(v, u?.id, b), t: 0.5, r: 0.9, r1: 1.7, sort: 1, tourne: 1, alpha: 0.7, avance: -0.4, c0: '#7a5ad0', c1: '#ffffff' }));
      texte(v, u?.id, b, [[txt, txt === 'À TERRE' ? ROUGE : txt === 'RELEVÉ' || txt === 'DÉSAMORCÉE' ? VERT : INFO]], t + 60, 'rpg');
    }
  };
  lot.forEach((e, i) => { const f = JOUER[e.kind]; f ? f(e, i) : e.txt && texte(v, null, e.b, [[e.txt, INFO]], depart(), e.kind); });
  if (porteur) tuer(porteur, cause.fin, 'souffle');
  // quelqu'un est tombé sans que rien ne l'annonce
  if (!reseau) for (const u of unites.values()) if (!u.tombe && u.fin?.hp <= 0 && !u.fin.aTerre) tuer(u, cause?.fin || 0, cause?.type === 'souffle' ? 'souffle' : 'mort');
  // ce qu'ils portaient tombe à leurs pieds
  for (const [id, m] of morts) { const u = unites.get(id); for (const [k, o] of v.objets || []) if (k[0] === 'd' && k.endsWith(cle(u)) && !v.butin?.has(k)) O.chute(E, o.g, m.delai + 460); }
  return { morts, duree: casse };
}

// ---------- lancers ----------
// un objet lancé (vol = vrai) ou qui explose à la fin de son délai (vol = faux)
export function jouerGrenade(v, a, b, k, vol) {
  const E = v.effets, surPlace = ['Molotov', 'Fumigène'].includes(k), p = v.pos(b, surPlace ? 0.12 : 0.3);
  const fin = () => {
    E.explosion(p, k);
    if (k === 'Flashbang') for (const z of v.copie || []) if (z.hp > 0 && z.blind > ((v.anciens || []).find(u => u.id === z.id)?.blind || 0)) { geste(v, z.id, 'aveugle', 90); texte(v, z.id, z, [['AVEUGLÉ', '#ffe066']], 200, 'aveugle'); }
  };
  if (!vol) return void (E.dejaVue(p, k, 10) || fin());
  const tireur = v.persos.has(a.id) && a.id;
  geste(v, tireur, 'lancer', 0, { angle: angle(a, b) });
  if (surPlace) E.zones.retenir(k === 'Molotov' ? 'feu' : 'fumee', b, 850, 110); else cacher(v, objet(v, `g${k}${cle(b)}`)?.g, 820);
  E.lancer(k, () => bout(v, tireur, 'mainD', a, 0.9), v.pos(b, 0.05), 460, 360, surPlace ? fin : null);
}

// ---------- ce qui change sans être annoncé ----------
function recharge(v, id, t) { const p = v.perso(id); if (!p) return; geste(v, id, 'recharge', t, { arme: p.v?.w }); v.effets.apres(t + 520, () => v.effets.etincelles(p.ancre('canon'), '#ffd23a', 6, 1.8)); }
function bombePosee(v, id, p, t) {
  const E = v.effets, o = v.objets?.get('bombe'), q = v.pos(p, 0.05); geste(v, id, 'pose', t); cacher(v, o?.g, t + 420, () => O.sursaut(E, o, 420, 0.4));
  E.apres(t + 420, () => E.poussiere(q, 8)); for (const k of [0, 300, 600]) E.apres(t + 420 + k, () => O.pulsation(E, q, '#ff2a1a', 1.9));
}
const photo = S => ({ manche: S.round + ' ' + (S.mission?.ici ?? ''), jeu: S.stage === 'play', tour: S.turn, bombe: S.bomb && cle(S.bomb), butin: (S.drops || []).map(d => `d${d.k}${d.x},${d.y}`), attente: (S.pending || []).length, zones: (S.effects || []).filter(e => !e.flame).map(e => e.type + e.cells),
  unites: new Map(S.units.map(u => [u.id, { hp: u.hp, w: u.w, charge: u.loaded, garde: u.watch, dope: u.dope, inv: [...u.inv] }])) });
// appelé à chaque nouveau dessin de la page, avant les événements du même coup
export function jouerChangements(v) {
  const S = partie(), a = v.photo; if (!S) return;
  const b = v.photo = photo(S), E = v.effets; v.tourAvant = a?.tour ?? b.tour; v.butin = new Set(a?.butin);
  if (!a?.jeu || !b.jeu || a.manche !== b.manche || enLigne()) return;
  // une grenade part : les tirs de riposte attendent qu'elle ait quitté la main
  if (b.attente > a.attente || b.zones.some(z => !a.zones.includes(z))) E.lance = 520;
  for (const u of S.units) {
    const o = a.unites.get(u.id), n = b.unites.get(u.id); if (!(u.hp > 0) || !(o?.hp > 0) || !v.persos.has(u.id)) continue;
    if (n.charge && !o.charge && n.w === o.w && !u.dog) recharge(v, u.id, 1);
    if (n.garde != null && n.garde !== o.garde) E.apres(1, () => { // les cases qu'il surveille s'allument l'une après l'autre
      O.signe(E, bout(v, u.id, 'tete', u, 1.1), 'viseur', '#b36a00', '#ffe48a', { r: 0.6, t: 0.8 });
      if (typeof watchCells === 'function') O.voirZone(E, [...watchCells(u, n.garde)], (x, y) => v.sol(x, y));
    });
    if (o.dope > 0 && !n.dope) E.apres(1, () => O.finDopage(E, corps(v, u.id, u)));
    if ((n.w !== o.w || n.inv.length > o.inv.length) && a.butin.some(k => k.endsWith(cle(u)) && !b.butin.includes(k))) { geste(v, u.id, 'ramasse', 1); E.apres(260, () => E.anneau(corps(v, u.id, u), 0.95, { c0: '#ffb31e', epais: 0.3 })); }
    if (b.bombe === cle(u) && !a.bombe && o.inv.includes('Bombe') && !n.inv.includes('Bombe')) bombePosee(v, u.id, u, 1);
  }
}
Effets.prototype.surDessin = jouerChangements;
