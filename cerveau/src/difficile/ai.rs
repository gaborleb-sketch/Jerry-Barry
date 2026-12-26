// Cerveau : évaluation d'une position et recherche du meilleur tour face à la meilleure riposte.
use crate::engine::*;
use std::cell::RefCell;
use std::collections::HashMap;

pub const SITES: [u8; 2] = [b'A', b'B'];
pub const FAR: i32 = 40;

// ---------- distances par les couloirs (sans tenir compte des pions) ----------
// `pour` : le camp qui marche. Ses propres pièges ne lui font rien ; ceux d'en face : traverser une mine compte comme un détour de 8 cases, des barbelés comme 2 (on contourne si possible).
const DETOUR_MINE: u16 = 8;
const DETOUR_BARBELES: u16 = 2;
fn bfs(s: &State, goals: &[usize], pour: Option<u8>) -> Box<[u8; 289]> {
  let mut cout = [0u16; 289];
  for &(x, y) in carte().boues { cout[idx(x, y)] = 1 }
  if let Some(t) = pour { for o in &s.pieges { if o.owner != t && inside(o.x, o.y) { cout[idx(o.x, o.y)] += if o.mine { DETOUR_MINE } else { DETOUR_BARBELES } } } }
  let mut d = [u16::MAX; 289];
  let mut tas = std::collections::BinaryHeap::new();
  for &g in goals { let (x, y) = ((g % 17) as i32, (g / 17) as i32); if !s.plein(x, y) && d[g] == u16::MAX { d[g] = 0; tas.push(std::cmp::Reverse((0u16, g))) } }
  while let Some(std::cmp::Reverse((dc, c))) = tas.pop() {
    if dc > d[c] { continue }
    let (x, y) = ((c % 17) as i32, (c / 17) as i32);
    for (dx, dy) in ORTH {
      let (a, b) = (x + dx, y + dy);
      if s.plein(a, b) || passage_ferme(x, y, a, b) { continue }
      let k = idx(a, b);
      // la distance se mesure depuis la case de départ vers le but : le coût du piège est payé en quittant le but vers lui,
      // c'est-à-dire quand on entre dans la case piégée sur le chemin aller.
      let nd = dc + 1 + cout[c];
      if nd < d[k] { d[k] = nd; tas.push(std::cmp::Reverse((nd, k))) }
    }
  }
  let mut out = Box::new([255u8; 289]);
  for i in 0..289 { if d[i] != u16::MAX { out[i] = d[i].min(254) as u8 } }
  out
}
fn signature_pieges(s: &State, t: u8) -> u64 {
  let mut h: u64 = 0;
  for o in s.pieges.iter().filter(|o| o.owner != t) { h = h.wrapping_mul(1_000_003).wrapping_add((idx(o.x, o.y) as u64) * 2 + o.mine as u64 + 1) }
  h
}
thread_local! { static ROUTES: RefCell<HashMap<([u64; 5], u64, u32), std::rc::Rc<[u8; 289]>>> = RefCell::new(HashMap::new()); }
fn route_avec(s: &State, goal: u16, pour: Option<u8>) -> std::rc::Rc<[u8; 289]> {
  ROUTES.with(|r| {
    let mut r = r.borrow_mut();
    let cle = (s.crates.0, pour.map_or(u64::MAX, |t| signature_pieges(s, t)), goal as u32 + 2000 * numero_carte() as u32);
    if let Some(m) = r.get(&cle) { return m.clone() }
    if r.len() > 4000 { r.clear() }
    let goals: Vec<usize> = if goal >= 1002 { (0..289).filter(|&i| spawn(goal == 1002, (i % 17) as i32, (i / 17) as i32)).collect() } else if goal >= 1000 { (0..289).filter(|&i| site((i % 17) as i32, (i / 17) as i32) == SITES[(goal - 1000) as usize]).collect() } else { vec![goal as usize] };
    let m: std::rc::Rc<[u8; 289]> = std::rc::Rc::new(*bfs(s, &goals, pour));
    r.insert(cle, m.clone());
    m
  })
}
/// Distances vers un site (goal 1000 = A, 1001 = B) ou vers une case, pour le camp `t`, en contournant si possible les pièges d'en face.
pub fn route(s: &State, goal: u16, t: u8) -> std::rc::Rc<[u8; 289]> { route_avec(s, goal, Some(t)) }
/// Distances au plus court, pièges ignorés : ce qui reste physiquement possible.
pub fn route_courte(s: &State, goal: u16) -> std::rc::Rc<[u8; 289]> { route_avec(s, goal, None) }

