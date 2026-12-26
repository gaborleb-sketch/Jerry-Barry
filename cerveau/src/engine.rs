// Moteur de Jerry contre Barry, recopié du moteur JavaScript (phase de combat).
// Chaque fonction garde le nom et l'ordre des opérations de l'original.
use std::sync::atomic::{AtomicI32, AtomicU8, Ordering::Relaxed};

pub const N: i32 = 17;
pub const DIRS: [(i32, i32); 8] = [(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1)];
pub const ORTH: [(i32, i32); 4] = [(0,-1),(1,0),(0,1),(-1,0)];
pub const CARDINAL: [i32; 4] = [0, 2, 4, 6];

// objets : même ordre que `goods` côté JavaScript
pub const PISTOLET: u8 = 0; pub const POMPE: u8 = 1; pub const ASSAUT: u8 = 2; pub const NONOS: u8 = 3;
pub const ROQUETTES: u8 = 4; pub const AWP: u8 = 5; pub const DOUBLE: u8 = 6; pub const FLAMMES: u8 = 7;
pub const BOUCLIER: u8 = 8; pub const MINIGUN: u8 = 9; pub const CHIEN: u8 = 10;
pub const EXPLOSIVE: u8 = 11; pub const FUMI: u8 = 12; pub const FLASH: u8 = 13; pub const MOLOTOV: u8 = 14;
pub const KIT: u8 = 15; pub const SHOES: u8 = 16; pub const BOMBE: u8 = 17; pub const LEGERE: u8 = 18; pub const LOURDE: u8 = 19;
pub const ARMURE_RESTANTE: u8 = 20;
// objets de la première série (14 décembre), après « Armure restante » : même ordre que OBJETS côté JavaScript
pub const DOPANT: u8 = 21; pub const TROUSSE: u8 = 22; pub const LASSO: u8 = 23; pub const BARBELES: u8 = 24; pub const MINE: u8 = 25;
pub const CAISSE: u8 = 26; pub const BRECHE: u8 = 27; pub const JETPACK: u8 = 28; pub const TASER: u8 = 29; pub const CEINTURE: u8 = 30;
pub const NAMES: [&str; 31] = ["Pistolet","Pompe","Assaut","Nonos","Roquettes","AWP","Double","Flammes","Bouclier","Minigun","Chien",
  "Explosive","Fumigène","Flashbang","Molotov","Kit","Chaussures rapides","Bombe","Légère","Lourde","Armure restante",
  "Dopant","Trousse de soins","Lasso","Barbelés","Mine","Caisse","Outil de brèche","Jetpack","Taser","Ceinture explosive"];

pub struct Wp { pub d: i32, pub r: i32, pub m: i32, pub p: i32, pub reload: bool }
// Tableaux de règles (armes, prix, carte) : générés depuis site/regles/regles.js par build.rs.
include!(concat!(env!("OUT_DIR"), "/regles_jeu.rs"));
pub static ROCKET_PRICE: AtomicI32 = AtomicI32::new(WS[ROQUETTES as usize].p);
pub static MOLOTOV_MODE: AtomicU8 = AtomicU8::new(2); // 0 actuel, 1 fin_de_tour, 2 4_cases
pub fn w(k: u8) -> &'static Wp { &WS[k as usize] }
pub fn price(k: u8) -> i32 {
  match k { ROQUETTES => ROCKET_PRICE.load(Relaxed), 0..=10 => WS[k as usize].p,
    EXPLOSIVE => PRIX_EXPLOSIVE, FUMI => PRIX_FUMI, FLASH => PRIX_FLASH, MOLOTOV => PRIX_MOLOTOV, KIT => PRIX_KIT,
    SHOES => PRIX_SHOES, LEGERE => PRIX_LEGERE, LOURDE => PRIX_LOURDE, DOPANT..=CEINTURE => PRIX_OBJETS[(k - DOPANT) as usize], _ => 0 }
}
pub fn item_value(k: u8) -> i32 { match k { KIT|BOMBE => 0, _ => price(k) } }
pub fn is_weapon(k: u8) -> bool { k <= CHIEN }
pub fn is_grenade(k: u8) -> bool { (EXPLOSIVE..=MOLOTOV).contains(&k) }
pub fn is_objet(k: u8) -> bool { (DOPANT..=CEINTURE).contains(&k) }

// ---------- carte ----------
#[derive(Clone, Copy, Default, PartialEq, Eq, Hash, Debug)]
pub struct Cells(pub [u64; 5]);
impl Cells {
  #[inline] pub fn has(&self, i: usize) -> bool { self.0[i >> 6] >> (i & 63) & 1 == 1 }
  #[inline] pub fn set(&mut self, i: usize) { self.0[i >> 6] |= 1 << (i & 63) }
  #[inline] pub fn clear(&mut self, i: usize) { self.0[i >> 6] &= !(1 << (i & 63)) }
  pub fn iter(&self) -> impl Iterator<Item = usize> + '_ { (0..289).filter(move |&i| self.has(i)) }
  pub fn count(&self) -> u32 { self.0.iter().map(|x| x.count_ones()).sum() }
  pub fn or(&mut self, o: &Cells) { for i in 0..5 { self.0[i] |= o.0[i] } }
  pub fn and(&self, o: &Cells) -> Cells { let mut r = *self; for i in 0..5 { r.0[i] &= o.0[i] } r }
  pub fn any(&self) -> bool { self.0.iter().any(|&x| x != 0) }
}
#[inline] pub fn idx(x: i32, y: i32) -> usize { (y * N + x) as usize }
/// Carte de la partie en cours (25 décembre) : une seule à la fois dans tout le programme, choisie par `choisir_carte`
/// à la lecture d'un état. 0 = le Hangar. Voir CARTES dans site/regles/regles.js.
pub struct Carte { pub b: i32, pub f: i32, pub cash: (i32, i32), pub zones_att: [Zone; 2], pub zones_def: [Zone; 2], pub sites: [Zone; 2], pub vehicles: &'static [&'static [(i32, i32)]], pub segments: &'static [[i32; 4]], pub caisses: &'static [(i32, i32)], pub hauteurs: &'static [(i32, i32)], pub escaliers: &'static [(i32, i32)], pub trous: &'static [(i32, i32)], pub boues: &'static [(i32, i32)] }
static NUMERO: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
/// Terrains dessinés par les joueurs, reçus avec l'état : numéro CARTES.len() + place ici, et les valeurs reçues.
const MAX_TERRAINS: usize = 512;
static TERRAINS: [std::sync::OnceLock<(Carte, Vec<i32>)>; MAX_TERRAINS] = [const { std::sync::OnceLock::new() }; MAX_TERRAINS];
#[inline] pub fn numero_carte() -> usize { NUMERO.load(std::sync::atomic::Ordering::Relaxed) }
#[inline] pub fn carte() -> &'static Carte { let n = numero_carte(); if n < CARTES.len() { &CARTES[n] } else { &TERRAINS[n - CARTES.len()].get().unwrap().0 } }
/// Numéro du terrain dont voici les valeurs (écrites par `ser` dans js/common.cjs) : rangé au premier passage.
fn terrain(v: &[i32]) -> Option<usize> {
  for (i, t) in TERRAINS.iter().enumerate() {
    if let Some(t) = t.get() { if t.1 == v { return Some(CARTES.len() + i) } continue }
    let c = lire_terrain(v)?;
    if t.set((c, v.to_vec())).is_ok() || t.get()?.1 == v { return Some(CARTES.len() + i) }
  }
  None
}
fn lire_terrain(v: &[i32]) -> Option<Carte> {
  let mut it = v.iter().copied();
  let mut g = || it.next();
  let (b, f, cash) = (g()?, g()?, (g()?, g()?));
  if b < 0 || f > N || b >= f { return None }
  let mut z = [Zone { x: 0, y: 0, w: 0, h: 0, site: 0 }; 6];
  for (i, z) in z.iter_mut().enumerate() { *z = Zone { x: g()?, y: g()?, w: g()?, h: g()?, site: if i < 4 { g()? as u8 } else { b'A' + i as u8 - 4 } } }
  let case = |x: i32, y: i32| (x >= b && y >= b && x < f && y < f).then_some((x, y));
  let mut vehicles: Vec<&'static [(i32, i32)]> = vec![];
  for _ in 0..g()? { let mut l = vec![]; for _ in 0..g()? { l.push(case(g()?, g()?)?) } vehicles.push(Box::leak(l.into_boxed_slice())) }
  let mut segments = vec![];
  for _ in 0..g()? { let s = [g()?, g()?, g()?, g()?]; if s.iter().any(|&k| k < b || k > f) || (s[0] == s[2] && s[0] == b) || (s[1] == s[3] && s[1] == b) { return None } segments.push(s) }
  let mut caisses = vec![];
  for _ in 0..g()? { caisses.push(case(g()?, g()?)?) }
  // hauteurs, escaliers, trous et boue : listes envoyées seulement si le terrain en a, les deux dernières pour les trous et la boue
  let mut relief: [Vec<(i32, i32)>; 4] = Default::default();
  for l in relief.iter_mut() { let Some(n) = g() else { break }; for _ in 0..n { l.push(case(g()?, g()?)?) } }
  let [haut, escaliers, trous, boues] = relief;
  Some(Carte { b, f, cash, zones_att: [z[0], z[1]], zones_def: [z[2], z[3]], sites: [z[4], z[5]], vehicles: Box::leak(vehicles.into_boxed_slice()), segments: Box::leak(segments.into_boxed_slice()), caisses: Box::leak(caisses.into_boxed_slice()), hauteurs: Box::leak(haut.into_boxed_slice()), escaliers: Box::leak(escaliers.into_boxed_slice()), trous: Box::leak(trous.into_boxed_slice()), boues: Box::leak(boues.into_boxed_slice()) })
}
pub fn choisir_carte(n: usize) { NUMERO.store(n, std::sync::atomic::Ordering::Relaxed) }
#[inline] pub fn inside(x: i32, y: i32) -> bool { let c = carte(); x >= c.b && y >= c.b && x < c.f && y < c.f }
#[inline] pub fn dist(ax: i32, ay: i32, bx: i32, by: i32) -> i32 { (ax - bx).abs().max((ay - by).abs()) }
#[inline] pub fn man(ax: i32, ay: i32, bx: i32, by: i32) -> i32 { (ax - bx).abs() + (ay - by).abs() }
#[inline] pub fn aligned(ax: i32, ay: i32, bx: i32, by: i32) -> bool { ax == bx || ay == by || (ax - bx).abs() == (ay - by).abs() }
pub fn direction(ax: i32, ay: i32, bx: i32, by: i32) -> i32 {
  let (sx, sy) = ((bx - ax).signum(), (by - ay).signum());
  DIRS.iter().position(|&(dx, dy)| dx == sx && dy == sy).map(|p| p as i32).unwrap_or(-1)
}
pub fn site(x: i32, y: i32) -> u8 { carte().sites.iter().find(|z| in_zone(z, x, y)).map_or(0, |z| z.site) }
#[derive(Clone, Copy)]
pub struct Zone { pub x: i32, pub y: i32, pub w: i32, pub h: i32, pub site: u8 }
pub fn in_zone(z: &Zone, x: i32, y: i32) -> bool { x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h }
pub fn zones(attack: bool) -> &'static [Zone; 2] { if attack { &carte().zones_att } else { &carte().zones_def } }
pub fn spawn(attack: bool, x: i32, y: i32) -> bool { zones(attack).iter().any(|z| in_zone(z, x, y)) }

