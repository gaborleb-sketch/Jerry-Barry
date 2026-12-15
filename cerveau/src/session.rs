// Session : la mémoire d'un cerveau pendant un match et la lecture des demandes (une ligne → une réponse).
// Utilisée par le programme du PC (`cerveau serve`, main.rs) et par le site (WebAssembly, lib.rs).
use crate::engine::*;
use crate::niveau::{Niveau, Reflexion};
use std::sync::atomic::Ordering::Relaxed;

pub struct Session<N: Niveau> {
  plans: [N::Plan; 2],
  budget: Reflexion,
  memory: [[f32; 2]; 2], // par camp : où l'adversaire s'est montré (A, B)
  seen_round: [i32; 2],
  fixed: [Option<N::Style>; 2], // style imposé (banc d'essai) ; sinon tirage selon les mesures
  seed: u64,
  shared: Option<State>, // état du dernier PART, gardé pour FIN
}

impl<N: Niveau> Session<N> {
  pub fn new(threads: usize) -> Self {
    Session {
      plans: Default::default(),
      budget: Reflexion { beam: 40, cands: 24, reply_beam: 20, threads, deep: 0, deep_replies: 0, deep_beam: 0 },
      memory: [[0.0; 2]; 2],
      seen_round: [-1; 2],
      fixed: [None, None],
      seed: 0x9E3779B97F4A7C15,
      shared: None,
    }
  }

  /// Première vue du round : on retient où l'adversaire s'est placé.
  fn observe(&mut self, s: &State) {
    let me = s.turn;
    if self.seen_round[me as usize] != s.round {
      self.seen_round[me as usize] = s.round;
      for u in s.units.iter().filter(|u| u.team != me && u.alive() && !u.dog()) {
        let k = N::site_proche(s, u.x, u.y);
        let m = &mut self.memory[me as usize]; m[0] *= 0.9; m[1] *= 0.9; m[k] += 0.2;
      }
    }
  }

