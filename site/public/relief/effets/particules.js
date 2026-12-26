// PARTICULES : des centaines de petites formes en très peu de dessins. Une réserve = une forme partagée = un seul dessin.
//   Volutes : boules bosselées, feu ou fumée, qui se déchirent en disparaissant.     Eclats : planches, douilles, tessons, qui rebondissent.
//   Images  : étoiles, traits, anneaux (face à la caméra, à plat au sol ou le long d'un trajet).
//   Flammes : langues de feu molles.     Nappe : fumée qui dure sur les cases, translucide.
import { T, boite, borne, mele, doux, elan } from '../style.js';
import { atlas, GRILLE, IMAGE } from './atlas.js';
export { IMAGE };

const SOLEIL = 'const vec3 S=vec3(-.326,.914,.239);';
export const h = (n = 1) => Math.random() * n, hh = (n = 1) => (Math.random() - 0.5) * 2 * n;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// ---------- couleurs : une seule lecture par couleur, en valeurs linéaires ----------
const memo = new Map(), _c = new T.Color();
export const lin = c => { let v = memo.get(c); if (!v) memo.set(c, v = _c.set(c).toArray()); return v; };
// dégradé dans le temps : [[instant, clair, sombre, lueur]…] ; lueur 1 = feu, 0 = matière éclairée
export const gamme = l => l.map(([u, a, b, k = 0]) => [u, lin(a), lin(b), k]);
function lire(g, u, out) {
  let i = 1; while (i < g.length - 1 && u > g[i][0]) i++;
  if (g.length === 1) i = 0;
  const a = g[Math.max(0, i - 1)], b = g[i], t = b === a ? 0 : borne((u - a[0]) / (b[0] - a[0] || 1));
  for (let k = 0; k < 3; k++) { out[k] = mele(a[1][k], b[1][k], t); out[3 + k] = mele(a[2][k], b[2][k], t); }
  out[6] = mele(a[3], b[3], t);
}