/// `haut` : cases de la butte (terrain en hauteur, en test) ; `ferme_*` : murs et rebords, qu'on ne franchit pas à pied.
pub struct Map { pub right: [bool; 289], pub down: [bool; 289], pub crates: Cells, pub butte: bool, pub haut: Cells, pub trous: Cells, pub boues: Cells, pub ferme_right: [bool; 289], pub ferme_down: [bool; 289] }
pub fn map() -> &'static Map {
  use std::sync::OnceLock;
  static M: [OnceLock<Map>; CARTES.len() + MAX_TERRAINS] = [const { OnceLock::new() }; CARTES.len() + MAX_TERRAINS];
  M[numero_carte()].get_or_init(|| {
    let mut m = Map { right: [false; 289], down: [false; 289], crates: Cells::default(), butte: !carte().hauteurs.is_empty(), haut: Cells::default(), trous: Cells::default(), boues: Cells::default(), ferme_right: [false; 289], ferme_down: [false; 289] };
    for &[x, y, a, b] in carte().segments {
      if x == a { for j in y..b { m.right[idx(x - 1, j)] = true } } else { for i in x..a { m.down[idx(i, y - 1)] = true } }
    }
    for &(x, y) in carte().caisses { m.crates.set(idx(x, y)) }
    for v in carte().vehicles { for &(x, y) in v.iter() { m.crates.set(idx(x, y)) } }
    m.ferme_right = m.right; m.ferme_down = m.down;
    for &(x, y) in carte().hauteurs { m.haut.set(idx(x, y)) }
    for &(x, y) in carte().trous { m.trous.set(idx(x, y)) }
    for &(x, y) in carte().boues { m.boues.set(idx(x, y)) }
    for &(x, y) in carte().hauteurs { for (dx, dy) in ORTH {
      let c = (x + dx, y + dy);
      if !inside(c.0, c.1) || carte().hauteurs.contains(&c) || carte().escaliers.contains(&c) { continue }
      if dx != 0 { m.ferme_right[idx(x.min(c.0), y)] = true } else { m.ferme_down[idx(x, y.min(c.1))] = true }
    } }
    m
  })
}
#[inline] pub fn blocked(x: i32, y: i32, a: i32, b: i32) -> bool {
  if !inside(x, y) || !inside(a, b) { return false }
  let m = map();
  if a == x + 1 { m.right[idx(x, y)] } else if a == x - 1 { m.right[idx(a, b)] } else if b == y + 1 { m.down[idx(x, y)] } else if b == y - 1 { m.down[idx(a, b)] } else { false }
}
/// Terrain en hauteur (site/regles/regles.js, `enHauteur`) : la case est-elle sur la butte ?
#[inline] pub fn haut(x: i32, y: i32) -> bool { let m = map(); m.butte && inside(x, y) && m.haut.has(idx(x, y)) }
/// Trou (site/regles/regles.js, `trou`) : on tire par-dessus, on n'y entre pas.
#[inline] pub fn trou(x: i32, y: i32) -> bool { inside(x, y) && map().trous.has(idx(x, y)) }
/// Pas nécessaires pour entrer dans la case : 2 dans la boue (`coutCase` côté JavaScript).
#[inline] pub fn cout_case(c: usize) -> i32 { 1 + map().boues.has(c) as i32 }
/// Mur ou rebord de butte entre deux cases voisines : on ne passe pas à pied (`passageFerme` côté JavaScript).
#[inline] pub fn passage_ferme(x: i32, y: i32, a: i32, b: i32) -> bool {
  if !inside(x, y) || !inside(a, b) { return false }
  let m = map();
  if a == x + 1 { m.ferme_right[idx(x, y)] } else if a == x - 1 { m.ferme_right[idx(a, b)] } else if b == y + 1 { m.ferme_down[idx(x, y)] } else if b == y - 1 { m.ferme_down[idx(a, b)] } else { false }
}
/// Portée de l'arme `k` tirée depuis (x, y) : une case de plus depuis la butte pour les armes à feu.
#[inline] pub fn portee(k: u8, x: i32, y: i32) -> i32 { w(k).r + (!matches!(k, NONOS | BOUCLIER | CHIEN | FLAMMES) && haut(x, y)) as i32 }

// ---------- état ----------
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct Ids { pub n: u8, pub v: [u16; 6] }
impl Ids {
  pub fn sl(&self) -> &[u16] { &self.v[..self.n as usize] }
  pub fn push(&mut self, x: u16) { if (self.n as usize) < 6 { self.v[self.n as usize] = x; self.n += 1 } }
  pub fn from(s: &[u16]) -> Ids { let mut r = Ids::default(); for &x in s { r.push(x) } r }
}
#[derive(Clone, Copy, Default, Debug)]
pub struct Unit {
  pub team: u8, pub n: u8, pub c: u8, pub x: i32, pub y: i32, pub hp: i32, pub armor: i32, pub w: u8,
  pub loaded: bool, pub cad: i32, pub watch: i32, pub shield: i32, pub blind: i32,
  pub inv: [u8; 2], pub ninv: u8, pub wids: Ids, pub cids: Ids,
  // dopant : tours restants et PV temporaire restant ; taser : neutralisé (un seul déplacement) et déplacement déjà fait
  pub dope: i32, pub dope_hp: i32, pub tase: bool, pub tase_move: bool,
}
impl Unit {
  #[inline] pub fn alive(&self) -> bool { self.hp > 0 }
  #[inline] pub fn dog(&self) -> bool { self.c > 0 }
  pub fn inv(&self) -> &[u8] { &self.inv[..self.ninv as usize] }
  pub fn has(&self, k: u8) -> bool { self.inv().contains(&k) }
  pub fn free(&self) -> i32 { 2 - self.ninv as i32 }
  pub fn push(&mut self, k: u8) { self.inv[self.ninv as usize] = k; self.ninv += 1 }
  pub fn remove(&mut self, k: u8) { if let Some(i) = self.inv().iter().position(|&z| z == k) { self.remove_at(i) } }
  pub fn remove_at(&mut self, i: usize) { for j in i..self.ninv as usize - 1 { self.inv[j] = self.inv[j + 1] } self.ninv -= 1 }
  pub fn carry(&self) -> bool { self.has(BOMBE) }
  pub fn mobility(&self) -> i32 { w(self.w).m + if !self.dog() && self.has(SHOES) { 1 } else { 0 } }
  pub fn can_watch(&self) -> bool { !self.dog() && !self.gene() && self.w != BOUCLIER && self.w != NONOS && self.loaded && self.blind == 0 }
  /// dopant actif ou taser : l'unité ne peut que se déplacer (et frapper au poing si elle est dopée)
  #[inline] pub fn gene(&self) -> bool { self.dope > 0 || self.tase }
  pub fn key(&self) -> (u8, u8) { (self.n, self.c) }
}
#[derive(Clone, Copy, Debug)]
pub struct Effect { pub fire: bool, pub molotov: bool, pub fd: i32, pub owner: u8, pub left: i32, pub src: i32, pub cells: Cells }
#[derive(Clone, Copy, Debug)]
pub struct Pending { pub explosive: bool, pub x: i32, pub y: i32, pub owner: u8, pub src: i32 }
#[derive(Clone, Copy, Debug)]
pub struct Drop { pub x: i32, pub y: i32, pub k: u8, pub ids: Ids }
#[derive(Clone, Copy, Debug)]
pub struct Piege { pub mine: bool, pub x: i32, pub y: i32, pub owner: u8, pub arme: bool, pub src: i32 }
#[derive(Clone, Copy, Debug)]
pub struct Lost { pub id: u16, pub t: u8, pub k: u8, pub value: i32, pub recovered: bool }

pub const SHOP: u8 = 0; pub const DEPLOY: u8 = 1; pub const PLAY: u8 = 2; pub const ROUND_END: u8 = 3; pub const MATCH_END: u8 = 4;

#[derive(Clone)]
pub struct State {
  pub round: i32, pub score: [i32; 2], pub money: [i32; 2], // argent en demi-euros
  pub attack: u8, pub turn: u8, pub ap: i32, pub stage: u8, pub rwinner: i32, pub winner: i32,
  pub clock: [i32; 2], pub brief: bool, pub bomb: Option<(i32, i32)>, pub crates: Cells,
  pub units: Vec<Unit>, pub effects: Vec<Effect>, pub pending: Vec<Pending>, pub drops: Vec<Drop>,
  pub lost: Vec<Lost>, pub seq: u16, pub settled: bool,
  pub pieges: Vec<Piege>, pub posees: Cells,
  /// mode réaliste (15 décembre) : les armes à feu tirent à 360°, portée en cercle (site/regles/regles.js, `realiste`)
  pub realiste: bool,
  /// drapeaux et armure du milieu (25 décembre, en test ; site/regles/regles.js) : absents hors de ces réglages.
  /// `armure` : -1 = mallette, 0 = l'armure est là, sinon fins de tour avant son retour.
  pub armure: i32, pub drapeaux: Option<[Drapeau; 2]>,
}
#[derive(Clone, Copy, Debug)]
pub struct Drapeau { pub x: i32, pub y: i32, pub bx: i32, pub by: i32, pub p: i32 }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Src { U(usize), T(u8) }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Act {
  Move { u: u8, path: [u16; 6], len: u8 },
  Attack { u: u8, p: u16, kind: u8 }, // 0 tir, 1 couteau, 2 rafale
  Grenade { u: u8, p: u16, k: u8 },
  Watch { u: u8, d: u8 }, Reload { u: u8 }, Rotate { u: u8, d: u8 }, Cash { u: u8 },
  Pickup { u: u8, k: u8 }, Plant { u: u8 }, Defuse { u: u8 }, Hand { u: u8, to: u8, k: u8 }, End,
  Item { u: u8, k: u8, p: u16, path: [u16; 3], len: u8 }, // objet utilisé sur la case p (lasso : trajet de la cible)
  Demonter { u: u8, p: u16 },
  Surrender, // se rendre : le camp qui joue perd la manche (jamais proposé par choices())
}
impl Act {
  pub fn unit(&self) -> Option<usize> {
    use Act::*;
    match *self { Move{u,..}|Attack{u,..}|Grenade{u,..}|Watch{u,..}|Reload{u}|Rotate{u,..}|Cash{u}|Pickup{u,..}|Plant{u}|Defuse{u}|Hand{u,..}|Item{u,..}|Demonter{u,..} => Some(u as usize), End | Surrender => None }
  }
  pub fn cost(&self) -> i32 { match *self { Act::Attack{kind:2,..}|Act::Cash{..}|Act::Plant{..}|Act::Defuse{..}|Act::Demonter{..} => 2, Act::End | Act::Surrender => 0, _ => 1 } }
}

