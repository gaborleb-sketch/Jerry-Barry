mod engine;
mod niveau;
mod normal;
mod reference;
mod difficile;
use engine::*;
use niveau::{Niveau, Reflexion};
use normal::ai;
use std::io::{BufRead, Write};
use std::sync::atomic::Ordering::Relaxed;

fn verif(file: Option<String>) {
  let text = match file { Some(f) => std::fs::read_to_string(f).expect("fichier introuvable"), None => std::io::read_to_string(std::io::stdin()).unwrap() };
  let mut lines = text.lines().map(|l| l.trim_end_matches('\r').to_string());
  let (mut n, mut bad_c, mut bad_r) = (0, 0, 0);
  while let Some(l) = lines.next() {
    if let Some(r) = l.strip_prefix("SET ") { let v: Vec<i32> = r.split(' ').map(|x| x.parse().unwrap()).collect(); MOLOTOV_MODE.store(v[0] as u8, Relaxed); ROCKET_PRICE.store(v[1], Relaxed); continue }
    let s = parse_state(l.strip_prefix("S ").unwrap()).expect("état illisible");
    let c = lines.next().unwrap(); let a = lines.next().unwrap(); let r = lines.next().unwrap();
    n += 1;
    let mut mine: Vec<String> = s.choices().iter().map(act_text).collect(); mine.sort();
    let theirs: Vec<&str> = c[2..].split('|').collect();
    if mine.join("|") != theirs.join("|") {
      bad_c += 1;
      if bad_c <= 3 {
        let only_r: Vec<_> = mine.iter().filter(|x| !theirs.contains(&x.as_str())).take(8).collect();
        let only_j: Vec<_> = theirs.iter().filter(|x| !mine.contains(&x.to_string())).take(8).collect();
        eprintln!("CHOIX différents #{n}\n  état {}\n  Rust seul {:?}\n  JS seul {:?}", &l[2..], only_r, only_j);
      }
    }
    let act = parse_act(&a[2..]).expect("action illisible");
    let mut x = s.clone();
    let ok = x.apply(&act);
    let got = ser(&x);
    if !ok || got != r[2..] {
      bad_r += 1;
      if bad_r <= 3 { eprintln!("RÉSULTAT différent #{n} ok={ok} action {}\n  avant {}\n  JS    {}\n  Rust  {}", &a[2..], &l[2..], &r[2..], got) }
    }
  }
  println!("{n} coups vérifiés · choix différents {bad_c} · résultats différents {bad_r}");
  std::io::stdout().flush().unwrap();
}

/// Serveur : lit une demande par ligne, répond par une ligne. `N` : le niveau qui joue (normal ou difficile).
fn serve<N: Niveau>() {
  let stdin = std::io::stdin();
  let mut out = std::io::stdout();
  let mut plans: [N::Plan; 2] = Default::default();
  let threads = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4);
  let mut budget = Reflexion { beam: 40, cands: 24, reply_beam: 20, threads, deep: 0, deep_replies: 0, deep_beam: 0 };
  let mut memory = [[0f32; 2]; 2]; // par camp : où l'adversaire s'est montré (A, B)
  let mut seen_round = [-1i32; 2];
  let mut fixed: [Option<N::Style>; 2] = [None, None]; // style imposé (banc d'essai) ; sinon tirage selon les mesures
  let mut seed: u64 = 0x9E3779B97F4A7C15;
  for line in stdin.lock().lines() {
    let line = line.unwrap();
    let (cmd, rest) = line.split_once(' ').unwrap_or((line.as_str(), ""));
    seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
    let reply = match cmd {
      "SET" => { let v: Vec<i32> = rest.split(' ').map(|x| x.parse().unwrap()).collect(); MOLOTOV_MODE.store(v[0] as u8, Relaxed); ROCKET_PRICE.store(v[1], Relaxed); "ok".to_string() }
      "SEED" => { seed = rest.trim().parse().unwrap_or(1); "ok".into() }
      "BUDGET" => { let v: Vec<usize> = rest.split(' ').map(|x| x.parse().unwrap()).collect(); let x = |i: usize| v.get(i).copied().unwrap_or(0); budget = Reflexion { beam: v[0], cands: v[1], reply_beam: v[2], threads: v[3], deep: x(4), deep_replies: x(5), deep_beam: x(6) }; "ok".into() }
      "PARAMS" => { let v: Vec<f32> = rest.split_whitespace().filter_map(|x| x.parse().ok()).collect(); if N::regler(&v) { "ok".into() } else { "refusé".into() } }
      "NEW" => { plans = Default::default(); memory = [[0.0; 2]; 2]; seen_round = [-1; 2]; "ok".into() }
      "STYLE" => { let v: Vec<&str> = rest.split(' ').collect(); let me: usize = v[0].parse().unwrap(); fixed[me] = if v[1] == "auto" { None } else { Some(N::style_par_nom(v[1])) }; "ok".into() }
      "SHOP" => { let (t, st) = rest.split_once(' ').unwrap(); let me: u8 = t.parse().unwrap(); let s = parse_state(st).unwrap();
        let sty = fixed[me as usize].unwrap_or_else(|| { let th: Vec<&Unit> = s.units.iter().filter(|u| u.team != me && !u.dog()).collect(); let fa = th.iter().map(|u| u.armor as f32).sum::<f32>() / th.len().max(1) as f32; N::choisir_style(me != s.attack, ((seed >> 20) % 1000) as f32 / 1000.0, fa) });
        let (b, why) = N::acheter(&s, me, &sty);
        format!("{}#{}", b.iter().map(|(u, k)| format!("{u} {k}")).collect::<Vec<_>>().join(";"), why) }
      "DEPLOY" => { let (t, st) = rest.split_once(' ').unwrap(); let me: u8 = t.parse().unwrap(); let s = parse_state(st).unwrap();
        N::deployer(&s, me, &mut plans[me as usize], seed >> 11, &memory[me as usize]).iter().map(|(u, c, d)| format!("{u} {c} {d}")).collect::<Vec<_>>().join(";") }
      "PLAY" => { let s = parse_state(rest).unwrap(); let me = s.turn;
        if let Ok(f) = std::env::var("DUMP") { use std::io::Write as _; let mut fh = std::fs::OpenOptions::new().create(true).append(true).open(f).unwrap(); writeln!(fh, "{}", rest).unwrap(); }
        if seen_round[me as usize] != s.round {
          // première vue du round : on retient où l'adversaire s'est placé
          seen_round[me as usize] = s.round;
          for u in s.units.iter().filter(|u| u.team != me && u.alive() && !u.dog()) {
            let k = N::site_proche(&s, u.x, u.y);
            let m = &mut memory[me as usize]; m[0] *= 0.9; m[1] *= 0.9; m[k] += 0.2;
          }
        }
        let t0 = std::time::Instant::now();
        let (acts, _v, n, why) = N::jouer(&s, &mut plans[me as usize], seed >> 7, &budget);
        eprintln!("tour : {} positions, valeur {:.1}, {} ms", n, _v, t0.elapsed().as_millis());
        format!("{}#{}", acts.iter().map(act_text).collect::<Vec<_>>().join(";"), why) }
      _ => "?".into(),
    };
    writeln!(out, "{reply}").unwrap(); out.flush().unwrap();
  }
}