// ---------- réserve commune ----------
class Reserve {
  constructor(parent, geometrie, matiere, max, champs, { ordre = 0, ombre = false } = {}) {
    this.m = new T.InstancedMesh(geometrie, matiere, max);
    this.m.frustumCulled = false; this.m.count = 0; this.m.visible = false; this.m.renderOrder = ordre; this.m.castShadow = ombre;
    this.max = max; this.l = []; this.a = {}; this.mat = this.m.instanceMatrix.array; this.m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (const [n, k] of Object.entries(champs)) { const a = new T.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(T.DynamicDrawUsage); geometrie.setAttribute(n, a); this.a[n] = a.array; }
    this.attributs = [this.m.instanceMatrix, ...Object.keys(champs).map(n => geometrie.attributes[n])];
    parent.add(this.m);
  }
  jeter(o) { if (this.l.length < this.max) this.l.push({ a: 0, t: 0.6, retard: 0, g: 0, frein: 0, ...o, p: o.p.clone(), v: o.v ? o.v.clone() : V() }); return this.l.at(-1); }
  // avance tout le monde ; rend vrai si la particule doit être dessinée
  bouger(o, dt) {
    if (o.retard > 0) { if ((o.retard -= dt) > 0) return false; dt = -o.retard; }
    o.a += dt;
    if (o.g) o.v.y -= o.g * dt;
    if (o.frein) o.v.multiplyScalar(Math.exp(-o.frein * dt));
    o.p.addScaledVector(o.v, dt);
    return true;
  }
  finir(n) { this.m.count = n; this.m.visible = n > 0; if (n) for (const a of this.attributs) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
  vider() { this.l = []; this.finir(0); }
  detruire() { this.m.geometry.dispose(); this.m.material.dispose(); this.m.removeFromParent(); this.m.dispose(); }
}

// ---------- volutes ----------
const BOSSES = f => `
  vec3 bosse(vec3 p,vec3 n,float g,float amp,out float f){vec3 q=p*${f}+g*vec3(1.,1.7,2.3),s=sin(q),c=cos(q);f=(abs(s.x)+abs(s.y)+abs(s.z))/3.;vec3 d=sign(s)*c*(${f}/3.);return normalize(n-amp*(d-n*dot(d,n)));}`;
const boule = n => new T.IcosahedronGeometry(1, n);
const matVolutes = () => new T.ShaderMaterial({
  vertexShader: `attribute vec3 c0,c1;attribute vec4 par;varying vec3 vN,vP,vO,vA,vB;varying vec4 vF;${BOSSES('2.9')}
  void main(){float f;vec3 n=normalize(position),m=bosse(position,n,par.z,par.w,f);vec3 q=position*(1.+par.w*(f-.62));vO=position+par.z;vA=c0;vB=c1;vF=par;vN=normalize(mat3(instanceMatrix)*m);vec4 w=modelMatrix*instanceMatrix*vec4(q,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vN,vP,vO,vA,vB;varying vec4 vF;${SOLEIL}
  void main(){vec3 q=vO*2.6;float b=.5+dot(sin(q),cos(q.yzx*1.13))/3.;if(vF.y>0.&&b<vF.y*1.08-.04)discard;
  vec3 N=normalize(vN),W=normalize(cameraPosition-vP);float l=dot(N,S),f=max(dot(N,W),0.);
  vec3 mat=mix(vB,vA,smoothstep(-.25,.42,l))+vA*.22*smoothstep(.72,.95,l);mat+=pow(1.-f,3.)*.22*(.6+.4*N.y);
  vec3 feu=mix(vB,mix(vB,vA,.55),smoothstep(.3,.42,f));feu=mix(feu,vA,smoothstep(.55,.68,f));feu=mix(feu,vec3(1.),smoothstep(.86,.94,f)*.55);
  float trou=smoothstep(vF.y*1.08+.1,vF.y*1.08-.04,b)*step(.001,vF.y);
  vec3 c=mix(mat,feu,vF.x);c=mix(c,mix(vA,vec3(1.),.35),trou*(1.-vF.x*.4)*.6);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
const _o = new Float32Array(7);
// o : { p, v, g, frein, t, retard, r (taille), gonfle (taille finale / r, 1.25), nait (part de la vie pour grossir, 0.18), use (instant où elle se déchire, 0.45), teintes (gamme), bosse, tourne, pli [x,y,z], monte }
export class Volutes extends Reserve {
  constructor(parent, max = 170) { super(parent, boule(3), matVolutes(), max, { c0: 3, c1: 3, par: 4 }); }
  maj(dt) {
    const { mat, a } = this;
    let n = 0;
    this.l = this.l.filter(o => {
      if (!this.bouger(o, dt)) return true;
      if (o.a >= o.t) return false;
      const u = o.a / o.t, k = u < (o.nait ??= 0.18) ? elan(borne(u / o.nait)) : 1, use = borne((u - (o.use ??= 0.45)) / (1 - o.use));
      const r = Math.max(0.001, o.r * k * mele(1, o.gonfle ?? 1.25, u) * (1 - (o.fond ?? 0.25) * use * use)), y = (o.tour ??= h(6)) + (o.tourne ?? 0.6) * o.a, c = Math.cos(y) * r, s = Math.sin(y) * r, [px, py, pz] = o.pli || UN, i = n * 16;
      mat[i] = c * px; mat[i + 1] = 0; mat[i + 2] = -s * px; mat[i + 3] = 0; mat[i + 4] = 0; mat[i + 5] = r * py; mat[i + 6] = 0; mat[i + 7] = 0; mat[i + 8] = s * pz; mat[i + 9] = 0; mat[i + 10] = c * pz; mat[i + 11] = 0;
      mat[i + 12] = o.p.x; mat[i + 13] = o.p.y; mat[i + 14] = o.p.z; mat[i + 15] = 1;
      lire(o.teintes, u, _o);
      for (let q = 0; q < 3; q++) { a.c0[n * 3 + q] = _o[q]; a.c1[n * 3 + q] = _o[3 + q]; }
      a.par.set([_o[6], use, (o.graine ??= h(20)), o.bosse ?? 0.5], n * 4);
      n++;
      return true;
    });
    this.finir(n);
  }
}
const UN = [1, 1, 1];

// ---------- éclats ----------
// forme : 0 planche, 1 boule, 2 rouleau (long en x), 3 tesson pointu
const matEclats = () => new T.ShaderMaterial({
  vertexShader: `attribute vec3 c0;attribute vec4 par;varying vec3 vN,vP,vA;varying vec2 vF;
  void main(){vec3 p=position,n=normal;
  if(par.x>2.5){float k=mix(1.,.12,p.y+.5);p.x*=k;p.z*=k;n=normalize(n+vec3(0.,.5,0.));}
  else if(par.x>1.5){float m=max(abs(p.y),abs(p.z));vec2 d=length(p.yz)>1e-4?normalize(p.yz):vec2(0.);p.yz=d*m;n=normalize(mix(vec3(0.,d),n,step(.46,abs(p.x))));}
  else if(par.x>.5){n=normalize(p);p=n*.5;}
  mat3 m=mat3(instanceMatrix);vec3 e=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));vN=normalize(m*(n/e));vA=c0;vF=par.yz;vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vN,vP,vA;varying vec2 vF;${SOLEIL}
  void main(){vec3 N=normalize(vN),W=normalize(cameraPosition-vP),H=normalize(S+W);float l=dot(N,S),f=max(dot(N,W),0.);
  vec3 c=vA*mix(vec3(.5,.46,.6),vec3(1.12),smoothstep(-.15,.4,l));c+=vF.x*.8*smoothstep(.86,.95,dot(N,H));c+=pow(1.-f,3.)*.18*(vA+.4);c=mix(c,vA*1.25,vF.y);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
const _q = new T.Quaternion(), _x = V(), _y = V(), _z = V(), _m = new T.Matrix4(), _s = V();
// o : { p, v, g, frein, t, retard, e: [l, h, p] tailles, couleur, forme, brille, lueur, vrille, sol (hauteur), rebond, fuite (couleur de fumée laissée derrière) }
export class Eclats extends Reserve {
  constructor(parent, max = 130) { super(parent, boite(1, 1, 1, 0.14, 1), matEclats(), max, { c0: 3, par: 4 }, { ombre: true }); }
  jeter(o) { const e = super.jeter({ g: 11, ...o }); e.axe = V(hh(), hh(), hh()).normalize(); e.w = o.vrille ?? 9 + h(9); e.q = new T.Quaternion().setFromAxisAngle(_x.set(hh(), hh(), hh()).normalize(), o.droit ? 0 : h(6)); e.sol ??= 0; return e; }
  maj(dt) {
    const { mat, a } = this;
    let n = 0;
    this.l = this.l.filter(o => {
      if (!this.bouger(o, dt)) return true;
      if (o.a >= o.t) return false;
      const e = o.e || [0.1, 0.1, 0.1], bas = o.sol + Math.min(...e) * 0.5;
      if (o.p.y < bas && o.v.y < 0) { const r = o.rebond ?? 0.42; o.p.y = bas; o.v.y = o.v.y < -1.2 ? -o.v.y * r : 0; o.v.x *= 0.62; o.v.z *= 0.62; o.w *= 0.55; if (!o.v.y) { o.w *= 0.4; o.pose = true; } }
      if (o.w > 0.05) { _q.setFromAxisAngle(o.axe, o.w * dt); o.q.premultiply(_q); }
      if (o.fuite && (o.f = (o.f || 0) - dt) < 0) { o.f = 0.035; o.fuite(o.p); }
      const u = o.a / o.t, k = Math.max(0.001, u > 0.78 ? 1 - doux((u - 0.78) / 0.22) : borne(u * 14, 0.2, 1));
      _m.compose(o.p, o.q, _s.set(e[0] * k, e[1] * k, e[2] * k)).toArray(mat, n * 16);
      a.c0.set(lin(o.couleur || '#c98445'), n * 3);
      a.par.set([o.forme || 0, o.brille || 0, o.lueur || 0, 0], n * 4);
      n++;
      return true;
    });
    this.finir(n);
  }
}

// ---------- images ----------
// types au-delà de l'atlas : tracés par le calcul, nets à toutes les tailles
export const ANNEAU = 100, CASE_FEU = 101, CASE_FUMEE = 102, PASTILLE = 103, FIL = 104;
const matImages = () => new T.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { t: { value: 0 }, planche: { value: atlas() } },
  vertexShader: `attribute vec3 c0,c1;attribute vec4 par;varying vec3 vA,vB;varying vec4 vF;varying vec2 vU;varying vec2 vM;
  void main(){vA=c0;vB=c1;vF=par;vU=uv*2.-1.;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vM=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform float t;uniform sampler2D planche;varying vec3 vA,vB;varying vec4 vF;varying vec2 vU,vM;
  float ondes(vec2 p){return sin(p.x*7.+t*.7)*sin(p.y*6.3-t*.5)+.5*sin(p.x*13.-p.y*9.+t);}
  float bord(vec2 p,float m){m=floor(m+.5);float d=1.;vec4 k=step(vec4(.5),fract(vec4(m,floor(m/2.),floor(m/4.),floor(m/8.))*.5)*2.);
    vec4 e=vec4(p.y+1.,1.-p.x,1.-p.y,p.x+1.);d=min(d,mix(9.,e.x,1.-k.x));d=min(d,mix(9.,e.y,1.-k.y));d=min(d,mix(9.,e.z,1.-k.z));d=min(d,mix(9.,e.w,1.-k.w));
    float r=.5;vec2 q=abs(p)-vec2(1.-r);if(q.x>0.&&q.y>0.){float a=p.x>0.?1.-k.y:1.-k.w,b=p.y>0.?1.-k.z:1.-k.x;if(a*b>.5)d=min(d,r-length(q));}
    float c=floor(m/16.);vec4 j=step(vec4(.5),fract(vec4(c,floor(c/2.),floor(c/4.),floor(c/8.))*.5)*2.);
    float ne=k.x*k.y*(1.-j.x),se=k.y*k.z*(1.-j.y),so=k.z*k.w*(1.-j.z),no=k.w*k.x*(1.-j.w);
    if(ne>.5)d=min(d,length(p-vec2(1.,-1.)));if(se>.5)d=min(d,length(p-vec2(1.,1.)));if(so>.5)d=min(d,length(p-vec2(-1.,1.)));if(no>.5)d=min(d,length(p-vec2(-1.,-1.)));return d;}
  void main(){vec3 c;float a=vF.y;
  if(vF.x<99.){float i=floor(vF.x+.5);vec2 g=vec2(${GRILLE[0]}.,${GRILLE[1]}.),o=vec2(mod(i,g.x),floor(i/g.x));vec4 q=texture2D(planche,(o+.5+vec2(vU.x,-vU.y)*.47)/g);if(max(abs(vU.x),abs(vU.y))>.995)discard;c=mix(vA,vB,q.r);if((i>.5&&i<3.5)||(i>4.5&&i<5.5))c=mix(c,vec3(1.),smoothstep(.62,.95,q.r));c=mix(c,vec3(.016,.02,.045),q.b);a*=q.a;}
  else if(vF.x<100.5){float d=length(vU),w=fwidth(d)*1.2,e=max(vF.w,.004);float p=smoothstep(1.,1.-w-.01,d)*smoothstep(1.-e-w,1.-e*.55,d);c=mix(vA,vB,smoothstep(1.-e*.55,1.-e*.2,d));a*=p;}
  else if(vF.x<101.5){float d=bord(vec2(vU.x,-vU.y),vF.w)+.05*ondes(vM*1.5);float n=ondes(vM*1.7)+.4*sin(vM.x*3.1+vM.y*4.7);a*=smoothstep(.02,.1,d);
    c=mix(vec3(.05,.018,.02),vec3(.16,.03,.015),smoothstep(-.6,.9,n));float br=smoothstep(.16,.0,abs(n-.15))*(.65+.35*sin(t*3.+vM.x*5.));c=mix(c,vA,br*.95);c=mix(c,mix(vA,vB,.75),smoothstep(.34,.12,d+.05*sin(t*7.+vM.x*9.+vM.y*8.)));a*=mix(.78,1.,smoothstep(.36,.12,d));}
  else if(vF.x<102.5){float d=bord(vec2(vU.x,-vU.y),vF.w)+.07*sin(vM.x*9.5+t*.5)*sin(vM.y*9.5-t*.4);float l=smoothstep(.02,.07,d);c=mix(vB,vA,smoothstep(.13,.2,d));a*=l*mix(1.,.62,smoothstep(.13,.24,d));}
  else if(vF.x>103.5){float d=length(vec2(max(abs(vU.x)/vF.w-(1./vF.w-1.),0.),vU.y)),w=fwidth(vU.y);c=mix(vB,vA,smoothstep(.42,.62,d));a*=smoothstep(1.,1.-w*1.5-.02,d);}
  else {float d=length(vU);c=mix(vB,vA,d);a*=smoothstep(1.,vF.w,d);}
  if(a<.004)discard;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-vF.z));}` });
const _d = V(), _w = V(), _e = V();
// o : { i (image ou type), p, v…, t, r (taille), r1 (taille finale), l (rapport largeur/hauteur), c0, c1, alpha, plus (0 posé, 1 lumière), sol (à plat), axe (Vector3 : allongé), long, angle, tourne, avance (vers la caméra), epais (anneau), nait, meurt, saute }
export class Images extends Reserve {
  constructor(parent, max = 420) { super(parent, new T.PlaneGeometry(1, 1), matImages(), max, { c0: 3, c1: 3, par: 4 }, { ordre: 5 }); this.fixes = []; }
  ecrire(n, o, r, alpha, cam, angle) {
    const { mat, a } = this, i = n * 16, l = o.l || 1;
    let lx = r * l, ly = r;
    if (o.sol) { const c = Math.cos(angle), s = Math.sin(angle); mat[i] = c * lx; mat[i + 1] = 0; mat[i + 2] = -s * lx; mat[i + 4] = -s * ly; mat[i + 5] = 0; mat[i + 6] = -c * ly; }
    else if (o.axe) { _w.copy(cam.position).sub(o.p); _d.copy(o.axe).normalize(); _e.crossVectors(_w, _d).normalize(); if (o.renverse) _e.negate(); lx = o.long ?? r * 3; mat[i] = _d.x * lx; mat[i + 1] = _d.y * lx; mat[i + 2] = _d.z * lx; mat[i + 4] = _e.x * ly; mat[i + 5] = _e.y * ly; mat[i + 6] = _e.z * ly; }
    else { const m = cam.matrixWorld.elements, c = Math.cos(angle), s = Math.sin(angle), k = o.miroir ? -1 : 1; for (let q = 0; q < 3; q++) { mat[i + q] = (m[q] * c + m[4 + q] * s) * lx * k; mat[i + 4 + q] = (m[4 + q] * c - m[q] * s) * ly; } }
    mat[i + 3] = mat[i + 7] = mat[i + 8] = mat[i + 9] = mat[i + 11] = 0; mat[i + 10] = 1; mat[i + 15] = 1;
    _w.copy(o.p); if (o.avance) _w.addScaledVector(_e.copy(cam.position).sub(o.p).normalize(), o.avance);
    mat[i + 12] = _w.x; mat[i + 13] = _w.y; mat[i + 14] = _w.z;
    a.c0.set(lin(o.c0), n * 3); a.c1.set(lin(o.c1 || o.c0), n * 3);
    a.par.set([o.i, alpha, o.plus || 0, o.i === FIL ? Math.min(1, r / lx) : o.epais || 0], n * 4);
  }
  maj(dt, cam) {
    this.m.material.uniforms.t.value += dt;
    let n = 0;
    for (const o of this.fixes) if (n < this.max && o.r > 0.001) this.ecrire(n++, o, o.r, o.alpha ?? 1, cam, o.angle || 0); // écrites à chaque image par ceux qui durent
    const reste = [];
    for (const o of this.l) {
      if (!this.bouger(o, dt)) { reste.push(o); continue; }
      if (o.a >= o.t) continue;
      reste.push(o);
      if (n >= this.max) continue;
      const u = o.a / o.t, na = o.nait ?? 0.12, me = o.meurt ?? 0.6;
      const s = na && u < na ? elan(u / na) : 1, r = mele(o.r, o.r1 ?? o.r, o.sort ? 1 - (1 - u) ** 3 : u) * Math.max(0, s) * (o.rentre && u > me ? 1 - doux((u - me) / (1 - me)) : 1);
      if (o.saute && Math.floor(o.a / o.saute) !== o.cran) { o.cran = Math.floor(o.a / o.saute); o.angle = h(6.3); } // image par image, comme une flamme de dessin animé
      if (o.mince !== undefined) o.epais = mele(o.epais0 ??= o.epais, o.mince, u);
      this.ecrire(n++, o, Math.max(0.001, r), (o.alpha ?? 1) * (o.rentre ? 1 : u > me ? 1 - (u - me) / (1 - me) : 1), cam, (o.angle || 0) + (o.tourne || 0) * o.a);
    }
    this.l = reste; this.fixes.length = 0;
    this.finir(n);
  }
}

// ---------- flammes ----------
const matFlammes = () => new T.ShaderMaterial({
  uniforms: { t: { value: 0 } }, side: T.DoubleSide,
  vertexShader: `uniform float t;attribute vec3 c0,c1;attribute vec2 par;varying vec3 vN,vP,vA,vB;varying float vY;
  void main(){vec3 p=position;float y=p.y,g=par.x;p.xz*=1.+.2*sin(y*7.-t*11.+g)*y;p.x+=(.2*sin(t*6.5+g+y*3.2)+.09*sin(t*13.+g*2.-y*6.))*y*y;p.z+=.16*sin(t*5.6+g*1.7+y*3.)*y*y;p.y*=.84+.2*sin(t*8.+g*3.);
  vY=y;vA=c0;vB=c1;vN=normalize(mat3(instanceMatrix)*vec3(normal.x,normal.y*.5,normal.z));vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vN,vP,vA,vB;varying float vY;
  void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vP))),k=f*1.18-vY*.62;vec3 m=mix(vA,vB,.4);vec3 c=mix(vA,m,smoothstep(.24,.32,k));c=mix(c,vB,smoothstep(.56,.64,k));c=mix(c,vec3(1.,.97,.86),smoothstep(.88,1.02,k)*.8);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
const larme = () => new T.LatheGeometry(new T.CatmullRomCurve3([[0, 0], [0.24, 0.02], [0.4, 0.13], [0.4, 0.28], [0.29, 0.47], [0.15, 0.72], [0, 1]].map(([x, y]) => V(x, y))).getPoints(10).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 11);
export const FEU = ['#f0331b', '#ffe04a'], FEU_BLEU = ['#1d7dff', '#c9fbff'];
export class Flammes extends Reserve {
  constructor(parent, max = 200) { super(parent, larme(), matFlammes(), max, { c0: 3, c1: 3, par: 2 }); this.fixes = []; }
  // une flamme : base p, largeur r, hauteur ht, axe (vers où elle pointe)
  ecrire(n, o, r, ht) {
    if (o.axe) _q.setFromUnitVectors(_y.set(0, 1, 0), _x.copy(o.axe).normalize()); else _q.identity();
    _m.compose(o.p, _q, _s.set(r, ht, r)).toArray(this.mat, n * 16);
    const [a, b] = o.teinte || FEU; this.a.c0.set(lin(a), n * 3); this.a.c1.set(lin(b), n * 3); this.a.par[n * 2] = o.graine ??= h(20);
  }
  maj(dt) {
    this.m.material.uniforms.t.value += dt;
    let n = 0;
    for (const o of this.fixes) if (n < this.max && o.r > 0.004) this.ecrire(n++, o, o.r, o.ht);
    this.l = this.l.filter(o => {
      if (!this.bouger(o, dt)) return true;
      if (o.a >= o.t) return false;
      const u = o.a / o.t, k = Math.max(0.001, elan(borne(u / 0.2)) * (1 - doux((u - 0.45) / 0.55)));
      if (n < this.max) this.ecrire(n++, o, o.r * k, o.ht * k);
      return true;
    });
    this.fixes.length = 0;
    this.finir(n);
  }
}

// ---------- nappe de fumée : une seule peau translucide, sans superposition visible ----------
const nappe = plein => new T.ShaderMaterial({
  transparent: true, depthWrite: !plein, colorWrite: plein, depthFunc: 3, uniforms: { t: { value: 0 }, c0: { value: new T.Color('#f3f6ff') }, c1: { value: new T.Color('#8397c6') }, a: { value: 0.72 } },
  polygonOffset: !plein, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  vertexShader: `invariant gl_Position;uniform float t;attribute vec2 par;varying vec3 vN,vP;varying float vG;${BOSSES('2.')}
  void main(){float f;vec3 n=normalize(position),p=position;float g=par.x+t*.16;vec3 m=bosse(p,n,g,.34,f);p*=1.+.34*(f-.62)+.04*sin(t*1.3+par.x*3.);vG=par.x;mat3 k=mat3(instanceMatrix);vN=normalize(k*m);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);w.y+=.03*sin(t*1.1+par.x*5.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform vec3 c0,c1;uniform float a;varying vec3 vN,vP;varying float vG;${SOLEIL}
  void main(){vec3 N=normalize(vN),W=normalize(cameraPosition-vP);float l=dot(N,S),f=max(dot(N,W),0.);vec3 c=mix(c1,c0,smoothstep(-.3,.62,l));c+=pow(1.-f,2.5)*.16;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.a=mix(a,min(1.,a+.22),pow(1.-f,2.));}` });
export class Nappe {
  constructor(parent, max = 160) {
    const g = boule(2);
    this.max = max; this.l = [];
    this.par = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2); g.setAttribute('par', this.par);
    this.fond = new T.InstancedMesh(g, nappe(false), max); this.peau = new T.InstancedMesh(g, nappe(true), max); this.peau.instanceMatrix = this.fond.instanceMatrix;
    this.fond.renderOrder = 3; this.peau.renderOrder = 4;
    for (const m of [this.fond, this.peau]) { m.frustumCulled = false; m.count = 0; m.visible = false; parent.add(m); }
  }
  // l : [{ p, r: [x, y, z], graine }], donnée à chaque changement ; sinon seul le temps avance
  poser(l) {
    const n = Math.min(l.length, this.max);
    for (let i = 0; i < n; i++) { const o = l[i]; _m.compose(o.p, _q.setFromAxisAngle(_y.set(0, 1, 0), o.graine), _s.set(...o.r)).toArray(this.fond.instanceMatrix.array, i * 16); this.par.setX(i, o.graine); }
    for (const m of [this.fond, this.peau]) { m.count = n; m.visible = n > 0; }
    this.fond.instanceMatrix.needsUpdate = this.par.needsUpdate = true;
  }
  maj(dt) { for (const m of [this.fond, this.peau]) m.material.uniforms.t.value += dt; }
  detruire() { this.fond.geometry.dispose(); for (const m of [this.fond, this.peau]) { m.material.dispose(); m.removeFromParent(); m.dispose(); } }
}