pub fn enemy(t: u8) -> u8 { 1 - t }

impl State {
  #[inline] pub fn solid(&self, x: i32, y: i32) -> bool { !inside(x, y) || self.crates.has(idx(x, y)) }
  /// Case où l'on ne peut pas se tenir : `solid`, ou un trou (`plein` côté JavaScript). Les tirs regardent `solid`.
  #[inline] pub fn plein(&self, x: i32, y: i32) -> bool { self.solid(x, y) || trou(x, y) }
  pub fn at(&self, x: i32, y: i32, except: Option<usize>) -> Option<usize> {
    self.units.iter().enumerate().position(|(i, u)| u.alive() && Some(i) != except && u.x == x && u.y == y)
  }
  pub fn effect(&self, x: i32, y: i32, fire: bool) -> bool { let i = idx(x, y); self.effects.iter().any(|e| e.fire == fire && e.cells.has(i)) }
  pub fn live(&self, t: u8) -> impl Iterator<Item = usize> + '_ { self.units.iter().enumerate().filter(move |(_, u)| u.team == t && u.alive()).map(|(i, _)| i) }
  pub fn humans_alive(&self, t: u8) -> usize { self.units.iter().filter(|u| u.team == t && !u.dog() && u.alive()).count() }
  fn src_team(&self, s: Src) -> u8 { match s { Src::U(i) => self.units[i].team, Src::T(t) => t } }

  /// Ligne de tir (site/regles/regles.js, `ray`) ; `libre` : cible hors alignement permise (mode réaliste).
  pub fn ray(&self, ax: i32, ay: i32, aid: Option<usize>, bx: i32, by: i32, range: i32, through: bool, smoke: bool, empty: bool) -> bool {
    self.ray_libre(ax, ay, aid, bx, by, range, through, smoke, empty, false)
  }
  pub fn ray_libre(&self, ax: i32, ay: i32, aid: Option<usize>, bx: i32, by: i32, range: i32, through: bool, smoke: bool, empty: bool, libre: bool) -> bool {
    if !inside(bx, by) || (!libre && !aligned(ax, ay, bx, by)) || dist(ax, ay, bx, by) == 0 { return false }
    // mode réaliste : portée en cercle (dx² + dy² ≤ portée²)
    if if libre { (bx - ax).pow(2) + (by - ay).pow(2) > range * range } else { dist(ax, ay, bx, by) > range } { return false }
    let (nx, ny, sx, sy) = ((bx - ax).abs(), (by - ay).abs(), (bx - ax).signum(), (by - ay).signum());
    let (mut x, mut y, mut ix, mut iy) = (ax, ay, 0, 0);
    if !smoke && self.effect(x, y, false) { return false }
    let butte = map().butte && !haut(ax, ay) && !haut(bx, by); // la butte cache entre deux cases basses
    while ix < nx || iy < ny {
      let c = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
      let (dx, dy) = (if c <= 0 { sx } else { 0 }, if c >= 0 { sy } else { 0 });
      if dx != 0 { ix += 1 }
      if dy != 0 { iy += 1 }
      let (nx2, ny2) = (x + dx, y + dy);
      let fin = ix == nx && iy == ny;
      if self.solid(nx2, ny2) && !(empty && fin && inside(nx2, ny2) && self.crates.has(idx(nx2, ny2))) { return false }
      if butte && haut(nx2, ny2) { return false }
      if dx != 0 && dy != 0 {
        if blocked(x, y, nx2, y) || blocked(x, y, x, ny2) || blocked(nx2, y, nx2, ny2) || blocked(x, ny2, nx2, ny2) || (self.solid(nx2, y) && self.solid(x, ny2)) { return false }
      } else if blocked(x, y, nx2, ny2) { return false }
      if !smoke && self.effect(nx2, ny2, false) { return false }
      if !through && !fin { if let Some(w2) = self.at(nx2, ny2, aid) { if aid.map(|a| self.units[a].team) != Some(self.units[w2].team) { return false } } }
      x = nx2; y = ny2;
    }
    true
  }

  /// Chemins les plus courts (ordre de parcours identique au JavaScript), destination -> chemin.
  pub fn paths(&self, ui: usize, limit: i32, no_occupied: bool) -> Vec<(usize, Vec<u16>)> {
    let u = &self.units[ui];
    let mut seen = [false; 289];
    let mut prev = [u16::MAX; 289];
    let start = idx(u.x, u.y);
    seen[start] = true;
    // files[n] : cases atteintes pour n pas (la boue en compte 2), dans l'ordre
    let mut files: [Vec<usize>; 8] = Default::default();
    files[0].push(start);
    let limit = limit.min(7);
    let mut order = vec![];
    for n in 0..limit.max(0) as usize { let mut i = 0; while i < files[n].len() {
      let c = files[n][i]; i += 1;
      let (x, y) = ((c % 17) as i32, (c / 17) as i32);
      for (dx, dy) in ORTH {
        let (a, b) = (x + dx, y + dy);
        if self.plein(a, b) || passage_ferme(x, y, a, b) { continue }
        let k = idx(a, b);
        if seen[k] || no_occupied && self.at(a, b, Some(ui)).is_some() { continue }
        let m = n + cout_case(k) as usize;
        if m > limit as usize { continue }
        seen[k] = true; prev[k] = c as u16; files[m].push(k); order.push(k);
      }
    } }
    // même ordre que la Map du JavaScript : celui de la découverte
    let mut out = vec![];
    for k in order {
      let (x, y) = ((k % 17) as i32, (k / 17) as i32);
      if self.at(x, y, Some(ui)).is_some() { continue }
      let mut p = vec![]; let mut c = k;
      while c != start { p.push(c as u16); c = prev[c] as usize }
      p.reverse(); out.push((k, p));
    }
    out
  }

  pub fn area(&self, px: i32, py: i32) -> Cells {
    let mut out = Cells::default();
    for y in py - 1..=py + 1 { for x in px - 1..=px + 1 {
      if !inside(x, y) { continue }
      if x == px && y == py || self.ray(px, py, None, x, y, 1, true, true, true) { out.set(idx(x, y)) }
    }}
    out
  }
  pub fn square(&self, px: i32, py: i32) -> Cells {
    let mut out = Cells::default();
    for (a, b) in [(0, 0), (1, 0), (0, 1), (1, 1)] {
      let (x, y) = (px + a, py + b);
      if inside(x, y) && (x == px && y == py || self.ray(px, py, None, x, y, 1, true, true, true)) { out.set(idx(x, y)) }
    }
    out
  }

