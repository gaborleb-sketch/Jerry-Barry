// Faux stockage @vercel/blob en mémoire, pour tester les salons en ligne hors de Vercel.
const db = new Map(); let n = 0;
export async function put(path, body, o = {}) {
  const cur = db.get(path);
  if (o.ifMatch && (!cur || cur.etag !== o.ifMatch)) { const e = new Error('Precondition failed'); e.name = 'BlobPreconditionFailedError'; throw e; }
  db.set(path, { body, etag: 'e' + ++n });
  return { pathname: path };
}
export async function get(path) {
  const cur = db.get(path); if (!cur) return null;
  return { statusCode: 200, stream: new Response(cur.body).body, blob: { etag: cur.etag } };
}
export async function del(path) { db.delete(path); }
export const _db = db;
