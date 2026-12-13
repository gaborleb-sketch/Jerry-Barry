// Partage la réflexion entre plusieurs copies identiques du cerveau (site : une copie par cœur dans des workers).
// copies : fonctions async (ligne) → réponse. Toutes les demandes sont envoyées à toutes les copies pour qu'elles restent
// identiques ; un tour (PLAY) est découpé : chaque copie évalue une part des candidats (PART k n), puis la première
// choisit le tour avec toutes les valeurs (FIN). Le tour choisi est exactement celui de `cerveau serve` (voir session.rs).
module.exports = function partage(copies) {
  let file = Promise.resolve();
  async function demander(ligne) {
    if (!ligne.startsWith('PLAY ')) return (await Promise.all(copies.map(c => c(ligne))))[0];
    const etat = ligne.slice(5), n = copies.length;
    const parts = await Promise.all(copies.map((c, k) => c(`PART ${k} ${n} ${etat}`)));
    if (parts.includes('?')) throw new Error('ce niveau ne sait pas partager sa réflexion');
    return copies[0]('FIN ' + parts.filter(Boolean).join(';'));
  }
  return ligne => (file = file.then(() => demander(ligne)));
};
