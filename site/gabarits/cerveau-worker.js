// Une copie du Cerveau Rust (WebAssembly) : reçoit une demande texte, rend la réponse. La page en lance une par cœur.
let commande;
async function initialiser(niveau) {
  const reponse = await fetch(new URL('./cerveau.wasm', self.location.href));
  if (!reponse.ok) throw new Error('module du Cerveau indisponible (' + reponse.status + ')');
  const { instance } = await WebAssembly.instantiate(await reponse.arrayBuffer());
  const wasm = instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  commande = ligne => {
    const octets = enc.encode(ligne);
    const p = wasm.reserve_input(octets.length);
    new Uint8Array(wasm.memory.buffer, p, octets.length).set(octets);
    const debut = wasm.run();
    return dec.decode(new Uint8Array(wasm.memory.buffer, debut, wasm.output_len()));
  };
  if (commande('NIVEAU ' + niveau) !== 'ok') throw new Error('niveau inconnu : ' + niveau);
}
self.onmessage = async ({ data: { id, op, body } }) => {
  try {
    const result = op === 'init' ? await initialiser(body.niveau) : commande(body);
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error.message || String(error) });
  }
};