  /// Répond à une demande.
  /// Recherche partagée (site : plusieurs copies identiques du cerveau, une par cœur) :
  /// `PART k n état` joue comme PLAY mais n'évalue que les candidats de rang k, k+n, k+2n… et rend « rang valeur;… » ;
  /// puis `FIN rang valeur;…` (toutes les parts réunies, envoyé à une seule copie) choisit le tour, exactement comme PLAY.
  pub fn command(&mut self, line: &str) -> String {
    let (cmd, rest) = line.split_once(' ').unwrap_or((line, ""));
    if cmd == "FIN" { return self.finish(rest) } // FIN ne fait pas avancer la graine : toutes les copies restent identiques
    self.seed = self.seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
    match cmd {
      "SET" => { let v: Vec<i32> = rest.split(' ').map(|x| x.parse().unwrap()).collect(); MOLOTOV_MODE.store(v[0] as u8, Relaxed); ROCKET_PRICE.store(v[1], Relaxed); "ok".to_string() }
      "SEED" => { self.seed = rest.trim().parse().unwrap_or(1); "ok".into() }
      "BUDGET" => { let v: Vec<usize> = rest.split(' ').map(|x| x.parse().unwrap()).collect(); let x = |i: usize| v.get(i).copied().unwrap_or(0); self.budget = Reflexion { beam: v[0], cands: v[1], reply_beam: v[2], threads: v[3], deep: x(4), deep_replies: x(5), deep_beam: x(6) }; "ok".into() }
      "PARAMS" => { let v: Vec<f32> = rest.split_whitespace().filter_map(|x| x.parse().ok()).collect(); if N::regler(&v) { "ok".into() } else { "refusé".into() } }
      "NEW" => { self.plans = Default::default(); self.memory = [[0.0; 2]; 2]; self.seen_round = [-1; 2]; "ok".into() }
      "STYLE" => { let v: Vec<&str> = rest.split(' ').collect(); let me: usize = v[0].parse().unwrap(); self.fixed[me] = if v[1] == "auto" { None } else { Some(N::style_par_nom(v[1])) }; "ok".into() }
      "SHOP" => { let (t, st) = rest.split_once(' ').unwrap(); let me: u8 = t.parse().unwrap(); let s = parse_state(st).unwrap();
        let seed = self.seed;
        let sty = self.fixed[me as usize].unwrap_or_else(|| { let th: Vec<&Unit> = s.units.iter().filter(|u| u.team != me && !u.dog()).collect(); let fa = th.iter().map(|u| u.armor as f32).sum::<f32>() / th.len().max(1) as f32; N::choisir_style(me != s.attack, ((seed >> 20) % 1000) as f32 / 1000.0, fa) });
        let (b, why) = N::acheter(&s, me, &sty);
        format!("{}#{}", b.iter().map(|(u, k)| format!("{u} {k}")).collect::<Vec<_>>().join(";"), why) }
      "DEPLOY" => { let (t, st) = rest.split_once(' ').unwrap(); let me: u8 = t.parse().unwrap(); let s = parse_state(st).unwrap();
        N::deployer(&s, me, &mut self.plans[me as usize], self.seed >> 11, &self.memory[me as usize]).iter().map(|(u, c, d)| format!("{u} {c} {d}")).collect::<Vec<_>>().join(";") }
      "PLAY" => { let s = parse_state(rest).unwrap(); let me = s.turn;
        #[cfg(not(target_arch = "wasm32"))]
        if let Ok(f) = std::env::var("DUMP") { use std::io::Write as _; let mut fh = std::fs::OpenOptions::new().create(true).append(true).open(f).unwrap(); writeln!(fh, "{}", rest).unwrap(); }
        self.observe(&s);
        #[cfg(not(target_arch = "wasm32"))]
        let t0 = std::time::Instant::now();
        let (acts, _v, _n, why) = N::jouer(&s, &mut self.plans[me as usize], self.seed >> 7, &self.budget);
        #[cfg(not(target_arch = "wasm32"))]
        eprintln!("tour : {} positions, valeur {:.1}, {} ms", _n, _v, t0.elapsed().as_millis());
        format!("{}#{}", acts.iter().map(act_text).collect::<Vec<_>>().join(";"), why) }
      // analyse (hors jeu) : meilleur tour avec objet contre meilleur tour, niveau difficile
      "DIAG" => { let s = parse_state(rest).unwrap(); let mut plan = crate::difficile::ai::Plan::default();
        crate::difficile::ai::update_plan(&s, &mut plan, 1); crate::difficile::ai::diag_objets(&s, &plan, &crate::difficile::ai::params()) }
      "PART" => { let mut it = rest.splitn(3, ' ');
        let (k, n): (usize, usize) = (it.next().unwrap().parse().unwrap(), it.next().unwrap().parse().unwrap());
        let s = parse_state(it.next().unwrap()).unwrap(); let me = s.turn;
        self.observe(&s);
        match N::jouer_part(&s, &mut self.plans[me as usize], self.seed >> 7, &self.budget, k, n) {
          Some(vals) => { self.shared = Some(s); vals.iter().map(|(i, v)| format!("{i} {v}")).collect::<Vec<_>>().join(";") }
          None => "?".into(),
        } }
      _ => "?".into(),
    }
  }

  fn finish(&mut self, rest: &str) -> String {
    let Some(s) = self.shared.take() else { return "?".into() };
    let vals: Vec<(usize, f32)> = rest.split(';').filter(|x| !x.is_empty()).map(|x| { let (i, v) = x.split_once(' ').unwrap(); (i.parse().unwrap(), v.parse().unwrap()) }).collect();
    match N::jouer_fin(&s, &self.plans[s.turn as usize], &vals) {
      Some((acts, _v, _n, why)) => format!("{}#{}", acts.iter().map(act_text).collect::<Vec<_>>().join(";"), why),
      None => "?".into(),
    }
  }
}
