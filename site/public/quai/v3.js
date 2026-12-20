import {game} from './moteur.js'
const $=s=>document.querySelector(s), canvas=$('#scene'), screen=canvas.getContext('2d')
let c=screen, seed=9321, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const X=100,Y=100,pi=Math.PI,mid=p=>[p.x*X+50,p.y*Y+50],key=p=>p.x+','+p.y
let engine,s,sel,mode,hover,zoom,ox,oy,motion,fx=[],grid=true,locked=false,walk,ground,cover,lights,epoch=0
const cold='#579dff',hot='#ff776b',sand='#ffbf60',team=u=>u.t==='J'?cold:hot
const rect=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
function line(x,y,a,b,f,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=w;c.strokeStyle=f;c.stroke()}
function oval(x,y,w,h,f){c.beginPath();c.ellipse(x,y,w,h,0,0,pi*2);c.fillStyle=f;c.fill()}
function box(x,y,w,h,f,r=4){c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function text(v,x,y,n,f='#fff'){c.fillStyle=f;c.font='bold '+n+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(v,x,y)}
function grad(y,h,...colors){let g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function glow(x,y,r,f){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,f);g.addColorStop(1,'transparent');rect(x-r,y-r,2*r,2*r,g)}
function layer(scale=1){let a=document.createElement('canvas');a.width=X*engine.N+120;a.height=Y*engine.N+160;a.width*=scale;a.height*=scale;c=a.getContext('2d');c.scale(scale,scale);c.translate(60,80);return a}
function drawLayer(a){c.drawImage(a,-60,-80,X*engine.N+120,Y*engine.N+160)}
const cells=fn=>{for(let y=0;y<engine.N;y++)for(let x=0;x<engine.N;x++)fn(x,y)}
const [props,brick,asphalt]=await Promise.all(['depot','murs','sol'].map(async name=>{
 const a=new Image();a.src=new URL(name+'.webp',import.meta.url);await a.decode();return a
}))
let spans=[]
function masonry(){
 let runs=[]
 for(let [x,y,a,b] of walls().sort((a,b)=>a[1]-b[1]||a[0]-b[0])){
  let vertical=a===x,prev=runs.find(r=>r.v===vertical&&r.a===x&&r.b===y)
  if(prev)Object.assign(prev,{a,b})
  else runs.push({x,y,a,b,v:vertical})
 }
 return runs
}
function terrain(){
 seed=981;ground=layer();lights=[];spans=masonry()
 const w=X*engine.N,h=Y*engine.N
 rect(-60,-80,w+120,h+160,'#101218')
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  c.save();c.translate(i*w,j*h);c.scale(i?-1:1,j?-1:1);c.drawImage(asphalt,0,0,w/2,h/2);c.restore()
 }
 for(let x of [198,1190])for(let y=360;y<920;y+=62)rect(x,y,3,33,'#f0ca814d')
 for(let x of [250,550,1270]){
  for(let d of [0,69])for(let i=0;i<460;i++)rect(x+d+rand()*11,rand()*h,rand()*3,rand()*46,'#05091316')
 }
 cells((x,y)=>{
   if((x*5+y*3)%29===2){
    let a=x*X+17,b=y*Y+16;rect(a,b,39,19,'#10141c');for(let i=1;i<39;i+=4)rect(a+i,b,2,18,'#555863')
   }
   let site=engine.site(x,y)
   if(site){
    let a=x*X,b=y*Y
    rect(a,b,X,Y,'#e2a4431c')
    if(!engine.site(x-1,y)&&!engine.site(x,y-1)){box(a+5,b+5,37,32,'#d7ad64');text(site,a+23,b+21,25,'#271d19')}
    for(let [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])if(!engine.site(x+dx,y+dy)){
      if(dx)rect(a+(dx>0?92:3),b+3,5,Y-6,'#efbf6fb8')
      else rect(a+3,b+(dy>0?92:3),94,5,'#efbf6fb8')
    }
    if(![[0,1],[0,-1],[1,0],[-1,0]].some(([i,j])=>!engine.site(x+i,y+j)))text(site,a+50,b+50,103,'#ffd182ae')
   }
 })
 // Les lampes suivent les travées du terrain. Les reflets reprennent le grain du revêtement.
 for(let {x,y,a,b,v} of spans){
  c.save();c.shadowBlur=23;c.shadowColor='#03040a';c.shadowOffsetX=11;c.shadowOffsetY=-16
  line(x,y,a,b,'#080910bd',18);c.restore()
  if(!v&&a-x>=200)lights.push([x+(a-x)*.25,y],[x+(a-x)*.75,y])
  if(v&&b-y>124)lights.push([x+9,b-40])
 }
 for(let x=80;x<w;x+=370)lights.push([x,2],[x+40,h-14])
 for(let i=0;i<145;i++){
  const r=spans[i%spans.length],x=rand(),ax=i<85?r.x+(r.a-r.x)*x:rand()*w,ay=i<85?r.y+(r.b-r.y)*x:i%2?h:0
  for(let j=0;j<135;j++){
   let d=rand()**1.5*42,t=rand()*pi*2
   oval(ax+d*Math.cos(t),ay+d*Math.sin(t)*.67,rand()*4,rand()*2.5,'#c7d7f32e')
  }
 }
 let tex=c.getImageData(60,80,w,h),D=tex.data
 for(let [x,y] of lights){
  for(let j=Math.max(0,y-76);j<Math.min(h,y+235);j++){
   let dy=j-y,glint=rand()*5-2
   for(let i=Math.max(0,x-183);i<Math.min(w,x+183);i++){
    let dx=i-x,k=(j*w+i)*4
    let z=Math.min(3,(D[k]+D[k+1])*.016)
    let diffuse=Math.exp(-((dx/88)**2+((dy-11)/98)**2))
    let streak=Math.exp(-(((dx+glint+dy*.08)/(11+Math.abs(dy)*.145))**2+(dy/125)**2))
    let light=(diffuse*(.28+.39*z)+streak*z*z*.92)*(dy<0?Math.exp(dy/15):1)
    D[k]+=44*light;D[k+1]+=23*light;D[k+2]+=6*light
   }
  }
 }
 for(let k=0;k<D.length;k+=4){
  const n=(rand()-.5)*17
  D[k]+=n;D[k+1]+=n;D[k+2]+=n
 }
 c.putImageData(tex,60,80)
 for(let y of [-32,h])for(let x=0;x<w;x+=100)c.drawImage(brick,44,393,2080,75,x,y,100,30)
 for(let x of [-26,w])for(let y=0;y<h;y+=76)c.drawImage(brick,40,410,62,236,x,y,25,76)
 c=screen
}
function walls(){return s.walls.map(edge=>{
 let [[a,b],[x,y]]=edge.split('|').map(z=>z.split(',').map(Number))
 let u=Math.max(x,a)*X,v=Math.max(y,b)*Y
 return [u,v,u+(x===a?X:0),v+(y===b?Y:0)]
})}
import {V,cam,scene,render,build,floor,updateScene} from './env.js'
import * as T from './three.js'
const center=V(8.5,0,7.5),ray=new T.Raycaster(),plane=new T.Plane(V(0,1,0),0)
let overlay,board,drag
const fit=()=>Math.min(innerWidth/2280,(innerHeight-180)/1830)
const active=()=>s.units.filter(u=>u.hp>0)
function camera(z,p=sel){
 zoom=Math.max(fit(),Math.min(3,z))
 if(p)center.set(p.x+.5,0,p.y+.5)
 if(zoom===fit())center.set(8.5,0,9.3)
 center.x=Math.min(17,Math.max(0,center.x));center.z=Math.min(17,Math.max(0,center.z))
 const r=innerHeight/(200*zoom*Math.tan(cam.fov*pi/360)),angle=54*pi/180
 cam.position.copy(center).add(V(0,r*Math.sin(angle),r*Math.cos(angle)))
 cam.lookAt(center);cam.updateMatrixWorld();dirty=true
}
function project(x,y,z){
 let p=V(x,y,z).project(cam);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
}
function groundPoint(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 return ray.ray.intersectPlane(plane,V())
}
function resize(){
 let d=Math.min(devicePixelRatio,1.6,Math.sqrt((navigator.maxTouchPoints?1550000:3000000)/(innerWidth*innerHeight)))
 canvas.width=innerWidth*d;canvas.height=innerHeight*d;screen.setTransform(d,0,0,d,0,0)
 render.setPixelRatio(d);render.setSize(innerWidth,innerHeight,false)
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();camera(zoom,null)
}
function init(){
 terrain();let a=document.createElement('canvas');a.width=a.height=1700
 a.getContext('2d').drawImage(ground,-60,-80);floor(a,0)
 build({spans,props,brick,asphalt,lights,engine,s})
 board=document.createElement('canvas');board.width=board.height=1700;overlay=floor(board,.008,true)
}
function obstacles(){dirty=true}
let looks={},dirty=true,last=0,waitId
const pos=p=>String.fromCharCode(65+p.x)+(p.y+1)
function notice(msg){$('#toast').textContent=msg;clearTimeout(waitId);waitId=setTimeout(()=>$('#toast').textContent='',2500)}
import {animate} from './agents.js'
function tile(x,y,tone,fill=.18,w=2){
 c.save();c.translate(x*100+2,y*100+2)
 let dx=x-sel.x,dy=y-sel.y,k=mode==='shoot'&&Math.abs(dx)===Math.abs(dy)&&dx?24:0
 c.beginPath()
 if(dx*dy>0){c.moveTo(0,0);c.lineTo(96-k,0);c.lineTo(96,k);c.lineTo(96,96);c.lineTo(k,96);c.lineTo(0,96-k)}
 else{c.moveTo(k,0);c.lineTo(96,0);c.lineTo(96,96-k);c.lineTo(96-k,96);c.lineTo(0,96);c.lineTo(0,k)}
 c.closePath();c.globalAlpha=fill;c.fillStyle=tone;c.fill();c.globalAlpha=.89;c.lineWidth=w;c.strokeStyle=tone;c.stroke();c.restore()
}
function tactics(units,deploy,playing){
 c=board.getContext('2d');c.clearRect(0,0,1700,1700)
 if(grid)for(let i=0;i<=17;i++){line(i*100,0,i*100,1700,'#e5e3d744',1.72);line(0,i*100,1700,i*100,'#e5e3d744',1.72)}
 if(deploy)cells((x,y)=>{if(engine.spawn(sel.t===s.attack,x,y))tile(x,y,team(sel),.27)})
 if(playing&&sel?.hp){
  for(let u of units)if(u.watch!=null)for(let k of engine.watchCells(u,u.watch))tile(...k.split(',').map(Number),sand,.18)
  if(mode==='move')for(let [k,path] of walk)tile(...k.split(',').map(Number),cold,path.length===1?.26:.12,1.35)
  if(mode==='shoot'||mode==='burst'||mode==='knife'||mode==='vision'){
   cells((x,y)=>{
    let p={x,y}
    if(mode==='vision'?engine.ray(sel,p):engine.shotRange(sel,p,mode))tile(x,y,cold,.14)
    if(mode!=='vision'&&engine.canAttack(sel,p,mode))tile(x,y,hot,.36,4)
   })
  }
  if(mode==='watch')for(let d=0;d<8;d++)if(engine.canWatchDirection(sel,d)){
    for(let k of engine.watchCells(sel,d))tile(...k.split(',').map(Number),sand,hover&&engine.direction(sel,hover)===d?.48:.12)
  }
  if(hover){
   const path=mode==='move'&&walk.get(key(hover))
   if(path){let a=sel;for(let p of path){line(...mid(a),...mid(p),'#b2edff',4);oval(...mid(p),5,5,'#fff');a=p}}
   if(['shoot','burst','knife','vision'].includes(mode)){
    if(mode!=='vision'&&engine.at(hover.x,hover.y)?.t!==sel.t&&engine.at(hover.x,hover.y))tile(hover.x,hover.y,hot,.23,3)
    c.setLineDash(mode==='vision'?[9,6]:[]);line(...mid(sel),...mid(hover),mode==='vision'&&engine.ray(sel,hover)?cold:'#ed372990',5);c.setLineDash([])
   }
  }
 }
 if(sel?.hp){
  c.save();c.shadowColor='#fff9ed99';c.shadowBlur=10
  tile(sel.x,sel.y,'#fff9ee',.11,3.4);c.restore()
 }
 if(hover)tile(hover.x,hover.y,'#fff',.04)
 overlay.needsUpdate=true;c=screen
}
function frame(t){
 requestAnimationFrame(frame)
 if(!dirty&&!motion&&!fx.length&&t-last<40)return
 const dt=Math.min(.18,(t-last)/1000);last=t
 const deploy=s.stage==='deploy',playing=s.stage==='play',units=active().filter(u=>!deploy||u.t===s.shopTeam)
 render.shadowMap.needsUpdate=!!(dirty||motion||fx.length)
 if(dirty){tactics(units,deploy,playing);updateScene(s,units,hover,center);dirty=false}
 fx=fx.filter(e=>t<e.start+e.life)
 let labels=animate(t,dt,units,sel,hover,mode,looks,motion,fx,engine.dirs)
 render.render(scene,cam)
 c=screen;c.clearRect(0,0,innerWidth,innerHeight)
 const mark=(p,name,color)=>{if(engine.at(p.x,p.y))return
  let [x,y]=project(p.x+.5,.04,p.y+.5)
  box(x-20,y-12,40,24,'#0e111be8');text(name,x,y,12,color)}
 if(s.brief&&!engine.at(engine.CASH.x,engine.CASH.y)){let [x,y]=project(engine.CASH.x+.5,.18,engine.CASH.y+.5);text('500 €',x,y,Math.min(14,Math.max(9,zoom*9)),sand)}
 if(s.bomb)mark(s.bomb,'⚠',hot)
 for(let o of s.drops)mark(o,o.k.slice(0,5),sand)
 for(let {u,x,z} of labels){
  let [a,b]=project(x-Math.min(.295,zoom*.24),0,z+.265)
  c.save();c.translate(a,b);let k=Math.max(.7,Math.min(1,zoom*1.6));c.scale(k,k)
  box(-25,-6,50,16,'#080d16ef');text(u.id,-14,2,11,team(u))
  for(let i=0;i<2;i++)rect(-2+12*i,-2,10,5,i<u.hp?team(u):'#323640')
  for(let i=0;i<u.armor;i++)rect(-2+12*i,4,10,2,'#ede5d7')
  c.restore()
  if(sel&&u.t!==sel.t&&['burst','shoot','knife'].includes(mode)&&engine.canAttack(sel,u,mode)){
   let [r,v]=project(x,1.53,z);c.save();c.translate(r,v-13);c.rotate(pi/4);rect(-12,-12,24,24,'#0d0e13');rect(-10,-10,20,20,hot);c.rotate(-pi/4);text('!',0,0,19,'#101119');c.restore()
  }
 }
 if(hover&&sel&&mode==='shoot'&&engine.at(hover.x,hover.y)&&engine.at(hover.x,hover.y).t!==sel.t&&!engine.canAttack(sel,hover,mode)){
  let dx=Math.abs(sel.x-hover.x),dy=Math.abs(sel.y-hover.y)
  let [x,y]=project(hover.x+.5,1.43,hover.y+.64)
  c.save();c.translate(x,y-11);c.rotate(pi/4);rect(-12,-12,24,24,'#0d0e13');rect(-10,-10,20,20,'#ef5945');c.rotate(-pi/4);text('!',0,0,18,'#0d0e13');c.restore()
  if(innerWidth>=840&&x>350){
   c.save();c.translate(20,88);box(0,0,288,104,'#0b0c0ef2',4);c.strokeStyle='#ffffff54';c.strokeRect(0,0,288,104)
   text('×',24,23,29,hot);text('Tir impossible',114,24,20,hot)
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    rect(31+i*13,63+j*13,11,11,i||j?'#5092ef53':'#ddd6')
    if(i||j){c.strokeStyle='#609effa8';c.strokeRect(31+i*13,63+j*13,11,11)}
   }
   c.textAlign='left';c.fillStyle='#eee';c.font='16px system-ui'
   c.fillText(dx&&dy&&dx!==dy?'La cible est hors des':'Vérifie la portée et',79,63)
   c.fillText(dx&&dy&&dx!==dy?'8 directions de tir.':'la ligne de vue.',79,85);c.restore()
  }
 }
 for(let e of fx){
  let f=(t-e.start)/e.life;if(f<0||e.dead)continue
  let [x,y]=project(e.b.x+.5,.83,e.b.y+.72)
  c.save();c.globalAlpha=1-f
  if(e.kind==='shot'){
   let [i,j]=project(e.a.x+.5,.83,e.a.y+.72)
   line(i+(x-i)*.21,j+(y-j)*.21,x,y,'#ffd678',3);glow(x,y,43,'#ffb44c')
  }else if(e.txt){box(x-24,y-74-f*33,48,25,'#101217');text(e.txt,x,y-62-f*33,17,hot)}
  c.restore()
 }
}
const names={J:'Jerry',B:'Barry'}
function ui(){
 dirty=true
 let t=s.stage==='deploy'?s.shopTeam:s.turn
 if(!sel?.hp||sel.t!==t)sel=active().find(u=>u.t===t)
 walk=sel&&engine.canStartWalk(sel)?engine.legal(sel):new Map()
 $('#info').innerHTML='<b style="color:'+(t==='B'?hot:cold)+'">'+names[t]+'</b> '+s.ap+' PA <small>• '+s.tours+' tours · '+(s.bomb?'Désamorçage':'Pose')+'</small>'
 const bar=$('footer');bar.replaceChildren()
 function button(str,callback,id,off=false){
  let b=document.createElement('button');b.textContent=str;b.disabled=off;b.className=id===mode?'sel':'';b.onclick=()=>{if(!locked)callback()};bar.append(b)
 }
 if(!['deploy','play'].includes(s.stage)){
  $('#hint').textContent='Fin de manche · '+(names[s.roundWinner]||'Égalité')
  button('Rejouer',()=>start(false));return
 }
 let u=sel
 bar.innerHTML='<div id="unit"><b style="color:'+team(u)+'">'+u.id+' · '+u.w+'</b><br><small>'+u.hp+' PV · '+u.armor+' ARM '+u.inv.join(' ')+'</small></div>'
 if(s.stage==='deploy'){
  $('#hint').textContent='Choisis une unité puis une case colorée pour la placer.'
  button('Valider '+names[t],()=>{engine.apply(t,{op:'deployDone'});sel=null;ui();camera(fit())});return
 }
 for(let [id,name] of [['move','Marche'],['shoot','Tir'],['knife','Couteau'],['burst','Rafale'],['watch','Surveillance'],['vision','Vue']]){
  if(id==='burst'&&u.w!=='Assaut')continue
  button(name,()=>{mode=id;ui()},id,id==='watch'&&!engine.canWatch(u)||id==='burst'&&s.ap<2||!s.ap&&!['move','vision'].includes(id))
 }
 if(s.walk)button('Stop',()=>act({op:'walkDone'}))
 if(engine.peutRecharger(u))button('Recharger',()=>act({op:'reload'}))
 if(engine.carry(u)&&engine.site(u.x,u.y))button('Poser',()=>act({op:'plant'}))
 if(s.bomb&&u.inv.includes('Kit')&&key(s.bomb)===key(u))button('Désamorcer',()=>act({op:'defuse'}))
 if(s.brief&&key(u)===key(engine.CASH))button('Mallette',()=>act({op:'cash'}))
 for(let o of s.drops.filter(o=>key(o)===key(u)))button('+ '+o.k,()=>act({op:'pickup',k:o.k}))
 if(engine.canPass())button('Fin',()=>act({op:'end'}))
 $('#hint').textContent=({move:'Déplacement · '+engine.movementLeft(u)+(engine.movementLeft(u)===1?' case':' cases')+'   /   Glisser pour explorer',shoot:'Tir · portée '+engine.W[u.w].r,knife:'Choisis une cible au contact',burst:'Rafale · 2 actions',watch:'Choisis une direction orange',vision:'Lignes de vue · 8 directions'})[mode]
}
async function act(a){
 let token=epoch,u=sel,old=s.turn,paths=a.op==='move'?walk.get(key(a)):[a]
 if(!paths)return notice('Case inaccessible')
 locked=true
 try{
 for(let q of paths){
  let prev={...u},before=active().map(v=>({...v}))
  engine.apply(old,{id:u.id,...a,...q})
  let events=engine.events().concat(engine.trace().flatMap(v=>v.steps.flatMap(k=>k.events)))
  let move=a.op==='move',shot=a.op==='attack',ms=move?310:shot?420:40
  if(move)looks[u.id]=[u.x-prev.x,u.y-prev.y]
  if(shot)looks[u.id]=[a.x-u.x,a.y-u.y]
  obstacles();walk=new Map();let start=performance.now();dirty=true
  for(let e of events)fx.push({...e,start:start+(move?160:130),life:e.kind==='shot'?190:710})
  for(let v of before)if(!engine.unit(v.id)?.hp)fx.push({dead:{...v,...(u.id===v.id?{x:u.x,y:u.y}:{})},start:start+115,life:610})
  await new Promise(resolve=>{
    function tick(now){
     if(token!==epoch)return resolve()
     const p=Math.max(0,Math.min(1,(now-start)/ms))
     if(move||shot)motion={type:move?'move':'shot',blade:a.k==='knife',target:shot?a:null,id:u.id,p,dx:(prev.x-u.x)*X,dy:(prev.y-u.y)*Y}
     if(p<1)requestAnimationFrame(tick);else resolve()
    }requestAnimationFrame(tick)
  })
  if(token!==epoch)return
  motion=null
  if(s.turn!==old||!u.hp||s.stage!=='play')break
 }
 }catch(e){notice(e.message)}
 if(token!==epoch)return
 locked=false;mode='move';hover=null
 if(old!==s.turn){sel=null;notice('Au tour des '+names[s.turn])}
 ui()
 if(sel&&s.stage==='play'){
   let [x,y]=project(sel.x+.5,0,sel.y+.5)
   if(x<42||x>innerWidth-58||y<115||y>innerHeight-115)camera(zoom)
 }
}
function tap(p){
 if(locked||!p||!sel)return
 let v=engine.at(p.x,p.y)
 if(v&&v.t===sel.t){sel=v;mode='move';ui();return}
 if(s.stage==='deploy'){try{engine.apply(s.shopTeam,{id:sel.id,op:'deploy',...p});ui()}catch{notice('Choisis une case de déploiement libre')}return}
 if(s.stage!=='play')return
 if(mode==='vision')return notice(engine.ray(sel,p)?'Ligne de vue dégagée':'Hors ligne de vue')
 if(mode==='watch'){
  let d=engine.direction(sel,p)
  if(!engine.canWatchDirection(sel,d))return notice('Surveillance impossible · cible déjà en ligne de tir ou direction invalide')
  if(!engine.watchCells(sel,d).includes(key(p)))return notice('Choisis une direction disponible')
  return act({op:'watch',d})
 }
 if(mode==='move'&&!v)return act({op:'move',...p})
 let k=mode==='move'?'shoot':mode
 if(!engine.canAttack(sel,p,k)){
  let dx=Math.abs(sel.x-p.x),dy=Math.abs(sel.y-p.y)
  return notice(dx&&dy&&dx!==dy?'✕  Tir impossible · la cible est hors des 8 directions':!engine.ray(sel,p)?'✕  Tir impossible · ligne de vue bloquée':'✕  Vérifie la portée, la cible et le chargement')
 }
 act({op:'attack',k,...p})
}
function start(deploy,alley=false){
 epoch++;motion=null;locked=false;fx=[];looks={};hover=null;mode='move';notice('')
 engine=game(null,{mode:'tours'});s=engine.get()
 for(let t of ['J','B']){
  for(let [n,k] of [[1,'Assaut'],[1,'Légère'],[2,'Pompe']])engine.apply(t,{op:'buy',id:t+n,k})
  engine.apply(t,{op:'shopDone'})
 }
 if(!deploy){
  for(let t of ['J','B'])engine.apply(t,{op:'deployDone'})
  // Instantané de démonstration en milieu de manche, sans altération du terrain.
  const positions=alley?{B:[[10,6],[15,7],[4,10],[14,4],[4,13]],J:[[9,9],[3,11],[14,8],[2,3],[14,10]]}:{B:[[8,7],[12,8],[6,10],[14,4],[4,13]],J:[[5,7],[5,11],[11,8],[2,3],[14,10]]}
  for(let u of s.units)[u.x,u.y]=positions[u.t][Number(u.id[1])-1]
 }
 if(alley){
  for(let id of ['B4','B5'])engine.apply('B',{op:'watch',id,d:0})
  looks.J1=[1,-3];looks.B1=[-.26,1];mode='shoot';hover={x:10,y:6}
 }
 sel=engine.unit((deploy?'J':s.turn)+'1')
 if(!ground)init();obstacles();ui();camera(deploy?fit():Math.min(innerWidth/920,innerHeight/639))
 if(alley){center.set(9.58,0,7.99);camera(Math.min(innerWidth/805,innerHeight/543),null)}
}

