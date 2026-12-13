// Le cerveau pour le site : compilé en WebAssembly (node site/construire-cerveau.cjs), il tourne dans le navigateur.
// Le site lance une copie par cœur (site/gabarits/cerveau-worker.js) et partage chaque tour entre elles (js/partage.cjs).
// Première demande : `NIVEAU normal` ou `NIVEAU difficile` ; ensuite les mêmes demandes que `cerveau serve`.
#![cfg(target_arch = "wasm32")]
mod engine;
mod niveau;
mod reference;
mod difficile;
mod session;

use std::cell::RefCell;

enum Cerveau { Normal(session::Session<reference::Reference>), Difficile(session::Session<difficile::Difficile>) }

thread_local! {
  static CERVEAU: RefCell<Option<Cerveau>> = const { RefCell::new(None) };
  static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
  static OUTPUT: RefCell<String> = const { RefCell::new(String::new()) };
}

fn command(line: &str) -> String {
  CERVEAU.with_borrow_mut(|c| {
    if let Some(n) = line.strip_prefix("NIVEAU ") {
      // le normal du site est la copie rapide exacte du normal gelé (mêmes réponses)
      *c = match n.trim() { "normal" => Some(Cerveau::Normal(session::Session::new(1))), "difficile" => Some(Cerveau::Difficile(session::Session::new(1))), _ => None };
      return if c.is_some() { "ok".into() } else { "?".into() }
    }
    match c { Some(Cerveau::Normal(s)) => s.command(line), Some(Cerveau::Difficile(s)) => s.command(line), None => "?".into() }
  })
}

// Le worker écrit la demande dans ce tampon, appelle run, puis copie la réponse avant tout autre appel.
#[no_mangle]
pub extern "C" fn reserve_input(len: usize) -> *mut u8 { INPUT.with_borrow_mut(|i| { i.resize(len, 0); i.as_mut_ptr() }) }

#[no_mangle]
pub extern "C" fn run() -> *const u8 {
  let reply = INPUT.with_borrow(|i| command(std::str::from_utf8(i).unwrap_or("")));
  OUTPUT.with_borrow_mut(|o| { *o = reply; o.as_ptr() })
}

#[no_mangle]
pub extern "C" fn output_len() -> usize { OUTPUT.with_borrow(String::len) }
