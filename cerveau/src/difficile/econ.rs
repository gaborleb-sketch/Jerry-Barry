// Achats et placement : décider d'économiser ou de tout dépenser, et où se poser.
use super::ai::*;
use crate::engine::*;

/// Un style d'achat : ce que l'IA valorise (armes, armure, grenades).
#[derive(Clone, Copy)]
pub struct Style { pub name: &'static str, pub wv: [f32; 11], pub armor: f32, pub util: f32 }
const BASE: [f32; 11] = [0.0, 0.55, 0.55, 0.55, 0.5, 0.6, 0.5, 0.45, 0.35, 0.45, 0.0];
fn st(name: &'static str, tweak: &[(usize, f32)], armor: f32, util: f32) -> Style {
  let mut wv = BASE; for &(k, v) in tweak { wv[k] = v } Style { name, wv, armor, util }
}
/// Les styles connus (indices d'armes : 1 Pompe, 2 Assaut, 3 Nonos, 4 Roquettes, 5 AWP, 6 Double, 7 Flammes, 8 Bouclier, 9 Minigun).
pub fn styles() -> Vec<Style> { vec![
  st("equilibre", &[], 0.22, 1.0),
  st("pompe", &[(1, 1.0)], 0.25, 1.0),
  st("assaut", &[(2, 1.0)], 0.25, 1.0),
  st("awp", &[(5, 1.0), (1, 0.6)], 0.22, 1.0),
  st("chiens", &[(3, 1.05)], 0.22, 1.0),
  st("double", &[(6, 1.0)], 0.22, 1.0),
  st("minigun", &[(9, 1.0)], 0.25, 1.0),
  st("roquettes", &[(4, 1.0)], 0.22, 1.0),
  st("blindage", &[(2, 0.7), (1, 0.6)], 0.5, 0.8),
  st("pistolets_et_grenades", &[(1, 0.2), (2, 0.2), (3, 0.2), (4, 0.2), (5, 0.2), (6, 0.2), (7, 0.2), (8, 0.2), (9, 0.2)], 0.25, 2.2),
] }
pub fn style_by_name(n: &str) -> Style { styles().into_iter().find(|s| s.name == n).unwrap_or_else(|| styles()[0]) }
/// Poids (attaque, défense) mesurés par le banc d'essai : lus dans styles.txt (une ligne « nom att def »).
pub fn style_weights() -> Vec<(Style, f32, f32)> {
  let mut table: Vec<(String, f32, f32)> = vec![];
  let read = |txt: &str, table: &mut Vec<(String, f32, f32)>| for l in txt.lines() { let v: Vec<&str> = l.split_whitespace().collect(); if v.len() >= 3 { if let (Ok(a), Ok(d)) = (v[1].parse(), v[2].parse()) { table.push((v[0].to_string(), a, d)) } } };
  // site (WebAssembly) : pas de fichiers, styles.txt est inclus dans le programme
  #[cfg(target_arch = "wasm32")]
  read(include_str!("../../styles.txt"), &mut table);
  #[cfg(not(target_arch = "wasm32"))]
  {
  let exe = std::env::current_exe().ok();
  for p in [std::env::var("STYLES_FILE").ok().map(std::path::PathBuf::from), exe.and_then(|e| e.parent().and_then(|p| p.parent()).and_then(|p| p.parent()).map(|p| p.join("styles.txt")))].into_iter().flatten() {
    if let Ok(txt) = std::fs::read_to_string(&p) {
      read(&txt, &mut table);
      break
    }
  }
  }
  styles().into_iter().map(|s| { let (a, d) = table.iter().find(|t| t.0 == s.name).map(|t| (t.1, t.2)).unwrap_or((1.0, 1.0)); (s, a, d) }).collect()
}
/// Tire un style au hasard, plus souvent ceux qui ont gagné, selon le rôle (attaque ou défense).
pub fn pick_style(defense: bool, r: f32, foe_armor: f32) -> Style {
  let w = style_weights();
  // adaptation : face à un adversaire bien armuré (équipement connu au départ du round), les armes qui font mal ou touchent plusieurs cibles montent
  let counter = |n: &str| -> f32 { if foe_armor >= 1.0 { match n { "double" | "minigun" | "roquettes" | "awp" | "pompe" => 1.0 + 0.5 * (foe_armor - 0.5).min(1.0), "pistolets_et_grenades" => 0.7, _ => 1.0 } } else { 1.0 } };
  let p: Vec<f32> = w.iter().map(|(s, a, d)| { let x = if defense { *d } else { *a }; (2.5 * (x - 0.5)).exp() * counter(s.name) }).collect();
  let tot: f32 = p.iter().sum(); let mut acc = 0.0;
  for (i, v) in p.iter().enumerate() { acc += v / tot; if r <= acc { return w[i].0 } }
  w[0].0
}

fn buy(u: &mut Unit, k: u8, money: &mut i32) -> bool {
  let c = price(k);
  if c * 2 > *money { return false }
  match k {
    0..=9 => { if u.w == k { return false } u.w = k; u.loaded = true; u.cad = 0 }
    LEGERE => { if u.armor >= 1 { return false } u.armor = 1 }
    LOURDE => { if u.armor >= 2 { return false } u.armor = 2 }
    _ => { if u.free() <= 0 || k == SHOES && u.has(SHOES) { return false } u.push(k) }
  }
  *money -= c * 2;
  true
}

/// Valeur d'achat des objets, en défense ou en attaque.
/// `pieges` : gêne des pièges adverses déjà sur le terrain (`gene_pieges`), qui rend l'outil de brèche plus utile.
fn objets(defense: bool, pieges: f32) -> [(u8, f32); 10] {
  let (a, d) = (!defense as u8 as f32, defense as u8 as f32);
  [
    (TROUSSE, 0.075),
    (MINE, 0.08 + 0.04 * d),
    (BARBELES, 0.04 + 0.025 * d),
    (CAISSE, 0.015 + 0.01 * d),
    (TASER, 0.13),
    (LASSO, 0.13),
    (JETPACK, 0.15 + 0.06 * a),
    (DOPANT, 0.11),
    (BRECHE, 0.03 + 0.04 * a + pieges),
    (CEINTURE, 0.14),
  ]
}

/// Pièges adverses restés de la manche d'avant : chacun compte, surtout s'il est sur un chemin (à 2 pas près du plus court)
/// entre un de mes départs et un site.
fn gene_pieges(s: &State, me: u8) -> f32 {
  if s.pieges.iter().all(|o| o.owner == me) { return 0.0 }
  let (sites, depart) = ([route_courte(s, 1000), route_courte(s, 1001)], route_courte(s, if me == s.attack { 1002 } else { 1003 }));
  // longueur du plus court chemin départ → site : la plus petite distance au départ parmi les cases du site
  let total = [0, 1].map(|k| (0..289).filter(|&c| sites[k][c] == 0).map(|c| depart[c] as i32).min().unwrap_or(FAR));
  s.pieges.iter().filter(|o| o.owner != me).map(|o| {
    let passage = (0..2).any(|k| rd(&sites[k], o.x, o.y) + rd(&depart, o.x, o.y) <= total[k] + 2);
    if passage { 0.045 } else { 0.015 }
  }).sum::<f32>().min(0.32)
}

fn team_strength(units: &[Unit], defense: bool, sty: &Style) -> f32 {
  units.iter().map(|u| {
    let mut v = 1.0 + 0.22 * u.armor as f32 + sty.wv[u.w as usize];
    for &k in u.inv() { v += match k { MOLOTOV => 0.12, EXPLOSIVE => 0.08, FLASH | FUMI => 0.06, SHOES => 0.05, KIT if defense => 0.1, DOPANT..=CEINTURE => 0.05, _ => 0.0 } }
    v
  }).sum()
}

/// Achats gloutons dans la limite de `budget` (demi-euros) ; renvoie les achats faits.
fn greedy(units: &mut Vec<Unit>, ids: &[usize], money: &mut i32, budget: i32, defense: bool, sty: &Style, pieges: f32) -> Vec<(usize, u8)> {
  let mut out = vec![];
  let floor = *money - budget;
  loop {
    let mut best: Option<(f32, usize, u8)> = None;
    for j in 0..units.len() {
      let u = units[j];
      let mut opts: Vec<(u8, f32)> = vec![];
      for k in 1..=9u8 { if k != u.w { let same = units.iter().filter(|z| z.w == k).count() as f32; opts.push((k, (sty.wv[k as usize] - sty.wv[u.w as usize]) * (1.0 - 0.1 * same))) } }
      if u.armor < 1 { opts.push((LEGERE, sty.armor)) }
      if u.armor < 2 { opts.push((LOURDE, sty.armor * (2 - u.armor) as f32)) }
      if u.free() > 0 {
        let count = |k: u8| units.iter().map(|z| z.inv().iter().filter(|&&x| x == k).count()).sum::<usize>() as f32;
        opts.push((MOLOTOV, sty.util * 0.12 * 0.85f32.powf(count(MOLOTOV))));
        opts.push((EXPLOSIVE, sty.util * 0.08 * 0.85f32.powf(count(EXPLOSIVE))));
        opts.push((FLASH, sty.util * 0.06 * 0.85f32.powf(count(FLASH))));
        opts.push((FUMI, sty.util * (if defense { 0.05 } else { 0.07 }) * 0.85f32.powf(count(FUMI))));
        if !u.has(SHOES) { opts.push((SHOES, 0.05)) }
        if defense && count(KIT) < 2.0 && !u.has(KIT) { opts.push((KIT, 0.1)) }
        // objets (série 1) : valeur modeste et vite décroissante, la recherche décide de leur usage en partie
        for (k, v) in objets(defense, pieges) {
          if !u.has(k) { opts.push((k, sty.util * v * 0.55f32.powf(count(k)))) }
        }
      }
      for (k, v) in opts {
        let c = price(k);
        if v <= 0.0 || c <= 0 || *money - c * 2 < floor { continue }
        let r = v / c as f32;
        if best.map_or(true, |b| r > b.0) { best = Some((r, j, k)) }
      }
    }
    let Some((_, j, k)) = best else { break };
    if !buy(&mut units[j], k, money) { break }
    out.push((ids[j], k));
  }
  out
}

/// Choix économique : quelle part de l'argent engager ce round.
pub fn shop(s: &State, me: u8, sty: &Style) -> (Vec<(usize, u8)>, String) {
  let base = style_by_name("equilibre");
  let defense = me != s.attack;
  let ids: Vec<usize> = (0..s.units.len()).filter(|&i| s.units[i].team == me && !s.units[i].dog()).collect();
  let theirs: Vec<Unit> = s.units.iter().filter(|u| u.team != me && !u.dog()).copied().collect();
  let money = s.money[me as usize];
  let foe_money = s.money[enemy(me) as usize];
  // l'adversaire est supposé tout dépenser
  let mut tu = theirs.clone(); let mut fm = foe_money;
  let tids: Vec<usize> = (0..tu.len()).collect();
  greedy(&mut tu, &tids, &mut fm, foe_money, !defense, &base, gene_pieges(s, enemy(me)));
  let s_them = team_strength(&tu, !defense, &base);
  let last = s.score[0] >= 2 || s.score[1] >= 2;
  let gene = gene_pieges(s, me);
  let mut best: Option<(f32, Vec<(usize, u8)>, f32, f32, i32)> = None;
  for frac in [0.0f32, 0.3, 0.55, 0.8, 1.0] {
    let budget = (money as f32 * frac) as i32;
    let mut us: Vec<Unit> = ids.iter().map(|&i| s.units[i]).collect();
    let mut m = money;
    let bought = greedy(&mut us, &ids, &mut m, budget, defense, sty, gene);
    let s_us = team_strength(&us, defense, &base);
    let p = 1.0 / (1.0 + (-1.1 * (s_us - s_them)).exp());
    // round suivant : argent restant + gain moyen, contre un adversaire qui aura aussi rechargé
    let next_money = m as f32 / 2.0 + p * 600.0 + (1.0 - p) * 750.0;
    let gear = 0.35 * (s_us - 5.0);
    let next_us = 5.0 + gear + 0.9 * (next_money / 5.0 / 400.0).min(1.3);
    let them_left = (foe_money as f32 / 2.0 - 0.0).max(0.0) * 0.1 + 700.0;
    let next_them = 5.0 + 0.9 * (them_left / 5.0 / 400.0).min(1.3);
    let p2 = 1.0 / (1.0 + (-1.1 * (next_us - next_them)).exp());
    let score = p + if last { 0.0 } else { 0.55 * p2 };
    if best.as_ref().map_or(true, |b| score > b.0 + 1e-4) { best = Some((score, bought, frac, p, m)) }
  }
  let Some((_, bought, frac, p, left)) = best else { return (vec![], String::new()) };
  let sn = sty.name;
  let why = if last { format!("Balle de match : je dépense tout ({} €). Style « {sn} ».", money / 2) }
    else if frac == 0.0 { format!("J'économise : je garde {} € pour un meilleur achat au prochain round (chances ce round {:.0} %). Style « {sn} ».", left / 2, p * 100.0) }
    else if frac < 0.9 { format!("Achat partiel : {:.0} % de l'argent engagé, il reste {} € (chances estimées {:.0} %). Style « {sn} ».", frac * 100.0, left / 2, p * 100.0) }
    else { format!("Achat complet : il reste {} € (chances estimées {:.0} %, adversaire supposé à {} €). Style « {sn} ».", left / 2, p * 100.0, foe_money / 2) };
  (bought, why)
}

/// Placement : groupe principal vers le site visé (attaque) ou répartition selon la menace (défense).
pub fn deploy(s: &State, me: u8, plan: &mut Plan, seed: u64, memory: &[f32; 2]) -> Vec<(usize, usize, i32)> {
  let attack = me == s.attack;
  let maps = [route(s, 1000, me), route(s, 1001, me)];
  let zones = zones(attack);
  let mut rng = seed;
  let mut rand = || { rng ^= rng << 13; rng ^= rng >> 7; rng ^= rng << 17; (rng % 1000) as f32 / 1000.0 };
  let cells = |z: usize| -> Vec<usize> { (0..289).filter(|&c| in_zone(&zones[z], (c % 17) as i32, (c / 17) as i32) && !s.solid((c % 17) as i32, (c / 17) as i32)).collect() };
  // zone la plus proche de chaque site
  let zone_for = |site: usize| -> usize { let d = |z: usize| cells(z).iter().map(|&c| rd(&maps[site], (c % 17) as i32, (c / 17) as i32)).min().unwrap_or(FAR); if d(0) <= d(1) { 0 } else { 1 } };
  let mine: Vec<usize> = (0..s.units.len()).filter(|&i| s.units[i].team == me && s.units[i].alive()).collect();
  let humans: Vec<usize> = mine.iter().copied().filter(|&i| !s.units[i].dog()).collect();
  let mut want: Vec<(usize, usize)> = vec![]; // (unité, site)
  if attack {
    // mémoire : le site que la défense a le moins gardé récemment est un peu favorisé
    let pa = 0.5 + 0.25 * (memory[1] - memory[0]).clamp(-1.0, 1.0);
    let target = if rand() < pa { 0 } else { 1 };
    plan.round = s.round; plan.target = target;
    let lurk = humans.len() >= 4 && rand() < 0.4;
    let carrier = humans.iter().copied().find(|&i| s.units[i].carry());
    for (j, &i) in humans.iter().enumerate() {
      let site = if lurk && j == humans.len() - 1 && Some(i) != carrier { 1 - target } else { target };
      want.push((i, site));
    }
  } else {
    let n = humans.len();
    let pa = 0.5 + 0.2 * (memory[0] - memory[1]).clamp(-1.0, 1.0);
    let na = ((n as f32 * pa) + rand() - 0.5).round().clamp(if n >= 2 { 1.0 } else { 0.0 }, n as f32) as usize;
    let mut order = humans.clone();
    order.sort_by_key(|&i| !s.units[i].has(KIT)); // un porteur de kit de chaque côté si possible
    let kits: Vec<usize> = order.iter().copied().filter(|&i| s.units[i].has(KIT)).collect();
    let rest: Vec<usize> = order.iter().copied().filter(|&i| !s.units[i].has(KIT)).collect();
    let mut a: Vec<usize> = vec![]; let mut b: Vec<usize> = vec![];
    if kits.len() == 1 {
      // un seul kit : au centre (le plus proche des deux sites) tant qu'on ne sait pas où l'attaque va ; sinon du côté le plus visé
      let far = |z: usize, site: usize| cells(z).iter().map(|&c| rd(&maps[site], (c % 17) as i32, (c / 17) as i32)).min().unwrap_or(FAR);
      let worst = |z: usize| far(z, 0).max(far(z, 1));
      let central = if worst(zone_for(0)) <= worst(zone_for(1)) { 0 } else { 1 };
      let diff = memory[0] - memory[1];
      let side = if diff.abs() > 0.25 { if diff > 0.0 { 0 } else { 1 } } else { central };
      if side == 0 { a.push(kits[0]) } else { b.push(kits[0]) }
    } else {
      for (j, &i) in kits.iter().enumerate() { if j % 2 == 0 && na > 0 || b.len() >= n - na { a.push(i) } else { b.push(i) } }
    }
    for &i in &rest { if a.len() < na { a.push(i) } else { b.push(i) } }
    for i in a { want.push((i, 0)) } for i in b { want.push((i, 1)) }
  }
  // drapeaux (en test) : personne dans le départ où est notre drapeau ? le dernier agent sans bombe ni kit y va
  if let Some(d) = s.drapeaux {
    let f = &d[me as usize];
    let chez = |site: usize| in_zone(&zones[zone_for(site)], f.bx, f.by);
    if !want.iter().any(|w| chez(w.1)) && humans.len() >= 3 {
      if let (Some(site), Some(w)) = ([0, 1].into_iter().find(|&k| chez(k)), want.iter_mut().rev().find(|w| !s.units[w.0].carry() && !s.units[w.0].has(KIT))) { w.1 = site }
    }
  }
  // chiens avec leur maître
  for &i in &mine { if s.units[i].dog() {
    let owner = humans.iter().copied().find(|&h| s.units[h].n == s.units[i].n);
    let site = owner.and_then(|o| want.iter().find(|w| w.0 == o).map(|w| w.1)).unwrap_or(0);
    want.push((i, site)) } }
  let mut used = vec![false; 289];
  let mut out = vec![];
  for (i, site) in want {
    let z = zone_for(site);
    let mut c: Vec<usize> = cells(z).into_iter().chain(cells(1 - z)).filter(|&c| !used[c]).collect();
    let zc = cells(z);
    c.sort_by_key(|&c| (if zc.contains(&c) { 0 } else { 100 }) + rd(&maps[site], (c % 17) as i32, (c / 17) as i32) * 2 + if s.units[i].carry() || s.units[i].has(KIT) { 1 } else { 0 });
    let Some(&cell) = c.first() else { continue };
    used[cell] = true;
    let (x, y) = ((cell % 17) as i32, (cell / 17) as i32);
    let d = direction(x, y, 8, 8);
    let shield = [0, 2, 4, 6].into_iter().min_by_key(|&k| ((k - d + 8) % 8).min((d - k + 8) % 8)).unwrap_or(0);
    out.push((i, cell, shield));
  }
  out
}
