// Equilibrage : lance-roquettes 500 euros, Molotov sur 4 cases (case visee, droite, dessous, diagonale).
const fs=require('fs'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const zone="function molotovArea(p){return [[0,0],[1,0],[0,1],[1,1]].map(([a,b])=>({x:p.x+a,y:p.y+b})).filter(q=>inside(q.x,q.y)&&(q.x===p.x&&q.y===p.y||ray(p,q,{range:1,through:true,smoke:true,empty:true}))).map(q=>key(q.x,q.y))}";
function once(s,a,b,f){assert.equal(s.split(a).length,2,f+' : '+a);return s.replace(a,()=>b)}
for(const f of ['public/index.html','public/omega-410-worker.js','lib/engine.js']){
 let s=fs.readFileSync(f,'utf8');
 s=once(s,'Roquettes:{d:2,r:3,m:2,p:700','Roquettes:{d:2,r:3,m:2,p:500',f);
 s=once(s,"cells:area(p),owner:u.t,left:2","cells:k==='Molotov'?molotovArea(p):area(p),owner:u.t,left:2",f);
 s=once(s,'function throwGrenade(u,p,k){',zone+'function throwGrenade(u,p,k){',f);
 if(f.endsWith('html')){
  s=once(s,'Lance-roquettes · 700 €','Lance-roquettes · 500 €',f);
  s=once(s,'Fumigène et Molotov : 2 tours adverses complets.','Fumigène et Molotov : 2 tours adverses complets. Molotov : 4 cases (la case visée, celle de droite, celle du dessous et la diagonale).',f);
 }
 fs.writeFileSync(f,s);
 if(f.endsWith('.js'))execFileSync(process.execPath,['--check',f]);
 console.log('EQUILIBRAGE OK '+f);
}
const test=new Function('inside','ray','key',zone+'return molotovArea')((x,y)=>x>=0&&y>=0&&x<17&&y<17,()=>true,(x,y)=>x+','+y);
assert.deepEqual(test({x:5,y:5}),['5,5','6,5','5,6','6,6']);assert.equal(test({x:16,y:16}).length,1);
console.log('EQUILIBRAGE TERMINE');
