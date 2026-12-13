use crate::{ai, econ, engine::*};
use std::sync::atomic::Ordering::Relaxed;

pub struct Session {
    plans: [ai::Plan; 2],
    params: ai::Params,
    budget: ai::Budget,
    memory: [[f32; 2]; 2],
    seen_round: [i32; 2],
    fixed: [Option<econ::Style>; 2],
    seed: u64,
}

impl Session {
  pub fn new(threads: usize) -> Self {
    Self {
      plans: Default::default(),
      params: Default::default(),
      budget: ai::Budget { beam: 40, cands: 24, reply_beam: 20, threads },
      memory: [[0.0; 2]; 2],
      seen_round: [-1; 2],
      fixed: [None; 2],
      seed: 0x9E3779B97F4A7C15,
    }
  }

  pub fn command(&mut self, line: &str) -> String {
    let (cmd, rest) = line.split_once(' ').unwrap_or((line, ""));
    self.seed = self.seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
    match cmd {
      "SET" => { let v: Vec<i32> = rest.split(' ').map(|x| x.parse().unwrap()).collect(); MOLOTOV_MODE.store(v[0] as u8, Relaxed); ROCKET_PRICE.store(v[1], Relaxed); "ok".to_string() }
      "SEED" => { self.seed = rest.trim().parse().unwrap_or(1); "ok".into() }
      "BUDGET" => { let v: Vec<usize> = rest.split(' ').map(|x| x.parse().unwrap()).collect(); self.budget = ai::Budget { beam: v[0], cands: v[1], reply_beam: v[2], threads: v[3].max(1) }; "ok".into() }
      "NEW" => { self.plans = Default::default(); self.memory = [[0.0; 2]; 2]; self.seen_round = [-1; 2]; "ok".into() }
      "STYLE" => { let v: Vec<&str> = rest.split(' ').collect(); let me: usize = v[0].parse().unwrap(); self.fixed[me] = if v[1] == "auto" { None } else { Some(econ::style_by_name(v[1])) }; "ok".into() }
      "SHOP" => { let (t, st) = rest.split_once(' ').unwrap(); let me: u8 = t.parse().unwrap(); let s = parse_state(st).unwrap();
        let sty = self.fixed[me as usize].unwrap_or_else(|| { let th: Vec<&Unit> = s.units.iter().filter(|u| u.team != me && !u.dog()).collect(); let fa = th.iter().map(|u| u.armor as f32).sum::<f32>() / th.len().max(1) as f32; econ::pick_style(me != s.attack, ((self.seed >> 20) % 1000) as f32 / 1000.0, fa) });
        let (b, why) = econ::shop(&s, me, &sty);
        format!("{}#{}", b.iter().map(|(u, k)| format!("{u} {k}")).collect::<Vec<_>>().join(";"), why) }
      "DEPLOY" => { let (t, st) = rest.split_once(' ').unwrap(); let me: u8 = t.parse().unwrap(); let s = parse_state(st).unwrap();
        econ::deploy(&s, me, &mut self.plans[me as usize], self.seed >> 11, &self.memory[me as usize]).iter().map(|(u, c, d)| format!("{u} {c} {d}")).collect::<Vec<_>>().join(";") }
      "PLAY" => { let s = parse_state(rest).unwrap(); let me = s.turn;
        #[cfg(not(target_arch = "wasm32"))]
        if let Ok(f) = std::env::var("DUMP") { use std::io::Write as _; let mut fh = std::fs::OpenOptions::new().create(true).append(true).open(f).unwrap(); writeln!(fh, "{}", rest).unwrap(); }
        if self.seen_round[me as usize] != s.round {
          // première vue du round : on retient où l'adversaire s'est placé
          self.seen_round[me as usize] = s.round;
          let maps = [ai::route(&s, 1000), ai::route(&s, 1001)];
          for u in s.units.iter().filter(|u| u.team != me && u.alive() && !u.dog()) {
            let k = if ai::rd(&maps[0], u.x, u.y) <= ai::rd(&maps[1], u.x, u.y) { 0 } else { 1 };
            let m = &mut self.memory[me as usize]; m[0] *= 0.9; m[1] *= 0.9; m[k] += 0.2;
          }
        }
        let plan = &mut self.plans[me as usize];
        ai::update_plan(&s, plan, self.seed >> 7);
        #[cfg(not(target_arch = "wasm32"))]
        let t0 = std::time::Instant::now();
        let (acts, v, _n) = ai::decide(&s, plan, &self.params, &self.budget);
        #[cfg(not(target_arch = "wasm32"))]
        eprintln!("tour : {} positions, valeur {:.1}, {} ms", _n, v, t0.elapsed().as_millis());
        let why = ai::explain_turn(&s, plan, &acts, v);
        format!("{}#{}", acts.iter().map(act_text).collect::<Vec<_>>().join(";"), why) }
      _ => "?".into(),
    }
  }
}