// ---------- le temps qui reste suffit-il ? (horloge : 8 s par action jouée par le camp pressé, fin de tour comprise) ----------
fn par_action(d: i32, mob: i32) -> i32 { if d <= 0 { 0 } else { (d + mob - 1) / mob.max(1) } }
/// Horloge qu'il faut encore avoir pour `m` déplacements puis une action de 2 points (pose ou désamorçage, en début de tour) :
/// chaque action coûte 8 s (un tour fini avant ses 2 points coûte une fin de tour) ; la dernière action doit partir avant 0.
fn secondes(m: i32, mon_tour: bool, ap: i32) -> i32 {
  let tours_suivants = |r: i32| 2 * ((r + 1) / 2) + 1; // tours pleins de déplacement (2 actions), puis la pose
  let actions = if !mon_tour { tours_suivants(m) }
    else if m == 0 { if ap >= 2 { 1 } else { 1 + 1 } } // pose tout de suite, ou fin de ce tour puis pose
    else { m.min(ap) + if m < ap { 1 } else { 0 } + tours_suivants((m - ap).max(0)) };
  8 * (actions - 1) + 1
}
/// Au mieux (sans compter les adversaires ni les pièges), secondes avant que l'attaque puisse avoir posé la bombe.
pub fn besoin_pose(s: &State) -> Option<i32> {
  let att = s.attack;
  let sites = [route_courte(s, 1000), route_courte(s, 1001)];
  let au_site = |x: i32, y: i32| rd(&sites[0], x, y).min(rd(&sites[1], x, y));
  let mut best: Option<i32> = None;
  for i in s.live(att) {
    let u = &s.units[i]; if u.dog() { continue }
    let m = if u.carry() { par_action(au_site(u.x, u.y), u.mobility()) } else {
      match s.drops.iter().find(|o| o.k == BOMBE) {
        Some(o) => { let bm = route_courte(s, idx(o.x, o.y) as u16); par_action(rd(&bm, u.x, u.y), u.mobility()) + 1 + par_action(au_site(o.x, o.y), u.mobility()) }
        None => continue,
      } };
    if m >= FAR { continue }
    let t = secondes(m, s.turn == att, s.ap);
    best = Some(best.map_or(t, |b: i32| b.min(t)));
  }
  best
}
/// Au mieux, secondes avant que la défense puisse avoir désamorcé (aller chercher un kit si personne n'en a).
pub fn besoin_desamorcage(s: &State) -> Option<i32> {
  let (bx, by) = s.bomb?;
  let def = enemy(s.attack);
  let bm = route_courte(s, idx(bx, by) as u16);
  let mut best: Option<i32> = None;
  for i in s.live(def) {
    let u = &s.units[i]; if u.dog() { continue }
    let m = if u.has(KIT) { par_action(rd(&bm, u.x, u.y), u.mobility()) } else if State::item_ok(u, KIT) {
      match s.drops.iter().filter(|o| o.k == KIT).map(|o| { let km = route_courte(s, idx(o.x, o.y) as u16); par_action(rd(&km, u.x, u.y), u.mobility()) + 1 + par_action(rd(&bm, o.x, o.y), u.mobility()) }).min() {
        Some(m) => m, None => continue }
    } else { continue };
    if m >= FAR { continue }
    let t = secondes(m, s.turn == def, s.ap);
    best = Some(best.map_or(t, |b: i32| b.min(t)));
  }
  best
}
// ---------- drapeaux (25 décembre, en test ; site/regles/regles.js) ----------
/// Départs du camp `t` : là où il doit rapporter le drapeau adverse.
fn maison(s: &State, t: u8) -> u16 { if t == s.attack { 1002 } else { 1003 } }
/// Trajet qui reste au camp `t` pour rapporter le drapeau adverse : (tours de déplacement, unité). `court` : pièges ignorés.
fn trajet_drapeau(s: &State, t: u8, court: bool) -> Option<(f32, usize)> {
  let f = s.drapeaux?[enemy(t) as usize];
  let m = route_avec(s, maison(s, t), (!court).then_some(t));
  if f.p >= 0 { let u = &s.units[f.p as usize]; let d = rd(&m, u.x, u.y); return (d < FAR).then(|| (d as f32 / (2 * u.mobility()) as f32, f.p as usize)) }
  let (aller, retour) = (route_avec(s, idx(f.x, f.y) as u16, (!court).then_some(t)), rd(&m, f.x, f.y));
  if retour >= FAR { return None }
  s.live(t).filter(|&i| !s.units[i].dog()).filter_map(|i| { let u = &s.units[i]; let a = rd(&aller, u.x, u.y); (a < FAR).then(|| ((a + retour) as f32 / (2 * u.mobility()) as f32, i)) })
    .min_by(|a, b| a.0.partial_cmp(&b.0).unwrap())
}
/// Le camp `t` a encore le temps de rapporter le drapeau (8 s par action, au mieux).
fn drapeau_possible(s: &State, t: u8, marge: i32) -> bool {
  trajet_drapeau(s, t, true).map_or(false, |(n, _)| ((n * 2.0).ceil() as i32) * 8 <= s.clock[s.bomb.is_some() as usize] + marge)
}
/// Ce que valent les drapeaux et l'armure du milieu, du point de vue de l'attaque, et le risque que chaque camp rapporte
/// bientôt le drapeau adverse (0 à 1). Ce risque s'applique après le reste : même une manche presque gagnée peut se perdre.
fn valeur_test(s: &State, p: &Params, reach_of: &[Vec<(i32, i32)>]) -> (f32, [f32; 2]) {
  let q = &p.d;
  let (mut l, mut risque) = (0.0, [0.0f32; 2]);
  if s.armure >= 0 {
    // être le plus près du milieu, d'autant plus que l'armure est là ou revient bientôt
    let k = q[7] / (1.0 + 0.5 * s.armure as f32);
    for t in [0u8, 1] {
      let m = route(s, idx(carte().cash.0, carte().cash.1) as u16, t);
      let d = s.live(t).filter(|&i| !s.units[i].dog() && s.units[i].armor < 2).map(|i| rd(&m, s.units[i].x, s.units[i].y)).min().unwrap_or(10).min(10);
      l -= if t == s.attack { k } else { -k } * d as f32;
    }
  }
  let Some(d) = s.drapeaux else { return (l, risque) };
  for t in [0u8, 1] {
    let sg = if t == s.attack { 1.0 } else { -1.0 };
    let e = enemy(t);
    let f = d[e as usize];
    let gardes = |x: i32, y: i32| -> (i32, i32) { // les deux adversaires les plus proches de la case
      let m = route(s, idx(x, y) as u16, e);
      let mut v: Vec<i32> = s.live(e).map(|i| rd(&m, s.units[i].x, s.units[i].y).min(16)).collect(); v.sort_unstable();
      (v.first().copied().unwrap_or(16), v.get(1).copied().unwrap_or(16))
    };
    let Some((n, qui)) = trajet_drapeau(s, t, false) else { continue };
    let n = n + if s.turn == t { if s.ap < 2 { 0.5 } else { 0.0 } } else { 1.0 };
    let (chasse, second) = gardes(f.x, f.y);
    // plus les adversaires du voleur sont loin de lui, moins ils l'arrêteront
    let mut v = 0.0;
    risque[t as usize] = q[0] * (-n / q[1]).exp() * (0.4 + 0.06 * chasse.min(10) as f32);
    if f.p >= 0 {
      // porteur : le ramener ; en face, le rattraper. S'il peut être abattu au tour adverse, il vaut bien moins.
      let u = &s.units[qui];
      if s.turn == e && cover(s, e, u.x, u.y, u.hp, u.armor, s.ap, reach_of) { risque[t as usize] *= q[3] }
      v += q[4] + q[6] * (chasse as f32 + 0.5 * second as f32);
    } else {
      // y aller : plus tentant quand personne ne le garde ; en face, garder quelqu'un plus près que le voleur
      let g = chasse;
      v -= if t == s.attack { q[2] } else { q[8] } * n;
      v += q[5] * (-n / 2.0).exp() * g as f32;
      if (f.x, f.y) != (f.bx, f.by) { v += q[6] * g as f32 }
    }
    l += sg * v;
  }
  (l, risque)
}

/// Plus aucune chance de gagner la manche, même au mieux : le camp qui joue se rend (marge d'un tour en plus).
/// Attaque sans bombe posée : la pose est hors de portée ET éliminer toute la défense aussi.
/// Défense avec bombe posée : le désamorçage est hors de portée (éliminer l'attaque ne suffit plus).
pub fn sans_espoir(s: &State) -> bool {
  if s.stage != PLAY { return false }
  let me = s.turn; let att = s.attack;
  const MARGE: i32 = 16;
  if s.drapeaux.is_some() && drapeau_possible(s, me, MARGE) { return false }
  if me == att && s.bomb.is_none() {
    let n = besoin_pose(s).unwrap_or(i32::MAX);
    if n <= s.clock[0] + MARGE { return false }
    // éliminer toute la défense : au moins une action par défenseur (2 avec une arme ou grenade de zone), 3 dégâts par action
    let actions = (s.clock[0] + MARGE) / 8;
    let zone = s.live(att).any(|i| { let u = &s.units[i]; !u.dog() && (matches!(u.w, ROQUETTES | DOUBLE | FLAMMES) || u.has(EXPLOSIVE) || u.has(MOLOTOV)) });
    let k = if zone { 2 } else { 1 };
    let defs: Vec<usize> = s.live(enemy(att)).filter(|&i| !s.units[i].dog()).collect();
    let pv: i32 = defs.iter().map(|&i| s.units[i].hp + s.units[i].armor).sum();
    return defs.len() as i32 > actions * k || pv > actions * 3 * k;
  }
  if me != att && s.bomb.is_some() {
    return besoin_desamorcage(s).map_or(true, |n| n > s.clock[1] + MARGE);
  }
  false
}
pub fn rd(m: &[u8; 289], x: i32, y: i32) -> i32 { if !inside(x, y) { return FAR } let v = m[idx(x, y)] as i32; if v == 255 { FAR } else { v.min(FAR) } }

// ---------- plan de round (gardé d'un tour à l'autre) ----------
#[derive(Clone, Copy, Debug)]
pub struct Plan { pub round: i32, pub target: usize, pub need: [f32; 2] }
impl Default for Plan { fn default() -> Self { Plan { round: -1, target: 0, need: [2.5, 2.5] } } }

