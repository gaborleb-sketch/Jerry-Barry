const fs=require('fs'),assert=require('assert/strict');
const files=['public/index.html','public/omega-410-worker.js','lib/engine.js'];
console.log('ORIG',JSON.stringify(Object.fromEntries([...files,'api/room.js','api/realtime.js','balance.cjs','public/truck.svg','public/van.svg','public/hangar.svg','public/car.svg'].map(f=>[f,fs.statSync(f).size]))));
require('./balance.cjs');
for(const f of files){
 let s=fs.readFileSync(f,'utf8').replaceAll('attack:360,defuse:180','attack:600,defuse:600').replaceAll('(s.bomb?180:360)','600').replaceAll('clock.defuse/180','clock.defuse/600').replaceAll('clock.attack/360','clock.attack/600');
 if(f.endsWith('.html')){
 s=s.replaceAll('money:{J:500,B:500}','money:{J:750,B:750}').replaceAll('const CASH={x:9,y:7};','const CASH={x:9,y:7,reward:500,cost:2};')
 .replaceAll("function earn(t,k,n){ledger()", "function earn(t,k,n){if(k==='result'||(s.round>=2&&['kills','knife','dogs'].includes(k)))n*=1.5;ledger()")
 .replace(/Victoire \+400 €[^']*?mallette \+200 €\./gi,'Départ 750 € · victoire +600 € · défaite +750 €. Manche 1 : élimination +50 €, couteau +150 €, chien +25 €. Ensuite : +75 €, +225 €, +37,50 €. Mallette +500 € (2 actions). Pose et désamorçage : 10 min chacun.')
 .replace("function spend(n=1){","function collectCash(u){if(s.ap<CASH.cost||!s.brief||u.x!==CASH.x||u.y!==CASH.y)return false;s.brief=false;earn(u.t,'brief',CASH.reward);u.watch=null;log(u.id+' récupère la mallette +'+CASH.reward+' €');spend(CASH.cost);return true}\nfunction spend(n=1){")
 .replace(/let b=own\.find\(u=>u\.x===CASH\.x&&u\.y===CASH\.y&&s\.brief\);if\(b\)\{b\.watch=null;[^}]*?spend\(\);return\}/g,"let b=own.find(u=>u.x===CASH.x&&u.y===CASH.y&&s.brief);if(b&&collectCash(b))return;")
 .replace(/s\.brief=false;earn\(t,'brief',200\);u\.watch=null;log\(u\.id\+' récupère la mallette \+200 €'\);spend\(\)\},s\.ap<1,'lootButton'/g,"collectCash(u)},s.ap<CASH.cost,'lootButton'")
 .replace(/case 'cash':if\(s\.ap<1[^\\\n]*?spend\(\);return true;/g,"case 'cash':return collectCash(u);")
 .replaceAll("if(s.brief&&u.x===CASH.x&&u.y===CASH.y)add(","if(s.ap>=CASH.cost&&s.brief&&u.x===CASH.x&&u.y===CASH.y)add(")
 .replaceAll('if(s.brief&&dist(u,CASH)===0)push(','if(s.ap>=CASH.cost&&s.brief&&dist(u,CASH)===0)push(')
 .replaceAll('mallette +200 € (1 action)','mallette +500 € (2 actions)').replaceAll('Mallette : +200 €','Mallette : +500 € (2 actions)').replaceAll('Mallette +200 €','Mallette +500 €').replaceAll(" '200 €','cashValue'"," '500 €','cashValue'").replaceAll("'200 €','cashValue'","'500 €','cashValue'").replaceAll('Mallette 200 euros','Mallette 500 euros')
 .replaceAll('omega-410-worker.js','omega-410-worker.js?v=22');
 for(const m of s.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))new Function(m[1]);
 assert(s.includes('collectCash(u)},s.ap<CASH.cost'));assert(s.includes('Mallette +500 €'));console.log('CHECK',JSON.stringify(s.match(/.{0,30}(?:200 €|brief',200|6 min|3 min|worker\.js\?).{0,52}/g)));
 assert(!/brief',200|[Mm]allette.{0,10}200|'200 €','cashValue'/.test(s));
 }else new Function(s.replace('export function game','function game'));
 for(const marker of ['attack:600,defuse:600','money:{J:750,B:750}','CASH={x:9,y:7,reward:500,cost:2}','function collectCash','n*=1.5'])assert(s.includes(marker),f+' '+marker);
 const take=name=>{let i=s.indexOf('function '+name+'(');assert(i>=0,name);let n=0;for(let j=s.indexOf('{',i);j<s.length;j++){if(s[j]==='{')n++;if(s[j]==='}'&&!--n)return s.slice(i,j+1)}};
 let test=new Function('assert',"const CASH={x:9,y:7,reward:500,cost:2},names={},enemy=t=>t==='J'?'B':'J',log=()=>{},render=()=>{},settleInsurance=()=>{},spend=n=>s.ap-=n;let selected=null,s={money:{J:750,B:750},round:1,stage:'play',score:{J:0,B:0},brief:true,ap:1};"+['ledger','earn','finish','collectCash'].map(take).join('\n')+";let u={x:9,y:7,t:'J'};assert.equal(collectCash(u),false);s.ap=2;assert(collectCash(u));assert.equal(s.money.J,1250);assert.equal(s.ap,0);finish('J','test');assert.equal(s.money.J,1850);assert.equal(s.money.B,1500);s.round=2;earn('B','kills',50);assert.equal(s.money.B,1575)");test(assert);
 fs.writeFileSync(f,s);console.log('VALID',f)
}