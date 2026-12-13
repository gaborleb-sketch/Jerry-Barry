// Bloc CERVEAU : ajouté à la page du jeu par js/jouer.cjs (Barry joué par l'IA Rust).
// La page et ses règles viennent du site (site/gabarits/index.html + site/regles/regles.js).
/* ===================== CERVEAU (IA Rust) joue Barry ===================== */
const CV={kind:'cerveau',busy:false,queue:null,fail:0,serial:0,known:null,log:[]};
function cvSync(path,body){let x=new XMLHttpRequest();x.open('POST',path,false);x.setRequestHeader('Content-Type','application/json');x.send(JSON.stringify(body));if(x.status!==200)throw Error(x.responseText||'serveur cerveau injoignable');return JSON.parse(x.responseText)}
function cvWhy(titre,texte){if(!texte)return;if(CV.log[0]&&CV.log[0].texte===texte)return;CV.log.unshift({titre,texte});CV.log=CV.log.slice(0,6);let b=document.getElementById('cvWhy');if(!b){b=document.createElement('details');b.id='cvWhy';b.open=false;b.style.cssText='position:fixed;left:10px;bottom:10px;z-index:99999;max-width:360px;max-height:34vh;overflow:auto;background:#101a14ee;color:#e8f0e4;border:1px solid #5d7a63;border-radius:6px;padding:8px 10px;font:12px/1.35 system-ui,sans-serif;box-shadow:0 6px 20px #000a';document.body.append(b)}
 b.replaceChildren();let h=document.createElement('summary');h.textContent='CERVEAU — pourquoi : '+texte.slice(0,60)+'… (clique)';h.style.cssText='cursor:pointer;font-weight:700';b.append(h);
 CV.log.forEach((z,i)=>{let d=document.createElement('div');d.style.cssText='margin-top:6px;padding-top:6px;border-top:1px solid #34503b;'+(i?'opacity:.7':'');let t=document.createElement('b');t.textContent=z.titre+' · ';d.append(t,document.createTextNode(z.texte));b.append(d)})}
function cvClean(){return JSON.parse(JSON.stringify(s))}
function cvSnap(){CV.known={money:{J:s.money.J,B:s.money.B},units:s.units.filter(u=>!u.dog).map(u=>({id:u.id,w:u.w,armor:u.armor,inv:u.inv.slice()}))}}
const cvPrepBase=prepareRound;
prepareRound=function(first){CV.queue=null;cvPrepBase(first);cvSnap()};
const cvEndBase=endTurn;
endTurn=function(){CV.queue=null;return cvEndBase.apply(this,arguments)};
const cvFreshBase=fresh;
fresh=function(ai=true){CV.queue=null;CV.fail=0;CV.busy=false;CV.serial++;CV.log=[];document.getElementById('cvWhy')?.remove();cvFreshBase(ai);if(ai&&CV.kind==='cerveau'){try{cvSync('/ai/new',{})}catch(e){alert('Cerveau injoignable : '+e.message)}}};
const cvShopBase=aiShop;
aiShop=function(t){if(!(s.ai&&t==='B')||CV.kind!=='cerveau')return cvShopBase(t);
 try{let r=cvSync('/ai/shop',{state:cvClean(),team:t,known:CV.known});for(let [i,k] of r.buys)shopBuy(s.units[i],k);cvWhy('Achats de Barry',r.why)}catch(e){alert('Cerveau (achats) : '+e.message);return cvShopBase(t)}};
const cvDeployBase=deployDefaults;
deployDefaults=function(t){if(!(s.ai&&t==='B')||CV.kind!=='cerveau')return cvDeployBase(t);
 om410DeployBase(t);
 try{let r=cvSync('/ai/deploy',{state:cvClean(),team:t,known:CV.known});for(let [i,c,d] of r.place){let v=s.units[i];v.x=c%17;v.y=Math.floor(c/17);v.shield=d}}catch(e){alert('Cerveau (placement) : '+e.message);cvDeployBase(t)}};