/// Site que l'attaque devrait viser, et répartition voulue des défenseurs.
pub fn update_plan(s: &State, p: &mut Plan, seed: u64) {
  let att = s.attack; let def = enemy(att);
  let maps = [route(s, 1000, att), route(s, 1001, att)];
  let mapd = [route(s, 1000, def), route(s, 1001, def)];
  if p.round != s.round {
    p.round = s.round;
    p.target = (seed % 2) as usize; // choix initial imprévisible, corrigé ensuite par ce qu'on voit
  }
  // attaque : site le moins défendu et le plus proche du porteur
  let carrier = s.live(att).find(|&i| s.units[i].carry());
  let mut cost = [0f32; 2];
  for k in 0..2 {
    for i in s.live(def) { let u = &s.units[i]; if !u.dog() { cost[k] += (-(rd(&mapd[k], u.x, u.y) as f32) / 4.0).exp() * 1.5 } }
    let late = 1.0 + 3.0 * (1.0 - s.clock[0] as f32 / 600.0).max(0.0).powi(2);
    if let Some(c) = carrier { cost[k] += 0.12 * late * rd(&maps[k], s.units[c].x, s.units[c].y) as f32 }
    else { for i in s.live(att) { let u = &s.units[i]; if !u.dog() { cost[k] += 0.03 * rd(&maps[k], u.x, u.y) as f32 } } }
  }
  if s.bomb.is_none() && cost[1 - p.target] + 0.8 < cost[p.target] { p.target = 1 - p.target }
  // défense : autant de défenseurs par site que la menace qu'on y voit
  let mut thr = [0.05f32; 2];
  for i in s.live(att) { let u = &s.units[i]; if u.dog() { continue }
    let w = if u.carry() { 2.0 } else { 1.0 };
    let (a, b) = (rd(&maps[0], u.x, u.y) as f32, rd(&maps[1], u.x, u.y) as f32);
    let (ea, eb) = ((-a / 5.0).exp(), (-b / 5.0).exp());
    thr[0] += w * ea / (ea + eb + 1e-6); thr[1] += w * eb / (ea + eb + 1e-6);
  }
  let n = s.live(def).filter(|&i| !s.units[i].dog()).count() as f32;
  for k in 0..2 { p.need[k] = n * thr[k] / (thr[0] + thr[1]) }
}

// ---------- paramètres réglables ----------
#[derive(Clone, Debug)]
pub struct Params { pub v: Vec<f32>, pub d: [f32; 9] }
/// Poids des drapeaux et de l'armure du milieu (en test) : sans effet hors de ces réglages.
// risque au plus fort (drapeau presque rapporté), tours pour qu'il baisse, envie d'y aller (attaque), porteur abattable, drapeau en main,
// garde, poursuite, milieu, envie d'y aller (défense)
const DRAPEAUX: [f32; 9] = [0.95, 1.5, 0.3, 0.5, 0.8, 0.1, 0.1, 0.03, 0.15];
pub const PNAMES: [&str; 27] = ["materiel","frappe","menace","tours_pose","attaquants","defenseurs","pose","tours_kit","retake","garde",
  "chrono","surveille","argent","equip","groupe","corps","pv","armure","objets","escorte","couverture","verrou","surveille_def",
  "obj_soins","obj_controle","obj_pieges","obj_mobilite"];
// Poids réglés automatiquement (SPSA, 500 essais, 13 déc. 2026) : +181 Elo contre normal sur 200 parties.
// Les 4 derniers (15 déc.) : valeur de garder un objet de la série 1 (soins : trousse, dopant ; contrôle : lasso, taser ;
// pièges : mine, barbelés, caisse, brèche ; mobilité : jetpack, ceinture). Un objet utilisé doit rapporter plus que de le garder. Réglés par SPSA sur 119 essais (15 déc.). Un 2e réglage (120 essais, avec les places réservées aux objets) donnait la même force mais deux fois moins d’objets utilisés : écarté, Gabin veut de la diversité d’objets à force égale.
// Poids d'origine (ceux du niveau normal) : 1.1, 0.9, 0.25, 0.35, 0.01, 0.025, 1.0, 0.12, 0.02, 0.012, 3.0, 0.1, 0.004, 0.5, 0.05, 1.0, 0.45, 0.22, 1.0, 0.5, 0.35, 4.0, 0.12
impl Default for Params { fn default() -> Self { Params { v: vec![1.704, 0.8582, 0.08523, 0.4926, 0.01056, 0.02482, 1.111, 0.1249, 0.02738, 0.01154, 2.555, 0.09146, 0.004609, 0.5174, 0.07512, 0.7818, 0.6038, 0.2752, 0.899, 0.5806, 0.261, 3.332, 0.1076, 0.075, 0.108, 0.033, 0.064], d: DRAPEAUX } } }
// Poids en service : ceux par défaut, ou ceux envoyés par la commande PARAMS (réglage automatique).
static PARAMS: std::sync::RwLock<Option<Params>> = std::sync::RwLock::new(None);
pub fn params() -> Params { PARAMS.read().unwrap().clone().unwrap_or_default() }
pub fn set_params(v: &[f32]) -> bool {
  let n = PNAMES.len();
  if v.len() != n && v.len() != n + DRAPEAUX.len() { return false } // les 9 derniers (drapeaux) sont facultatifs
  let mut d = DRAPEAUX; if v.len() > n { d.copy_from_slice(&v[n..]) }
  *PARAMS.write().unwrap() = Some(Params { v: v[..n].to_vec(), d }); true
}
const WB: [f32; 11] = [0.0, 0.55, 0.55, 0.35, 0.5, 0.6, 0.55, 0.45, 0.35, 0.45, 0.0];

pub fn unit_val(s: &State, u: &Unit, p: &Params) -> f32 {
  if !u.alive() { return 0.0 }
  if u.dog() { return 0.3 }
  let mut v = p.v[15] + p.v[16] * (u.hp - 2) as f32 + p.v[17] * u.armor as f32 + WB[u.w as usize];
  for &k in u.inv() { v += p.v[18] * match k { MOLOTOV => 0.12, EXPLOSIVE|FUMI|FLASH => 0.08, SHOES => 0.06, KIT => if u.team != s.attack { 0.1 } else { 0.0 }, BOMBE => 0.15,
    TROUSSE | DOPANT => p.v[23], LASSO | TASER => p.v[24], MINE | BARBELES | CAISSE | BRECHE => p.v[25], JETPACK | CEINTURE => p.v[26], _ => 0.0 } }
  if !u.loaded && w(u.w).reload { v -= 0.1 }
  v - 0.15 * u.blind as f32
}

