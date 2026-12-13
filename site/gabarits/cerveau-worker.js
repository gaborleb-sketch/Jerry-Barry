const codec = { exports: {} };
(function (module) {
/*@@CODEC@@*/
})(codec);

const adapter = { exports: {} };
(function (module) {
/*@@ADAPTATEUR@@*/
})(adapter);

const encoder = new TextEncoder();
const decoder = new TextDecoder();
let handlers;

async function initialize(goods, seed) {
  const response = await fetch(new URL('./cerveau.wasm', self.location.href));
  if (!response.ok) throw new Error('Module Rust indisponible (' + response.status + ')');
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
  const wasm = instance.exports;
  function command(line) {
    const input = encoder.encode(line);
    const ptr = wasm.reserve_input(input.length);
    new Uint8Array(wasm.memory.buffer, ptr, input.length).set(input);
    const start = wasm.run();
    return decoder.decode(new Uint8Array(wasm.memory.buffer, start, wasm.output_len()));
  }
  command('BUDGET 60 32 30 1');
  command('SEED ' + seed);
  handlers = adapter.exports(command, codec.exports({ goods }), goods);
}

self.onmessage = async ({ data: { id, op, body } }) => {
  try {
    let result;
    if (op === 'init') await initialize(body.goods, body.seed);
    else result = await handlers[op](body);
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
