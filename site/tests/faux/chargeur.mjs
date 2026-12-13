// Redirige « @vercel/blob » vers le faux stockage (node --import ./tests/faux/chargeur.mjs).
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === '@vercel/blob') return { url: ${JSON.stringify(new URL('./blob.mjs', import.meta.url).href)}, shortCircuit: true };
  return next(spec, ctx);
}`));