// ---------- attaques possibles au prochain tour ----------
fn reach(s: &State, ui: usize) -> Vec<(i32, i32)> {
  let u = &s.units[ui];
  let mut out = vec![(u.x, u.y)];
  for (k, _) in s.paths(ui, u.mobility(), true) { out.push(((k % 17) as i32, (k / 17) as i32)) }
  out
}
/// Dégâts d'un tir de `e` placé en (rx,ry) sur la case (ux,uy) ; (dégâts, ignore l'armure)
fn hit(s: &State, e: usize, rx: i32, ry: i32, ux: i32, uy: i32, team_u: u8) -> (i32, bool) {
  let eu = &s.units[e];
  if (!aligned(rx, ry, ux, uy) && !s.realiste) || dist(rx, ry, ux, uy) == 0 { return (0, false) }
  let d = dist(rx, ry, ux, uy);
  // dopé : seulement le coup de poing (2, l'armure absorbe) ; neutralisé par un taser : rien
  if eu.gene() { return if eu.dope > 0 && !eu.tase && !eu.dog() && d == 1 && s.ray(rx, ry, Some(e), ux, uy, 1, false, true, false) { (2, false) } else { (0, false) } }
  let melee = eu.dog() || eu.w == NONOS || eu.w == BOUCLIER;
  let adj = d == 1 && s.ray(rx, ry, Some(e), ux, uy, 1, false, true, false);
  if melee { return if adj && (eu.dog() || eu.blind == 0) { (1, false) } else { (0, false) } }
  let knife = if adj { (1, true) } else { (0, false) };
  if eu.blind > 0 { return knife }
  if eu.w == AWP && s.units.iter().any(|z| z.alive() && z.team == team_u && dist(rx, ry, z.x, z.y) <= 1) { return knife }
  let ok = match eu.w {
    FLAMMES => if s.realiste { s.ligne_flammes(rx, ry, ux, uy).contains(&(idx(ux, uy) as u16)) } else { d <= 3 && s.ray(rx, ry, Some(e), ux, uy, 3, true, true, false) },
    ROQUETTES => s.ray_libre(rx, ry, Some(e), ux, uy, portee(ROQUETTES, rx, ry), false, false, true, s.realiste),
    k => s.ray_libre(rx, ry, Some(e), ux, uy, portee(k, rx, ry), false, false, false, s.realiste),
  };
  if !ok { return knife }
  let dmg = match eu.w { MINIGUN => (eu.cad + 1).min(3), k => w(k).d };
  if knife.0 > 0 && dmg <= 1 { return (1, true) }
  (dmg, false)
}
/// Dégâts que `side` peut infliger en un tour à un pion posé en (x,y) (avec `armor` d'armure).
fn cover(s: &State, side: u8, x: i32, y: i32, hp: i32, armor: i32, ap: i32, reach_of: &[Vec<(i32, i32)>]) -> bool {
  let mut stand: Vec<i32> = vec![]; let mut best = 0;
  let target_team = enemy(side);
  for e in s.live(side) {
    let eu = &s.units[e];
    if !eu.loaded && w(eu.w).reload && !eu.dog() { continue }
    let (d0, kn) = hit(s, e, eu.x, eu.y, x, y, target_team);
    let eff = |d: i32, kn: bool| if kn { d } else { (d - armor).max(0) };
    if d0 > 0 {
      stand.push(if kn { 1 } else { d0 });
      let second = if eu.w == ASSAUT && !kn { 3 } else if w(eu.w).reload && !kn { d0 } else { 2 * d0 };
      if ap >= 2 { let dd = if kn { second.min(2) } else { (second - armor).max(0) }; if kn { if dd >= hp { return true } } best = best.max(if kn { 0 } else { second }) }
      if eff(d0, kn) >= hp + if kn { 0 } else { 0 } && kn { return true }
    }
    if ap >= 2 { for &(rx, ry) in reach_of[e].iter().skip(1) { let (d1, _) = hit(s, e, rx, ry, x, y, target_team); best = best.max(d1) } }
  }
  stand.sort_unstable_by(|a, b| b.cmp(a));
  let pair = if ap >= 2 { stand.iter().take(2).sum::<i32>() } else { stand.first().copied().unwrap_or(0) };
  best.max(pair) >= hp + armor
}
fn molotov_on(s: &State, side: u8, x: i32, y: i32, ap: i32) -> bool {
  ap >= 1 && s.live(side).any(|e| { let u = &s.units[e]; !u.dog() && u.has(MOLOTOV) && man(u.x, u.y, x, y) <= 4 && man(u.x, u.y, x, y) > 0 })
}

/// Meilleure élimination (ou blessure) que `side` peut obtenir avec `ap` actions.
fn strike(s: &State, side: u8, ap: i32, reach_of: &[Vec<(i32, i32)>], p: &Params) -> f32 {
  let mut best = 0f32;
  let foes: Vec<usize> = s.live(enemy(side)).collect();
  let mine: Vec<usize> = s.live(side).collect();
  for &t in &foes {
    let tu = &s.units[t];
    let val = unit_val(s, tu, p) + if s.drapeaux.map_or(false, |d| d[side as usize].p == t as i32) { p.d[4] } else { 0.0 };
    let mut stand: Vec<i32> = vec![]; // dégâts d'un tir sans bouger, par tireur
    let mut two = 0; let mut moved = 0;
    for &e in &mine {
      let eu = &s.units[e];
      let (d0, kn0) = if eu.loaded || eu.dog() || matches!(eu.w, NONOS | BOUCLIER) { hit(s, e, eu.x, eu.y, tu.x, tu.y, tu.team) } else { (0, false) };
      let eff = |d: i32, kn: bool| if kn { d.min(tu.hp) + 0 } else { d };
      if d0 > 0 {
        let d0e = eff(d0, kn0);
        stand.push(d0e);
        let second = if eu.w == ASSAUT { 3 } else if eu.w == MINIGUN { d0 + (eu.cad + 2).min(3) } else if w(eu.w).reload { d0 } else { 2 * d0 };
        two = two.max(if kn0 { 2 } else { second });
      } else if !eu.loaded && w(eu.w).reload && ap >= 2 {
        let mut z = *eu; z.loaded = true; let _ = z; // recharger puis tirer
        let mut st = s.clone(); st.units[e].loaded = true;
        let (d1, _) = hit(&st, e, eu.x, eu.y, tu.x, tu.y, tu.team);
        two = two.max(d1);
      }
      if ap >= 2 {
        for &(rx, ry) in reach_of[e].iter().skip(1) {
          let (d1, kn) = if eu.loaded || eu.dog() || matches!(eu.w, NONOS | BOUCLIER) { hit(s, e, rx, ry, tu.x, tu.y, tu.team) } else { (0, false) };
          if d1 > moved { moved = eff(d1, kn) }
          if moved >= 3 { break }
        }
      }
    }
    stand.sort_unstable_by(|a, b| b.cmp(a));
    let pair = if ap >= 2 { stand.iter().take(2).sum::<i32>() } else { stand.first().copied().unwrap_or(0) };
    let dmg = if ap >= 2 { pair.max(two).max(moved) } else { pair };
    if dmg <= 0 { continue }
    let ehp = tu.hp + tu.armor;
    let g = if dmg >= ehp { val } else { val * 0.3 * dmg as f32 / ehp as f32 };
    if g > best { best = g }
  }
  best
}

fn sig(x: f32) -> f32 { 1.0 / (1.0 + (-x).exp()) }
/// Manche qui ne peut plus être gagnée à temps (pose ou désamorçage impossible) : la valeur du camp en retard est multipliée
/// par ce facteur. Pousse à tenter sa chance tant que c'est encore possible.
const HORS_DELAI: f32 = 0.25;