function point(e){
 for(let u of active()){
  if(u===sel||s.stage==='deploy'&&u.t!==s.shopTeam)continue
  let [a,b]=project(u.x+.5,1.14,u.y+.63)
  if(Math.hypot(e.clientX-a,e.clientY-b)<zoom*19)return {x:u.x,y:u.y}
 }
 let p=groundPoint(e),x=Math.floor(p.x),y=Math.floor(p.z)
 return x>=0&&y>=0&&x<engine.N&&y<engine.N?{x,y}:null
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,p:groundPoint(e)}}
canvas.onpointermove=e=>{
 if(drag&&(drag.pan||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)){
  drag.pan=true;center.add(drag.p.clone().sub(groundPoint(e)));camera(zoom,null);hover=null
 }else{
  let q=point(e);if(hover?.x===q?.x&&hover?.y===q?.y)return
  hover=q
 }
 dirty=true
}
canvas.onpointerup=e=>{if(drag&&!drag.pan)tap(point(e));drag=null}
canvas.onpointercancel=()=>drag=null
canvas.onwheel=e=>{
 e.preventDefault();let p=groundPoint(e);camera(zoom*Math.exp(-e.deltaY*.001),null)
 center.add(p.sub(groundPoint(e)));camera(zoom,null)
}
$('#alley').onclick=()=>start(false,true)
$('#restart').onclick=()=>start(false);$('#spawn').onclick=()=>start(true)
$('#plus').onclick=()=>camera(zoom*1.35);$('#minus').onclick=()=>camera(zoom/1.35)
$('#focus').onclick=()=>camera(Math.max(zoom,Math.min(2.35,innerHeight/417)))
$('#all').onclick=()=>camera(fit());$('#grid').onclick=()=>{grid=!grid;dirty=true}
window.onresize=resize;start(false,location.hash==='#ruelle');resize();requestAnimationFrame(frame);$('#loader').remove()
