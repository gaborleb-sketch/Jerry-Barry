// Ce qu'un niveau de cerveau sait faire : acheter, se placer, jouer un tour.
// Le serveur (main.rs) parle à un niveau sans savoir lequel : `cerveau serve normal` ou `cerveau serve difficile`.
use crate::engine::*;

/// Réflexion accordée par tour, réglée par la commande BUDGET :
/// `BUDGET largeur candidats riposte cœurs [approfondis ripostes_suivies suite]`.
/// Les 3 derniers nombres (niveau difficile seulement) : combien de meilleurs tours sont examinés un tour plus loin,
/// combien de ripostes adverses on suit pour chacun, et la largeur de notre tour suivant. 0 = pas d'approfondissement.
#[derive(Clone, Copy)]
pub struct Reflexion { pub beam: usize, pub cands: usize, pub reply_beam: usize, pub threads: usize, pub deep: usize, pub deep_replies: usize, pub deep_beam: usize }

pub trait Niveau {
  type Plan: Default;
  type Style: Copy;
  fn style_par_nom(nom: &str) -> Self::Style;
  /// Style tiré au hasard (r entre 0 et 1) selon le rôle et l'armure moyenne adverse connue.
  fn choisir_style(defense: bool, r: f32, armure_adverse: f32) -> Self::Style;
  fn acheter(s: &State, me: u8, style: &Self::Style) -> (Vec<(usize, u8)>, String);
  fn deployer(s: &State, me: u8, plan: &mut Self::Plan, graine: u64, memoire: &[f32; 2]) -> Vec<(usize, usize, i32)>;
  /// Site (0 = A, 1 = B) le plus proche de la case : sert à retenir où l'adversaire s'est montré.
  fn site_proche(s: &State, x: i32, y: i32) -> usize;
  /// Joue un tour : actions, valeur estimée, positions examinées, explication.
  fn jouer(s: &State, plan: &mut Self::Plan, graine: u64, r: &Reflexion) -> (Vec<Act>, f32, usize, String);
  /// Commande PARAMS : nouveaux poids d'évaluation (réglage automatique). Ignoré par le niveau normal (gelé).
  fn regler(_poids: &[f32]) -> bool { false }
  /// Recherche partagée (site, une copie du cerveau par cœur) : met à jour le plan comme `jouer`, puis évalue seulement
  /// les candidats de rang k, k+n, k+2n… → (rang, valeur). None : niveau qui ne sait pas partager (le normal gelé).
  fn jouer_part(_s: &State, _plan: &mut Self::Plan, _graine: u64, _r: &Reflexion, _k: usize, _n: usize) -> Option<Vec<(usize, f32)>> { None }
  /// Fin de la recherche partagée : avec les valeurs de toutes les parts, choisit le même tour que `jouer`.
  fn jouer_fin(_s: &State, _plan: &Self::Plan, _valeurs: &[(usize, f32)]) -> Option<(Vec<Act>, f32, usize, String)> { None }
}