/// Valeur de la position pour `me` : 100 × chance de gagner le round + économie.
pub fn evaluate(s: &State, me: u8, plan: &Plan, p: &Params) -> f32 {
  let att = s.attack; let def = enemy(att);
  let money = (s.money[me as usize] - s.money[enemy(me) as usize]) as f32 / 2.0;
  let late = s.score[0] >= 2 || s.score[1] >= 2;
  let ew = if late { 0.0 } else { p.v[12] };
  let equip = |t: u8| -> f32 { s.units.iter().filter(|u| u.team == t && u.alive() && !u.dog()).map(|u| (price(u.w) + 100 * u.armor + u.inv().iter().map(|&k| item_value(k)).sum::<i32>()) as f32).sum() };
  let econ = ew * (money + p.v[13] * (equip(me) - equip(enemy(me))));
  if s.stage == ROUND_END || s.stage == MATCH_END {
    let won = s.rwinner == me as i32;
    if s.stage == MATCH_END { return if won { 10000.0 } else { -10000.0 } }
    return if won { 100.0 } else { 0.0 } + econ;
  }
  let reach_of: Vec<Vec<(i32, i32)>> = (0..s.units.len()).map(|i| if s.units[i].alive() && inside(s.units[i].x, s.units[i].y) { reach(s, i) } else { vec![] }).collect();
  let mat = |t: u8| -> f32 { s.units.iter().filter(|u| u.team == t).map(|u| unit_val(s, u, p)).sum() };
  let mut l = p.v[0] * (mat(att) - mat(def));
  // tirs possibles : le camp qui joue frappe maintenant, l'autre ensuite
  let mover = s.turn;
  let g_now = strike(s, mover, s.ap, &reach_of, p);
  let g_next = strike(s, enemy(mover), 2, &reach_of, p);
  let sgn = |t: u8| if t == att { 1.0 } else { -1.0 };
  l += sgn(mover) * (p.v[1] * g_now - p.v[2] * g_next);
  // surveillances utiles : lignes où un ennemi peut entrer
  for (i, u) in s.units.iter().enumerate() {
    if !u.alive() || u.watch < 0 { continue }
    let cells = s.watch_cells(i, u.watch);
    let n = s.live(enemy(u.team)).filter(|&e| reach_of[e].iter().any(|c| cells.contains(c))).count();
    l += sgn(u.team) * (if u.team == def { p.v[22] } else { p.v[11] }) * (n.min(3) as f32);
  }
  let maps = [route(s, 1000, att), route(s, 1001, att)];
  let mapd = [route(s, 1000, def), route(s, 1001, def)];
  let humans = |t: u8| -> Vec<usize> { s.live(t).filter(|&i| !s.units[i].dog()).collect() };
  let (ha, hd) = (humans(att), humans(def));
  match s.bomb {
    None => {
      let tg = &maps[plan.target];
      let carrier = ha.iter().copied().find(|&i| s.units[i].carry());
      let (dc, mob) = match carrier {
        Some(c) => { let u = &s.units[c]; (rd(tg, u.x, u.y), u.mobility()) }
        None => match s.drops.iter().find(|o| o.k == BOMBE) {
          Some(o) => { let m = route(s, idx(o.x, o.y) as u16, att); let near = ha.iter().map(|&i| rd(&m, s.units[i].x, s.units[i].y)).min().unwrap_or(FAR); (near + rd(tg, o.x, o.y) + 3, 3) }
          None => (FAR, 3) } };
      // tours avant de pouvoir poser : déplacements (2 par tour) puis un tour entier sur le site
      let tp = dc as f32 / (2.0 * mob as f32) + 1.0;
      let avail = s.clock[0] as f32 / 8.0;
      let need = 2.0 * tp + 4.0 + 1.5 * hd.len() as f32;
      let urgency = sig((need * 1.6 - avail) / 6.0);
      l -= p.v[3] * tp * (1.0 + 2.5 * urgency);
      for &i in &ha { let u = &s.units[i]; l -= p.v[4] * rd(tg, u.x, u.y) as f32 }
      if let Some(c) = carrier {
        let cu = &s.units[c];
        let esc = ha.iter().filter(|&&j| j != c && dist(cu.x, cu.y, s.units[j].x, s.units[j].y) <= 4).count().min(2);
        l += p.v[19] * esc as f32;
        // porteur sur le site : si la défense ne peut pas l'abattre à son tour, la pose est acquise
        if site(cu.x, cu.y) != 0 {
          if s.turn == def && !cover(s, def, cu.x, cu.y, cu.hp, cu.armor, s.ap, &reach_of) { l += p.v[21] * 0.4 }
          if s.turn == att && s.ap >= 2 { l += p.v[21] * 0.4 }
        }
      }
      // défenseurs : là où la menace les appelle, ni trop loin ni au milieu du site
      let mut ds: Vec<(f32, i32, i32)> = hd.iter().map(|&i| { let u = &s.units[i]; let (a, b) = (rd(&mapd[0], u.x, u.y), rd(&mapd[1], u.x, u.y)); ((a - b) as f32, a, b) }).collect();
      ds.sort_by(|x, y| x.0.partial_cmp(&y.0).unwrap());
      let na = plan.need[0].round() as usize;
      for (j, &(_, a, b)) in ds.iter().enumerate() { let d = if j < na { a } else { b }; l += p.v[5] * ((d - 3).max(0) as f32 + 0.5 * (1 - d).max(0) as f32) }
      l -= p.v[10] * sig((need * 1.6 - avail) / 4.0);
    }
    Some((bx, by)) => {
      l += p.v[6];
      let bm = route(s, idx(bx, by) as u16, def);
      let ba = route(s, idx(bx, by) as u16, att);
      let kits: Vec<i32> = hd.iter().filter(|&&i| s.units[i].has(KIT)).map(|&i| rd(&bm, s.units[i].x, s.units[i].y)).collect();
      // personne n'a de kit : aller le ramasser (chemin du défenseur le plus proche jusqu'au kit, +1 action), puis jusqu'à la bombe
      // celui qui va chercher le kit est compté comme s'il était déjà sur le kit (pas de saut quand il le ramasse)
      let mut fetcher: Option<(usize, i32)> = None;
      let dk = kits.iter().copied().min().unwrap_or_else(|| s.drops.iter().filter(|o| o.k == KIT).map(|o| {
        let km = route(s, idx(o.x, o.y) as u16, def);
        let near = hd.iter().filter(|&&i| State::item_ok(&s.units[i], KIT)).map(|&i| (rd(&km, s.units[i].x, s.units[i].y), i)).min();
        if let Some((_, i)) = near { if fetcher.is_none() { fetcher = Some((i, rd(&bm, o.x, o.y))) } }
        near.map_or(FAR, |n| n.0).saturating_add(rd(&bm, o.x, o.y)).saturating_add(2)
      }).min().unwrap_or(FAR));
      let td = dk as f32 / 6.0 + 1.0;
      let avail_d = s.clock[1] as f32 / 8.0;
      let need_d = 2.0 * td + 3.0 + 1.5 * ha.len() as f32;
      let urgency_d = sig((need_d * 1.6 - avail_d) / 6.0);
      // sans kit en main, désamorcer est impossible : aller le chercher passe avant tout le reste
      let sans_kit = if kits.is_empty() { 3.0 } else { 1.0 };
      l += p.v[7] * td * sans_kit * (1.0 + 2.5 * urgency_d);
      for &i in &hd { l += p.v[8] * match fetcher { Some((f, d)) if f == i => d, _ => rd(&bm, s.units[i].x, s.units[i].y) } as f32 }
      // couverture de la bombe : un défenseur qui s'y pose doit survivre à notre tour
      let fire = s.effect(bx, by, true);
      if cover(s, att, bx, by, 2, 0, 2, &reach_of) { l += p.v[20] }
      if cover(s, att, bx, by, 2, 1, 2, &reach_of) { l += p.v[20] * 0.5 }
      if let Some(&k) = hd.iter().find(|&&i| s.units[i].has(KIT) && (s.units[i].x, s.units[i].y) == (bx, by)) {
        let ku = &s.units[k];
        if s.turn == att && !fire && !cover(s, att, bx, by, ku.hp, ku.armor, s.ap, &reach_of) && !molotov_on(s, att, bx, by, s.ap) { l -= p.v[21] }
      }
      for &i in &ha { l -= p.v[9] * (rd(&ba, s.units[i].x, s.units[i].y) - 3).abs() as f32 }
      if s.effect(bx, by, true) { l += 0.4 }
      l += p.v[10] * sig((need_d * 1.6 - avail_d) / 4.0);
    }
  }
  // se tenir à deux : un camarade proche peut punir le tireur adverse
  for t in [att, def] {
    let hs = if t == att { &ha } else { &hd };
    if (if t == att { &hd } else { &ha }).is_empty() { continue } // plus d'adversaire : rien à couvrir
    let mut close = 0;
    for &i in hs.iter() { let u = &s.units[i]; if hs.iter().any(|&j| j != i && dist(u.x, u.y, s.units[j].x, s.units[j].y) <= 3) { close += 1 } }
    l += sgn(t) * p.v[14] * close as f32;
  }
  let mut risque = [0.0f32; 2];
  if s.drapeaux.is_some() || s.armure >= 0 { let (x, y) = valeur_test(s, p, &reach_of); l += x; risque = y }
  // échelle sans saturation : même à 5 contre 3, avancer reste mieux qu'attendre
  let lm = if me == att { l } else { -l };
  let v = 50.0 + 45.0 * (lm / 6.0).tanh();
  // manche hors délai (pose ou désamorçage devenu impossible même au mieux) : la valeur est tassée vers la défaite du camp
  // en retard, sans aplatir les autres écarts (une unité perdue compte toujours) ; elle reste au-dessus d'une manche perdue.
  let retard = match s.bomb { None => besoin_pose(s).map_or(true, |n| n > s.clock[0]).then_some(att),
    Some(_) => besoin_desamorcage(s).map_or(true, |n| n > s.clock[1]).then_some(def) };
  let retard = retard.filter(|&t| s.drapeaux.is_none() || !drapeau_possible(s, t, 0));
  let v = match retard { Some(t) if t == me => v * HORS_DELAI, Some(_) => 100.0 - (100.0 - v) * HORS_DELAI, None => v };
  let v = if s.drapeaux.is_some() { let v = v * (1.0 - risque[enemy(me) as usize]); v + (100.0 - v) * risque[me as usize] } else { v };
  v + econ
}

