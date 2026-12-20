import {game} from './moteur.js'
const $=s=>document.querySelector(s), canvas=$('canvas'), screen=canvas.getContext('2d')
let c=screen, seed=9321, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const X=100,Y=76,pi=Math.PI,mid=p=>[p.x*X+50,p.y*Y+38],key=p=>p.x+','+p.y
let engine,s,sel,mode,hover,zoom,ox,oy,motion,fx=[],grid=true,locked=false,walk,ground,cover,lights,epoch=0
const cold='#5cb5ff',hot='#ff776b',sand='#ffbf60',team=u=>u.t==='J'?cold:hot
const rect=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
function line(x,y,a,b,f,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=w;c.strokeStyle=f;c.stroke()}
function oval(x,y,w,h,f){c.beginPath();c.ellipse(x,y,w,h,0,0,pi*2);c.fillStyle=f;c.fill()}
function box(x,y,w,h,f,r=4){c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function text(v,x,y,n,f='#fff'){c.fillStyle=f;c.font='bold '+n+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(v,x,y)}
function grad(y,h,...colors){let g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function glow(x,y,r,f){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,f);g.addColorStop(1,'transparent');rect(x-r,y-r,2*r,2*r,g)}
function layer(){let a=document.createElement('canvas');a.width=X*engine.N+120;a.height=Y*engine.N+160;c=a.getContext('2d');c.translate(60,80);return a}
function drawLayer(a){c.drawImage(a,-60,-80)}
const cells=fn=>{for(let y=0;y<engine.N;y++)for(let x=0;x<engine.N;x++)fn(x,y)}
function terrain(){
 seed=981;ground=layer();lights=[]
 const w=X*engine.N,h=Y*engine.N
 rect(-55,-70,w+110,h+140,'#181f2c')
 rect(0,0,w,h,'#353b47')
 // Multi-scale mineral grain, frozen patches and repaired slabs
 for(let size of [190,58,18,5,2]){
  let tmp=document.createElement('canvas');tmp.width=Math.ceil(w/size);tmp.height=Math.ceil(h/size)
  let ctx=tmp.getContext('2d')
  for(let y=0;y<tmp.height;y++)for(let x=0;x<tmp.width;x++){let b=rand()*255;ctx.fillStyle='rgb('+b+','+b+','+b+')';ctx.fillRect(x,y,1,1)}
  c.save();c.globalAlpha=.21;c.globalCompositeOperation='overlay';c.drawImage(tmp,0,0,w,h);c.restore()
 }
 for(let i=0;i<110;i++){
   let x=rand()*w,y=rand()*h
   for(let j=0;j<20;j++){let a=x+rand()*14-4,b=y+rand()*15-8;line(x,y,a,b,'#10131888',rand()*2);x=a;y=b}
 }
 for(let x of [185,485,1010,1510]){
   for(let d of [0,76])for(let i=0;i<390;i++)rect(x+d+rand()*13,rand()*h,rand()*4,rand()*46,'#05091312')
 }
 for(let x of [120,1110])for(let y=400;y<900;y+=68)rect(x,y,5,34,'#e3ce9c62')
 cells((x,y)=>{
   if((x*5+y*3)%29===2){
    let a=x*X+17,b=y*Y+16;rect(a,b,39,19,'#10141c');for(let i=1;i<39;i+=4)rect(a+i,b,2,18,'#555863')
   }
   let site=engine.site(x,y)
   if(site){
    let a=x*X,b=y*Y
    rect(a,b,X,Y,'#e2a4431c')
    for(let [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])if(!engine.site(x+dx,y+dy)){
      if(dx)rect(a+(dx>0?92:3),b+3,5,Y-6,'#efbf6fb8')
      else rect(a+3,b+(dy>0?68:3),94,5,'#efbf6fb8')
    }
    if(![[0,1],[0,-1],[1,0],[-1,0]].some(([i,j])=>!engine.site(x+i,y+j)))text(site,a+50,b+38,103,'#ffd182ae')
   }
 })
 for(let i=0;i<63000;i++)rect(rand()*w,rand()*h,1+rand()*3,rand()*2,rand()<.5?'#b4c3cd2b':'#00000042')
 function snow(x,y,r){
  for(let i=0;i<180;i++){let t=rand()*pi*2,d=rand()**2*r;oval(x+Math.cos(t)*d,y+Math.sin(t)*d*.67,rand()*6+.6,rand()*3+.6,'#d9e8ff40')}
 }
 for(let i=0;i<120;i++){let x=i%2?w:0,y=rand()*h;snow(x,y,45);snow(rand()*w,x?h:0,32)}
 for(let [x,y,a,b] of walls()){
  line(x,y,a,b,'#090d17a0',22);line(x+8,y+7,a+8,b+7,'#090b1455',27)
  if(rand()<.54)snow(x+9,y+7,36)
  if(y===b && (x%300===0 || x===1100))lights.push([x+48,y+4])
 }
 for(let x=90;x<w;x+=370)lights.push([x,2],[x+50,h-10])
 for(let [x,y] of lights){
  glow(x,y,195,'#ff853db3');glow(x,y+24,78,'#ffb341a2')
  for(let i=0;i<1250;i++){let d=rand()*134;rect(x+(rand()-.5)*(28+.46*d),y+d,rand()*8,rand()*2,'#ffdc9a45')}
 }
 for(let y of [-28,h+27])for(let x=0;x<w;x+=100){
  rect(x,y,99,19,'#3b434f');rect(x,y+2,97,5,'#626978');rect(x,y+13,100,6,'#151921')
 }
 for(let x of [-31,w+16])for(let y=0;y<h;y+=74){rect(x,y,17,72,'#555d6a');rect(x+4,y,9,71,'#242b3a')}
 let data=c.getImageData(0,0,ground.width,ground.height)
 for(let i=0;i<data.data.length;i+=4){let n=(rand()-.5)*18;for(let j=0;j<3;j++)data.data[i+j]+=n}
 c.putImageData(data,0,0);c=screen
}
function walls(){return s.walls.map(edge=>{
 let [[a,b],[x,y]]=edge.split('|').map(z=>z.split(',').map(Number))
 let u=Math.max(x,a)*X,v=Math.max(y,b)*Y
 return [u,v,u+(x===a?X:0),v+(y===b?Y:0)]
})}
function structure(x,y,a,b){
 c.save();c.translate(x,y)
 if(a!==x){
  rect(0,-45,101,47,grad(-45,47,'#181e29','#42434a','#232630'))
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
   let l=j*21+(i%2)*8
   rect(l,-37+i*7,Math.min(19,100-l),6,(i+j)%3?'#8f797044':'#96857270')
  }
  for(let l of [0,95]){rect(l,-40,5,43,'#161b24');rect(l,-41,2,41,'#747885')}
  rect(0,-49,100,14,grad(-49,14,'#a4a8ae','#626877','#434855'))
  for(let j=0;j<100;j+=25)rect(j,-49,1,13,'#212530')
  if(lights.some(([l,t])=>x+48===l&&y+4===t)){
   rect(34,-35,31,20,'#21222b');glow(50,-19,76,'#ff912aaa')
   box(38,-29,23,10,'#fff9c6',3);glow(50,-23,34,'#ffd57ba4')
   rect(48,-29,2,11,'#92613c')
  }
 }else{
  rect(-7,-44,15,Y+44,'#191e29');rect(-7,-44,12,Y,'#626974')
  rect(-7,-44,2,Y,'#a7acb4');for(let i=0;i<Y;i+=19)rect(-7,-44+i,12,2,'#303441')
  rect(-7,32,14,42,grad(32,42,'#56525a','#1e202b'))
 }
 c.restore()
}
function shadow(x,y,w,h){
 c.save();c.shadowColor='#03040c';c.shadowBlur=18;c.shadowOffsetX=8;c.shadowOffsetY=9;box(x,y,w,h,'#070d17b0');c.restore()
}
function crate(x,y){
 c.save();c.translate(x+10,y-12);shadow(0,12,80,73)
 rect(0,0,80,79,'#291c17');rect(3,3,74,51,grad(3,51,'#ab825a','#76523d'))
 for(let i=0;i<5;i++){rect(6+14*i,6,2,46,'#41281b88');rect(5+14*i,59,12,16,'#71472d')}
 for(let i=0;i<55;i++)rect(4+rand()*71,4+rand()*42,rand(),rand()*10,'#ffd08d47')
 for(let i of [1,70]){rect(i,1,9,76,'#3b3c40');rect(i,1,3,54,'#84817c');for(let j of [6,48,70])oval(i+5,j,1.7,1.7,'#151921')}
 for(let i of [1,49])rect(2,i,75,5,'#c29b6f')
 line(11,46,68,8,'#533923',9);line(11,44,68,6,'#c89c69',6)
 rect(30,60,21,11,'#d7c395');text('↑ ↑',40,65,10,'#3d3628');c.restore()
}
function vehicle(v){
 const car=v.w===1,truck=v.x<8,L=car?190:284
 c.save();c.translate(v.x*X+v.w*50,v.y*Y+v.h*38-9)
 if(car){c.scale(1,.76);c.rotate(-pi/2)}
 c.translate(-L/2,-38)
 shadow(0,4,L,89)
 for(let x of [32,L-52]){box(x,-3,26,84,'#111722');oval(x+13,78,13,13,'#12151d');oval(x+13,78,7,7,'#545559')}
 let tone=car?'#546986':truck?'#b9b8ad':'#ae6238'
 box(0,1,L,80,grad(1,80,tone,'#4e5056','#232731'),13)
 box(2,-7,L-4,73,grad(-7,73,'#dadbce',tone,'#646774'),12)
 box(L-81,-4,52,66,grad(-4,66,'#101722','#344957','#101722'),9)
 box(L-78,65,46,11,'#141e27')
 box(7,-10,L-66,73,grad(-10,73,'#edf0e9',tone,tone,'#797d82'),8)
 if(car){box(12,-5,34,62,'#142131',8);rect(21,66,73,11,'#101b25');rect(62,66,4,11,'#667281')}
 else{
  for(let i=0;i<7;i++){rect(16,i*8,166,2,'#ffffff3d');rect(16,i*8+2,166,2,'#171c2733')}
  rect(193,-9,4,87,'#191f29');text(truck?'FRET  //  17':'MAINTENANCE',101,30,15,'#1520339c')
 }
 for(let j=0;j<320;j++){
   let x=rand()*(L-14)+7,y=rand()*65-3
   rect(x,y,rand()*4,rand()*2,rand()<.5?'#15192632':'#f9eee933')
 }
 for(let y of [-7,58]){
  box(L-58,y-4,9,10,'#161a23',2)
  rect(L-55,y-3,3,7,'#98a3b2')
  line(L-28,y+1,L-9,y+1,'#19243677',2)
 }
 for(let y of [5,49]){box(L-9,y,8,12,'#ffedab');glow(L-4,y,31,'#ffca588a');rect(0,y,5,12,'#d6462e')}
 rect(L-27,19,22,18,'#11182355');for(let i=0;i<4;i++)rect(L-26,20+i*4,20,1,'#111823')
 for(let i=0;i<80;i++)oval(12+rand()*(L-80),rand()*6-8,rand()*8,rand()*3,'#e1ebff50')
 c.restore()
}
let geometry
function obstacles(){
 const signature=s.crates.join('|');if(signature===geometry)return;geometry=signature
 seed=88;cover=layer()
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
 oval(3,3,26,8,'#070917aa');oval(6,7,20,5,'#0b0c14aa')
 c.scale(flip,1)
 if(dead){c.rotate(-progress*1.5);c.globalAlpha=1-progress**3}
 for(let i of [-1,1]){
  let f=i*(14+step*13),h=-Math.max(0,step*i)*11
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
  c.translate(3,4);for(let i of [-1,1]){
   c.save();c.translate(i*7,0);c.rotate(-i*.35);oval(0,0,7,4,'#080d15');oval(0,0,5,2.4,'#ffffeb');c.restore()
  }c.restore()
 }
 head()
 c.save();c.translate(gx,gy);c.rotate(r);c.scale(size,size)
 if(anim?.blade){
  box(-6,-3,18,6,'#161e28')
  line(9,-7,9,7,'#080c15',3)
  line(11,0,31+kick*14,0,'#e3efff',5)
 }else{
 box(-7,-3,44,7,'#080e17',1);box(-6,-6,29,12,'#0a0e17',2);rect(-4,-4,24,4,'#5e6570')
 rect(1,3,6,10,'#151923')
 if(u.w==='Pistolet'){rect(-6,-6,37,6,'#aab0af');rect(-6,3,8,12,'#111825')}
 else{
  box(-20,-5,16,12,'#0c1019');rect(-18,-3,13,7,u.w==='Pompe'?'#ad6437':'#4b515d')
  rect(9,4,6,10,'#0d121b');rect(14,0,10,5,u.w==='Pompe'?'#ffbe56':'#424852')
  if(u.w==='AWP'){box(-4,-12,21,7,'#121826');rect(13,-11,3,5,'#75e4ff');rect(31,-2,15,4,'#111a25')}
 }
 if(!anim?.blade&&kick>.42){glow(39,0,42,'#ff9212dd');line(37,0,56,0,'#fff5a0',6)}
 }
 c.restore()
 arm(-1,0,6)
 for(let a of [0,support]){let [hx,hy]=point(a,5);oval(hx,hy,5,5,'#0e111b');oval(hx,hy,3,3,'#59616b')}
 c.restore()
 if(dead)return
 let k=Math.max(.88,Math.min(1.7,1/zoom))
 c.save();c.translate(x,y+30);c.scale(k,k)
 box(-22,-7,44,13,'#0a101bea',3);text(u.id,-12,0,10,hi)
 for(let i=0;i<2;i++)rect(-2+i*11,-4,9,5,i<u.hp?hi:'#494f58')
 for(let i=0;i<u.armor;i++)rect(-2+i*11,2,9,3,'#e3f2ff')
 c.restore()
}
let looks={},stamp=0,dirty=true,last=0,waitId,view
const pos=p=>String.fromCharCode(65+p.x)+(p.y+1)
function notice(msg){$('#toast').textContent=msg;clearTimeout(waitId);waitId=setTimeout(()=>$('#toast').textContent='',2500)}
function tile(x,y,tone,fill=0.18,w=2){
 c.save();c.globalAlpha=fill;rect(x*X+2,y*Y+2,X-4,Y-4,tone);c.globalAlpha=.88;c.strokeStyle=tone;c.lineWidth=w;c.strokeRect(x*X+2,y*Y+2,X-4,Y-4);c.restore()
}
const active=()=>s.units.filter(u=>u.hp>0)
function fit(){return Math.min(innerWidth/(X*engine.N+100),(innerHeight-158)/(Y*engine.N+120))}
function camera(z,p=sel){
 zoom=Math.min(2.6,Math.max(fit(),z))
 let [a,b]=zoom===fit()||!p?[850,646]:mid(p)
 ox=innerWidth/2-a*zoom;oy=innerHeight/2-14-b*zoom;clamp();dirty=true
}
function clamp(){
 const limit=(v,d,m)=>Math.max(Math.min(d/2-m,65),Math.min(v,Math.max(d/2,65)))
 ox=limit(ox,innerWidth,1700*zoom);oy=limit(oy,innerHeight,1292*zoom)
}
function resize(){
 let d=Math.min(devicePixelRatio,2);canvas.width=innerWidth*d;canvas.height=innerHeight*d;screen.setTransform(d,0,0,d,0,0)
 camera(zoom||Math.min(innerWidth/1030,innerHeight/820))
}
function frame(t){
 requestAnimationFrame(frame)
 if(!dirty&&!motion&&!fx.length&&t-last<48)return
 last=t;dirty=false
 let w=innerWidth,h=innerHeight
 c=screen;c.save();rect(0,0,w,h,'#10151f');c.translate(ox,oy);c.scale(zoom,zoom)
 drawLayer(ground)
 if(grid){
 for(let i=0;i<=engine.N;i++){line(i*X,0,i*X,1292,'#d7e4ff39',1.45/zoom);line(0,i*Y,1700,i*Y,'#d7e4ff39',1.45/zoom)}
 }
 const deploy=s.stage==='deploy',playing=s.stage==='play',units=active().filter(u=>!deploy||u.t===s.shopTeam)
 if(deploy)cells((x,y)=>{if(engine.spawn(sel.t===s.attack,x,y))tile(x,y,team(sel),.27)})
 if(playing&&sel?.hp){
  for(let u of units)if(u.watch!=null)for(let k of engine.watchCells(u,u.watch))tile(...k.split(',').map(Number),sand,.18)
  if(mode==='move')for(let [k,path] of walk)tile(...k.split(',').map(Number),cold,path.length===1?.26:.12,1.8)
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
 if(sel?.hp)tile(sel.x,sel.y,'#fff7d9',.14,4)
 if(hover)tile(hover.x,hover.y,'#fff',.04)
 drawLayer(cover)
 for(let [x,y,a,b] of walls()){
  const close=units.some(u=>Math.abs(mid(u)[0]-x)<99&&u.y*Y===y-Y&&a!==x)
  c.globalAlpha=close?.4:1;structure(x,y,a,b);c.globalAlpha=1
 }
 for(let [x,y] of lights)if(y===2||y>1290){glow(x,y,54,'#ffb849ae');rect(x-14,y-7,28,5,'#fff6b8')}
 const marker=(p,name,color)=>{let [x,y]=mid(p);box(x-24,y-14,48,28,'#121721');text(name,x,y,14,color)}
 if(s.brief)marker(engine.CASH,'500 €',sand)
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
 fx=fx.filter(e=>t<e.start+e.life)
 c.restore()
 let g=c.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,Math.hypot(w,h)*.54);g.addColorStop(0,'transparent');g.addColorStop(1,'#0407129e');rect(0,0,w,h,g)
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
 if(!ground)terrain();obstacles();ui();camera(deploy?fit():Math.min(innerWidth/1070,innerHeight/850))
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
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,ox,oy}}
canvas.onpointermove=e=>{
 if(drag&&(drag.pan||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)){
  drag.pan=true;ox=drag.ox+e.clientX-drag.x;oy=drag.oy+e.clientY-drag.y;clamp();hover=null
 }else hover=point(e)
 dirty=true
}
canvas.onpointerup=e=>{if(drag&&!drag.pan)tap(point(e));drag=null}
canvas.onpointercancel=()=>drag=null
canvas.onwheel=e=>{
 e.preventDefault();let prev=zoom;zoom=Math.max(fit(),Math.min(2.6,zoom*Math.exp(-e.deltaY*.001)))
 ox=e.clientX-(e.clientX-ox)*zoom/prev;oy=e.clientY-(e.clientY-oy)*zoom/prev;clamp()
}
$('#restart').onclick=()=>start(false);$('#spawn').onclick=()=>start(true)
$('#plus').onclick=()=>camera(zoom*1.35);$('#minus').onclick=()=>camera(zoom/1.35)
$('#focus').onclick=()=>camera(Math.max(zoom,1.5))
$('#all').onclick=()=>camera(fit());$('#grid').onclick=()=>grid=!grid
window.onresize=resize;start(false);resize();requestAnimationFrame(frame)
