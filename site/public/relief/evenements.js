// ÉVÉNEMENTS : traduit ce que le moteur de jeu annonce (tirs, dégâts, objets…) en gestes et en effets. (Version de départ.)
// Remplace combat-fx.js quand la vue en relief est active. `v` = la vue (jeu.js) : v.effets, v.perso(id), v.pos(p, hauteur).
import { T, C } from './style.js';
const meme = (p, q) => p.x === q.x && p.y === q.y, angle = (a, b) => (meme(a, b) ? null : Math.atan2(b.x - a.x, b.y - a.y));
const COULEURS = { dope: '#9fe6b0', heal: '#9fe6b0', taser: '#ffe066', punch: '#ffd27a', wire: '#d4dbe0', belt: '#ff8675', beltShot: '#ff8675', mine: '#ff8b38', mineSet: '#ffbd60', wireSet: '#d4dbe0', crateSet: '#e3b23c', crateOff: '#e3b23c', breach: '#c3ccd4' };

// lot : événements d'un même coup. avant / apres : copies des unités. Rend { morts: Map(id → { delai, geste }) }
export function jouerEvenements(v, lot, avant, apres, enAttente) {
  const E = v.effets, morts = new Map(), coups = new Map(), delais = new Map(), vus = new Set(), qui = p => avant.find(u => u.hp && meme(u, p)) || apres.find(u => meme(u, p));
  let impact = 0;
  const pas = lot.filter(e => e.kind === 'drag');
  for (const e of lot) {
    const { a, b, kind, txt } = e, k = b.x + ',' + b.y;
    if (kind === 'damage') { coups.set(k, e); continue; }
    if (['shot', 'knife', 'flameJet'].includes(kind)) {
      const u = qui(a), p = u && v.perso(u.id), c = `${a.x},${a.y}>${k}`;
      if (vus.has(c)) continue; vus.add(c);
      p?.jouer(kind === 'knife' ? 'couteau' : 'tir', { angle: angle(a, b), arme: u.w });
      if (kind === 'knife' || u?.dog) { impact = 200; E.apres(200, () => E.etincelles(v.pos(b, 0.6), '#ffffff', 8)); }
      else { const D = 180; impact = D + E.tempsTir(u?.w, Math.hypot(a.x - b.x, a.y - b.y)); E.apres(D, () => E.tir(u?.w, p ? p.ancre('canon') : v.pos(a, 0.7), v.pos(b, 0.6))); }
      delais.set(k, impact);
    } else if (kind === 'fire' && txt === 'BOUM') { E.explosion(v.pos(b, 0.3), 'Explosive', impact); }
    else if (kind === 'jetpack') { const u = qui(a); u && v.voler(u.id, a, b, 620); impact = 620; }
    else if (kind === 'drag') continue;
    else {
      const d = impact, u = qui(a), p = u && v.perso(u.id);
      if (kind === 'punch') { p?.jouer('poing', { angle: angle(a, b), delai: d }); impact = d + 200; }
      if (kind === 'taser') { p?.jouer('tir', { angle: angle(a, b), delai: d }); impact = d + 180; const z = qui(b); z && v.perso(z.id)?.jouer('taser', { delai: impact }); }
      if (kind === 'dope') p?.jouer('dopage', { delai: d });
      if (kind === 'heal') { const z = qui(b); z && v.perso(z.id)?.jouer('soin', { delai: d }); }
      if (kind === 'lasso' && pas.length) { const z = qui(b); z && v.tirer(z.id, [b, ...pas.map(q => q.b)], 300); impact = 300 + 160 * pas.length; }
      if (['mine', 'belt', 'beltShot'].includes(kind)) E.explosion(v.pos(b, 0.3), 'Explosive', d);
      if (['wire', 'breach', 'crateOff'].includes(kind)) E.apres(d, () => E.etincelles(v.pos(b, 0.3), '#d4dbe0', 12));
      if (txt) E.texte(v.pos(b, 1.5), [[txt, COULEURS[kind] || (kind === 'blocked' ? '#d7f0ff' : '#fff2cd')]], d, kind);
    }
  }
  for (const [k, e] of coups) {
    const d = delais.get(k) ?? impact, u = apres.find(z => meme(z, e.b) && avant.some(o => o.id === z.id && (o.hp > z.hp || o.armor > z.armor))), o = u && avant.find(z => z.id === u.id), l = [];
    if (o) { if (o.armor > u.armor) l.push(['−' + (o.armor - u.armor) + ' ARM', '#83d5ff']); if (o.hp > u.hp) l.push(['−' + (o.hp - u.hp) + ' PV', '#ff8675']); }
    E.texte(v.pos(e.b, 1.5), l.length ? l : [[e.txt, '#ffecbc']], d, 'damage');
    if (!u) continue;
    if (u.hp) v.perso(u.id)?.jouer(o.armor > u.armor ? 'armure' : 'touche', { delai: d });
    else morts.set(u.id, { delai: d, geste: lot.some(z => z.txt === 'BOUM') ? 'souffle' : enAttente.feu.has(k) ? 'brule' : 'mort' });
  }
  return { morts, duree: impact };
}
// un objet lancé (vol = vrai) ou qui explose à la fin de son délai (vol = faux)
export function jouerGrenade(v, a, b, k, vol) {
  const E = v.effets, fin = () => { if (k === 'Molotov') E.explosion(v.pos(b, 0.2), 'Flashbang'); else if (k !== 'Fumigène') E.explosion(v.pos(b, 0.3), k); else E.pouf(v.pos(b, 0.3)); };
  if (!vol) return fin();
  const p = a.id && v.perso(a.id);
  p?.jouer('lancer', { angle: angle(a, b) });
  E.lancer(k, p ? p.ancre('mainD') : v.pos(a, 0.9), v.pos(b, 0.05), 460, 360, ['Molotov', 'Fumigène'].includes(k) ? fin : null);
}
