// MOTEUR : rendu, lumière, caméra. Rien ici ne connaît les règles du jeu.
import { T } from './style.js';

export function creerRendu(options = {}) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', ...options });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NoToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  return r;
}
// Un soleil chaud en haut à gauche, un ciel bleu qui remplit les ombres. `rayon` : moitié de la zone éclairée.
export function eclairer(scene, rayon = 10, finesse = 2048) {
  const ciel = new T.HemisphereLight('#eef3ff', '#ffc9a0', 2.15), soleil = new T.DirectionalLight('#fff0d2', 2.1);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(finesse, finesse);
  soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.02;
  soleil.shadow.radius = 2.5;
  soleil.viser = (x, z, r = rayon) => {
    soleil.position.set(x - r * 0.75, r * 2.1, z + r * 0.55); soleil.target.position.set(x, 0, z);
    Object.assign(soleil.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 5 });
    soleil.shadow.camera.updateProjectionMatrix(); soleil.target.updateMatrixWorld();
  };
  soleil.finesse = n => { if (soleil.shadow.mapSize.x === n) return; soleil.shadow.mapSize.set(n, n); soleil.shadow.map?.dispose(); soleil.shadow.map = null; };
  soleil.viser(0, 0);
  scene.add(ciel, soleil, soleil.target);
  return soleil;
}