// ---------- recherche ----------
pub fn shash(s: &State) -> u64 {
  let mut h: u64 = 0xcbf29ce484222325;
  let mut m = |x: i64| { h ^= x as u64; h = h.wrapping_mul(0x100000001b3) };
  m(s.turn as i64); m(s.ap as i64); m(s.stage as i64); m(s.bomb.map_or(-1, |b| (b.0 * 17 + b.1) as i64)); m(s.brief as i64);
  for c in s.crates.0 { m(c as i64) }
  for u in &s.units { m(u.x as i64); m(u.y as i64); m(u.hp as i64); m(u.armor as i64); m(u.watch as i64); m(u.loaded as i64); m(u.w as i64); m(u.ninv as i64); for &k in u.inv() { m(k as i64) } m(u.shield as i64); m(u.blind as i64); m(u.cad as i64) }
  for e in &s.effects { for c in e.cells.0 { m(c as i64) } m(e.left as i64); m(e.owner as i64) }
  for e in &s.pending { m((e.x * 17 + e.y) as i64); m(e.explosive as i64) }
  if let Some(d) = s.drapeaux { for f in d { m((f.x * 17 + f.y) as i64); m(f.p as i64) } }
  m(s.armure as i64);
  m(s.drops.len() as i64); m(s.money[0] as i64); m(s.money[1] as i64);
  h
}

/// Retire les lancers de grenade sans intérêt (ni ennemi, ni bombe, ni ligne surveillée à couper).
pub fn prune(s: &State, acts: Vec<Act>) -> Vec<Act> {
  let t = s.turn;
  let foes: Vec<(i32, i32)> = s.live(enemy(t)).map(|i| (s.units[i].x, s.units[i].y)).collect();
  let watched = s.watched_cells(t);
  acts.into_iter().filter(|a| match *a {
    Act::Grenade { p, k, .. } => {
      let (x, y) = ((p % 17) as i32, (p / 17) as i32);
      match k {
        FUMI => (0..289).any(|c| watched.has(c) && dist(x, y, (c % 17) as i32, (c / 17) as i32) <= 1) || s.bomb.map_or(false, |b| dist(x, y, b.0, b.1) <= 1),
        FLASH => foes.iter().filter(|f| man(x, y, f.0, f.1) <= 3).count() >= 1 && foes.iter().any(|f| dist(x, y, f.0, f.1) <= 1),
        _ => foes.iter().any(|f| dist(x, y, f.0, f.1) <= 1 && (k != MOLOTOV || f.0 >= x && f.1 >= y || dist(x, y, f.0, f.1) == 0)) || k == MOLOTOV && s.bomb.map_or(false, |b| dist(x, y, b.0, b.1) <= 1),
      }
    }
    Act::Watch { u, d } => s.units[u as usize].watch != d as i32,
    _ => true,
  }).collect()
}

pub struct Turn { pub acts: Vec<Act>, pub st: State, pub v: f32 }

/// Objet utilisé dans ce tour (le premier), s'il y en a un.
fn objet_du_tour(acts: &[Act]) -> Option<u8> { acts.iter().find_map(|a| if let Act::Item { k, .. } = a { Some(*k) } else { None }) }
/// Places réservées aux objets : un objet rapporte surtout aux tours suivants (piège, caisse, lasso puis tir),
/// donc au premier coup d'œil il est classé loin (rang ~340 sur des parties réelles) et n'était jamais examiné.
/// On garde, en plus des `n` premiers, les `par_objet` meilleurs tours de chaque objet (au plus `maxi` en tout).
const RESERVE_PAR_OBJET: usize = 2;
const RESERVE_MAXI: usize = 8;
fn garder<T>(v: &mut Vec<T>, n: usize, objet: impl Fn(&T) -> Option<u8>) {
  if v.len() <= n { return }
  let mut compte = [0usize; 32];
  let mut extra = vec![];
  for i in n..v.len() {
    if extra.len() >= RESERVE_MAXI { break }
    if let Some(k) = objet(&v[i]) { let c = &mut compte[k as usize & 31]; if *c < RESERVE_PAR_OBJET { *c += 1; extra.push(i) } }
  }
  let mut j = n;
  for i in extra { v.swap(j, i); j += 1 }
  v.truncate(j);
}

/// Tous les tours (1 ou 2 actions) du camp qui joue ; `maxi` : ce camp est `me`.
pub fn gen_turns(s: &State, me: u8, plan: &Plan, p: &Params, beam: usize) -> Vec<Turn> {
  let maxi = s.turn == me;
  let key = |v: f32| if maxi { -v } else { v };
  let mut done: Vec<Turn> = vec![];
  let mut half: Vec<Turn> = vec![];
  for a in prune(s, s.choices()) {
    let mut x = s.clone();
    if !x.apply(&a) { continue }
    let v = evaluate(&x, me, plan, p);
    let t = Turn { acts: vec![a], st: x, v };
    if t.st.stage != PLAY || t.st.turn != s.turn { done.push(t) } else { half.push(t) }
  }
  half.sort_by(|a, b| key(a.v).partial_cmp(&key(b.v)).unwrap());
  if maxi { garder(&mut half, beam, |t| objet_du_tour(&t.acts)) } else { half.truncate(beam) }
  for h in &half {
    for a in prune(&h.st, h.st.choices()) {
      let mut x = h.st.clone();
      if !x.apply(&a) { continue }
      let v = evaluate(&x, me, plan, p);
      done.push(Turn { acts: vec![h.acts[0], a], st: x, v });
    }
  }
  let mut seen = std::collections::HashSet::new();
  done.sort_by(|a, b| key(a.v).partial_cmp(&key(b.v)).unwrap());
  done.retain(|t| seen.insert(shash(&t.st)));
  done
}

