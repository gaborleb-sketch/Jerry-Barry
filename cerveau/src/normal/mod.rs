// NIVEAU NORMAL — GELÉ. Ne pas modifier ai.rs ni econ.rs : ce niveau sert de référence pour mesurer le niveau difficile.
// Le test `node js/empreinte.cjs verifier` vérifie que ses réponses restent identiques.
// Seule exception : un changement de règles du jeu (site/regles/regles.js, engine.rs) ; régénérer alors l'empreinte dans la même pull request.
pub mod ai;
pub mod econ;
use crate::engine::*;
use crate::niveau::{Niveau, Reflexion};

pub struct Normal;
impl Niveau for Normal {
  type Plan = ai::Plan;
  type Style = econ::Style;
  fn style_par_nom(nom: &str) -> econ::Style { econ::style_by_name(nom) }
  fn choisir_style(defense: bool, r: f32, armure_adverse: f32) -> econ::Style { econ::pick_style(defense, r, armure_adverse) }
  fn acheter(s: &State, me: u8, style: &econ::Style) -> (Vec<(usize, u8)>, String) { econ::shop(s, me, style) }
  fn deployer(s: &State, me: u8, plan: &mut ai::Plan, graine: u64, memoire: &[f32; 2]) -> Vec<(usize, usize, i32)> { econ::deploy(s, me, plan, graine, memoire) }
  fn site_proche(s: &State, x: i32, y: i32) -> usize {
    let maps = [ai::route(s, 1000), ai::route(s, 1001)];
    if ai::rd(&maps[0], x, y) <= ai::rd(&maps[1], x, y) { 0 } else { 1 }
  }
  fn jouer(s: &State, plan: &mut ai::Plan, graine: u64, r: &Reflexion) -> (Vec<Act>, f32, usize, String) {
    ai::update_plan(s, plan, graine);
    let b = ai::Budget { beam: r.beam, cands: r.cands, reply_beam: r.reply_beam, threads: r.threads };
    let (acts, v, n) = ai::decide(s, plan, &ai::Params::default(), &b);
    let why = ai::explain_turn(s, plan, &acts, v);
    (acts, v, n, why)
  }
}
