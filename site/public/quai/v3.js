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
  for(let u of units)if(u.watch!=null)for(let k of engine.watchCells(u,u.watch)){
   const [x,y]=k.split(',').map(Number)
   tile(x,y,team(u),.23,2.4)
   for(let i=8;i<90;i+=16)line(x*100+i,y*100+10,x*100+i+6,y*100+19,team(u),2)
  }
  if(aimed())cells((x,y)=>{if(legalTarget({x,y}))tile(x,y,'#7efac2',.24)})
  if(rope)for(let p of rope.path)tile(p.x,p.y,sand,.4)
  for(let o of s.effects)for(let k of o.cells)tile(...k.split(',').map(Number),o.type==='fire'?'#ff602e':'#c6daea',.52)
  for(let p of [...s.pieges,...s.pending])tile(p.x,p.y,hot,.31)
  for(let a of piles())tile(a[0].x,a[0].y,'#98e2ff',.1)
  if(s.brief)tile(engine.CASH.x,engine.CASH.y,sand,.08)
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
   if(path){let a=sel;for(let p of path){
    let danger=units.some(v=>v.t!==sel.t&&v.watch!=null&&engine.watchCells(v,v.watch).includes(key(p)))
    line(...mid(a),...mid(p),danger?hot:'#b2edff',4);oval(...mid(p),5,5,danger?hot:'#fff');a=p}}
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
 if(s.stage==='shop')return
 if(!dirty&&!motion&&!fx.length&&t-last<40)return
 const dt=Math.min(.18,(t-last)/1000);last=t
 const deploy=s.stage==='deploy',playing=s.stage==='play',units=active().filter(u=>!deploy||u.t===s.shopTeam)
 render.shadowMap.needsUpdate=!!(dirty||motion||fx.length)
 if(dirty){drops([...piles().map(a=>a[0]),...s.pieges,...s.pending.map(o=>({...o,k:o.type}))],engine.W);tactics(units,deploy,playing);updateScene(s,units,hover,center);dirty=false}
 fx=fx.filter(e=>t<e.start+e.life)
 let labels=animate(t,dt,units,sel,hover,mode,looks,motion,fx,engine.dirs)
 if(portraitId&&!$('#sheet').hidden){portrait(portraitId,render,$('#portrait'));portraitId='';render.shadowMap.needsUpdate=true}
 render.render(scene,cam)
 c=screen;c.clearRect(0,0,innerWidth,innerHeight)
 floorLabels()
 if(s.bomb)tag(s.bomb,'Bombe posée',hot,.22,-9)
 for(let {u,muzzle} of labels)laser(u,muzzle,t)
 for(let {u,x,z} of labels){
  let [a,b]=project(x-Math.min(.295,zoom*.24),0,z+.265)
  c.save();c.translate(a,b);let k=Math.max(.7,Math.min(1,zoom*1.6));c.scale(k,k)
  box(-25,-6,50,zoom<.69?16:29,'#080d16ef');text(u.id,-14,2,11,team(u))
  if(zoom>=.69)text((u.watch!=null?'◉ ':'')+u.w,0,16,10,'#f8f2e8')
  for(let i=0;i<2;i++)rect(-2+12*i,-2,10,5,i<u.hp?team(u):'#323640')
  for(let i=0;i<u.armor;i++)rect(-2+12*i,4,10,2,'#ede5d7')
  c.restore()
  if(sel&&u.t!==sel.t&&['burst','shoot','knife'].includes(mode)&&engine.canAttack(sel,u,mode)){
   let [r,v]=project(x,1.53,z);c.save();c.translate(r,v-13);c.rotate(pi/4);rect(-12,-12,24,24,'#0d0e13');rect(-10,-10,20,20,hot);c.rotate(-pi/4);text('!',0,0,19,'#101119');c.restore()
  }
 }
 if($('#sheet').hidden&&hover&&sel&&mode==='shoot'&&engine.at(hover.x,hover.y)&&engine.at(hover.x,hover.y).t!==sel.t&&!engine.canAttack(sel,hover,mode)){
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
  if(e.kind==='lasso'||e.kind==='taser'){
   let [ax,ay]=project(e.a.x+.5,.83,e.a.y+.72)
   line(ax,ay,x,y,e.kind==='lasso'?sand:'#71faff',3)
   glow(x,y,42,e.kind==='lasso'?'#f8b45a':'#63deff')
  }
  if(['mine','belt','beltShot','explosion'].includes(e.kind))glow(x,y,96,'#ff9126')
  if(e.kind==='shot'){
   let [i,j]=project(e.a.x+.5,.83,e.a.y+.72)
   line(i+(x-i)*.21,j+(y-j)*.21,x,y,'#ffd678',3);glow(x,y,43,'#ffb44c')
  }else if(e.txt){box(x-24,y-74-f*33,48,25,'#101217');text(e.txt,x,y-62-f*33,17,hot)}
  c.restore()
 }
}
import {drops,portrait} from './agents.js'
let inspect=null,manual=false,held=false,gearPin=localStorage.getItem('quai.gear')==='1',tabPin=localStorage.getItem('quai.tab')==='1',portraitId='',longTimer,consumed=false,chosen='',rope=null
const display=k=>k==='Dopant'?'Stéroïde':k||'Vide'
const own=()=>s.stage==='deploy'||s.stage==='shop'?s.shopTeam:s.turn
const visible=u=>u?.hp>0&&(!['deploy','shop'].includes(s.stage)||u.t===own())
const life=u=>u.hp+' PV · '+u.armor+' ARM'
const status=u=>[u.watch!=null?'Surveillance':'',u.blind?'Aveuglé':'',u.dope?'Stéroïde':'',u.tase?'Neutralisé':'',!u.loaded?'À recharger':''].filter(Boolean).join(' · ')||'Disponible'
const onFloor=p=>s.drops.filter(o=>key(o)===key(p))
const cashAt=p=>s.brief&&key(p)===key(engine.CASH)
function floorInfo(p){
 const loot=onFloor(p)
 return (cashAt(p)?'<div class="slot"><em>Mallette · '+engine.CASH.reward+' €</em><small>Sur la case · '+engine.CASH.cost+' PA</small></div>':'')+(loot.length?'<div class="slot"><small>AU SOL · '+loot.length+'</small>'+loot.map(o=>display(o.k)).join(' · ')+'</div>':'')
}
function details(u,full){
 let html='<div class="row4"><b style="color:'+team(u)+'">'+names[u.t]+' '+u.id.slice(1)+'</b><strong>'+life(u)+'</strong></div>'
 if(full)html+='<canvas id="portrait" width="270" height="205"></canvas>'
 html+='<div class="slot"><small>ARME　·　'+engine.W[u.w].r+(engine.W[u.w].r===1?' CASE':' CASES')+'</small><strong>'+u.w+'</strong>　'+(u.loaded?'':'↻')+'</div>'
 if(full)html+='<div class="slot"><small>ARMURE</small>'+(['Aucune','Légère','Lourde'][u.armor]||u.armor)+'</div>'
 for(let i=0;i<2;i++)html+='<div class="slot"><small>EMPLACEMENT '+(i?'B':'A')+'</small>'+display(u.inv[i])+'</div>'
 return html+'<em>'+status(u)+'</em>'+floorInfo(u)
}
function sheet(){
 let u=engine.unit(inspect)||sel,p=$('#sheet')
 p.hidden=!(gearPin||manual)||!visible(u)||s.stage==='shop'
 $('#equipment').classList.toggle('sel',!p.hidden)
 if(p.hidden)return
 p.style.setProperty('--team',team(u));p.innerHTML='<div class="row4" style="margin-bottom:10px"><button id="swing" title="Changer de côté">⇄</button><button id="stick"  class="'+(gearPin?'sel':'')+'">'+(gearPin?'Désépingler':'Épingler')+'</button><button id="closeGear" aria-label="Fermer">×</button></div>'+details(u,true)
 portraitId=u.id
 $('#swing').onclick=()=>p.classList.toggle('right')
 $('#stick').onclick=()=>{gearPin=!gearPin;manual=gearPin;localStorage.setItem('quai.gear',+gearPin);sheet()}
 $('#closeGear').onclick=()=>{manual=gearPin=false;localStorage.setItem('quai.gear','0');sheet()}
}
function inspection(u){inspect=u.id;manual=true;sheet()}
$('#equipment').onclick=()=>{if(!$('#sheet').hidden)$('#closeGear').click();else if(sel)inspection(sel)}
function peek(e){
 let el=$('#peek'),u=hover&&engine.at(hover.x,hover.y),body=hover&&s.stage==='play'?(visible(u)?details(u,false):floorInfo(hover)):''
 el.hidden=!body||!!drag||!$('#tac').hidden
 if(el.hidden)return
 el.innerHTML=body
 el.style.left=Math.max(3,e.clientX+240>innerWidth?e.clientX-230:e.clientX+19)+'px'
 el.style.top=Math.max(5,Math.min(innerHeight-el.offsetHeight-9,e.clientY+16))+'px'
}
function tactical(){
 let p=$('#tac')
 p.classList.toggle('pin',tabPin&&!held)
 p.hidden=!(held||tabPin)||s.stage==='shop'
 $('#view').classList.toggle('sel',!p.hidden)
 if(p.hidden)return
 p.innerHTML='<div class="row4"><b>ÉQUIPEMENTS　/　MANCHE '+s.round+'</b><button id="unpinTab">'+(tabPin?'Fermer':'Épingler')+'</button></div><table><tr><th>UNITÉ</th><th>ÉTAT</th><th>ARME</th><th>A</th><th>B</th><th>STATUT</th></tr>'+s.units.filter(u=>visible(u)||!u.hp&&s.stage==='play').map(u=>'<tr><td style="color:'+team(u)+'">'+u.id+'</td>'+(u.hp?'<td>'+life(u)+'</td><td>'+u.w+'</td><td>'+display(u.inv[0])+'</td><td>'+display(u.inv[1])+'</td><td>'+status(u)+'</td>':'<td colspan="5">Éliminé</td>')+'</tr>').join('')+'</table><p>Au sol　'+[s.brief?pos(engine.CASH)+' · '+engine.CASH.reward+' €':'',...s.drops.map(o=>pos(o)+' · '+display(o.k))].filter(Boolean).join('　')+'</p>'
 $('#unpinTab').onclick=()=>$('#view').click()
}
$('#view').onclick=()=>{tabPin=!tabPin;held=false;localStorage.setItem('quai.tab',+tabPin);tactical()}
window.onkeydown=e=>{
 if(e.key==='Tab'&&!e.shiftKey&&s.stage==='play'&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();held=true;tactical()}
 if(e.key==='Escape'){held=tabPin=false;localStorage.setItem('quai.tab',0);tactical();mode='move';rope=null;ui()}
}
window.onkeyup=e=>{if(e.key==='Tab'){held=false;tactical()}}
window.onblur=()=>{held=false;tactical()}
function stash(){
 let p=$('#shop'),t=own(),u=sel
 function change(a){try{engine.apply(t,{id:u.id,...a});if(a.op==='shopDone'){sel=null;inspect=null;camera(fit())}ui()}catch(e){notice(e.message)}}
 p.innerHTML='<div class="row4"><h3 style="color:'+team(u)+'">'+names[t]+'　/　Arsenal　<em>'+s.money[t]+' €</em></h3><div><button id="undo">Annuler les achats</button><button id="valid" class="sel">Valider '+names[t]+'</button></div></div><div id="roster"></div><p>'+u.w+'　·　'+life(u)+'　·　'+[display(u.inv[0]),display(u.inv[1])].join(' / ')+'</p>'
 for(let v of s.units.filter(o=>o.t===t&&!o.dog)){
  const b=document.createElement('button');b.innerHTML=v.id+'　'+v.w+'<small>'+v.inv.map(display).join(' · ')+'</small>';b.className=v===u?'sel':'';b.onclick=()=>{sel=v;ui()};$('#roster').append(b)
 }
 const guns=Object.fromEntries(Object.entries(engine.W).filter(([k])=>k!=='Chien').map(([k,o])=>[k,o.p]))
 for(let [label,items] of [['Armes',guns],['Accessoires et armures',{...engine.ARMURES,...engine.accessories,...engine.OBJETS}]]){
  let h=document.createElement('h3');h.textContent=label;p.append(h)
  const row=document.createElement('div');row.className='goods';p.append(row)
  for(let [k,price] of Object.entries(items)){
   let b=document.createElement('button');b.disabled=price>s.money[t]||k===u.w||((k in engine.accessories||k in engine.OBJETS)&&engine.free(u)<=0)
   b.innerHTML=display(k)+'<small>'+price+' €</small>';b.onclick=()=>change({op:'buy',k});row.append(b)
  }
 }
 const to=document.createElement('select')
 for(let v of s.units.filter(o=>o.t===t&&!o.dog&&o!==u))to.add(new Option(v.id,v.id))
 p.append('Transférer à ',to)
 for(let [i,k] of [u.w,'Armure',...u.inv].entries()){
  const b=document.createElement('button');b.textContent=display(k);b.onclick=()=>change({op:'transfer',to:to.value,kind:i===0?'weapon':i===1?'armor':'item',index:i-2});p.append(b)
 }
 $('#undo').onclick=()=>change({op:'shopReset'});$('#valid').onclick=()=>change({op:'shopDone'})
}
$('#buy').onclick=()=>start(false,false,true)
function piles(){
 let all=new Map()
 for(let o of s.drops){
  let id=key(o)
  if(!all.has(id))all.set(id,[])
  all.get(id).push(o)
 }
 return [...all.values()]
}
function tag(p,label,color,height=.1,offset=0){
 const [x,y]=project(p.x+.5,height,p.y+.5)
 c.save();c.font='bold 11px system-ui';let width=c.measureText(label).width+14
 box(x-width/2,y+offset-9,width,18,'#090e16ef')
 text(label,x,y+offset,11,color);c.restore()
}
function floorLabels(){
 if(s.brief)tag(engine.CASH,engine.CASH.reward+' €',sand,0,Math.max(14,zoom*33))
 for(let a of piles()){
  let p=a[0],under=engine.at(p.x,p.y)
  tag(p,(under===sel?'↓ ':'')+display(p.k)+(a.length===2?' · '+display(a[1].k):a.length>2?' +'+(a.length-1):''),under===sel?'#86f4a1':'#9ae3ff',under?1.57:0,under?-10:Math.max(12,zoom*28))
 }
 for(let o of s.pieges)tag(o,o.k+(!o.arme&&o.k==='Mine'?' ◷':''),hot)
 for(let o of s.pending)tag(o,o.type+' ◷',sand)
}
function laser(u,muzzle,t){
 if(u.watch==null||!muzzle)return
 const cells=engine.watchCells(u,u.watch)
 if(!cells.length)return
 const [x,y]=cells.at(-1).split(',').map(Number)
 const [a,b]=project(muzzle.x,muzzle.y,muzzle.z),[i,j]=project(x+.5,.56,y+.5)
 c.save();c.shadowColor=team(u);c.shadowBlur=12;c.globalAlpha=.89+.11*Math.sin(t*.006)
 line(a,b,i,j,u.t==='J'?'#3b99ff':'#ff2525',5);line(a,b,i,j,'#fff',1);oval(i,j,5,5,team(u));oval(i,j,2,2,'#fff')
 c.restore()
}
const grenades=['Molotov','Explosive','Fumigène','Flashbang']
function legalTarget(p){
 let u=sel
 if(mode==='item')return rope?engine.cheminLasso(engine.at(rope.x,rope.y),[...rope.path,p]):engine.cibleObjet(u,chosen,p)
 if(mode==='grenade')return !engine.gene(u)&&engine.man(u,p)>0&&engine.man(u,p)<=4&&!engine.solid(p.x,p.y)
 if(mode==='demonter')return engine.peutDemonter(u,p)
 if(mode==='poing')return engine.canAttack(u,p,'poing')
 if(mode==='hand'){let v=engine.at(p.x,p.y);return v?.t===u.t&&engine.dist(u,p)===1}
}
const aimed=()=>['item','grenade','demonter','poing','hand'].includes(mode)
function commitRope(){act({op:'item',k:'Lasso',x:rope.x,y:rope.y,chemin:rope.path})}
function use(p,v){
 if(!legalTarget(p))return notice('Choisis une case marquée en vert')
 if(mode==='hand')return act({op:'hand',to:v.id,k:chosen})
 if(mode==='poing')return act({op:'attack',k:'poing',...p})
 if(mode==='item'&&chosen==='Lasso'){
  if(!rope)rope={...p,path:[]};else rope.path.push(p)
  if(rope.path.length===3)return commitRope()
  ui();return
 }
 act({op:mode,k:chosen,...p})
}