pub struct Budget { pub beam: usize, pub cands: usize, pub reply_beam: usize, pub threads: usize, pub deep: usize, pub deep_replies: usize, pub deep_beam: usize }

/// Valeur (pour `me`) de la meilleure riposte adverse depuis `s`, sur le même ensemble de tours que `gen_turns`.
/// Coupure alpha : dès qu'une riposte descend à `alpha` ou moins, le tour examiné ne peut plus être choisi,
/// on s'arrête (la valeur renvoyée est alors une borne haute, ≤ alpha). Sans coupure, le résultat est exact.
fn reply_min(s: &State, me: u8, plan: &Plan, p: &Params, beam: usize, alpha: f32) -> Option<f32> {
  let mut best: Option<f32> = None;
  let mut take = |v: f32, best: &mut Option<f32>| { if best.map_or(true, |b| v < b) { *best = Some(v) } };
  let mut half: Vec<(f32, State)> = vec![];
  for a in prune(s, s.choices()) {
    let mut x = s.clone();
    if !x.apply(&a) { continue }
    let v = evaluate(&x, me, plan, p);
    if x.stage != PLAY || x.turn != s.turn { take(v, &mut best); if v <= alpha { return best } } else { half.push((v, x)) }
  }
  half.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
  half.truncate(beam);
  for (_, h) in &half {
    for a in prune(h, h.choices()) {
      let mut x = h.clone();
      if !x.apply(&a) { continue }
      let v = evaluate(&x, me, plan, p);
      take(v, &mut best);
      if v <= alpha { return best }
    }
  }
  best
}

/// Valeur à 3 tours : la pire (pour nous) des `deep_replies` ripostes les plus fortes, chacune suivie de notre meilleur tour.
fn deep_value(s: &State, me: u8, plan: &Plan, p: &Params, b: &Budget) -> f32 {
  let replies = gen_turns(s, me, plan, p, b.reply_beam);
  let mut worst = f32::INFINITY;
  for r in replies.iter().take(b.deep_replies) {
    let v = if r.st.stage != PLAY || r.st.turn != me { r.v } else {
      // coupure bêta : dès qu'une de nos suites atteint `worst`, cette riposte ne fait pas pire
      best_follow(&r.st, me, plan, p, b.deep_beam, worst)
    };
    if v < worst { worst = v }
  }
  if worst.is_finite() { worst } else { evaluate(s, me, plan, p) }
}
/// Notre meilleur tour depuis `s` (valeur statique), arrêt dès qu'on atteint `beta`.
fn best_follow(s: &State, me: u8, plan: &Plan, p: &Params, beam: usize, beta: f32) -> f32 {
  let mut best = f32::NEG_INFINITY;
  let mut half: Vec<(f32, State)> = vec![];
  for a in prune(s, s.choices()) {
    let mut x = s.clone();
    if !x.apply(&a) { continue }
    let v = evaluate(&x, me, plan, p);
    if x.stage != PLAY || x.turn != s.turn { if v > best { best = v; if best >= beta { return best } } } else { half.push((v, x)) }
  }
  half.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap());
  half.truncate(beam);
  for (_, h) in &half {
    for a in prune(h, h.choices()) {
      let mut x = h.clone();
      if !x.apply(&a) { continue }
      let v = evaluate(&x, me, plan, p);
      if v > best { best = v; if best >= beta { return best } }
    }
  }
  if best.is_finite() { best } else { evaluate(s, me, plan, p) }
}

/// Choisit le tour qui reste le meilleur après la meilleure riposte adverse.
/// Mêmes décisions que le niveau normal, mais avec coupure alpha (beaucoup moins de positions examinées).
pub fn decide(s: &State, plan: &Plan, p: &Params, b: &Budget) -> (Vec<Act>, f32, usize) {
  let me = s.turn;
  let mut ours = gen_turns(s, me, plan, p, b.beam);
  let n0 = ours.len();
  garder(&mut ours, b.cands, |t| objet_du_tour(&t.acts));
  let cands: Vec<&Turn> = ours.iter().collect();
  // valeurs déjà connues, par rang : la coupure d'un candidat n'utilise que les candidats mieux classés que lui,
  // ce qui garantit exactement le même choix que sans coupure.
  let known: std::sync::Mutex<Vec<Option<f32>>> = std::sync::Mutex::new(vec![None; cands.len()]);
  let threads = b.threads.max(1);
  std::thread::scope(|sc| {
    for k in 0..threads {
      let (cands, known) = (&cands, &known);
      sc.spawn(move || {
        for i in (k..cands.len()).step_by(threads) {
          let t = cands[i];
          let v = if t.st.stage != PLAY || t.st.turn == me { t.v } else {
            let alpha = known.lock().unwrap()[..i].iter().flatten().fold(f32::NEG_INFINITY, |m, &x| m.max(x));
            reply_min(&t.st, me, plan, p, b.reply_beam, alpha).map_or(t.v, |r| r.min(t.v + 1000.0))
          };
          known.lock().unwrap()[i] = Some(v);
        }
      });
    }
  });
  let mut vals: Vec<f32> = known.into_inner().unwrap().into_iter().map(|v| v.unwrap()).collect();
  if b.deep > 0 && b.deep_replies > 0 {
    // un tour plus loin : pour les meilleurs tours, chaque riposte probable est suivie de notre meilleure réponse
    let mut order: Vec<usize> = (0..vals.len()).filter(|&i| cands[i].st.stage == PLAY && cands[i].st.turn != me).collect();
    order.sort_by(|&x, &y| vals[y].partial_cmp(&vals[x]).unwrap());
    order.truncate(b.deep);
    if order.len() >= 2 {
      let deepv: std::sync::Mutex<Vec<(usize, f32)>> = std::sync::Mutex::new(vec![]);
      std::thread::scope(|sc| {
        for k in 0..threads {
          let (order, deepv, cands) = (&order, &deepv, &cands);
          sc.spawn(move || { for j in (k..order.len()).step_by(threads) { let i = order[j]; let v = deep_value(&cands[i].st, me, plan, p, b); deepv.lock().unwrap().push((i, v)) } });
        }
      });
      // seuls les tours approfondis restent en lice ; leur valeur devient celle à 3 tours
      let dv = deepv.into_inner().unwrap();
      for v in vals.iter_mut() { *v = f32::NEG_INFINITY }
      for (i, v) in dv { vals[i] = v }
    }
  }
  let mut best = 0;
  for i in 0..vals.len() { if vals[i] > vals[best] + 1e-4 { best = i } }
  match cands.get(best) { Some(t) => (t.acts.clone(), vals[best], n0), None => (vec![Act::End], 0.0, n0) }
}

