import * as T from './three.js'
export const V=(...a)=>new T.Vector3(...a),pi=Math.PI
export const scene=new T.Scene(),cam=new T.PerspectiveCamera(22,1,.1,110)
const canvas=document.querySelector('#world')
let gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
if(!gl) location.replace('./index.html')
export const render=new T.WebGLRenderer({canvas,context:gl,antialias:true})
render.shadowMap.autoUpdate=false;render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap
scene.background=new T.Color(0x0b1019)
const sky=new T.HemisphereLight(0xc3d3ff,0xa18279,1.33),sun=new T.DirectionalLight(0xffebcc,1.54)
scene.add(sky,sun,sun.target)
sun.position.set(1,13,12);sun.target.position.set(8,0,8);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:38})
sun.shadow.mapSize.setScalar(navigator.maxTouchPoints?1024:2048);sun.shadow.bias=-.00027;sun.shadow.normalBias=.012
const bulbs=Array.from({length:3},()=>{let l=new T.PointLight(0xffa447,2.5,2.9,1.7);scene.add(l);return l})
export const group=(parent,x=0,y=0,z=0)=>{let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
const mats=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,22,16),tube=new T.CylinderGeometry(1,1,1,14)
function mat(color){
 if(color.isMaterial)return color
 if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color}))
 return mats.get(color)
}
function shape(g,geo,col,x,y,z,w,h,d){
 let o=new T.Mesh(geo,mat(col));o.scale.set(w,h,d);o.position.set(x,y,z);g.add(o)
 o.castShadow=!o.material.isMeshBasicMaterial;o.receiveShadow=true;return o
}
export const block=(g,...a)=>shape(g,cube,...a),sphere=(g,...a)=>shape(g,ball,...a),cyl=(g,...a)=>shape(g,tube,...a)
export const basic=color=>new T.MeshBasicMaterial({color})
export const texture=img=>{let m=new T.CanvasTexture(img);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m}
export function batch(g){
 g.updateWorldMatrix(true,true)
 const inverse=g.matrixWorld.clone().invert(),bins=new Map()
 g.traverse(o=>{if(o.isMesh){
  let k=o.geometry.uuid+o.material.uuid
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(o)
 }})
 for(let list of bins.values())if(list.length>1){
  let a=list[0],b=new T.InstancedMesh(a.geometry,a.material,list.length)
  list.forEach((v,i)=>{b.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,v.matrixWorld));v.removeFromParent()})
  b.castShadow=a.castShadow;b.receiveShadow=true;g.add(b)
 }
}
export function floor(img,y,overlay=false){
 const map=texture(img)
 let m=overlay?new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}):new T.MeshStandardMaterial({map,roughness:.78,bumpMap:map,bumpScale:.013})
 let o=new T.Mesh(new T.PlaneGeometry(17,17),m)
 o.rotation.x=-pi/2;o.position.set(8.5,y,8.5);o.receiveShadow=!overlay;scene.add(o)
 return map
}
function crop(img,x,y,w,h,repeat=1){
 const a=document.createElement('canvas');a.width=w;a.height=h
 a.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h)
 let t=texture(a);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,1)
 return new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.009,roughness:.9})
}
let metal=0x343238,steel=0x716966,rubber=0x15151a,snow=0x9ca6b7,amber=basic(0xffecb2),glass=new T.MeshStandardMaterial({color:0x1f303f,roughness:.19,metalness:.27})
let wood,plank,concrete,stone,rust,bricks,paint,grain
const haloMap=(()=>{
 let a=document.createElement('canvas');a.width=a.height=128
 let c=a.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
 for(let [at,v] of [[0,1],[.1,.64],[.38,.22],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+v+')')
 c.fillStyle=g;c.fillRect(0,0,128,128);return texture(a)
})()
export function halo(parent,x,y,z,r,color=0xff831d){
 let o=new T.Sprite(new T.SpriteMaterial({map:haloMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 o.position.set(x,y,z);o.scale.setScalar(r);parent.add(o);return o
}
const dark= new T.MeshBasicMaterial({map:haloMap,color:0x020208,opacity:.93,transparent:true,depthWrite:false})
function contact(g,w,d){
 let o=new T.Mesh(new T.PlaneGeometry(w,d),dark);o.rotation.x=-pi/2;o.position.y=.014;g.add(o)
}
function lamp(g,x,h){
 block(g,metal,x,h+.13,.165,.052,.23,.21)
 cyl(g,rubber,x,h+.06,.23,.1,.047,.1)
 cyl(g,amber,x,h-.02,.23,.073,.12,.073)
 cyl(g,metal,x,h-.09,.23,.084,.016,.084)
 for(let i of [-1,1])block(g,rubber,x+i*.055,h,.278,.008,.18,.008)
 halo(g,x,h+.03,.32,1.4);halo(g,x,h,.31,.43,0xffca65)
}
function windowPane(g,x,h){
 block(g,rubber,x,h,.106,.65,.74,.08)
 block(g,amber,x,h,.15,.55,.63,.01)
 for(let j of [-1,0,1]){
  block(g,metal,x+j*.27,h,.165,.033,.69,.04)
  block(g,metal,x,h+j*.31,.16,.58,.04,.05)
 }
 block(g,steel,x,h-.36,.2,.77,.07,.29);halo(g,x,h,.24,1.75)
}
const sections=[],items=[]
function wall(parent,x,z,w,v,h,kind){
 let inside=parent===scene,g=group(parent,x,0,z)
 if(v)g.rotation.y=pi/2
 let thick=inside?.254:.16
 // Les piliers communs occupent les extrémités, y compris les raccords en T.
 for(let i=0;i<w;i++){
  const d=i+.5-w/2,shrink=inside?.164:.002,span=1-shrink*2
  block(g,kind?concrete:bricks,d,h*.5,0,span,h,thick)
  block(g,stone,d,h+.02,0,span,.067,thick+.042)
  block(g,metal,d,.064,0,span,.128,thick+.018)
  block(g,metal,d,h-.13,thick/2+.011,span,.02,.02)
  if(inside){
   block(g,steel,d,h+.057,0,span,.009,.082)
   for(let j of [-1,1])block(g,0xb5a995,d,h+.057,j*.128,span,.009,.014)
  }
 }
 if(!v&&w>=2&&inside)for(let k of [-.25,.25])lamp(g,w*k,h-.24)
 if(v&&w>=2&&inside)lamp(g,-w/2+.4,h-.25)
 if(!inside&&h>1.16)windowPane(g,0,h*.53)
 if(inside){
  batch(g)
  const copy=new Map()
  g.traverse(o=>{if(o.isMesh){
   let m=o.material;if(!copy.has(m))copy.set(m,m.clone());o.material=copy.get(m)
  }})
  sections.push({g,x,z,w,v,copy})
 }
 return g
}
function crate(g){
 contact(g,1.53,1.4)
 block(g,wood,0,.35,0,.795,.67,.769)
 for(let i=-2;i<=2;i++)block(g,plank,0,.696,i*.146,.76,.045,.14)
 for(let k of [-1,1]){
  for(let a of [-1,1]){
   block(g,steel,a*.331,.36,k*.39,.061,.7,.027)
   block(g,metal,k*.396,.36,a*.31,.022,.7,.042)
   for(let h of [.11,.59])sphere(g,rubber,a*.331,h,k*.409,.014,.014,.01)
  }
  block(g,plank,0,.358+k*.28,.407,.74,.059,.03)
  block(g,steel,k*.33,.722,0,.062,.015,.78)
 }
 block(g,plank,0,.357,.413,.72,.066,.029).rotation.z=.62
}
function car(g,v){
 const jeep=v.w===1,L=jeep?1.82:2.87,F=L/2,B=-F,painted=jeep?grain:v.x<8?paint:rust
 if(jeep)g.rotation.y=-pi/2
 else if(v.x>8)g.rotation.y=pi
 contact(g,L*1.65,1.8)
 block(g,rubber,0,.159,0,L,.126,.764)
 block(g,painted,0,.325,0,L-.048,.302,.808)
 for(let s of [-1,1]){
  for(let x of [B+.32,F-.307]){
   for(let [r,c,w] of [[.186,rubber,.178],[.11,steel,.19],[.075,metal,.198],[.035,steel,.203]])
    cyl(g,c,x,.187,s*.37,r,w,r).rotation.x=pi/2
   block(g,metal,x,.36,s*.412,.45,.055,.094)
  }
  block(g,steel,s*(F-.007),.19,0,.066,.094,.878)
  block(g,amber,F-.01,.39,s*.29,.034,.084,.144);halo(g,F+.032,.39,s*.29,.44)
  block(g,basicRed,B,.34,s*.298,.028,.106,.08)
  block(g,rubber,F-.56,.6,s*.459,.081,.078,.075)
  block(g,metal,F-.8,.431,s*.416,.076,.02,.018)
 }
 for(let i=0;i<5;i++)block(g,rubber,F-.018,.29+i*.034,0,.022,.021,.366)
 let back=jeep?B+.084:F-1.024,front=F-.44,w=front-back
 block(g,glass,(back+front)/2,.59,0,w,.298,.775)
 block(g,glass,front+.066,.595,0,.058,.332,.751).rotation.z=.494
 for(let side of [-.38,.38]){
  block(g,painted,front+.044,.595,side,.046,.342,.038).rotation.z=.494
  for(let x of [back,front-.43,front-.02])block(g,painted,x,.591,side,.054,.306,.05)
 }
 block(g,painted,(front+back)/2,.76,0,w+.08,.087,.83)
 block(g,painted,(front+back)/2,.805,0,w,.009,.813)
 for(let i of [-1,1]){
  block(g,steel,(front+back)/2,.811,i*.365,w,.019,.018)
  block(g,metal,front+.115,.59,i*.169,.016,.018,.272).rotation.x=i*.29
  block(g,metal,F-.184,.518,i*.256,.204,.014,.02)
 }
 for(let i=0;i<6;i++)block(g,metal,F-.24+i*.024,.515,0,.011,.012,.209)
 block(g,painted,F-.176,.49,0,.291,.045,.754)
 if(!jeep){
  block(g,painted,B+.885,.593,0,1.731,.62,.855)
  for(let i=0;i<14;i++)block(g,painted,B+.08+.122*i,.913,0,.077,.034,.8)
  for(let s of [-1,1]){
   for(let h of [.313,.837])block(g,metal,B+.88,h,s*.435,1.732,.031,.023)
   for(let x of [B+.045,B+1.733])block(g,steel,x,.607,s*.437,.035,.561,.025)
  }
 }else{
  for(let x of [B+.148,front-.136])block(g,rubber,x,.835,0,.044,.035,.861)
  cyl(g,rubber,B,.472,0,.2,.11,.2).rotation.z=pi/2
 }
}
const basicRed=basic(0xff331c)
let emitters=[],brief
export function build({spans,props,brick,asphalt,lights,engine,s}){
 wood=crop(props,208,865,162,94);plank=crop(props,212,783,173,29)
 concrete=crop(brick,364,473,299,181);stone=crop(brick,200,76,293,39)
 bricks=crop(brick,185,158,279,147)
 paint=crop(props,462,146,144,63);rust=crop(props,742,487,290,110);grain=crop(props,1216,871,125,34)
 brief=group(scene,engine.CASH.x+.5,0,engine.CASH.y+.5)
 // Valise ouverte, coque graphite, intérieur en mousse et liasses cerclées.
 const brass=0xd09c4f,leather=0x20232b
 contact(brief,1.35,1.07)
 brief.rotation.y=-.14
 block(brief,leather,0,.081,0,.696,.142,.433)
 let lid=group(brief,0,.144,-.20);lid.rotation.x=-.57
 block(lid,metal,0,.188,0,.696,.38,.051)
 block(lid,rubber,0,.19,.031,.629,.31,.017)
 for(let i of [-1,1]){
  block(lid,steel,i*.326,.188,.021,.027,.377,.041)
  block(lid,steel,0,.19+i*.175,.021,.68,.027,.043)
  block(brief,steel,0,.141,i*.207,.69,.026,.023)
  block(brief,steel,i*.337,.14,0,.023,.021,.403)
  block(brief,brass,i*.244,.104,.223,.084,.085,.023)
  block(brief,metal,i*.094,.08,.259,.033,.031,.094)
  for(let j of [-1,1])block(brief,steel,i*.323,.071,j*.19,.052,.118,.053)
 }
 block(brief,leather,0,.079,.304,.205,.048,.045)
 for(let i=-1;i<=1;i++)for(let j of [-1,1]){
  let x=i*.202,z=j*.09,h=.197+(i+j+3)%3*.029
  let cash=group(brief,x,h,z);cash.rotation.y=.076*(i+j)
  block(cash,0xc3ce9c,0,-.015,0,.187,.091,.143)
  block(cash,0x437853,0,.034,0,.17,.009,.125)
  block(cash,0xffcf6c,0,-.009,0,.041,.105,.15)
  for(let l of [-1,1])cyl(cash,0xc8d7a1,l*.051,.041,0,.019,.005,.019)
 }
 halo(brief,0,.27,.005,.92,0xffb534);batch(brief)
 emitters=lights.map(([x,z])=>V(x/100,.72,z/100+.23))
 const posts=new Map()
 for(let {x,y,a,b,v} of spans){
  let w=(v?b-y:a-x)/100
  wall(scene,(x+a)/200,(y+b)/200,w,v,.93,w===1?1:0)
  for(let i=0;i<=w;i++){
   let px=x/100+(v?0:i),pz=y/100+(v?i:0),id=px+','+pz
   posts.set(id,{px,pz,ends:(posts.get(id)?.ends||0)+(i===0||i===w?1:2)})
  }
 }
 const pillars=group(scene)
 for(let {px,pz,ends} of posts.values()){
  block(pillars,concrete,px,.47,pz,.326,.94,.326)
  block(pillars,stone,px,.962,pz,.326,.076,.326)
  for(let h of [.115,.83])block(pillars,metal,px,h,pz,.327,.047,.327)
  if(ends===1){
   for(let i of [-1,0,1])block(pillars,0xeab059,px+i*.076,1.007,pz,.037,.012,.218).rotation.y=-.36
   block(pillars,0xeab059,px,.724,pz,.33,.041,.33)
  }
 }
 batch(pillars)
 const city=group(scene)
 block(city,0x151923,8.5,-.076,8.5,50,.12,50)
 for(let x=0;x<18;x+=3){
  wall(city,x+1.5,-.17,3,false,x%2?2.45:1.94,x%2)
  block(city,stone,x+1.5,.87,-1.7,3,1.8,2.88)
  for(let z of [0,17])block(city,concrete,x+1.5,.04,z,3,.08,.105)
  for(let i of [-.15,17.15])wall(city,i,x+1.5,3,true,1.35,x%2?2:0)
 }
 let seed=76,R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let {x,y,a,b,v} of spans){
  for(let i=0;i<18;i++){
   let f=R(),size=R()*.044
   block(city,[steel,metal,snow][i%3],(x+(a-x)*f)/100+(v?(R()-.5)*.51:0),.017,(y+(b-y)*f)/100+(v?0:(R()-.5)*.49),size,.02,size*.68).rotation.y=R()*3
  }
  if(v&&b-y>=300){
   let g=group(city,x/100-.21,0,y/100+.32)
   cyl(g,metal,0,.188,0,.138,.37,.138)
   for(let h of [.08,.32,.37])cyl(g,steel,0,h,0,.146,.018,.146)
  }
 }
 batch(city)
 for(let v of engine.vehicles){
  let g=group(scene,v.x+v.w/2,0,v.y+v.h/2);car(g,v);batch(g);items.push([v.cells,g])
 }
 for(let k of s.crates)if(!engine.vehicleCells.includes(k)){
  let [x,z]=k.split(',').map(Number),g=group(scene,x+.5,0,z+.5)
  crate(g);batch(g);items.push([[k],g])
 }
}
export function updateScene(s,units,hover,center){
 for(let k of s.crates)if(!items.some(([cells])=>cells.includes(k))){
  let [x,z]=k.split(',').map(Number),g=group(scene,x+.5,0,z+.5)
  crate(g);batch(g);items.push([[k],g])
 }
 brief.visible=!!s.brief
 brief.scale.setScalar(units.some(u=>u.x+.5===brief.position.x&&u.y+.5===brief.position.z)?.56:1)
 for(let [cells,g] of items)g.visible=cells.every(k=>s.crates.includes(k))
 for(let {x,z,w,v,copy,g} of sections){
  let fade=[...units,hover].some(p=>p&&!v&&p.y===z-1&&Math.abs(p.x+.5-x)<w/2)
  if(g.userData.fade===fade)continue
  g.userData.fade=fade
  for(let m of copy.values()){m.transparent=fade;m.opacity=fade?.21:1;m.depthWrite=!fade;m.needsUpdate=true}
  g.traverse(o=>{if(o.isSprite)o.visible=!fade})
 }
 emitters.sort((a,b)=>a.distanceToSquared(center)-b.distanceToSquared(center))
 bulbs.forEach((b,i)=>b.position.copy(emitters[i]))
}
