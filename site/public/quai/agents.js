import * as T from './three.js'
import {V,scene,group,block,cyl,sphere,halo,basic,batch,pi} from './env.js'
const ink=basic(0x080a13),edge=new T.MeshBasicMaterial({color:0x060810,side:T.BackSide}),white=basic(0xfffbee)
const bone=V(0,1,0),agents=new Map()
function joint(g,color,r){
 const shell=cyl(g,edge,0,0,0,r+.011,1,r+.011),core=cyl(g,color,0,0,0,r,1,r)
 return (a,b)=>{
  const delta=b.clone().sub(a)
  core.scale.y=shell.scale.y=delta.length()
  core.position.lerpVectors(a,b,.5);shell.position.copy(core.position)
  core.quaternion.setFromUnitVectors(bone,delta.normalize());shell.quaternion.copy(core.quaternion)
 }
}
function chain(g,color,r){
 let upper=joint(g,color,r),lower=joint(g,color,r*.94),k=sphere(g,color,0,0,0,r*1.14,r*1.14,r*1.14)
 return (a,b,m)=>{upper(a,m);lower(m,b);k.position.copy(m)}
}
function firearm(holder,key){
 let g=group(holder),pistol=key==='Pistolet',pump=key==='Pompe',blade=key==='Couteau'
 let steel=0x747981,dark=0x151925,tip=pistol?.221:pump?.602:.512
 if(key==='Bouclier'){
  block(g,dark,0,-.196,.13,.495,.862,.066)
  block(g,steel,0,-.18,.169,.453,.794,.02)
  block(g,ink,0,.081,.187,.345,.102,.018)
  block(g,0x5389a6,0,.081,.2,.292,.061,.012)
  return {g,tip:.17,support:.04}
 }
 if(key==='Nonos'){
  block(g,0xe6d7b1,0,0,.042,.062,.047,.259)
  for(let i of [-1,1])for(let j of [-1,1])sphere(g,0xe6d7b1,i*.034,0,.042+j*.131,.046,.048,.045)
  return {g,tip:.18,support:0}
 }
 if(key==='Double'){
  for(let side of [-1,1])firearm(g,'Pistolet').g.position.x=side*.144
  return {g,tip:.22,support:0}
 }
 if(key==='AWP'){tip=.798;cyl(g,ink,0,.114,.046,.047,.249,.047).rotation.x=pi/2}
 if(key==='Roquettes'){
  cyl(g,0x57623a,0,.038,.102,.082,.942,.082).rotation.x=pi/2
  for(let j of [-.342,.496])cyl(g,dark,0,.038,j,.097,.083,.097).rotation.x=pi/2
  tip=.573
 }
 if(key==='Minigun'){
  for(let j=0;j<6;j++)cyl(g,steel,Math.sin(j*pi/3)*.06,.02+Math.cos(j*pi/3)*.06,.394,.021,.434,.021).rotation.x=pi/2
  for(let z of [.273,.523])cyl(g,dark,0,.02,z,.089,.056,.089).rotation.x=pi/2
  tip=.62
 }
 if(key==='Flammes'){
  cyl(g,0xa33619,0,-.074,.211,.075,.26,.075).rotation.x=pi/2
  cyl(g,0xefaf48,0,.028,.491,.049,.09,.049).rotation.x=pi/2
 }
 if(blade){
  block(g,dark,0,0,0,.033,.031,.148)
  block(g,steel,0,0,.062,.032,.105,.017)
  block(g,0xbec4c7,0,0,.173,.015,.048,.193)
  return {g,tip:.27,support:0}
 }
 block(g,dark,0,-.045,0,.048,.132,.066).rotation.x=-.24
 block(g,ink,0,.016,.072,.062,.082,pistol?.236:.277)
 block(g,steel,0,.037,.069,.065,.028,pistol?.217:.252)
 block(g,dark,0,.059,-.023,.047,.034,.022)
 if(!pistol){
  block(g,dark,0,.005,-.123,.041,.045,.18)
  block(g,pump?0x815439:dark,0,-.012,-.203,.058,.083,.101)
  block(g,ink,0,-.01,-.262,.065,.105,.021)
  block(g,ink,0,.01,.256,.07,.066,.184)
  block(g,pump?0x915632:steel,0,-.007,.267,.075,.05,.162)
  for(let n=0;n<6;n++)block(g,dark,0,.011,.211+n*.02,.078,.034,.009)
  if(!pump){
   block(g,dark,0,-.068,.115,.046,.14,.075).rotation.x=-.21
   block(g,ink,0,.074,.056,.043,.048,.099)
   block(g,0x33799c,0,.073,.108,.028,.025,.01)
  }else block(g,dark,0,-.005,.405,.036,.034,.188)
 }
 let barrel=cyl(g,dark,0,.032,(tip+.169)/2,.019,tip-.169,.019);barrel.rotation.x=pi/2
 block(g,ink,0,.03,tip-.02,.05,.048,.044)
 block(g,ink,0,.06,tip-.061,.022,.041,.017)
 batch(g)
 return {g,tip,support:pistol?.042:pump?.288:.237}
}
function make(u){
 const red=u.t==='B',color=red?0xd83632:0x235ed9
 let root=group(scene),body=group(root),head=group(body,0,.573,.018)
 sphere(head,edge,0,0,0,.191,.19,.19)
 sphere(head,color,0,0,0,.176,.175,.176)
 for(let i of [-1,1]){
  const eye=group(head,i*.064,.004,.154)
  eye.rotation.y=i*.4;eye.rotateZ(i*.34)
  sphere(eye,ink,0,0,0,.07,.035,.024)
  sphere(eye,white,0,.001,.012,.052,.019,.016)
 }
 const vest=group(body)
 sphere(vest,ink,0,.222,0,.139,.191,.099)
 block(vest,0x30313a,0,.211,0,.213,.25,.164)
 block(vest,ink,0,.1,0,.238,.052,.184)
 block(vest,0x645844,0,.207,-.093,.165,.191,.063)
 block(vest,ink,0,.21,-.125,.166,.024,.009)
 for(let i of [-1,1]){
  block(vest,0x514b44,i*.079,.26,0,.046,.198,.199)
  block(vest,0x8b7b68,i*.079,.289,.106,.043,.029,.014)
 }
 for(let i of [-1,0,1]){
  block(vest,0x161b22,.066*i,.155,.1,.062,.087,.047)
  block(vest,0x675e51,.066*i,.171,.12,.054,.04,.021)
 }
 block(vest,color,0,.254,.096,.081,.027,.014)
 batch(vest)
 let armor=block(body,0x606a75,0,.218,.088,.11,.123,.012)
 let arms=[],legs=[]
 for(let i of [-1,1]){
  arms.push({i,pose:chain(body,color,.026),hand:sphere(body,0x10141b,0,0,0,.041,.041,.049)})
  legs.push({i,pose:chain(root,color,.028),boot:sphere(root,ink,0,0,0,.047,.042,.086)})
 }
 let fire=halo(body,0,0,0,.41,0xffb52a),weapons={}
 for(let k of ['Assaut','Pompe','Pistolet','Couteau'])weapons[k]=firearm(body,k)
 return {root,body,head,arms,legs,armor,weapons,fire,angle:red?-.68:.72}
}
export function animate(t,dt,units,sel,hover,mode,looks,motion,fx,dirs){
 for(let a of agents.values()){a.root.visible=false;if(a.dog)a.dog.visible=false}
 const labels=[]
 function pose(u,death=0){
  if(!agents.has(u.id))agents.set(u.id,make(u))
  let a=agents.get(u.id),{root,body,head,arms,legs,armor,weapons,fire}=a
  if(!weapons[u.w]&&!u.dog)weapons[u.w]=firearm(body,u.w)
  gear(a,u)
  let m=motion?.id===u.id?motion:null,p=m?.p||0,run=m?.type==='move',shoot=m?.type==='shot'
  let blade=m?.blade||(!shoot&&u===sel&&mode==='knife'),aim=shoot?m.target:(u===sel&&hover&&['burst','shoot','knife','vision','watch'].includes(mode)?hover:null)
  const facing=u.w==='Bouclier'?dirs[u.shield]:aim&&(aim.x!==u.x||aim.y!==u.y)?[aim.x-u.x,aim.y-u.y]:u.watch!=null?dirs[u.watch]:looks[u.id]
  if(facing){
   let d=Math.atan2(facing[0],facing[1])-a.angle
   a.angle+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*(shoot?42:19)))
  }
  let phase=run?Math.sin(2*pi*p):0,kick=shoot?Math.sin(pi*p)**3:0
  let x=u.x+.5+(run?m.dx*(1-p)/100:0),z=u.y+.5+(run?m.dy*(1-p)/100:0)
  if(u.dog){
   if(!a.dog){
    a.dog=group(scene)
    let coat=u.t==='J'?0x497fec:0xe05043
    sphere(a.dog,0x624634,0,.276,0,.132,.135,.29)
    sphere(a.dog,0x885738,0,.405,.24,.14,.148,.142)
    block(a.dog,coat,0,.303,0,.26,.225,.254)
    block(a.dog,black,0,.382,.37,.134,.071,.11)
    for(let i of [-1,1]){
     block(a.dog,black,.091*i,.53,.2,.065,.132,.07)
     sphere(a.dog,white,.071*i,.445,.357,.022,.021,.014)
     for(let j of [-1,1])cyl(a.dog,0x463526,i*.08,.137,j*.17,.037,.254,.037)
    }
   }
   a.dog.visible=true;a.dog.position.set(x,.03+Math.abs(phase)*.046,z);a.dog.rotation.y=a.angle
   labels.push({u,x,z});return
  }
  root.visible=true;root.position.set(x,.023+(m?.jet?Math.sin(p*pi)*.97:0),z+.125);root.rotation.set(0,a.angle,-death*pi*.485,'YXZ')
  let base=.575+.01*Math.sin(t*.003+u.id.charCodeAt(1))+.045*Math.abs(phase)-.06*kick
  body.position.set(0,base,0);body.rotation.x=(run?.24:.076)-kick*.14
  head.rotation.x=-.56+.039*Math.sin(t*.0032+u.x);head.rotation.y=.044*Math.sin(t*.0022+u.y)
  armor.visible=u.armor>0
  for(let {pose,i,boot} of legs){
   let lift=run?.16*Math.max(0,i*Math.sin(2*pi*p)) :0
   let f=V(.144*i,.03+lift,i*(.071+phase*.232))
   let hip=V(i*.057,base+.075,0)
   let knee=hip.clone().lerp(f,.5).add(V(i*.022,0,.087+lift*.48))
   pose(hip,f,knee);boot.position.copy(f);boot.position.z+=.029;boot.rotation.y=i*.24
  }
  let name=blade?'Couteau':u.w,gun=weapons[name]||weapons.Pistolet
  for(let obj of Object.values(weapons))obj.g.visible=obj===gun
  let pistol=gun===weapons.Pistolet,raised=aim||u.watch!=null||name==='Bouclier'||name==='Double'
  let h=gun.g
  h.position.set(-.065,raised?.278:.184,(pistol?.29:.226)-kick*.071+(blade?.18*kick:0))
  h.rotation.set(raised?-.14-kick*.19:.74+phase*.15,raised?.065:(pistol?.31:.58)*(Math.sin(a.angle)<0?-1:1),blade?.7:0,'YXZ')
  h.updateMatrix()
  for(let {pose,i,hand} of arms){
   let shoulder=V(i*.111,.315,.01),grip=V(i*(name==="Double"?.144:.024),-.033,i<0?0:gun.support).applyMatrix4(h.matrix)
   if(blade&&i>0)grip.set(.175,.145,.16)
   let elbow=shoulder.clone().lerp(grip,.48)
   elbow.add(V(i*.07,-Math.max(.05,.226-shoulder.distanceTo(grip)*.37),-.044))
   pose(shoulder,grip,elbow);hand.position.copy(grip)
  }
  fire.visible=!!(shoot&&!blade&&p>.27&&p<.65)
  if(fire.visible)fire.position.set(0,.026,gun.tip+.034).applyMatrix4(h.matrix)
  if(!death)labels.push({u,x,z,muzzle:h.localToWorld(V(0,.032,gun.tip))})
 }
 for(let u of units)pose(u)
 for(let e of fx)if(e.dead&&t<e.start+e.life)pose(e.dead,Math.max(.001,(t-e.start)/e.life))
 return labels
}