  fn insure_loss(&mut self, t: u8, k: u8, value: i32) -> Option<u16> {
    if value > 0 { self.seq += 1; self.lost.push(Lost { id: self.seq, t, k, value, recovered: false }); Some(self.seq) } else { None }
  }
  fn earn(&mut self, t: u8, kind: u8, euros2: i32) {
    // kind : 0 résultat, 1 élimination (×1,5 dès le round 2), 2 autre
    let n = if kind == 0 || kind == 1 && self.round >= 2 { euros2 * 3 / 2 } else { euros2 };
    self.money[t as usize] += n;
  }
  fn drop_item(&mut self, ui: usize, k: u8) {
    let u = self.units[ui];
    let mut ids: Vec<u16> = if u.dog() { u.cids.sl().to_vec() } else { u.wids.sl().to_vec() };
    let value = item_value(k);
    let mut o = Drop { x: u.x, y: u.y, k, ids: Ids::default() };
    if value > 0 {
      let existing = ids.iter().any(|&id| self.lost.iter().find(|e| e.id == id).map_or(false, |r| r.t == u.team && !r.recovered));
      if !existing { if let Some(id) = self.insure_loss(u.team, k, value) { ids.push(id) } }
      o.ids = Ids::from(&ids);
    }
    if u.dog() { self.units[ui].cids = Ids::default() } else if is_weapon(k) { self.units[ui].wids = Ids::default() }
    self.drops.push(o);
  }
  fn kill(&mut self, ui: usize, src: Src, knife: bool) {
    if !self.units[ui].alive() { return }
    self.units[ui].hp = 0; self.units[ui].watch = -1;
    let u = self.units[ui];
    if !u.dog() { self.drop_item(ui, u.w) }
    for &k in u.inv() {
      if k == BOMBE || k == KIT || u.dog() { self.drop_item(ui, k) } else { self.insure_loss(u.team, k, item_value(k)); }
    }
    if !u.dog() && u.armor > 0 { self.insure_loss(u.team, ARMURE_RESTANTE, u.armor * 100); }
    self.units[ui].ninv = 0;
    if let Some(d) = self.drapeaux.as_mut() { for f in d.iter_mut() { if f.p == ui as i32 { f.p = -1 } } }
    let st = self.src_team(src);
    if st != u.team { self.earn(st, 1, if u.dog() { 0 } else if knife { 300 } else { 100 }) }
  }
  fn damage(&mut self, vi: usize, d: i32, src: Src, knife: bool, _ballistic: bool, from: Option<(i32, i32)>, pierce: bool) {
    let u = self.units[vi];
    if !u.alive() { return }
    if u.w == BOUCLIER {
      let pos = match from { Some(p) => Some(p), None => if let Src::U(si) = src { let s = &self.units[si]; Some((s.x, s.y)) } else { None } };
      if let Some((fx, fy)) = pos {
        let dr = direction(u.x, u.y, fx, fy);
        if dr == u.shield || dr == (u.shield + 1) % 8 || dr == (u.shield + 7) % 8 { return }
      }
    }
    let mut n = d;
    if !knife && !pierce { let a = u.armor.min(n); self.units[vi].armor -= a; n -= a }
    if self.units[vi].dope_hp > 0 { let c = self.units[vi].dope_hp.min(n); self.units[vi].dope_hp -= c }
    if n >= self.units[vi].hp {
      let ceinture = !knife && !u.dog() && u.has(CEINTURE);
      self.kill(vi, src, knife);
      if ceinture { self.explosion(u.x, u.y, Src::U(vi), 2) }
    } else { self.units[vi].hp -= n }
  }
  fn settle(&mut self) {
    if self.settled { return }
    self.settled = true;
    for i in 0..self.units.len() {
      let u = self.units[i];
      if u.dog() && u.alive() { for &k in u.inv() { self.insure_loss(u.team, k, item_value(k)); } }
    }
    for t in 0..2u8 {
      let value: i32 = self.lost.iter().filter(|e| e.t == t && !e.recovered).map(|e| e.value).sum();
      self.money[t as usize] += value; // remboursement de moitié = value demi-euros
    }
  }
  pub fn finish(&mut self, t: u8) {
    if self.stage != PLAY { return }
    self.settle();
    self.score[t as usize] += 1;
    self.earn(t, 0, 800); self.earn(enemy(t), 0, 1000);
    self.rwinner = t as i32;
    self.stage = if self.score[t as usize] >= 3 { MATCH_END } else { ROUND_END };
    if self.stage == MATCH_END { self.winner = t as i32 }
  }
  pub fn check(&mut self) {
    if self.stage != PLAY { return }
    let def = enemy(self.attack);
    let a = self.humans_alive(self.attack) > 0;
    let d = self.humans_alive(def) > 0;
    if !d { self.finish(self.attack); return }
    if !a && self.bomb.is_none() { self.finish(def); return }
    if self.bomb.is_some() && !self.live(def).any(|i| self.units[i].has(KIT)) && !self.drops.iter().any(|o| o.k == KIT) { self.finish(self.attack) }
  }
  pub fn can_attack(&self, ui: usize, px: i32, py: i32, kind: u8) -> bool {
    let u = &self.units[ui];
    if u.w == ROQUETTES && kind != 1 {
      match self.at(px, py, Some(ui)) { Some(f) if self.units[f].team != u.team => {}, _ => return false }
    }
    if !u.alive() || !inside(px, py) || (!aligned(u.x, u.y, px, py) && !self.realiste) || dist(u.x, u.y, px, py) == 0 { return false }
    if kind == 3 { return !u.dog() && u.dope > 0 && !u.tase && self.at(px, py, Some(ui)).is_some() && dist(u.x, u.y, px, py) == 1 && self.ray(u.x, u.y, Some(ui), px, py, 1, false, true, false) }
    if u.gene() { return false }
    let v = self.at(px, py, Some(ui));
    let melee = kind == 1 || u.dog() || u.w == NONOS || u.w == BOUCLIER;
    if melee {
      if kind == 1 && (u.w == BOUCLIER || u.dog()) { return false }
      if u.blind > 0 && kind != 1 && !u.dog() { return false }
      return v.is_some() && dist(u.x, u.y, px, py) == 1 && self.ray(u.x, u.y, Some(ui), px, py, 1, false, true, false);
    }
    if u.blind > 0 || !u.loaded { return false }
    if u.w == AWP && self.live(enemy(u.team)).any(|e| dist(u.x, u.y, self.units[e].x, self.units[e].y) <= 1) { return false }
    if u.w == FLAMMES {
      if self.realiste { let k = idx(px, py) as u16; return self.ligne_flammes(u.x, u.y, px, py).contains(&k) }
      return dist(u.x, u.y, px, py) <= 3 && self.ray(u.x, u.y, Some(ui), px, py, 3, true, true, false)
    }
    (u.w == ROQUETTES || v.is_some()) && self.ray_libre(u.x, u.y, Some(ui), px, py, portee(u.w, u.x, u.y), false, false, u.w == ROQUETTES, self.realiste)
  }
  fn explosion(&mut self, px: i32, py: i32, src: Src, d: i32) {
    let cells = self.area(px, py);
    for i in 0..self.units.len() {
      let v = self.units[i];
      if v.alive() && inside(v.x, v.y) && cells.has(idx(v.x, v.y)) { self.damage(i, d, src, false, false, if v.x == px && v.y == py { None } else { Some((px, py)) }, false) }
    }
    let mut destroyed = cells;
    for v in carte().vehicles { if v.iter().any(|&(x, y)| destroyed.has(idx(x, y))) { for &(x, y) in v.iter() { destroyed.set(idx(x, y)) } } }
    for i in destroyed.iter().collect::<Vec<_>>() { self.crates.clear(i); self.posees.clear(i) }
  }
  /// mode réaliste : cases brûlées par le lance-flammes (site/regles/regles.js, `ligneFlammes`)
  pub fn ligne_flammes(&self, ax: i32, ay: i32, px: i32, py: i32) -> Vec<u16> {
    let (nx, ny, sx, sy) = ((px - ax).abs(), (py - ay).abs(), (px - ax).signum(), (py - ay).signum());
    let mut out = vec![];
    if nx == 0 && ny == 0 { return out }
    let (mut x, mut y, mut ix, mut iy) = (ax, ay, 0, 0);
    loop {
      let c = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
      let (dx, dy) = (if c <= 0 { sx } else { 0 }, if c >= 0 { sy } else { 0 });
      let (x2, y2) = (x + dx, y + dy);
      if (x2 - ax).pow(2) + (y2 - ay).pow(2) > 9 || self.solid(x2, y2) { break }
      if dx != 0 && dy != 0 {
        if blocked(x, y, x2, y) || blocked(x, y, x, y2) || blocked(x2, y, x2, y2) || blocked(x, y2, x2, y2) || (self.solid(x2, y) && self.solid(x, y2)) { break }
      } else if blocked(x, y, x2, y2) { break }
      if dx != 0 { ix += 1 }
      if dy != 0 { iy += 1 }
      x = x2; y = y2;
      out.push(idx(x, y) as u16);
    }
    out
  }
  fn fire_line(&mut self, ui: usize, px: i32, py: i32) {
    let u = self.units[ui];
    if self.realiste {
      let mut cells = Cells::default();
      for k in self.ligne_flammes(u.x, u.y, px, py) {
        cells.set(k as usize);
        if let Some(v) = self.at((k % 17) as i32, (k / 17) as i32, None) { self.damage(v, 1, Src::U(ui), false, false, None, true) }
      }
      self.effects.push(Effect { fire: true, molotov: false, fd: direction(u.x, u.y, px, py), owner: u.team, left: 2, src: ui as i32, cells });
      return;
    }
    let (dx, dy) = ((px - u.x).signum(), (py - u.y).signum());
    let mut cells = Cells::default();
    for i in 1..=3 {
      let (qx, qy) = (u.x + dx * i, u.y + dy * i);
      if !self.ray(u.x, u.y, Some(ui), qx, qy, 3, true, true, false) { break }
      cells.set(idx(qx, qy));
      if let Some(v) = self.at(qx, qy, None) { self.damage(v, 1, Src::U(ui), false, false, None, true) }
    }
    self.effects.push(Effect { fire: true, molotov: false, fd: direction(u.x, u.y, px, py), owner: u.team, left: 2, src: ui as i32, cells });
  }
  pub fn attack(&mut self, ui: usize, px: i32, py: i32, kind: u8, reaction: Option<usize>) -> bool {
    if !self.can_attack(ui, px, py, kind) { return false }
    let v = if reaction.is_some() { reaction } else { self.at(px, py, Some(ui)) };
    self.units[ui].watch = -1;
    let u = self.units[ui];
    if kind == 3 { self.damage(v.unwrap(), 2, Src::U(ui), false, false, None, false) }
    else if kind == 1 { self.damage(v.unwrap(), 1, Src::U(ui), true, false, None, false) }
    else if u.w == ROQUETTES { self.units[ui].loaded = false; self.explosion(px, py, Src::U(ui), 2) }
    else if u.w == FLAMMES { self.fire_line(ui, px, py) }
    else if u.w == DOUBLE && reaction.is_none() {
      let targets: Vec<usize> = match v { Some(v) if self.units[v].team == u.team => vec![v],
        _ => self.live(enemy(u.team)).filter(|&e| self.can_attack(ui, self.units[e].x, self.units[e].y, 0)).collect() };
      for e in targets { self.damage(e, 1, Src::U(ui), false, true, None, false) }
    } else {
      let d = if kind == 2 { 3 } else if u.w == MINIGUN { (u.cad + 1).min(3) } else if u.w == DOUBLE && reaction.is_some() { 2 } else { w(u.w).d };
      if u.w == MINIGUN { self.units[ui].cad = (u.cad + 1).min(3) }
      if w(u.w).reload { self.units[ui].loaded = false }
      self.damage(v.unwrap(), d, Src::U(ui), false, !matches!(u.w, CHIEN | NONOS | BOUCLIER), None, false);
    }
    self.check();
    true
  }
  fn target_in_watch_direction(&self, ui: usize, direction_to_watch: i32) -> Option<usize> {
    let u = &self.units[ui];
    let mut best: Option<usize> = None;
    for v in self.live(enemy(u.team)) {
      let e = &self.units[v];
      if direction(u.x, u.y, e.x, e.y) != direction_to_watch || !aligned(u.x, u.y, e.x, e.y) || !self.can_attack(ui, e.x, e.y, 0) { continue }
      best = match best { None => Some(v), Some(b) => {
        let (db, dv) = (dist(u.x, u.y, self.units[b].x, self.units[b].y), dist(u.x, u.y, e.x, e.y));
        if dv < db || dv == db && e.key() < self.units[b].key() { Some(v) } else { Some(b) } } };
    }
    best
  }
  pub fn watch_target(&self, ui: usize) -> Option<usize> {
    self.target_in_watch_direction(ui, self.units[ui].watch)
  }
  fn can_watch_direction(&self, ui: usize, direction: usize) -> bool {
    direction < DIRS.len() && self.units[ui].can_watch() &&
      self.target_in_watch_direction(ui, direction as i32).is_none()
  }
  fn reactions(&mut self) {
    let mut guard = 0;
    while self.stage == PLAY && guard < 50 {
      guard += 1;
      let c = (0..self.units.len()).find(|&i| self.units[i].alive() && self.units[i].team != self.turn && self.units[i].watch >= 0 && self.watch_target(i).is_some());
      let Some(u) = c else { break };
      let v = self.watch_target(u).unwrap();
      let (x, y) = (self.units[v].x, self.units[v].y);
      self.attack(u, x, y, 0, Some(v));
    }
  }
  fn fire_src(&self, x: i32, y: i32, end_turn: bool) -> Option<(Src, bool, (i32, i32))> {
    let i = idx(x, y);
    let mode = MOLOTOV_MODE.load(Relaxed);
    self.effects.iter().find(|e| e.fire && e.cells.has(i) && (end_turn || !(e.molotov && mode == 1)))
      .map(|e| (if e.src >= 0 { Src::U(e.src as usize) } else { Src::T(e.owner) }, !e.molotov,
        (x, y)))
  }
  fn movement_step(&mut self, ui: usize, x: i32, y: i32) {
    let occupied = self.at(x, y, Some(ui)).is_some();
    let (px, py) = (self.units[ui].x, self.units[ui].y);
    self.units[ui].x = x; self.units[ui].y = y;
    if let Some((s, fl, fr)) = self.fire_src(x, y, false) { self.damage(ui, 1, s, false, false, Some(fr), fl) }
    self.entrer_piege(ui);
    self.reactions();
    self.entrer_drapeau(ui);
    if !self.units[ui].alive() && occupied { self.units[ui].x = px; self.units[ui].y = py }
    self.check();
  }
  pub fn throw_grenade(&mut self, ui: usize, px: i32, py: i32, k: u8) -> bool {
    let u = self.units[ui];
    if u.gene() || !u.has(k) || !is_grenade(k) || man(u.x, u.y, px, py) > 4 || man(u.x, u.y, px, py) == 0 || self.plein(px, py) { return false }
    self.units[ui].remove(k); self.units[ui].watch = -1;
    if k == FUMI || k == MOLOTOV {
      let cells = if k == MOLOTOV && MOLOTOV_MODE.load(Relaxed) == 2 { self.square(px, py) } else { self.area(px, py) };
      self.effects.push(Effect { fire: k == MOLOTOV, molotov: k == MOLOTOV, fd: -1, owner: u.team, left: 2, src: ui as i32, cells });
    } else { self.pending.push(Pending { explosive: k == EXPLOSIVE, x: px, y: py, owner: u.team, src: ui as i32 }) }
    self.reactions();
    true
  }
  pub fn end_turn(&mut self) {
    if self.stage != PLAY { return }
    let t = self.turn;
    for i in 0..self.units.len() {
      let u = self.units[i];
      if u.team != t || !u.alive() { continue }
      if inside(u.x, u.y) { if let Some((s, fl, fr)) = self.fire_src(u.x, u.y, true) { self.damage(i, 1, s, false, false, Some(fr), fl) } }
      if self.units[i].blind > 0 { self.units[i].blind -= 1 }
      if self.units[i].dope > 0 { self.units[i].dope -= 1; if self.units[i].dope == 0 { let h = self.units[i].dope_hp; self.units[i].hp -= h; self.units[i].dope_hp = 0 } }
    }
    for u in self.units.iter_mut() { if u.team == t && u.tase { u.tase = false; u.tase_move = false } }
    for o in self.pieges.iter_mut() { if o.mine && o.owner == t { o.arme = true } }
    let det: Vec<Pending> = self.pending.iter().filter(|e| e.owner != t).copied().collect();
    self.pending.retain(|e| e.owner == t);
    for e in det {
      let src = if e.src >= 0 { Src::U(e.src as usize) } else { Src::T(e.owner) };
      if e.explosive { self.explosion(e.x, e.y, src, 2) } else {
        for i in 0..self.units.len() {
          let u = self.units[i];
          if u.alive() && dist(u.x, u.y, e.x, e.y) <= 4 && man(u.x, u.y, e.x, e.y) <= 4 && (dist(u.x, u.y, e.x, e.y) == 0 || self.ray(u.x, u.y, Some(i), e.x, e.y, 4, false, false, false)) { self.units[i].blind = 2 }
        }
      }
    }
    for e in self.effects.iter_mut() { if e.owner != t { e.left -= 1 } }
    self.effects.retain(|e| e.left > 0);
    self.check();
    if self.stage != PLAY { return }
    if self.armure > 0 { self.armure -= 1 }
    self.turn = enemy(t); self.ap = 2;
  }
  fn spend(&mut self, n: i32) { if self.stage == PLAY { self.ap -= n; if self.ap <= 0 { self.end_turn() } } }

