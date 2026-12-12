// Règles du 12 décembre : bouclier total, chiens, Minigun, Double, flammes, AWP, tir à travers les alliés.
// Exécuté après harmonise.cjs et equilibrage.cjs, sur les mêmes trois fichiers.
const fs=require('fs'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const files=['public/index.html','public/omega-410-worker.js','lib/engine.js'];
function one(s,a,b,f){assert.equal(s.split(a).length,2,f+' : '+a.slice(0,70));return s.replace(a,()=>b)}
function all(s,a,b,f,n){assert.equal(s.split(a).length-1,n,f+' : '+a.slice(0,70));return s.split(a).join(b)}
function opt(s,a,b){return s.includes(a)?s.replace(a,()=>b):s}
for(const f of files){
 let s=fs.readFileSync(f,'utf8');
 const html=f.endsWith('.html'),eng=f.endsWith('engine.js');
 s=one(s,"function damage(u,d,source,{knife=false,ballistic=false}={}){if(!alive(u))return;if((ballistic||knife)&&u.w==='Bouclier'&&source){let dr=direction(u,source);","function damage(u,d,source,{knife=false,ballistic=false,from=null,pierce=false}={}){if(!alive(u))return;if(u.w==='Bouclier'&&(from||source)){let dr=direction(u,from||source);",f);
 s=one(s,"animate(u,u,'damage','−'+Math.min(d,knife?u.hp:u.hp+u.armor));let n=d;if(!knife){let a=Math.min(u.armor,n);u.armor-=a;n-=a}","animate(u,u,'damage','−'+Math.min(d,knife||pierce?u.hp:u.hp+u.armor));let n=d;if(!knife&&!pierce){let a=Math.min(u.armor,n);u.armor-=a;n-=a}",f);
 s=one(s,"if(alive(v)&&cells.includes(key(v.x,v.y)))damage(v,d,source);","if(alive(v)&&cells.includes(key(v.x,v.y)))damage(v,d,source,{from:(v.x===p.x&&v.y===p.y)?null:p});",f);
 s=one(s,"if(v)damage(v,1,u)}s.effects.push({type:'fire',cells,owner:u.t,left:2,source:u.id});","if(v)damage(v,1,u,{pierce:true})}s.effects.push({type:'fire',cells,owner:u.t,left:2,source:u.id,flame:true,fd:direction(u,p)});",f);
 s=all(s,"if(e)damage(u,1,unit(e.source)||{t:e.owner});","if(e)damage(u,1,unit(e.source)||{t:e.owner},{pierce:!!e.flame,from:{x:u.x,y:u.y}});",f,2);
 assert.equal((s.match(/Minigun:\{d:1,r:3,m:2,p:\d+\}/g)||[]).length,1,f+' Minigun');
 s=s.replace(/Minigun:\{d:1,r:3,m:2,p:\d+\}/,'Minigun:{d:1,r:3,m:2,p:500}');
 s=one(s,"u.watch=null;u.cad=0}\ns.walk.left--","u.watch=null}\ns.walk.left--",f);
 s=one(s,"u.watch=null;u.cad=0;try{","u.watch=null;try{",f);
 s=one(s,"function move(u,p){u.watch=null;u.cad=0;for","function move(u,p){u.watch=null;for",f);
 s=one(s,"let d=kind==='burst'?3:u.w==='Minigun'?Math.min(u.cad+1,3):W[u.w].d;if(u.w==='Minigun')u.cad","let d=kind==='burst'?3:u.w==='Minigun'?Math.min(u.cad+1,3):(u.w==='Double'&&reaction?2:W[u.w].d);if(u.w==='Minigun')u.cad",f);
 s=one(s,"if(!through&&i<dist(a,b)&&at(nx,ny,a.id))return false;","if(!through&&i<dist(a,b)){let w2=at(nx,ny,a.id);if(w2&&w2.t!==a.t)return false}",f);
 s=one(s,"if(u.w!=='Flammes'&&at(q.x,q.y,u.id))break}","if(u.w!=='Flammes'){let w2=at(q.x,q.y,u.id);if(w2&&w2.t!==u.t)break}}",f);
 s=one(s,"u.dog?25:knife?150:50","u.dog?0:knife?150:50",f);
 s=one(s,"for(let i=1;i<=2;i++)dogs.push","for(let i=1;i<=3;i++)dogs.push",f);
 s=opt(s,"if((ballistic||knife)&&shieldBlocks(u,v))return 0;","if(shieldBlocks(u,v))return 0;");
 const re=/(u\.w==='AWP'&&live\(enemy\(u\.t\)\)\.some\((\w)=>dist\(u,\2\))<=2/g;
 const n=(s.match(re)||[]).length;assert.ok(n>=2,f+' AWP '+n);s=s.replace(re,'$1<=1');
 if(!eng){
  s=opt(s,"L’AWP ne tire pas si un ennemi est à 2 cases ou moins. Le bouclier bloque aussi le couteau dans les trois directions protégées.","L’AWP ne tire pas si un ennemi est adjacent (1 case autour d’elle). Le bouclier bloque absolument tous les dégâts venant des trois directions protégées (tirs, couteau, explosions, tir du lance-flammes, morsures), mais pas le feu ni la grenade posés sous ses pieds ou derrière lui. On tire à travers ses alliés, mais un ennemi arrête le tir. Un Nonos amène 3 chiens et tuer un chien ne rapporte rien. Le minigun passe de 1 à 3 dégâts en tirant sans retomber quand il bouge, et la manche suivante repart à 1. Le Double fait 2 dégâts en surveillance. Le feu du lance-flammes ignore l’armure.");
  s=opt(s,", chien +25 €. Ensuite : +75 €, +225 €, +37,50 €.",". Ensuite : +75 €, +225 €.");
  s=opt(s," · chien +25 €. Dès le round 2 : +75 € · +225 € · +37,50 €.",". Dès le round 2 : +75 € · +225 €.");
  s=opt(s,"'AWP : tir bloqué, ennemi à 2 cases ou moins.'","'AWP : tir bloqué, ennemi adjacent.'");
  if(html){
   s=opt(s,"<strong>Équilibrage · 8 décembre</strong>","<strong>Équilibrage · 12 décembre</strong><ul><li>Bouclier · bloque absolument tous les dégâts des 3 directions protégées</li><li>AWP · tir impossible seulement si un ennemi est adjacent</li><li>Minigun · 500 €, dégâts 1 puis 2 puis 3 sans retomber</li><li>Double pistolet · 2 dégâts en surveillance</li><li>Lance-flammes · le feu ignore l’armure</li><li>Nonos · 3 chiens, plus d’argent pour un chien tué</li><li>On tire à travers ses alliés</li></ul><strong>Équilibrage · 8 décembre</strong>");
   s=s.split("omega-410-worker.js?v=22").join("omega-410-worker.js?v=23");
  }
 }
 fs.writeFileSync(f,s);
 if(f.endsWith('.js')){const t=require('os').tmpdir()+'/chk-'+Date.now()+(eng?'.mjs':'.js');fs.writeFileSync(t,s);execFileSync(process.execPath,['--check',t],{stdio:'inherit'});fs.unlinkSync(t)}
 console.log('REGLES 12/12 OK '+f);
}