const names={J:'Jerry',B:'Barry'}
function ui(){
 dirty=true
 let t=own()
 if(!sel?.hp||sel.t!==t)sel=active().find(u=>u.t===t)
 $('#shop').hidden=s.stage!=='shop'
 sheet();tactical();$('#peek').hidden=true
 if(s.stage==='shop'){$('footer').replaceChildren();$('#hint').textContent='';$('#info').textContent='Manche '+s.round;stash();return}
 $('#shop').replaceChildren()
 walk=sel&&engine.canStartWalk(sel)?engine.legal(sel):new Map()
 $('#info').innerHTML='<b style="color:'+(t==='B'?hot:cold)+'">'+names[t]+'</b> '+s.ap+' PA <small>· '+s.money[t]+' €　J '+s.score.J+'–'+s.score.B+' B · '+s.tours+' tours · '+(s.bomb?'Désamorçage':'Pose')+'</small>'
 const bar=$('footer');bar.replaceChildren()
 function button(str,callback,id,off=false){
  let b=document.createElement('button');b.textContent=str;b.disabled=off;b.className=id===mode?'sel':'';b.onclick=()=>{if(!locked)callback()};bar.append(b)
 }
 if(!['deploy','play'].includes(s.stage)){
  $('#hint').textContent='Fin de manche · '+(names[s.roundWinner]||'Égalité')
  button(s.stage==='roundEnd'?'Manche suivante':'Nouvelle partie',()=>{engine.resetRound();s=engine.get();sel=null;inspect=null;mode='move';ui()});return
 }
 let u=sel
 bar.innerHTML='<div id="unit"><b style="color:'+team(u)+'">'+u.id+' · '+u.w+'</b><br><small>'+u.hp+' PV · '+u.armor+' ARM '+u.inv.map(display).join(' ')+'</small></div>'
 $('#unit').onclick=()=>inspection(u)
 if(s.stage==='deploy'){
  if(u.w==='Bouclier')for(let [n,d] of ['N','E','S','O'].entries())button(d,()=>{engine.apply(t,{op:'deployShield',id:u.id,d:n*2});ui()})
  $('#hint').textContent='Choisis une unité puis une case colorée pour la placer.'
  button('Valider '+names[t],()=>{engine.apply(t,{op:'deployDone'});sel=null;inspect=null;manual=false;ui();camera(fit())});return
 }
 for(let [id,name] of [['move','Marche'],['shoot','Tir'],['knife','Couteau'],['burst','Rafale'],['watch','Surveillance'],['vision','Vue']]){
  if(id==='burst'&&u.w!=='Assaut')continue
  button(name,()=>{mode=id;rope=null;ui()},id,id==='watch'&&!engine.canWatch(u)||id==='burst'&&s.ap<2||!s.ap&&!['move','vision'].includes(id))
 }
 function choose(id,k){chosen=k;mode=id;rope=null;ui()}
 if(rope?.path.length)button('Attirer',commitRope)
 if(u.dope)button('Poing',()=>choose('poing'))
 if(u.w==='Bouclier')for(let [i,d] of ['N','E','S','O'].entries())button(d,()=>act({op:'rotate',d:i*2}))
 for(let k of new Set(u.inv)){
  if(grenades.includes(k)||k in engine.OBJETS)button(display(k),()=>choose(grenades.includes(k)?'grenade':'item',k),null,engine.gene(u)||s.ap<1)
  if(active().some(v=>v.t===t&&engine.dist(u,v)===1))button('Donner '+display(k),()=>choose('hand',k))
 }
 if(s.posees?.length)button('Démonter',()=>choose('demonter'))
 if(s.walk)button('Stop',()=>act({op:'walkDone'}))
 if(engine.peutRecharger(u))button('Recharger',()=>act({op:'reload'}))
 if(engine.carry(u)&&engine.site(u.x,u.y))button('Poser',()=>act({op:'plant'}))
 if(s.bomb&&u.inv.includes('Kit')&&key(s.bomb)===key(u))button('Désamorcer',()=>act({op:'defuse'}))
 if(s.brief&&key(u)===key(engine.CASH))button('Mallette · '+engine.CASH.cost+' PA',()=>act({op:'cash'}),null,s.ap<engine.CASH.cost||engine.gene(u))
 for(let o of s.drops.filter(o=>key(o)===key(u)))button('Ramasser '+display(o.k),()=>act({op:'pickup',k:o.k}),null,!engine.objetDuCamp(u,o.k)||engine.gene(u)||(!engine.W[o.k]&&engine.free(u)<1))
 if(engine.canPass())button('Fin',()=>act({op:'end'}))
 if(engine.peutAbandonner(t))button('Se rendre',()=>{if(confirm('Abandonner cette manche ?'))act({op:'surrender'})})
 $('#hint').textContent=({hand:'Sélectionne un allié adjacent',poing:'Coup de poing',demonter:'Choisis une caisse adjacente',grenade:'Lancer · '+chosen,item:rope?'Choisis un trajet de 1 à 3 cases':display(chosen)+' · choisis une cible verte',move:'Déplacement · '+engine.movementLeft(u)+(engine.movementLeft(u)===1?' case':' cases')+'   /   Glisser pour explorer',shoot:'Tir · portée '+engine.W[u.w].r,knife:'Choisis une cible au contact',burst:'Rafale · 2 actions',watch:'Choisis une direction orange',vision:'Lignes de vue · 8 directions'})[mode]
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
  let move=a.op==='move'||a.k==='Jetpack',shot=a.op==='attack',ms=move?310:shot?420:40
  if(move)looks[u.id]=[u.x-prev.x,u.y-prev.y]
  if(shot)looks[u.id]=[a.x-u.x,a.y-u.y]
  obstacles();walk=new Map();let start=performance.now();dirty=true
  for(let e of events)fx.push({...e,start:start+(move?160:130),life:e.kind==='shot'?190:710})
  for(let v of before)if(!engine.unit(v.id)?.hp)fx.push({dead:{...v,...(u.id===v.id?{x:u.x,y:u.y}:{})},start:start+115,life:610})
  await new Promise(resolve=>{
    function tick(now){
     if(token!==epoch)return resolve()
     const p=Math.max(0,Math.min(1,(now-start)/ms))
     if(move||shot)motion={jet:a.k==='Jetpack',type:move?'move':'shot',blade:a.k==='knife',target:shot?a:null,id:u.id,p,dx:(prev.x-u.x)*X,dy:(prev.y-u.y)*Y}
     if(p<1)requestAnimationFrame(tick);else resolve()
    }requestAnimationFrame(tick)
  })
  if(token!==epoch)return
  motion=null
  if(s.turn!==old||!u.hp||s.stage!=='play')break
 }
 }catch(e){notice(e.message)}
 if(token!==epoch)return
 locked=false;hover=null;inspect=null
 if(old!==s.turn||!u.hp||aimed()||mode==='watch'||mode==='burst'||mode==='shoot'&&!u.loaded){mode='move';rope=null}
 if(old!==s.turn){sel=null;notice('Au tour des '+names[s.turn])}
 ui()
 if(sel&&s.stage==='play'){
   let [x,y]=project(sel.x+.5,0,sel.y+.5)
   if(x<42||x>innerWidth-58||y<115||y>innerHeight-115)camera(zoom)
 }
}
function tap(p){
 if(locked||!p||!sel||s.stage==='shop')return
 let v=engine.at(p.x,p.y)
 if(aimed())return use(p,v)
 if(v&&v.t===sel.t){if(v!==sel)mode='move';sel=v;inspect=null;manual=true;ui();return}
 if(v&&['move','vision'].includes(mode)&&s.stage==='play')return inspection(v)
 if(!gearPin){manual=false;sheet()}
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
function start(deploy,alley=false,shop=false){
 manual=false;inspect=null;rope=null;sel=null
 epoch++;motion=null;locked=false;fx=[];looks={};hover=null;mode='move';notice('')
 engine=game(null,{mode:'tours'});s=engine.get()
 if(shop){ui();return}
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
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);consumed=false
 clearTimeout(longTimer);longTimer=setTimeout(()=>{if(!drag||drag.pan)return;hover=point(e);let u=hover&&engine.at(hover.x,hover.y);if(visible(u)){inspection(u);consumed=true}},480)
 drag={x:e.clientX,y:e.clientY,p:groundPoint(e)}}
canvas.onpointermove=e=>{
 if(drag&&(drag.pan||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)){
  drag.pan=true;center.add(drag.p.clone().sub(groundPoint(e)));camera(zoom,null);hover=null
 }else{
  let q=point(e);if(hover?.x===q?.x&&hover?.y===q?.y)return
  hover=q;peek(e)
 }
 dirty=true
}
canvas.onpointerup=e=>{clearTimeout(longTimer);if(!consumed&&drag&&!drag.pan)tap(point(e));drag=null}
canvas.onpointerleave=()=>{$('#peek').hidden=true}
canvas.onpointercancel=()=>{clearTimeout(longTimer);drag=null}
canvas.oncontextmenu=e=>{e.preventDefault();let p=point(e),u=p&&engine.at(p.x,p.y);if(visible(u))inspection(u)}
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