  pub fn watch_cells(&self, ui: usize, d: i32) -> Vec<(i32, i32)> {
    let u = &self.units[ui];
    let mut out = vec![];
    if !u.alive() || !u.can_watch() || d < 0 { return out }
    let (dx, dy) = DIRS[d as usize];
    let fl = u.w == FLAMMES;
    for n in 1..=portee(u.w, u.x, u.y) {
      let (qx, qy) = (u.x + dx * n, u.y + dy * n);
      if !self.ray(u.x, u.y, Some(ui), qx, qy, portee(u.w, u.x, u.y), fl, fl, false) { break }
      out.push((qx, qy));
      if !fl { if let Some(w2) = self.at(qx, qy, Some(ui)) { if self.units[w2].team != u.team { break } } }
    }
    if u.w == AWP && self.live(enemy(u.team)).any(|e| dist(u.x, u.y, self.units[e].x, self.units[e].y) <= 1) { return vec![] }
    out
  }
  pub fn watched_cells(&self, t: u8) -> Cells {
    let mut c = Cells::default();
    for e in self.live(enemy(t)) { if self.units[e].watch >= 0 { for (x, y) in self.watch_cells(e, self.units[e].watch) { c.set(idx(x, y)) } } }
    c
  }
  fn pickup(&mut self, ui: usize, k: u8) -> bool {
    let u = self.units[ui];
    let Some(di) = self.drops.iter().position(|o| o.x == u.x && o.y == u.y && o.k == k) else { return false };
    if !self.objet_du_camp(u.team, k) || u.gene() { return false }
    if u.dog() { if u.ninv > 0 { return false } self.units[ui].push(k) }
    else if is_weapon(k) { self.drop_item(ui, u.w); let m = &mut self.units[ui]; m.w = k; m.loaded = true; m.cad = 0 }
    else { if u.free() <= 0 || k == SHOES && u.has(SHOES) { return false } self.units[ui].push(k) }
    let ids = self.mark_recovery(di, u.team);
    if u.dog() { self.units[ui].cids = ids } else if is_weapon(k) { self.units[ui].wids = ids }
    self.drops.remove(di);
    self.units[ui].watch = -1;
    self.spend(1);
    true
  }
  fn mark_recovery(&mut self, di: usize, t: u8) -> Ids {
    let ids = self.drops[di].ids;
    for &id in ids.sl() { if let Some(r) = self.lost.iter_mut().find(|e| e.id == id) { if r.t == t { r.recovered = true } } }
    let keep: Vec<u16> = ids.sl().iter().copied().filter(|&id| !self.lost.iter().find(|e| e.id == id).map_or(false, |r| r.recovered)).collect();
    Ids::from(&keep)
  }
  fn hand(&mut self, ui: usize, vi: usize, k: u8) -> bool {
    let (u, v) = (self.units[ui], self.units[vi]);
    if u.team != v.team || dist(u.x, u.y, v.x, v.y) != 1 || !u.has(k) || u.gene() { return false }
    if v.dog() { if v.ninv > 0 { return false } self.units[vi].push(k) }
    else if is_weapon(k) { self.drop_item(vi, v.w); let m = &mut self.units[vi]; m.w = k; m.loaded = true; m.cad = 0 }
    else { if v.free() <= 0 || k == SHOES && v.has(SHOES) { return false } self.units[vi].push(k) }
    if u.dog() && is_weapon(k) {
      if self.units[vi].dog() { self.units[vi].cids = u.cids } else { self.units[vi].wids = u.cids }
      self.units[ui].cids = Ids::default();
    }
    self.units[ui].remove(k); self.units[ui].watch = -1;
    self.spend(1);
    true
  }
  /// La bombe appartient à l'attaque et le kit à la défense : l'autre camp ne peut pas les ramasser.
  pub fn objet_du_camp(&self, t: u8, k: u8) -> bool { if k == BOMBE { t == self.attack } else if k == KIT { t != self.attack } else { true } }
  pub fn item_ok(v: &Unit, k: u8) -> bool { if v.dog() { v.ninv == 0 } else { is_weapon(k) || v.free() > 0 && !(k == SHOES && v.has(SHOES)) } }

  fn tick(&mut self, actor: u8) {
    if self.stage != PLAY { return }
    let pressured = if self.bomb.is_some() { enemy(self.attack) } else { self.attack };
    let k = if self.bomb.is_some() { 1 } else { 0 };
    if actor == pressured {
      self.clock[k] = (self.clock[k] - 8).max(0);
      if self.clock[k] == 0 { let t = if self.bomb.is_some() { self.attack } else { enemy(self.attack) }; self.finish(t) }
    }
  }

