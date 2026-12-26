// NIVEAU DIFFICILE — le cerveau le plus fort possible. Libre de changer ; mesurer chaque changement dans l'arène (js/arene.cjs).
pub mod ai;
pub mod econ;
use crate::engine::*;
use crate::niveau::{Niveau, Reflexion};

pub struct Difficile;
const ABANDON: &str = "Plus aucune chance de gagner cette manche, même au mieux : je me rends pour garder mes unités.";
impl Niveau for Difficile {
  type Plan = ai::Plan;
  type Style = econ::Style;
  fn style_par_nom(nom: &str) -> econ::Style { econ::style_by_name(nom) }
  fn choisir_style(defense: bool, r: f32, armure_adverse: f32) -> econ::Style { econ::pick_style(defense, r, armure_adverse) }
  fn acheter(s: &State, me: u8, style: &econ::Style) -> (Vec<(usize, u8)>, String) { econ::shop(s, me, style) }
  fn deployer(s: &State, me: u8, plan: &mut ai::Plan, graine: u64, memoire: &[f32; 2]) -> Vec<(usize, usize, i32)> { econ::deploy(s, me, plan, graine, memoire) }
  fn site_proche(s: &State, x: i32, y: i32) -> usize {
    let maps = [ai::route(s, 1000, s.attack), ai::route(s, 1001, s.attack)];
    if ai::rd(&maps[0], x, y) <= ai::rd(&maps[1], x, y) { 0 } else { 1 }
  }
  fn jouer(s: &State, plan: &mut ai::Plan, graine: u64, r: &Reflexion) -> (Vec<Act>, f32, usize, String) {
    ai::update_plan(s, plan, graine);
    if ai::sans_espoir(s) { return (vec![Act::Surrender], 0.0, 0, ABANDON.into()) }
    let b = ai::Budget { beam: r.beam, cands: r.cands, reply_beam: r.reply_beam, threads: r.threads, deep: r.deep, deep_replies: r.deep_replies, deep_beam: r.deep_beam };
    let (acts, v, n) = ai::decide(s, plan, &ai::params(), &b);
    let why = ai::explain_turn(s, plan, &acts, v);
    (acts, v, n, why)
  }
  fn regler(poids: &[f32]) -> bool { ai::set_params(poids) }
  fn jouer_part(s: &State, plan: &mut ai::Plan, graine: u64, r: &Reflexion, k: usize, n: usize) -> Option<Vec<(usize, f32)>> {
    ai::update_plan(s, plan, graine);
    if ai::sans_espoir(s) { return Some(vec![]) } // FIN verra la même chose et se rendra
    Some(ai::decide_part(s, plan, &ai::params(), r.beam, r.cands, r.reply_beam, k, n))
  }
  fn jouer_fin(s: &State, plan: &ai::Plan, valeurs: &[(usize, f32)]) -> Option<(Vec<Act>, f32, usize, String)> {
    if ai::sans_espoir(s) { return Some((vec![Act::Surrender], 0.0, 0, ABANDON.into())) }
    let (acts, v, n) = ai::decide_fin(valeurs);
    let why = ai::explain_turn(s, plan, &acts, v);
    Some((acts, v, n, why))
  }
}
