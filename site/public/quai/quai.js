import {game} from './moteur.js'
const $=s=>document.querySelector(s), canvas=$('canvas'), screen=canvas.getContext('2d')
let c=screen, seed=9321, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const X=100,Y=76,pi=Math.PI,mid=p=>[p.x*X+50,p.y*Y+38],key=p=>p.x+','+p.y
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
      else rect(a+3,b+(dy>0?68:3),94,5,'#efbf6fb8')
    }
    if(![[0,1],[0,-1],[1,0],[-1,0]].some(([i,j])=>!engine.site(x+i,y+j)))text(site,a+50,b+38,103,'#ffd182ae')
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
    D[k]+=61*light;D[k+1]+=31*light;D[k+2]+=7*light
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
function structure({x,y,a,b,v}){
 c.save();c.translate(x,y)
 if(!v){
  let w=a-x
  if(w>100){
   c.drawImage(brick,29,44,2116,306,-4,-57,w+8,63)
   for(let i of [.25,.75]){
    c.globalCompositeOperation='lighter'
    glow(w*i,-22,61,'#ff7b1640');glow(w*i,-22,15,'#ffad428c')
    oval(w*i,-22,3.8,3.5,'#fff6ca')
   }
  }else c.drawImage(brick,36,386,1020,302,-3,-52,106,58)
 }else{
  let h=b-y
  c.save();c.transform(1,0,.18,1,0,0)
  c.drawImage(brick,36,399,86,268,-9,h-49,19,53)
  c.restore()
  c.save();c.translate(-9,-51);c.rotate(pi/2)
  for(let i=0;i<h;i+=Y){
   c.drawImage(brick,54,407,570,68,i,-9,Y+1,19)
   c.drawImage(brick,52,482,614,150,i,-18,Y+1,10)
  }
  c.restore()
  if(h>124){glow(8,h-42,69,'#ff852fa6');box(1,h-50,11,15,'#201919');box(4,h-48,6,11,'#fff0ad');glow(9,h-42,19,'#ffb239ad')}
 }
 c.restore()
}
function shadow(x,y,w,h){
 c.save();c.shadowColor='#010108';c.shadowBlur=26;c.shadowOffsetX=5;c.shadowOffsetY=8
 box(x+5,y+5,w-10,h-7,'#03050c98',13)
 c.transform(1,0,.24,1,-(y+h)*.24,0);box(x,y,w,h,'#03050c69',9);c.restore()
}
function crate(x,y){
 shadow(x+8,y+6,84,66)
 c.drawImage(props,(x/100+y/76)%2?172:648,723,259,300,x+4,y-28,92,102)
}
function vehicle(v){
 const car=v.w===1,x=v.x*X,y=v.y*Y
 shadow(x+6,y+4,v.w*X-12,v.h*Y-7)
 if(car){
  c.drawImage(props,1166,692,238,330,x-4,y-23,108,174)
  for(let i of [25,75])glow(x+i,y+118,37,'#ffb65c69')
 }else{
  const west=v.x<8
  if(west)c.drawImage(props,298,5,994,338,x,y-29,300,104)
  else c.drawImage(props,255,351,1070,346,x,y-33,300,107)
  glow(x+(west?294:8),y+36,44,'#ffb55e59')
 }
}
let geometry
function obstacles(){
 const signature=s.crates.join('|');if(signature===geometry)return;geometry=signature
 seed=88;cover=layer(1.75)
 for(let v of engine.vehicles)if(v.cells.every(k=>s.crates.includes(k)))vehicle(v)
 for(let k of s.crates)if(!engine.vehicleCells.includes(k))crate(...k.split(',').map((n,i)=>+n*(i?Y:X)))
 c=screen
}
function limb(x,y,a,b,col,w){line(x,y,a,b,'#090d18',w+4);line(x,y,a,b,col,w)}
function pawn(u,t,anim){
 const red=u.t==='B',col=red?'#d34439':'#366de1',hi=red?'#ff8b71':'#80beff',shade=red?'#6a222b':'#19366f'
 let [x,y]=mid(u),action=anim?.type,progress=anim?.p||0,run=action==='move',dead=action==='death'
 if(run){x+=anim.dx*(1-progress);y+=anim.dy*(1-progress)}
 let aim=anim?.target||(u.id===sel?.id&&hover&&(mode!=='move'||engine.at(hover.x,hover.y))?hover:null)
 let dir=aim?[aim.x-u.x,aim.y-u.y]:run?[-anim.dx,-anim.dy]:u.watch!=null?engine.dirs[u.watch]:u.look||[red?-1:1,0]
 let flip=dir[0]<0?-1:1, tilt=Math.atan2(dir[1],Math.abs(dir[0])||.28)
 let kick=action==='shot'?Math.sin(pi*progress)**2:0
 let bob=Math.sin(t*.0026+u.x)*1.3,step=run?Math.sin(progress*2*pi):0
 c.save();c.translate(x,y+21);c.lineCap='round'
 let near=Infinity,dx=0,dy=0
 for(let [a,b] of lights){
  let d=Math.hypot(x-a,y-b)
  if(d<near){near=d;dx=(x-a)/(d+1);dy=(y-b)/(d+1)}
 }
 c.save();c.globalAlpha=.44;c.scale(1,.74);c.rotate(Math.atan2(dy,dx));c.scale(dead?1-progress:.88,1)
 oval(44,0,15,13,'#04060e');line(39,0,19,0,'#04060e',16)
 for(let i of [-1,1])line(19,0,0,i*10,'#04060e',5)
 c.restore()
 oval(3,3,26,8,'#070917aa');oval(6,7,20,5,'#0b0c14aa')
 c.scale(flip,1)
 if(dead){c.rotate(-progress*1.5);c.globalAlpha=1-progress**3}
 for(let i of [-1,1]){
  let f=i*(14+step*13)+3,h=-Math.max(0,step*i)*11
  limb(i*4,-28,i*11+step*i*7,-15,col,5)
  limb(i*11+step*i*7,-15,f,h,col,5)
  box(f-5,h-3,13,7,'#0b1019');line(f-2,h-1,f+4,h-1,shade,2)
 }
 c.translate(step*2-kick*5,bob-4*Math.abs(step))
 box(-12,-54,24,30,'#0a0d14',8);box(-10,-52,20,25,u.armor?'#637182':shade,6)
 for(let i of [-1,1]){rect(i*8-2,-49,4,18,'#252938');rect(i*8-2,-45,4,3,hi)}
 box(-10,-41,20,11,'#202732');for(let i=-1;i<=1;i++)box(i*6-2,-40,5,8,u.armor?'#87909a':'#434956',1)
 const [size,angle,off,support]=({Assaut:[1,.34,-4,20],Pompe:[1.1,.48,-6,23],Pistolet:[.64,.15,4,8],AWP:[1.22,.28,-8,24]})[u.w]||[.7,.2,0,9]
 let r=(aim||u.watch!=null?tilt*.87:angle)+step*.09-.2*kick
 let gx=off-4*kick,gy=-40+(aim?-3:0)
 const point=(a,b)=>[gx+a*Math.cos(r)-b*Math.sin(r),gy+a*Math.sin(r)+b*Math.cos(r)]
 function arm(i,a,b){
  const [hx,hy]=point(a,b),sx=i*10,sy=-47
  let ex=(hx+sx)/2+i*6,ey=(hy+sy)/2+Math.max(5,12-Math.hypot(hx-sx,hy-sy)*.28)
  limb(sx,sy,ex,ey,col,5);limb(ex,ey,hx,hy,col,5)
 }
 arm(1,support,5)
 function head(){
  c.save();c.translate(2,-64+Math.sin(tilt)*3);c.rotate(tilt*.21)
  let g=c.createRadialGradient(-6,-10,1,0,0,20);g.addColorStop(0,hi);g.addColorStop(.52,col);g.addColorStop(1,shade)
  oval(0,0,20,20,'#070b13');oval(0,0,17.4,17.4,g)
  c.save()
  c.rotate(Math.atan2(dy,dx*flip))
  c.beginPath();c.arc(0,0,16.3,2.1,4.18);c.strokeStyle='rgba(255,191,113,'+Math.max(0,.84-near/310)+')';c.lineWidth=1.5;c.stroke();c.restore()
  c.translate(5,4);for(let i of [-1,1]){
   c.save();c.translate(i*7,0);c.rotate(-i*.35);oval(0,0,7,4,'#080d15');oval(0,0,5,2.4,'#ffffeb');c.restore()
  }c.restore()
 }
 const raised=aim&&tilt<-.65
 if(!raised)head()
 c.save();c.translate(gx,gy);c.rotate(r);c.scale(size,size)
 if(anim?.blade){
  box(-6,-3,18,6,'#161e28')
  line(9,-7,9,7,'#080c15',3)
  line(11,0,31+kick*14,0,'#e3efff',5)
 }else{
 box(-7,-3,44,7,'#080e17',1);box(-6,-6,29,12,'#0a0e17',2);rect(-4,-4,24,4,'#5e6570')
 rect(1,3,6,10,'#151923')
 line(-5,-4,19,-4,'#a6a4a0',1)
 if(u.w==='Assaut'){
  box(-4,-9,10,5,'#060810',1);rect(4,-8,2,3,'#d3a454')
  for(let i=10;i<20;i+=3)rect(i,-3,1,3,'#070d14')
  rect(25,-3,10,1,'#afa399');rect(34,-4,5,8,'#0c101b')
 }
 if(u.w==='Pistolet'){rect(-6,-6,37,6,'#aab0af');rect(-6,3,8,12,'#111825')}
 else{
  box(-20,-5,16,12,'#0c1019');rect(-18,-3,13,7,u.w==='Pompe'?'#ad6437':'#4b515d')
  rect(9,4,6,10,'#0d121b');rect(14,0,10,5,u.w==='Pompe'?'#ffbe56':'#424852')
  if(u.w==='AWP'){box(-4,-12,21,7,'#121826');rect(13,-11,3,5,'#75e4ff');rect(31,-2,15,4,'#111a25')}
 }
 if(!anim?.blade&&kick>.42){glow(39,0,42,'#ff9212dd');line(37,0,56,0,'#fff5a0',6)}
 }
 c.restore()
 if(raised)head()
 arm(-1,0,6)
 for(let a of [0,support]){let [hx,hy]=point(a,5);oval(hx,hy,5,5,'#0e111b');oval(hx,hy,3,3,'#59616b')}
 c.restore()
 if(dead)return
 let k=Math.max(.76,Math.min(1.7,1/zoom))
 c.save();c.translate(x,y+30);c.scale(k,k)
 box(-22,-7,44,13,'#0a101bea',3);text(u.id,-12,0,10,hi)
 for(let i=0;i<2;i++)rect(-2+i*11,-4,9,5,i<u.hp?hi:'#494f58')
 for(let i=0;i<u.armor;i++)rect(-2+i*11,2,9,3,'#e3f2ff')
 c.restore()
}
let looks={},dirty=true,last=0,waitId
const pos=p=>String.fromCharCode(65+p.x)+(p.y+1)
function notice(msg){$('#toast').textContent=msg;clearTimeout(waitId);waitId=setTimeout(()=>$('#toast').textContent='',2500)}
function tile(x,y,tone,fill=0.18,w=2){
 c.save();c.globalAlpha=fill;rect(x*X+2,y*Y+2,X-4,Y-4,tone);c.globalAlpha=.88;c.strokeStyle=tone;c.lineWidth=w;c.strokeRect(x*X+2,y*Y+2,X-4,Y-4);c.restore()
}
const active=()=>s.units.filter(u=>u.hp>0)
function fit(){return Math.min(innerWidth/(X*engine.N+180),(innerHeight-190)/(Y*engine.N+120))}
function camera(z,p=sel){
 zoom=Math.min(2.6,Math.max(fit(),z))
 let [a,b]=zoom===fit()||!p?[850,646]:mid(p)
 ox=innerWidth/2-a*zoom;oy=innerHeight/2-14-b*zoom;clamp();dirty=true
}
function clamp(){
 const limit=(v,d,m)=>Math.max(Math.min(d/2-m,65),Math.min(v,Math.max(d/2,65)))
 ox=limit(ox,innerWidth,1700*zoom);oy=limit(oy,innerHeight,1292*zoom)
}
// Une projection commune au terrain, aux modèles et aux surcouches.
// Inverser la même matrice pour la souris et les doigts.
const slope=.155,margin=.055
function unproject(e){
 const x=e.clientX-innerWidth/2,y=e.clientY-innerHeight/2,f=1+slope*y/innerHeight
 return {clientX:innerWidth/2+x/f,clientY:innerHeight/2+y/f}
}
function resize(){
 let d=Math.min(Math.max(1.25,devicePixelRatio),1.75,Math.sqrt(6500000/(innerWidth*innerHeight)))
 let w=innerWidth,h=innerHeight
 canvas.style.cssText='position:fixed;left:-5.5%;top:-5.5%;width:111%;height:111%;transform:matrix3d(1,0,0,0,0,1,0,'+(-slope/h)+',0,0,1,0,0,0,0,1)'
 canvas.width=w*1.11*d;canvas.height=h*1.11*d;screen.setTransform(d,0,0,d,w*margin*d,h*margin*d)
 camera(zoom||Math.min(innerWidth/1030,innerHeight/820))
}
function frame(t){
 requestAnimationFrame(frame)
 if(!dirty&&!motion&&!fx.length&&t-last<48)return
 last=t;dirty=false
 let w=innerWidth,h=innerHeight
 c=screen;c.save();rect(-w*margin,-h*margin,w*1.11,h*1.11,'#10151f');c.translate(ox,oy);c.scale(zoom,zoom)
 drawLayer(ground)
 if(grid){
 for(let i=0;i<=engine.N;i++){line(i*X,0,i*X,1292,'#d7e4ff39',1.65);line(0,i*Y,1700,i*Y,'#d7e4ff39',1.65)}
 }
 const deploy=s.stage==='deploy',playing=s.stage==='play',units=active().filter(u=>!deploy||u.t===s.shopTeam)
 if(deploy)cells((x,y)=>{if(engine.spawn(sel.t===s.attack,x,y))tile(x,y,team(sel),.27)})
 if(playing&&sel?.hp){
  for(let u of units)if(u.watch!=null)for(let k of engine.watchCells(u,u.watch))tile(...k.split(',').map(Number),sand,.18)
  if(mode==='move')for(let [k,path] of walk)tile(...k.split(',').map(Number),cold,path.length===1?.26:.12,1.35)
  if(mode==='shoot'||mode==='burst'||mode==='knife'||mode==='vision'){
   cells((x,y)=>{
    let p={x,y}
    if(mode==='vision'?engine.ray(sel,p):engine.shotRange(sel,p,mode))tile(x,y,mode==='vision'?cold:sand,.14)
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
    c.setLineDash([9,6]);line(...mid(sel),...mid(hover),engine.ray(sel,hover)?'#fee498':hot,3);c.setLineDash([])
   }
  }
 }
 if(sel?.hp){
  c.save();c.shadowColor='#fff9ed99';c.shadowBlur=10
  tile(sel.x,sel.y,'#fff9ee',.11,3.4);c.restore()
 }
 if(hover)tile(hover.x,hover.y,'#fff',.04)
 drawLayer(cover)
 for(let r of spans){
  const close=(hover&&hover.y*Y===r.y-Y&&hover.x*X>=r.x&&hover.x*X<r.a)||units.some(u=>u.y*Y===r.y-Y&&u.x*X>=r.x&&u.x*X<r.a)
  c.globalAlpha=close?.46:1;structure(r);c.globalAlpha=1
 }
 for(let [x,y] of lights)if(y===2||y>1276){glow(x,y,54,'#ffb849ae');rect(x-14,y-7,28,5,'#fff6b8')}
 const marker=(p,name,color)=>{let [x,y]=mid(p);box(x-24,y-14,48,28,'#121721');text(name,x,y,14,color)}
 if(s.brief){
  let [x,y]=mid(engine.CASH)
  box(x-9,y-14,18,10,'#151215',2);box(x-6,y-12,12,6,'#ac8754',2)
  box(x-22,y-8,44,25,'#171617',3);box(x-20,y-6,40,20,'#604633',2)
  for(let offset of [-16,13])rect(x+offset,y-6,3,20,'#d9b685')
  text('500 €',x,y+4,10,'#ffdea4')
 }
 if(s.bomb)marker(s.bomb,'⚠',hot)
 for(let o of s.drops)if(!engine.at(o.x,o.y))marker(o,o.k.slice(0,5),o.k==='Bombe'||o.k==='Kit'?sand:'#fff')
 for(let u of units.sort((a,b)=>a.y-b.y)){
  if(u===sel){let [x,y]=mid(u);oval(x,y+21,33,12,team(u)+'80');text('▼',x,y-83+Math.sin(t*.005)*3,21,'#fff3be')}
  pawn({...u,look:looks[u.id]},t,motion?.id===u.id?motion:null)
 }
 for(let e of fx){
  let p=Math.min(1,(t-e.start)/e.life);if(p<0)continue
  if(e.dead)pawn(e.dead,t,{type:'death',p})
  else if(e.kind==='shot'){c.globalAlpha=1-p;let [x,y]=mid(e.a),[a,b]=mid(e.b);line(x+(a-x)*.15,y-20+(b-y)*.15,a,b-16,'#ffe098',3);glow(a,b-16,46,'#ffb33a');c.globalAlpha=1}
  else if(e.txt){let [x,y]=mid(e.b);c.globalAlpha=1-p;box(x-24,y-76-p*40,48,25,'#101217');text(e.txt,x,y-64-p*40,18,hot);c.globalAlpha=1}
 }
 // Quelques flocons sur des plans de profondeur décalés.
 for(let i=1;i<=110;i++){
   let x=(i*379+t*.009+Math.sin(t*.00075+i)*11)%1700
   let y=(i*153+t*(.016+(i%7)*.003))%1292
   line(x,y,x+.7,y+1.4,'#e1ebff69',.55+i%4*.25)
 }
 fx=fx.filter(e=>t<e.start+e.life)
 c.restore()
 let g=c.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,Math.hypot(w,h)*.54);g.addColorStop(0,'transparent');g.addColorStop(1,'#0407129e');rect(-w*margin,-h*margin,w*1.11,h*1.11,g)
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
 $('#hint').textContent=({move:'Déplacement · '+engine.movementLeft(u)+(engine.movementLeft(u)===1?' case':' cases')+'   /   Glisser pour explorer',shoot:'Vise une case marquée en rouge · portée '+engine.W[u.w].r,knife:'Choisis une cible au contact',burst:'Rafale · 2 actions',watch:'Choisis une direction orange',vision:'Lignes de vue · 8 directions'})[mode]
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
  let move=a.op==='move',shot=a.op==='attack',ms=move?245:shot?365:40
  if(move)looks[u.id]=[u.x-prev.x,u.y-prev.y]
  if(shot)looks[u.id]=[a.x-u.x,a.y-u.y]
  obstacles();walk=new Map();let start=performance.now()
  for(let e of events)fx.push({...e,start:start+(move?160:60),life:e.kind==='shot'?190:710})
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
   let [x,y]=mid(sel);x=x*zoom+ox;y=y*zoom+oy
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
 if(!engine.canAttack(sel,p,k))return notice('Tir impossible · vérifie la portée et les 8 directions')
 act({op:'attack',k,...p})
}
function start(deploy){
 epoch++;motion=null;locked=false;fx=[];looks={};hover=null;mode='move';notice('')
 engine=game(null,{mode:'tours'});s=engine.get()
 for(let t of ['J','B']){
  for(let [n,k] of [[1,'Assaut'],[1,'Légère'],[2,'Pompe']])engine.apply(t,{op:'buy',id:t+n,k})
  engine.apply(t,{op:'shopDone'})
 }
 if(!deploy){
  for(let t of ['J','B'])engine.apply(t,{op:'deployDone'})
  // Instantané de démonstration en milieu de manche, sans altération du terrain.
  const positions={B:[[8,7],[12,8],[6,10],[14,4],[4,13]],J:[[5,7],[5,11],[11,8],[2,3],[14,10]]}
  for(let u of s.units)[u.x,u.y]=positions[u.t][Number(u.id[1])-1]
 }
 sel=engine.unit((deploy?'J':'B')+'1')
 if(!ground)terrain();obstacles();ui();camera(deploy?fit():Math.min(innerWidth/910,innerHeight/661))
}
let drag
function point(e){
 let x=Math.floor((e.clientX-ox)/zoom/X),y=Math.floor((e.clientY-oy)/zoom/Y)
 for(let u of active()){
  if(s.stage==='deploy'&&u.t!==s.shopTeam)continue
  let [a,b]=mid(u)
  if(Math.hypot((e.clientX-ox)/zoom-a,(e.clientY-oy)/zoom-b+43)<19)return {x:u.x,y:u.y}
 }
 return x>=0&&y>=0&&x<engine.N&&y<engine.N?{x,y}:null
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);e=unproject(e);drag={x:e.clientX,y:e.clientY,ox,oy}}
canvas.onpointermove=e=>{
 e=unproject(e)
 if(drag&&(drag.pan||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)){
  drag.pan=true;ox=drag.ox+e.clientX-drag.x;oy=drag.oy+e.clientY-drag.y;clamp();hover=null
 }else hover=point(e)
 dirty=true
}
canvas.onpointerup=e=>{if(drag&&!drag.pan)tap(point(unproject(e)));drag=null}
canvas.onpointercancel=()=>drag=null
canvas.onwheel=e=>{
 e.preventDefault();e=unproject(e);let prev=zoom;zoom=Math.max(fit(),Math.min(2.6,zoom*Math.exp(-e.deltaY*.001)))
 ox=e.clientX-(e.clientX-ox)*zoom/prev;oy=e.clientY-(e.clientY-oy)*zoom/prev;clamp()
}
$('#restart').onclick=()=>start(false);$('#spawn').onclick=()=>start(true)
$('#plus').onclick=()=>camera(zoom*1.35);$('#minus').onclick=()=>camera(zoom/1.35)
$('#focus').onclick=()=>camera(Math.max(zoom,Math.min(2.35,innerHeight/417)))
$('#all').onclick=()=>camera(fit());$('#grid').onclick=()=>grid=!grid
window.onresize=resize;start(false);resize();requestAnimationFrame(frame)