  /// Applique une action de combat ; faux si elle est refusée (l'état est alors à jeter).
  pub fn apply(&mut self, a: &Act) -> bool {
    let t = self.turn;
    if self.stage != PLAY { return false }
    if let Some(ui) = a.unit() { if ui >= self.units.len() || !self.units[ui].alive() || self.units[ui].team != t { return false } }
    let ok = match *a {
      Act::Move { u, path, len } => {
        let ui = u as usize;
        if len == 0 || self.ap <= 0 { false } else {
          let mut walk: Option<i32> = None; let mut ok = true;
          for &c in &path[..len as usize] {
            if self.stage != PLAY || self.turn != t || !self.units[ui].alive() { break }
            let (px, py) = ((c % 17) as i32, (c / 17) as i32);
            let uu = self.units[ui];
            let can = uu.alive() && self.turn == t && (walk.map_or(false, |l| l > 0) || self.ap > 0 && !(uu.tase && uu.tase_move));
            if !can || man(uu.x, uu.y, px, py) != 1 || self.plein(px, py) || cout_case(c as usize) > walk.unwrap_or(uu.mobility()) || passage_ferme(uu.x, uu.y, px, py) || self.at(px, py, Some(ui)).is_some() { ok = false; break }
            if walk.is_none() { self.ap -= 1; walk = Some(uu.mobility()); self.units[ui].watch = -1; if uu.tase { self.units[ui].tase_move = true } }
            let l = walk.unwrap() - cout_case(c as usize); walk = Some(l);
            self.movement_step(ui, px, py);
            if self.stage != PLAY || !self.units[ui].alive() || l == 0 { walk = None; if self.stage == PLAY && self.ap == 0 { self.end_turn() } }
          }
          if ok && walk.is_some() { if self.stage == PLAY && self.ap == 0 { self.end_turn() } }
          ok
        }
      }
      Act::Attack { u, p, kind } => {
        let cost = if kind == 2 { 2 } else { 1 };
        if self.ap < cost || !self.attack(u as usize, (p % 17) as i32, (p / 17) as i32, kind, None) { false } else { self.spend(cost); true }
      }
      Act::Grenade { u, p, k } => if self.ap < 1 || !self.throw_grenade(u as usize, (p % 17) as i32, (p / 17) as i32, k) { false } else { self.spend(1); true },
      Act::Watch { u, d } => {
        let ui = u as usize;
        if self.ap < 1 || !self.can_watch_direction(ui, d as usize) { false } else {
          self.units[ui].watch = d as i32;
          self.spend(1); true
        }
      }
      Act::Reload { u } => { let ui = u as usize; let x = self.units[ui];
        if self.ap < 1 || x.gene() || x.loaded || !w(x.w).reload { false } else { self.units[ui].loaded = true; self.units[ui].watch = -1; self.spend(1); true } }
      Act::Rotate { u, d } => { let ui = u as usize; let x = self.units[ui];
        if self.ap < 1 || x.gene() || x.w != BOUCLIER || x.shield == d as i32 { false } else { self.units[ui].shield = d as i32; self.units[ui].watch = -1; self.spend(1); true } }
      Act::Cash { u } => { let ui = u as usize; let x = self.units[ui];
        if !self.peut_prendre_milieu(ui) { false }
        else if self.armure >= 0 { self.armure = ARMURE_RETOUR; self.units[ui].armor = 2; self.units[ui].watch = -1; self.spend(ARMURE_COUT); true } else { self.brief = false; self.earn(x.team, 2, CASH_GAIN * 2); self.units[ui].watch = -1; self.spend(CASH_COUT); true } }
      Act::Pickup { u, k } => self.ap > 0 && self.pickup(u as usize, k),
      Act::Plant { u } => { let ui = u as usize; let x = self.units[ui];
        if t != self.attack || x.dog() || x.gene() || self.ap < 2 || !x.carry() || site(x.x, x.y) == 0 || self.bomb.is_some() { false } else {
          self.units[ui].remove(BOMBE); self.units[ui].watch = -1; self.bomb = Some((x.x, x.y)); self.spend(2); true } }
      Act::Defuse { u } => { let ui = u as usize; let x = self.units[ui];
        if t == self.attack || x.dog() || x.gene() || self.ap < 2 || self.bomb != Some((x.x, x.y)) || !x.has(KIT) || self.effect(x.x, x.y, true) { false } else { self.finish(x.team); true } }
      Act::Hand { u, to, k } => self.ap > 0 && (to as usize) < self.units.len() && self.units[to as usize].alive() && self.hand(u as usize, to as usize, k),
      Act::End => { if !self.can_pass() { return false } self.end_turn(); true }
      Act::Item { u, k, p, path, len } => self.utiliser_objet(u as usize, k, (p % 17) as i32, (p / 17) as i32, &path[..len as usize]),
      Act::Demonter { u, p } => self.demonter(u as usize, (p % 17) as i32, (p / 17) as i32),
      Act::Surrender => { self.finish(enemy(t)); true }
    };
    if ok { self.tick(t) }
    ok
  }

  /// Mêmes actions que `choices()` côté JavaScript (V2.3 corrigée).
  pub fn detours(&self, ui: usize) -> Vec<Vec<u16>> {
    let u = &self.units[ui];
    let watched = self.watched_cells(u.team);
    let bad = |c: usize| { let (x, y) = ((c % 17) as i32, (c / 17) as i32); self.effect(x, y, true) || watched.has(c) || self.piege_contre(u.team, x, y).is_some() };
    let risky: Vec<(usize, Vec<u16>)> = self.paths(ui, u.mobility(), true).into_iter().filter(|(_, p)| p.iter().any(|&c| bad(c as usize))).collect();
    if risky.is_empty() { return vec![] }
    let limit = u.mobility();
    let start = idx(u.x, u.y);
    let mut prev = [u16::MAX; 289]; let mut seen = [false; 289];
    seen[start] = true; let mut files: [Vec<usize>; 8] = Default::default(); files[0].push(start);
    for n in 0..limit.clamp(0, 7) as usize { let mut i = 0; while i < files[n].len() {
      let c = files[n][i]; i += 1;
      let (x, y) = ((c % 17) as i32, (c / 17) as i32);
      for (dx, dy) in ORTH {
        let (a, b) = (x + dx, y + dy);
        if self.plein(a, b) || passage_ferme(x, y, a, b) { continue }
        let k = idx(a, b);
        let m = n + cout_case(k) as usize;
        if seen[k] || m > limit as usize || self.at(a, b, Some(ui)).is_some() || bad(k) { continue }
        seen[k] = true; prev[k] = c as u16; files[m].push(k);
      }
    } }
    risky.into_iter().filter(|(k, _)| seen[*k]).map(|(k, _)| { let mut p = vec![]; let mut c = k; while c != start { p.push(c as u16); c = prev[c] as usize } p.reverse(); p }).collect()
  }
  pub fn mk_move(ui: usize, p: &[u16]) -> Act { let mut path = [0u16; 6]; path[..p.len()].copy_from_slice(p); Act::Move { u: ui as u8, path, len: p.len() as u8 } }

  pub fn choices(&self) -> Vec<Act> {
    let t = self.turn; let mut out = vec![];
    if self.stage != PLAY { return out }
    for ui in 0..self.units.len() {
      let u = self.units[ui];
      if u.team != t || !u.alive() { continue }
      let a = ui as u8;
      let g = u.gene();
      if self.ap > 0 && !(u.tase && u.tase_move) {
        for (_, p) in self.paths(ui, u.mobility(), true) { out.push(Self::mk_move(ui, &p)) }
        for p in self.detours(ui) { out.push(Self::mk_move(ui, &p)) }
      }
      if self.ap == 0 { continue }
      if self.ap >= 2 && !u.dog() && !g {
        if t == self.attack && self.bomb.is_none() && u.carry() && site(u.x, u.y) != 0 { out.push(Act::Plant { u: a }) }
        if t != self.attack && self.bomb == Some((u.x, u.y)) && u.has(KIT) && !self.effect(u.x, u.y, true) { out.push(Act::Defuse { u: a }) }
      }
      if self.peut_prendre_milieu(ui) { out.push(Act::Cash { u: a }) }
      let mut ks: Vec<u8> = vec![];
      for o in &self.drops { if o.x == u.x && o.y == u.y && !ks.contains(&o.k) { ks.push(o.k) } }
      if !g { for k in ks { if Self::item_ok(&u, k) && self.objet_du_camp(t, k) { out.push(Act::Pickup { u: a, k }) } } }
      let mut inv: Vec<u8> = vec![];
      for &k in u.inv() { if !inv.contains(&k) { inv.push(k) } }
      for k in inv {
        if is_objet(k) {
          for (px, py) in self.cibles_objet(ui, k) {
            let p = idx(px, py) as u16;
            if k == LASSO {
              let v = self.at(px, py, Some(ui)).unwrap();
              for c in self.chemins_lasso(v) { let mut path = [0u16; 3]; path[..c.len()].copy_from_slice(&c); out.push(Act::Item { u: a, k, p, path, len: c.len() as u8 }) }
            } else { out.push(Act::Item { u: a, k, p, path: [0; 3], len: 0 }) }
          }
        }
        if g { continue }
        for vi in self.live(t) { let v = &self.units[vi]; if dist(v.x, v.y, u.x, u.y) == 1 && Self::item_ok(v, k) { out.push(Act::Hand { u: a, to: vi as u8, k }) } }
        if !u.dog() && is_grenade(k) {
          for dx in -4..=4 { for dy in -4..=4 {
            let (px, py) = (u.x + dx, u.y + dy);
            if man(u.x, u.y, px, py) > 0 && man(u.x, u.y, px, py) <= 4 && !self.plein(px, py) { out.push(Act::Grenade { u: a, p: idx(px, py) as u16, k }) }
          }}
        }
      }
      if !g && !u.loaded && w(u.w).reload { out.push(Act::Reload { u: a }) }
      if !g && u.w == BOUCLIER { for d in CARDINAL { if d != u.shield { out.push(Act::Rotate { u: a, d: d as u8 }) } } }
      for &(dx, dy) in DIRS.iter() {
        let (px, py) = (u.x + dx, u.y + dy);
        if self.peut_demonter(ui, px, py) { out.push(Act::Demonter { u: a, p: idx(px, py) as u16 }) }
        if inside(px, py) && self.can_attack(ui, px, py, 3) { out.push(Act::Attack { u: a, p: idx(px, py) as u16, kind: 3 }) }
      }
      for (d, &(dx, dy)) in DIRS.iter().enumerate() {
        if self.can_watch_direction(ui, d) && self.ray(u.x, u.y, Some(ui), u.x + dx, u.y + dy, 1, true, true, false) { out.push(Act::Watch { u: a, d: d as u8 }) }
        for i in 1..=portee(u.w, u.x, u.y).max(1) {
          let (px, py) = (u.x + i * dx, u.y + i * dy);
          if !inside(px, py) { break }
          let p = idx(px, py) as u16;
          if i == 1 && self.can_attack(ui, px, py, 1) { out.push(Act::Attack { u: a, p, kind: 1 }) }
          if self.can_attack(ui, px, py, 0) {
            out.push(Act::Attack { u: a, p, kind: 0 });
            if u.w == ASSAUT && self.ap >= 2 { out.push(Act::Attack { u: a, p, kind: 2 }) }
          }
        }
      }
      // mode réaliste : tirs hors des 8 directions (toute case du carré de portée, can_attack décide)
      if self.realiste {
        let r = portee(u.w, u.x, u.y).max(1);
        for dy in -r..=r { for dx in -r..=r {
          let (px, py) = (u.x + dx, u.y + dy);
          if !inside(px, py) || aligned(u.x, u.y, px, py) || !self.can_attack(ui, px, py, 0) { continue }
          let p = idx(px, py) as u16;
          out.push(Act::Attack { u: a, p, kind: 0 });
          if u.w == ASSAUT && self.ap >= 2 { out.push(Act::Attack { u: a, p, kind: 2 }) }
        } }
      }
    }
    if self.can_pass() { out.push(Act::End) }
    out
  }
  /// RÈGLE (13 décembre) : interdit de passer son tour tant qu'une de ses unités peut se déplacer (site/regles/regles.js, canPass).
  pub fn can_pass(&self) -> bool {
    self.stage == PLAY && (self.ap <= 0 || !(0..self.units.len()).any(|ui| { let u = &self.units[ui]; u.team == self.turn && u.alive() && !(u.tase && u.tase_move) && !self.paths(ui, u.mobility(), true).is_empty() }))
  }

