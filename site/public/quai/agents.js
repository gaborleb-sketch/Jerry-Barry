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
 for(let a of agents.values())a.root.visible=false
 const labels=[]
 function pose(u,death=0){
  if(!agents.has(u.id))agents.set(u.id,make(u))
  let a=agents.get(u.id),{root,body,head,arms,legs,armor,weapons,fire}=a
  let m=motion?.id===u.id?motion:null,p=m?.p||0,run=m?.type==='move',shoot=m?.type==='shot'
  let blade=m?.blade||(!shoot&&u===sel&&mode==='knife'),aim=shoot?m.target:(u===sel&&hover&&['burst','shoot','knife','vision','watch'].includes(mode)?hover:null)
  const facing=aim&&(aim.x!==u.x||aim.y!==u.y)?[aim.x-u.x,aim.y-u.y]:u.watch!=null?dirs[u.watch]:looks[u.id]
  if(facing){
   let d=Math.atan2(facing[0],facing[1])-a.angle
   a.angle+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*(shoot?42:19)))
  }
  let phase=run?Math.sin(2*pi*p):0,kick=shoot?Math.sin(pi*p)**3:0
  let x=u.x+.5+(run?m.dx*(1-p)/100:0),z=u.y+.5+(run?m.dy*(1-p)/100:0)
  root.visible=true;root.position.set(x,.023,z+.125);root.rotation.set(0,a.angle,-death*pi*.485,'YXZ')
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
  let pistol=gun===weapons.Pistolet,raised=aim||u.watch!=null
  let h=gun.g
  h.position.set(-.065,raised?.278:.184,(pistol?.29:.226)-kick*.071+(blade?.18*kick:0))
  h.rotation.set(raised?-.14-kick*.19:.74+phase*.15,raised?.065:(pistol?.31:.58)*(Math.sin(a.angle)<0?-1:1),blade?.7:0,'YXZ')
  h.updateMatrix()
  for(let {pose,i,hand} of arms){
   let shoulder=V(i*.111,.315,.01),grip=V(i*.024,-.033,i<0?0:gun.support).applyMatrix4(h.matrix)
   if(blade&&i>0)grip.set(.175,.145,.16)
   let elbow=shoulder.clone().lerp(grip,.48)
   elbow.add(V(i*.07,-Math.max(.05,.226-shoulder.distanceTo(grip)*.37),-.044))
   pose(shoulder,grip,elbow);hand.position.copy(grip)
  }
  fire.visible=!!(shoot&&!blade&&p>.27&&p<.65)
  if(fire.visible)fire.position.set(0,.026,gun.tip+.034).applyMatrix4(h.matrix)
  if(!death)labels.push({u,x,z})
 }
 for(let u of units)pose(u)
 for(let e of fx)if(e.dead&&t<e.start+e.life)pose(e.dead,Math.max(.001,(t-e.start)/e.life))
 return labels
}