/// Explique la décision sur un état : meilleurs tours et riposte attendue.
fn explain(file: &str, line: usize) {
  let text = std::fs::read_to_string(file).unwrap();
  let st = text.lines().nth(line).unwrap();
  let s = parse_state(st).unwrap();
  let mut plan = ai::Plan::default();
  ai::update_plan(&s, &mut plan, 1);
  let p = ai::Params::default();
  let me = s.turn;
  println!("camp {} · cible {} · défense voulue A {:.1} B {:.1} · valeur actuelle {:.1}", me, plan.target, plan.need[0], plan.need[1], ai::evaluate(&s, me, &plan, &p));
  for (i, u) in s.units.iter().enumerate() { if u.alive() { println!("  {i}: {}{}{} ({},{}) pv {} arm {} {} {:?} surv {}", if u.team == 0 { 'J' } else { 'B' }, u.n, if u.c > 0 { "c" } else { "" }, u.x, u.y, u.hp, u.armor, NAMES[u.w as usize], u.inv().iter().map(|&k| NAMES[k as usize]).collect::<Vec<_>>(), u.watch) } }
  let turns = ai::gen_turns(&s, me, &plan, &p, 40);
  for t in turns.iter().take(12) {
    let rep = ai::gen_turns(&t.st, me, &plan, &p, 20);
    let r = rep.first();
    println!("{:7.2} → riposte {:7.2}  {}   | riposte : {}", t.v, r.map_or(t.v, |r| r.v), t.acts.iter().map(act_text).collect::<Vec<_>>().join(" ; "), r.map_or(String::new(), |r| r.acts.iter().map(act_text).collect::<Vec<_>>().join(" ; ")));
  }
  let end = turns.iter().find(|t| t.acts == vec![Act::End]);
  if let Some(e) = end { println!("passer : {:.2}", e.v) }
}

fn main() {
  let mode = std::env::args().nth(1).unwrap_or_default();
  match mode.as_str() { "verif" => verif(std::env::args().nth(2)), "serve" => match std::env::args().nth(2).as_deref() { None | Some("normal") => serve::<normal::Normal>(), Some("difficile") => serve::<difficile::Difficile>(), Some("reference") => serve::<reference::Reference>(), Some(n) => eprintln!("niveau inconnu : {n} (normal ou difficile)") }, "explain" => { let a: Vec<String> = std::env::args().collect(); explain(&a[2], a[3].parse().unwrap()) } _ => eprintln!("usage : cerveau verif | serve [normal|reference|difficile] | explain fichier ligne") }
}