// Les accessoires portés et les objets au sol partagent leurs modèles.
const accents={Kit:0x42dbd2,Bombe:0xff6945,Explosive:0x99a757,Flashbang:0xf9fcff,Fumigène:0x8798ba,Molotov:0xe98e35,Dopant:0x6fff85,'Trousse de soins':0xe85848,Taser:0xffcc48,'Ceinture explosive':0xe44636,Mine:0x607458,Jetpack:0x849bb6}
const metal=0x9ca5ae,black=0x191f28,gold=0xe6a24d
function model(g,k){
 const col=accents[k]||gold
 if(['Bombe','Kit','Trousse de soins'].includes(k)){
  block(g,black,0,0,0,.32,.205,.168)
  block(g,col,0,0,.08,.28,.16,.03)
  if(k==='Bombe'){
   for(let i of [-1,0,1])cyl(g,col,i*.085,0,-.074,.042,.25,.042)
   block(g,ink,0,0,.103,.17,.073,.02)
   for(let i=-1;i<2;i++)block(g,basicRed,i*.043,0,.119,.022,.04,.01)
  }else if(k==='Kit'){
   for(let i of [-1,1])block(g,black,0,0,.105,.18,.025,.02).rotation.z=i*.74
  }else for(let i of [0,1])block(g,white,0,0,.105,.12,.038,.03).rotation.z=i*pi/2
 }else if(k==='Jetpack'){
  for(let i of [-1,1]){
   cyl(g,col,i*.091,0,0,.076,.287,.076)
   for(let j of [-1,1])cyl(g,black,i*.091,j*.14,0,.08,.06,.08)
   cyl(g,gold,i*.091,-.19,0,.047,.05,.047)
  }
 }else if(k==='Lasso'||k==='Barbelés'){
  for(let i=0;i<3;i++){let o=new T.Mesh(ring,k==='Lasso'?cord:wire);g.add(o);o.position.z=.026*i}
 }else if(k==='Mine'){
  cyl(g,col,0,0,0,.152,.069,.152);cyl(g,black,0,.05,0,.113,.042,.113);cyl(g,basicRed,0,.081,0,.029,.019,.029)
 }else if(k==='Taser'||k==='Outil de brèche'){
  block(g,black,0,-.065,0,.051,k==='Taser'?.167:.34,.053)
  block(g,col,.034,.051,0,.228,.076,.066)
 }else if(k==='Caisse'){
  block(g,0x885735,0,0,0,.212,.211,.211)
  block(g,gold,0,0,.114,.241,.021,.022).rotation.z=.76
 }else if(k==='Ceinture explosive'){
  for(let i of [-1,0,1])cyl(g,col,i*.076,0,0,.034,.18,.035)
  block(g,black,0,0,.031,.263,.062,.032)
 }else{
  cyl(g,col,0,0,0,.066,.193,.066);cyl(g,black,0,.12,0,.036,.057,.036)
  block(g,metal,.034,.152,0,.129,.024,.044);cyl(g,black,0,-.042,0,.069,.031,.069)
 }
}
const basicRed=basic(0xff4029),ring=new T.TorusGeometry(.102,.014,6,18),cord=basic(0xcc9855),wire=basic(0xb7bdce)
function gear(a,u){
 let sig=u.inv.join('|')+':'+u.armor
 if(a.load===sig)return
 a.load=sig
 if(!a.gear)a.gear=group(a.body)
 a.gear.clear()
 if(u.armor===2)for(let i of [-1,1])block(a.gear,0x69717d,.128*i,.313,0,.081,.094,.174)
 u.inv.forEach((k,i)=>{
  if(k==='Chaussures rapides'){for(let {boot} of a.legs)boot.material=cord;return}
  let back=k==='Jetpack'||k==='Bombe'&&!u.inv.includes('Jetpack')
  let o=group(a.gear,back?0:i?.146:-.146,back?.205:.096,back?-.178:.012)
  o.scale.setScalar(back?.91:.49);o.rotation.y=back?pi:i?1.12:-1.12
  model(o,k)
 })
 if(!u.inv.includes('Chaussures rapides'))for(let {boot} of a.legs)boot.material=ink
}
const litter=[]
export function drops(list,weapons){
 for(let q of litter)q.visible=false
 list.forEach(({x,y,k},i)=>{
  let q=litter[i]??=group(scene)
  q.visible=true
  if(q.userData.k!==k){
   q.userData.k=k;q.clear()
   if(weapons[k]){
    let m=firearm(q,k).g;m.rotation.z=pi/2;m.rotation.y=1.03;m.scale.setScalar(k==='Pistolet'?1.95:1.04);m.position.x=-.113
   }else{model(q,k);if(k!=='Mine')q.rotation.x=-pi/2}
  }
  q.rotation.x=weapons[k]||k==='Mine'?0:-pi/2
  q.position.set(x+.5,y>=0?.116:0,y+.5)
  q.scale.setScalar(weapons[k]?1:1.53)
 })
}
export function portrait(id,renderer,dest){
 const a=agents.get(id)
 if(!a||!dest)return
 const view=new T.Scene(),camera=new T.OrthographicCamera(-1.06,1.06,.81,-.81,.01,8)
 const clone=(a.dog||a.root).clone();clone.position.set(0,0,0);clone.rotation.set(0,-.39,0);clone.visible=true;view.add(clone)
 view.add(new T.HemisphereLight(0xe4eeff,0xd1bbc2,1.62))
 const fill=new T.DirectionalLight(0xffecd4,2);fill.position.set(-2,3,3);view.add(fill)
 camera.position.set(0,1.48,3);camera.lookAt(0,.63,0)
 const w=renderer.domElement.width,h=renderer.domElement.height,S=Math.min(270,w,h)
 renderer.setScissorTest(true);renderer.setScissor(0,0,S,S*.76);renderer.setViewport(0,0,S,S*.76)
 view.background=new T.Color(0x171f2b)
 renderer.render(view,camera)
 dest.getContext('2d').drawImage(renderer.domElement,0,h-S*.76,S,S*.76,0,0,dest.width,dest.height)
 renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight)
 clone.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
}