// Recherche partagée entre plusieurs copies du cerveau (site : une par cœur, sans fils d'exécution en WebAssembly).
// Chaque copie évalue les candidats de rang k, k+n, k+2n… avec une coupure qui n'utilise que ses propres candidats
// mieux classés : une valeur coupée ne dépasse jamais celle d'un candidat mieux classé, donc FIN choisit exactement
// le même tour que `decide` (sans l'approfondissement à 3 tours).
thread_local! { static PARTAGE: RefCell<(Vec<Turn>, usize)> = RefCell::new((vec![], 0)); }
pub fn decide_part(s: &State, plan: &Plan, p: &Params, beam: usize, cands: usize, reply_beam: usize, k: usize, n: usize) -> Vec<(usize, f32)> {
  let me = s.turn;
  let mut ours = gen_turns(s, me, plan, p, beam);
  let n0 = ours.len();
  garder(&mut ours, cands, |t| objet_du_tour(&t.acts));
  let mut out = vec![];
  let mut alpha = f32::NEG_INFINITY;
  for i in (k..ours.len()).step_by(n.max(1)) {
    let t = &ours[i];
    let v = if t.st.stage != PLAY || t.st.turn == me { t.v } else {
      reply_min(&t.st, me, plan, p, reply_beam, alpha).map_or(t.v, |r| r.min(t.v + 1000.0))
    };
    alpha = alpha.max(v);
    out.push((i, v));
  }
  PARTAGE.with(|c| *c.borrow_mut() = (ours, n0));
  out
}
pub fn decide_fin(valeurs: &[(usize, f32)]) -> (Vec<Act>, f32, usize) {
  PARTAGE.with(|c| {
    let (cands, n0) = &*c.borrow();
    let mut vals = vec![f32::NEG_INFINITY; cands.len()];
    for &(i, v) in valeurs { if i < vals.len() { vals[i] = v } }
    let mut best = 0;
    for i in 0..vals.len() { if vals[i] > vals[best] + 1e-4 { best = i } }
    match cands.get(best) { Some(t) => (t.acts.clone(), vals[best], *n0), None => (vec![Act::End], 0.0, *n0) }
  })
}

/// Phrase qui explique le plan et le tour choisi.
pub fn explain_turn(s: &State, plan: &Plan, acts: &[Act], value: f32) -> String {
  let me = s.turn; let att = s.attack; let def = enemy(att);
  let maps = [route(s, 1000, att), route(s, 1001, att)];
  let name = |i: usize| { let u = &s.units[i]; format!("{}{}{}", if u.team == 0 { 'J' } else { 'B' }, u.n, if u.c > 0 { "(chien)" } else { "" }) };
  let near = |t: u8, k: usize| s.live(t).filter(|&i| !s.units[i].dog() && rd(&maps[k], s.units[i].x, s.units[i].y) <= rd(&maps[1 - k], s.units[i].x, s.units[i].y)).count();
  let mut out: Vec<String> = vec![];
  let site_n = |k: usize| if k == 0 { "A" } else { "B" };
  if let Some((bx, by)) = s.bomb {
    if me == att { out.push(format!("Bombe posée : je garde la case de la bombe ({},{}) sous le feu.", bx, by)) }
    else { let bm = route(s, idx(bx, by) as u16, def);
      let k = s.live(def).filter(|&i| s.units[i].has(KIT)).min_by_key(|&i| rd(&bm, s.units[i].x, s.units[i].y));
      out.push(match k { Some(k) => format!("Reprise : {} (kit) est à {} cases de la bombe, les autres le couvrent.", name(k), rd(&bm, s.units[k].x, s.units[k].y)), None => "Reprise : il faut récupérer un kit.".into() }) }
  } else if me == att {
    let (a, b) = (near(def, 0), near(def, 1));
    out.push(format!("Attaque sur le site {} : défense vue {} côté A, {} côté B.", site_n(plan.target), a, b));
    if let Some(c) = s.live(att).find(|&i| s.units[i].carry()) { out.push(format!("Porteur {} à {} cases du site.", name(c), rd(&maps[plan.target], s.units[c].x, s.units[c].y))) }
    if s.clock[0] < 200 { out.push(format!("Plus que {} s : il faut forcer.", s.clock[0])) }
  } else {
    out.push(format!("Défense : menace {} côté A, {} côté B → je veux {:.0} défenseur(s) en A et {:.0} en B.", near(att, 0), near(att, 1), plan.need[0], plan.need[1]));
  }
  if let Some(d) = s.drapeaux {
    let (leur, mien) = (d[enemy(me) as usize], d[me as usize]);
    if leur.p >= 0 { out.push(format!("{} porte leur drapeau : je le ramène chez moi.", name(leur.p as usize))) }
    if mien.p >= 0 { out.push(format!("{} a mon drapeau : il faut l'arrêter.", name(mien.p as usize))) }
  }
  for a in acts {
    let t = match *a {
      Act::Attack { u, p, kind } => { let (x, y) = ((p % 17) as i32, (p / 17) as i32); let v = s.at(x, y, Some(u as usize)).map(|v| name(v)).unwrap_or("la zone".into());
        format!("{} {} {}", name(u as usize), if kind == 1 { "poignarde" } else if kind == 2 { "lâche une rafale sur" } else { "tire sur" }, v) }
      Act::Watch { u, d } => format!("{} surveille vers {}", name(u as usize), ["le N", "le NE", "l'E", "le SE", "le S", "le SO", "l'O", "le NO"][d as usize]),
      Act::Grenade { u, p, k } => format!("{} lance {} en ({},{})", name(u as usize), NAMES[k as usize], p % 17, p / 17),
      Act::Move { u, path, len } => { let c = path[len as usize - 1]; format!("{} va en ({},{})", name(u as usize), c % 17, c / 17) }
      Act::Plant { u } => format!("{} pose la bombe", name(u as usize)),
      Act::Defuse { u } => format!("{} désamorce", name(u as usize)),
      Act::Reload { u } => format!("{} recharge", name(u as usize)),
      Act::Pickup { u, k } => format!("{} ramasse {}", name(u as usize), NAMES[k as usize]),
      Act::Hand { u, to, k } => format!("{} passe {} à {}", name(u as usize), NAMES[k as usize], name(to as usize)),
      Act::Cash { u } => format!("{} prend {}", name(u as usize), if s.armure >= 0 { "l'armure du milieu" } else { "la mallette" }),
      Act::Rotate { u, .. } => format!("{} tourne son bouclier", name(u as usize)),
      Act::End => "fin du tour".into(),
      Act::Item { u, k, p, .. } => format!("{} utilise {} en ({},{})", name(u as usize), NAMES[k as usize], p % 17, p / 17),
      Act::Demonter { u, .. } => format!("{} démonte une caisse", name(u as usize)),
      Act::Surrender => "abandon de la manche".into(),
    };
    out.push(t);
  }
  out.push(format!("Estimation après la riposte prévue : {:.0}/100.", value.clamp(0.0, 100.0)));
  out.join(" · ")
}

/// Outil d'analyse (commande DIAG, jamais utilisé pour jouer) : compare le meilleur tour avec le meilleur tour
/// qui utilise un objet. Rend « valeur_meilleur rang_objet valeur_objet objet », ou « - » sans objet utilisable.
pub fn diag_objets(s: &State, plan: &Plan, p: &Params) -> String {
  let me = s.turn;
  let ours = gen_turns(s, me, plan, p, 60);
  let val = |t: &Turn| if t.st.stage != PLAY || t.st.turn == me { t.v } else { reply_min(&t.st, me, plan, p, 30, f32::NEG_INFINITY).map_or(t.v, |r| r.min(t.v + 1000.0)) };
  let objet = |t: &Turn| t.acts.iter().find_map(|a| if let Act::Item { k, .. } = a { Some(*k) } else { None });
  let items: Vec<usize> = (0..ours.len()).filter(|&i| objet(&ours[i]).is_some()).collect();
  if items.is_empty() { return "-".into() }
  let best = ours.iter().take(32).map(|t| val(t)).fold(f32::NEG_INFINITY, f32::max);
  let mut bi = (f32::NEG_INFINITY, 0usize, 0u8);
  for &i in items.iter().take(6) { let v = val(&ours[i]); if v > bi.0 { bi = (v, i, objet(&ours[i]).unwrap()) } }
  format!("{:.2} {} {:.2} {}", best, bi.1, bi.0, bi.2)
}