  // ---------- objets, première série (14 décembre) : site/regles/regles.js ----------
  pub fn piege_en(&self, x: i32, y: i32) -> Option<usize> { self.pieges.iter().position(|o| o.x == x && o.y == y) }
  /// case voisine (8 directions) sans mur entre les deux ; la case visée peut être une caisse
  pub fn voisin(&self, ux: i32, uy: i32, px: i32, py: i32) -> bool { dist(ux, uy, px, py) == 1 && self.ray(ux, uy, None, px, py, 1, true, true, true) }
  fn case_pose(&self, ui: usize, px: i32, py: i32, k: u8) -> bool {
    let u = &self.units[ui];
    inside(px, py) && self.voisin(u.x, u.y, px, py) && !self.plein(px, py) && self.at(px, py, None).is_none() && self.piege_en(px, py).is_none()
      && self.bomb != Some((px, py)) && !(k == CAISSE && self.drapeaux.map_or(false, |d| d.iter().any(|f| (f.x, f.y) == (px, py)))) && !(k == CAISSE && (self.drops.iter().any(|o| o.x == px && o.y == py) || (px, py) == carte().cash))
  }
  fn shield_blocks(&self, ui: usize, vi: usize) -> bool {
    let (u, v) = (&self.units[ui], &self.units[vi]);
    let d = direction(v.x, v.y, u.x, u.y);
    v.w == BOUCLIER && (d == v.shield || d == (v.shield + 1) % 8 || d == (v.shield + 7) % 8)
  }
  /// Une unité vient d'entrer sur une case : prendre, rapporter ou renvoyer un drapeau (site/regles/regles.js, `entrerDrapeau`).
  fn entrer_drapeau(&mut self, ui: usize) {
    let u = self.units[ui];
    let Some(mut d) = self.drapeaux else { return };
    if self.stage != PLAY || !u.alive() || u.dog() { return }
    let (m, l) = (u.team as usize, enemy(u.team) as usize);
    if d[m].p < 0 && (d[m].x, d[m].y) == (u.x, u.y) { d[m].x = d[m].bx; d[m].y = d[m].by }
    if d[l].p < 0 && (d[l].x, d[l].y) == (u.x, u.y) { d[l].p = ui as i32 }
    let porte = d[l].p == ui as i32;
    if porte { d[l].x = u.x; d[l].y = u.y }
    self.drapeaux = Some(d);
    if porte && spawn(u.team == self.attack, u.x, u.y) { self.finish(u.team) }
  }
  /// L'unité peut prendre ce qui se trouve au milieu (`peutPrendreMilieu`).
  pub fn peut_prendre_milieu(&self, ui: usize) -> bool {
    let u = &self.units[ui];
    !u.gene() && (u.x, u.y) == carte().cash && if self.armure >= 0 { self.armure == 0 && !u.dog() && u.armor < 2 && self.ap >= ARMURE_COUT } else { self.brief && self.ap >= CASH_COUT }
  }
  /// Piège qui agit sur le camp `t` : ceux de son propre camp ne lui font rien (`piegeContre` dans site/regles/regles.js).
  pub fn piege_contre(&self, t: u8, x: i32, y: i32) -> Option<usize> { self.piege_en(x, y).filter(|&i| self.pieges[i].owner != t) }
  fn entrer_piege(&mut self, ui: usize) {
    let u = self.units[ui];
    if !u.alive() { return }
    let Some(i) = self.piege_contre(u.team, u.x, u.y) else { return };
    let o = self.pieges[i];
    let src = if o.src >= 0 { Src::U(o.src as usize) } else { Src::T(o.owner) };
    if !o.mine { self.damage(ui, 1, src, false, false, Some((u.x, u.y)), false) }
    else if o.arme { self.pieges.remove(i); self.explosion(o.x, o.y, src, 2) }
  }
  pub fn cible_objet(&self, ui: usize, k: u8, px: i32, py: i32) -> bool {
    let u = &self.units[ui];
    if !u.alive() || u.dog() || u.gene() || !u.has(k) || !is_objet(k) || !inside(px, py) { return false }
    let v = self.at(px, py, Some(ui));
    let ici = px == u.x && py == u.y;
    match k {
      DOPANT | CEINTURE => ici,
      TROUSSE => v.map_or(false, |v| { let v = &self.units[v]; v.team == u.team && v.hp - v.dope_hp < if v.dog() { 1 } else { 2 } }) && self.voisin(u.x, u.y, px, py),
      TASER => v.map_or(false, |v| self.units[v].team != u.team) && dist(u.x, u.y, px, py) == 1 && self.ray(u.x, u.y, Some(ui), px, py, 1, false, true, false),
      LASSO => v.is_some() && dist(u.x, u.y, px, py) <= 3 && self.ray_libre(u.x, u.y, Some(ui), px, py, 3, false, false, false, self.realiste),
      BARBELES | MINE | CAISSE => self.case_pose(ui, px, py, k),
      BRECHE => self.voisin(u.x, u.y, px, py) && ((self.crates.has(idx(px, py)) && !carte().vehicles.iter().any(|v| v.iter().any(|&(a, b)| (a, b) == (px, py)))) || self.piege_en(px, py).is_some()),
      JETPACK => !ici && man(u.x, u.y, px, py) <= u.mobility() && !self.plein(px, py) && self.at(px, py, None).is_none(),
      _ => false,
    }
  }
  pub fn cibles_objet(&self, ui: usize, k: u8) -> Vec<(i32, i32)> {
    let u = &self.units[ui];
    let mut out = vec![];
    if !u.alive() || u.dog() || u.gene() || !u.has(k) { return out }
    let r = if k == JETPACK { u.mobility() } else if k == LASSO { 3 } else { 1 };
    for y in u.y - r..=u.y + r { for x in u.x - r..=u.x + r { if self.cible_objet(ui, k, x, y) { out.push((x, y)) } } }
    out
  }
  pub fn chemin_lasso(&self, vi: usize, chemin: &[u16]) -> bool {
    if chemin.is_empty() || chemin.len() > 3 { return false }
    let v = &self.units[vi];
    let (mut x, mut y) = (v.x, v.y);
    let mut vus = vec![idx(v.x, v.y)];
    for &c in chemin {
      let (qx, qy) = ((c % 17) as i32, (c / 17) as i32);
      if c >= 289 || man(x, y, qx, qy) != 1 || self.plein(qx, qy) || passage_ferme(x, y, qx, qy) || self.at(qx, qy, Some(vi)).is_some() || vus.contains(&(c as usize)) { return false }
      vus.push(c as usize); x = qx; y = qy;
    }
    true
  }
  pub fn chemins_lasso(&self, vi: usize) -> Vec<Vec<u16>> {
    let mut out = vec![];
    let v = &self.units[vi];
    let mut pile: Vec<(i32, i32, Vec<u16>)> = vec![(v.x, v.y, vec![])];
    while let Some((x, y, c)) = pile.pop() {
      for (dx, dy) in ORTH {
        let (qx, qy) = (x + dx, y + dy);
        if !inside(qx, qy) || self.plein(qx, qy) || passage_ferme(x, y, qx, qy) || self.at(qx, qy, Some(vi)).is_some() { continue }
        let k = idx(qx, qy);
        if k == idx(v.x, v.y) || c.contains(&(k as u16)) { continue }
        let mut n = c.clone(); n.push(k as u16);
        if n.len() < 3 { pile.push((qx, qy, n.clone())) }
        out.push(n);
      }
    }
    out
  }
  fn retirer_caisse(&mut self, c: usize) {
    let mut cells = Cells::default(); cells.set(c);
    let (x, y) = ((c % 17) as i32, (c / 17) as i32);
    for v in carte().vehicles { if v.iter().any(|&(a, b)| (a, b) == (x, y)) { for &(a, b) in v.iter() { cells.set(idx(a, b)) } } }
    for i in cells.iter().collect::<Vec<_>>() { self.crates.clear(i); self.posees.clear(i) }
  }
  pub fn utiliser_objet(&mut self, ui: usize, k: u8, px: i32, py: i32, chemin: &[u16]) -> bool {
    if self.stage != PLAY || self.units[ui].team != self.turn || self.ap < 1 || !self.cible_objet(ui, k, px, py) { return false }
    let v = self.at(px, py, Some(ui));
    if k == LASSO && !self.chemin_lasso(v.unwrap(), chemin) { return false }
    if k != JETPACK { self.units[ui].remove(k); }
    self.units[ui].watch = -1;
    let u = self.units[ui];
    match k {
      DOPANT => { let m = &mut self.units[ui]; m.dope = 3; m.hp += 1; m.dope_hp = 1 }
      TROUSSE => { self.units[v.unwrap()].hp += 1 }
      TASER => { let vi = v.unwrap(); if !self.shield_blocks(ui, vi) { let m = &mut self.units[vi]; m.watch = -1; m.tase = true; m.tase_move = false } }
      BARBELES | MINE => self.pieges.push(Piege { mine: k == MINE, x: px, y: py, owner: u.team, arme: false, src: ui as i32 }),
      CAISSE => { self.crates.set(idx(px, py)); self.posees.set(idx(px, py)) }
      BRECHE => { let c = idx(px, py); if self.crates.has(c) { self.retirer_caisse(c) } else if let Some(i) = self.piege_en(px, py) { self.pieges.remove(i); } }
      JETPACK => self.movement_step(ui, px, py),
      LASSO => { let vi = v.unwrap(); if !self.shield_blocks(ui, vi) { for &c in chemin { if !self.units[vi].alive() || self.stage != PLAY { break } self.movement_step(vi, (c % 17) as i32, (c / 17) as i32) } } }
      CEINTURE => { self.kill(ui, Src::U(ui), false); self.explosion(u.x, u.y, Src::U(ui), 2) }
      _ => {}
    }
    self.check();
    self.spend(1);
    true
  }
  pub fn peut_demonter(&self, ui: usize, px: i32, py: i32) -> bool {
    let u = &self.units[ui];
    self.stage == PLAY && u.alive() && u.team == self.turn && !u.dog() && !u.gene() && self.ap >= 2 && inside(px, py) && self.voisin(u.x, u.y, px, py) && self.posees.has(idx(px, py))
  }
  fn demonter(&mut self, ui: usize, px: i32, py: i32) -> bool {
    if !self.peut_demonter(ui, px, py) { return false }
    self.units[ui].watch = -1;
    self.retirer_caisse(idx(px, py));
    self.spend(2);
    true
  }
}