const cvStepBase=aiStep;
function cvValid(a){if(a.op==='hand'){let u=unit(a.id),v=unit(a.to);return !!(u&&v&&alive(u)&&alive(v)&&u.t===v.t&&dist(u,v)===1&&u.inv.includes(a.k)&&s.ap>0)}return !!aiTransition(s,a)}
function cvApply(a){if(a.op==='hand'){if(!hand(unit(a.id),unit(a.to),a.k)){CV.queue=null;schedule()}return}aiApplyLive(a)}
aiStep=function(){
 if(CV.kind!=='cerveau')return cvStepBase();
 if(net||!s?.ai||s.stage!=='play'||s.turn!=='B'||paused||moving||CV.busy)return;
 if(CV.queue&&CV.queue.epoch===epoch&&CV.queue.actions.length){let a=CV.queue.actions.shift();if(cvValid(a)){CV.fail=0;cvApply(a);return}CV.queue=null}
 CV.queue=null;let id=++CV.serial,e=epoch,sig=aiBoardKey(s);CV.busy=true;aiBusy=false;render();
 fetch('/ai/play',{method:'POST',body:JSON.stringify({state:cvClean()})}).then(r=>r.ok?r.json():r.text().then(t=>{throw Error(t)})).then(z=>{
  if(id!==CV.serial)return;CV.busy=false;
  if(e!==epoch||paused||!s?.ai||s.stage!=='play'||s.turn!=='B'||aiBoardKey(s)!==sig){render();schedule();return}
  cvWhy('Tour '+(s.round?'· manche '+s.round:''),z.why);
  let acts=z.actions.slice();let a=acts.shift();
  if(!a||!cvValid(a)){CV.fail++;if(CV.fail>2){CV.fail=0;endTurn()}else{render();schedule()}return}
  CV.fail=0;CV.queue=acts.length?{epoch:e,actions:acts}:null;cvApply(a)
 }).catch(err=>{CV.busy=false;cvWhy('Erreur',String(err.message||err));render();CV.fail++;if(CV.fail>2){CV.fail=0;endTurn()}else setTimeout(schedule,500)})
};
const cvRenderBase=render;
render=function(){cvRenderBase();if(!aiSimulating&&!net&&s?.ai&&CV.kind==='cerveau'){document.querySelectorAll('.turnPanel .muted').forEach(e=>{if(e.textContent.startsWith('OMEGA')||e.textContent==='IA OMEGA')e.textContent='CERVEAU · '+(CV.busy?'il calcule…':'IA Rust')})}};
const cvMenuBase=menu;
menu=function(){cvMenuBase();let p=$('app').querySelector('.cover');if(!p)return;let play=[...p.querySelectorAll('button')].find(b=>b.textContent.includes('Jouer contre'));if(!play)return;
 let sel=el('select');for(let [k,v] of [['cerveau','CERVEAU (IA Rust)'],['omega','OMEGA (ancienne IA)']]){let o=el('option',v);o.value=k;sel.append(o)}sel.value=CV.kind;sel.onchange=()=>CV.kind=sel.value;
 let wrap=el('div','','aiDifficulty');wrap.append(el('strong','Adversaire (Barry)'),sel);p.insertBefore(wrap,play);play.textContent='Jouer contre Barry';play.onclick=()=>{CV.kind=sel.value;fresh(true)};
 let title=p.querySelector('h2');if(title)title.textContent='Hangar 17 · CERVEAU contre toi'};

/* enregistrement complet : chaque changement de l'état du jeu (tes actions comme celles de Barry) */
let cvLast='',cvSeq=0,cvLogs=[],cvChain=Promise.resolve();
function cvFrame(){if(aiSimulating||net||replayData||!s||!s.units)return;
 let st=JSON.parse(JSON.stringify(s));let lg=st.logs||[];delete st.logs;delete st.walls;delete st.walk;
 let k=JSON.stringify(st);if(k===cvLast&&lg[0]===cvLogs[0])return;cvLast=k;
 let fresh=[];for(let l of lg){if(l===cvLogs[0])break;fresh.push(l)}cvLogs=lg.slice();
 let body=JSON.stringify({t:'frame',n:++cvSeq,at:Date.now(),state:st,log:fresh.reverse()});
 cvChain=cvChain.then(()=>fetch('/ai/log',{method:'POST',body,keepalive:false}).catch(()=>{}))}
const cvRender2=render;
render=function(){cvRender2();try{cvFrame()}catch(e){}};
/* ===================== fin CERVEAU ===================== */
