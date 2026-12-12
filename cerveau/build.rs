// Génère les tableaux de règles (armes, prix, carte) depuis site/regles/regles.js, la source unique des règles.
// Nécessite Node.js (déjà utilisé par les scripts du cerveau).
use std::{env, path::PathBuf, process::Command};

fn main() {
    let ici = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let regles = ici.join("../site/regles/regles.js");
    let script = ici.join("js/regles-rust.cjs");
    println!("cargo:rerun-if-changed={}", regles.display());
    println!("cargo:rerun-if-changed={}", script.display());
    let sortie = PathBuf::from(env::var("OUT_DIR").unwrap()).join("regles_jeu.rs");
    let ok = Command::new("node").arg(&script).arg(&sortie).status();
    match ok {
        Ok(s) if s.success() => {}
        Ok(_) => panic!("Échec de js/regles-rust.cjs : voir le message ci-dessus."),
        Err(e) => panic!("Node.js introuvable ({e}). Il faut Node.js pour lire les règles du jeu (site/regles/regles.js)."),
    }
}