// ---------- format texte partagé avec le JavaScript ----------
pub fn act_text(a: &Act) -> String {
  match *a {
    Act::Move { u, path, len } => format!("mv {} {}", u, path[..len as usize].iter().map(|c| c.to_string()).collect::<Vec<_>>().join(" ")),
    Act::Attack { u, p, kind } => format!("at {} {} {}", u, p, kind),
    Act::Grenade { u, p, k } => format!("gr {} {} {}", u, p, k),
    Act::Watch { u, d } => format!("wa {} {}", u, d), Act::Reload { u } => format!("rl {}", u),
    Act::Rotate { u, d } => format!("ro {} {}", u, d), Act::Cash { u } => format!("ca {}", u),
    Act::Pickup { u, k } => format!("pk {} {}", u, k), Act::Plant { u } => format!("pl {}", u),
    Act::Defuse { u } => format!("df {}", u), Act::Hand { u, to, k } => format!("ha {} {} {}", u, to, k), Act::End => "en".into(),
    Act::Item { u, k, p, path, len } => format!("ob {} {} {}{}", u, k, p, path[..len as usize].iter().map(|c| format!(" {}", c)).collect::<String>()),
    Act::Demonter { u, p } => format!("dm {} {}", u, p),
    Act::Surrender => "sr".into(),
  }
}
pub fn parse_act(s: &str) -> Option<Act> {
  let t: Vec<&str> = s.split_whitespace().collect();
  let n = |i: usize| -> Option<u16> { t.get(i)?.parse().ok() };
  Some(match *t.first()? {
    "mv" => { let p: Vec<u16> = t[2..].iter().filter_map(|x| x.parse().ok()).collect(); if p.len() > 6 { return None } State::mk_move(n(1)? as usize, &p) }
    "at" => Act::Attack { u: n(1)? as u8, p: n(2)?, kind: n(3)? as u8 },
    "gr" => Act::Grenade { u: n(1)? as u8, p: n(2)?, k: n(3)? as u8 },
    "wa" => Act::Watch { u: n(1)? as u8, d: n(2)? as u8 }, "rl" => Act::Reload { u: n(1)? as u8 },
    "ro" => Act::Rotate { u: n(1)? as u8, d: n(2)? as u8 }, "ca" => Act::Cash { u: n(1)? as u8 },
    "pk" => Act::Pickup { u: n(1)? as u8, k: n(2)? as u8 }, "pl" => Act::Plant { u: n(1)? as u8 },
    "df" => Act::Defuse { u: n(1)? as u8 }, "ha" => Act::Hand { u: n(1)? as u8, to: n(2)? as u8, k: n(3)? as u8 },
    "en" => Act::End,
    "ob" => { let c: Vec<u16> = t[4..].iter().filter_map(|x| x.parse().ok()).collect(); if c.len() > 3 { return None } let mut path = [0u16; 3]; path[..c.len()].copy_from_slice(&c); Act::Item { u: n(1)? as u8, k: n(2)? as u8, p: n(3)?, path, len: c.len() as u8 } }
    "dm" => Act::Demonter { u: n(1)? as u8, p: n(2)? },
    "sr" => Act::Surrender,
    _ => return None,
  })
}

pub fn ser(s: &State) -> String {
  let mut o: Vec<String> = vec![];
  let b = |x: bool| if x { "1" } else { "0" }.to_string();
  let (bx, by) = s.bomb.unwrap_or((-1, -1));
  o.extend([s.round, s.score[0], s.score[1], s.money[0], s.money[1], s.attack as i32, s.turn as i32, s.ap, s.stage as i32, s.rwinner, s.winner, s.clock[0], s.clock[1]].map(|x| x.to_string()));
  o.push(b(s.brief)); o.push(bx.to_string()); o.push(by.to_string());
  let cr: Vec<usize> = s.crates.iter().collect(); o.push(cr.len().to_string()); o.extend(cr.iter().map(|x| x.to_string()));
  o.push(s.units.len().to_string());
  for u in &s.units {
    o.extend([u.team as i32, u.n as i32, u.c as i32, u.x, u.y, u.hp, u.armor, u.w as i32, u.loaded as i32, u.cad, u.watch, u.shield, u.blind, u.ninv as i32].map(|x| x.to_string()));
    o.extend(u.inv().iter().map(|x| x.to_string()));
    for ids in [u.wids, u.cids] { o.push(ids.n.to_string()); o.extend(ids.sl().iter().map(|x| x.to_string())) }
  }
  o.push(s.effects.len().to_string());
  for e in &s.effects { let c: Vec<usize> = e.cells.iter().collect(); o.extend([e.fire as i32, if e.molotov { 1 } else if e.fire && e.fd >= 0 { 2 + e.fd } else { 0 }, e.owner as i32, e.left, e.src, c.len() as i32].map(|x| x.to_string())); o.extend(c.iter().map(|x| x.to_string())) }
  o.push(s.pending.len().to_string());
  for p in &s.pending { o.extend([p.explosive as i32, p.x, p.y, p.owner as i32, p.src].map(|x| x.to_string())) }
  o.push(s.drops.len().to_string());
  for d in &s.drops { o.extend([d.x, d.y, d.k as i32, d.ids.n as i32].map(|x| x.to_string())); o.extend(d.ids.sl().iter().map(|x| x.to_string())) }
  o.push(s.seq.to_string()); o.push(b(s.settled)); o.push(s.lost.len().to_string());
  for l in &s.lost { o.extend([l.id as i32, l.t as i32, l.k as i32, l.value, l.recovered as i32].map(|x| x.to_string())) }
  o.push(s.pieges.len().to_string());
  for q in &s.pieges { o.extend([q.mine as i32, q.x, q.y, q.owner as i32, q.arme as i32, q.src].map(|x| x.to_string())) }
  let po: Vec<usize> = s.posees.iter().collect(); o.push(po.len().to_string()); o.extend(po.iter().map(|x| x.to_string()));
  for u in &s.units { o.extend([u.dope, u.dope_hp, u.tase as i32, u.tase_move as i32].map(|x| x.to_string())) }
  let test = s.armure >= 0 || s.drapeaux.is_some();
  if s.realiste || numero_carte() > 0 || test { o.push(b(s.realiste)) }
  let n = numero_carte();
  if n >= CARTES.len() { let v = &TERRAINS[n - CARTES.len()].get().unwrap().1; o.push("-1".into()); o.push(v.len().to_string()); o.extend(v.iter().map(|x| x.to_string())) }
  else if n > 0 || test { o.push(n.to_string()) }
  if test {
    o.push(s.armure.to_string()); o.push(b(s.drapeaux.is_some()));
    if let Some(d) = s.drapeaux { for f in d { o.extend([f.x, f.y, f.bx, f.by, f.p].map(|x| x.to_string())) } }
  }
  o.join(" ")
}
pub fn parse_state(text: &str) -> Option<State> {
  let mut it = text.split_whitespace().map(|x| x.parse::<i32>().ok());
  let mut g = || -> Option<i32> { it.next()? };
  let mut s = State { round: g()?, score: [g()?, g()?], money: [g()?, g()?], attack: g()? as u8, turn: g()? as u8, ap: g()?, stage: g()? as u8,
    rwinner: g()?, winner: g()?, clock: [g()?, g()?], brief: g()? == 1, bomb: None, crates: Cells::default(),
    units: vec![], effects: vec![], pending: vec![], drops: vec![], lost: vec![], seq: 0, settled: false, pieges: vec![], posees: Cells::default(), realiste: false, armure: -1, drapeaux: None };
  let (bx, by) = (g()?, g()?); if bx >= 0 { s.bomb = Some((bx, by)) }
  for _ in 0..g()? { s.crates.set(g()? as usize) }
  for _ in 0..g()? {
    let mut u = Unit { team: g()? as u8, n: g()? as u8, c: g()? as u8, x: g()?, y: g()?, hp: g()?, armor: g()?, w: g()? as u8, loaded: g()? == 1, cad: g()?, watch: g()?, shield: g()?, blind: g()?, ..Default::default() };
    for _ in 0..g()? { let k = g()? as u8; if u.ninv < 2 { u.push(k) } }
    for _ in 0..g()? { u.wids.push(g()? as u16) }
    for _ in 0..g()? { u.cids.push(g()? as u16) }
    s.units.push(u);
  }
  for _ in 0..g()? {
    let fire = g()? == 1; let m = g()?;
    let mut e = Effect { fire, molotov: m == 1, fd: if m >= 2 { m - 2 } else { -1 }, owner: g()? as u8, left: g()?, src: g()?, cells: Cells::default() };
    for _ in 0..g()? { e.cells.set(g()? as usize) }
    s.effects.push(e);
  }
  for _ in 0..g()? { s.pending.push(Pending { explosive: g()? == 1, x: g()?, y: g()?, owner: g()? as u8, src: g()? }) }
  for _ in 0..g()? { let mut d = Drop { x: g()?, y: g()?, k: g()? as u8, ids: Ids::default() }; for _ in 0..g()? { d.ids.push(g()? as u16) } s.drops.push(d) }
  s.seq = g()? as u16; s.settled = g()? == 1;
  for _ in 0..g()? { s.lost.push(Lost { id: g()? as u16, t: g()? as u8, k: g()? as u8, value: g()?, recovered: g()? == 1 }) }
  // objets (14 décembre) : absents des états enregistrés avant eux, valent alors 0
  for _ in 0..g().unwrap_or(0) { s.pieges.push(Piege { mine: g()? == 1, x: g()?, y: g()?, owner: g()? as u8, arme: g()? == 1, src: g()? }) }
  for _ in 0..g().unwrap_or(0) { s.posees.set(g()? as usize) }
  for u in s.units.iter_mut() { u.dope = g().unwrap_or(0); u.dope_hp = g().unwrap_or(0); u.tase = g().unwrap_or(0) == 1; u.tase_move = g().unwrap_or(0) == 1 }
  // mode réaliste (15 décembre) : un « 1 » final, absent sinon
  s.realiste = g().unwrap_or(0) == 1;
  // carte d'essai (25 décembre) : son numéro, absent pour le Hangar
  let n = g().unwrap_or(0);
  if n < 0 { let mut v = vec![]; for _ in 0..g()? { v.push(g()?) } choisir_carte(terrain(&v)?) }
  else if n as usize >= CARTES.len() { return None } else { choisir_carte(n as usize) }
  // drapeaux et armure du milieu (25 décembre, en test) : absents sinon
  s.armure = g().unwrap_or(-1);
  if g().unwrap_or(0) == 1 { let mut f = || Some(Drapeau { x: g()?, y: g()?, bx: g()?, by: g()?, p: g()? }); s.drapeaux = Some([f()?, f()?]) }
  Some(s)
}
