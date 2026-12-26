// Conversion état/action entre le moteur JavaScript et le cerveau Rust
module.exports=E=>{
 const G=k=>k==='Armure restante'?20:E.goods.indexOf(k);
 const ix=p=>p.y*17+p.x;
 const idParts=id=>{let [n,c]=id.slice(1).split('c');return [id[0]==='J'?0:1,+n,c?+c:0]};
 function ser(s){
  const o=[];const st={shop:0,deploy:1,play:2,roundEnd:3,matchEnd:4}[s.stage];
  const T=t=>t==null?-1:t==='J'?0:1;const uix=id=>s.units.findIndex(u=>u.id===id);
  o.push(s.round,s.score.J,s.score.B,Math.round(s.money.J*2),Math.round(s.money.B*2),T(s.attack),T(s.turn),s.ap,st,T(s.roundWinner),T(s.winner),s.clock.attack,s.clock.defuse,+!!s.brief,s.bomb?s.bomb.x:-1,s.bomb?s.bomb.y:-1);
  const cr=s.crates.map(k=>{let [x,y]=k.split(',').map(Number);return y*17+x}).sort((a,b)=>a-b);o.push(cr.length,...cr);
  o.push(s.units.length);
  for(const u of s.units){o.push(...idParts(u.id),u.x,u.y,u.hp,u.armor,G(u.w),+!!u.loaded,u.cad||0,u.watch==null?-1:u.watch,u.shield||0,u.blind||0,u.inv.length,...u.inv.map(G));
   for(const ids of [u.weaponInsuranceIds||[],u.cargoInsuranceIds||[]])o.push(ids.length,...ids)}
  o.push(s.effects.length);
  for(const e of s.effects){const c=e.cells.map(k=>{let [x,y]=k.split(',').map(Number);return y*17+x}).sort((a,b)=>a-b);o.push(e.type==='fire'?1:0,e.type==='fire'&&!e.flame?1:e.flame&&e.fd!=null?2+e.fd:0,T(e.owner),e.left,uix(e.source),c.length,...c)}
  o.push(s.pending.length);for(const p of s.pending)o.push(p.type==='Explosive'?1:0,p.x,p.y,T(p.owner),uix(p.source));
  o.push(s.drops.length);for(const d of s.drops){const ids=d.insuranceIds||[];o.push(d.x,d.y,G(d.k),ids.length,...ids)}
  const ins=s.insurance||{seq:0,settled:false,lost:[]};o.push(ins.seq,+!!ins.settled,ins.lost.length);
  for(const l of ins.lost)o.push(l.id,T(l.t),G(l.k),l.value,+!!l.recovered);
  // objets (14 décembre) : pièges, caisses posées, dopant et taser de chaque unité
  const pg=s.pieges||[];o.push(pg.length);for(const q of pg)o.push(q.k==='Mine'?1:0,q.x,q.y,T(q.owner),+!!q.arme,uix(q.source));
  const po=(s.posees||[]).map(k=>{let [x,y]=k.split(',').map(Number);return y*17+x}).sort((a,b)=>a-b);o.push(po.length,...po);
  for(const u of s.units)o.push(u.dope||0,u.dopeHp||0,u.tase?1:0,+!!u.taseMove);
  // mode réaliste (15 décembre), puis numéro de la carte d'essai (25 décembre) : absents quand ils valent 0
  // terrain dessiné par un joueur : -1, le nombre de valeurs, puis tout le plan (lu par `terrain` dans engine.rs)
  const carte=s.carte?Object.keys(E.CARTES).indexOf(s.carte)+1||-1:0;if(s.realiste===true||carte||s.test)o.push(+(s.realiste===true));if(carte||s.test)o.push(carte);
  if(carte<0){const c=E.carteDe(s.carte),z=l=>[l.x,l.y,l.w,l.h],lettre=l=>l==='A'?65:66,xy=l=>l.flatMap(k=>k.split(',').map(Number));
   const v=[c.bord,c.bord+c.taille,c.mallette.x,c.mallette.y,...[...c.zones.attack,...c.zones.defense].flatMap(l=>[...z(l),lettre(l.site)]),...z(c.sites.A),...z(c.sites.B),
    c.vehicules.length,...c.vehicules.flatMap(q=>[q.cells.length,...xy(q.cells)]),c.segments.length,...c.segments.flat(),c.caisses.length,...xy(c.caisses),...(c.hauteurs||c.trous||c.boues?[c.hauteurs,c.escaliers,...(c.trous||c.boues?[c.trous,c.boues]:[])].flatMap(l=>[l?.size||0,...xy([...l||[]])]):[])];o.push(v.length,...v)}
  // drapeaux et armure du milieu (25 décembre, en test) : absents hors de ces réglages
  if(s.test){o.push(s.test.armure?s.armureMilieu:-1,+!!s.drapeaux);if(s.drapeaux)for(const t of ['J','B']){const d=s.drapeaux[t];o.push(d.x,d.y,d.bx,d.by,d.p?uix(d.p):-1)}}
  return o.join(' ')
 }
 function actText(s,a){
  const u=s.units.findIndex(v=>v.id===a.id);
  switch(a.op){
   case 'move':return 'mv '+u+' '+a.path.map(ix).join(' ');
   case 'attack':return `at ${u} ${ix(a.p)} ${{shoot:0,knife:1,burst:2,poing:3}[a.k]}`;
   case 'item':return `ob ${u} ${G(a.k)} ${ix(a.p)}`+(a.chemin||[]).map(q=>' '+ix(q)).join('');
   case 'demonter':return `dm ${u} ${ix(a.p)}`;
   case 'grenade':return `gr ${u} ${ix(a.p)} ${G(a.k)}`;
   case 'watch':return `wa ${u} ${a.d}`;case 'reload':return 'rl '+u;case 'rotate':return `ro ${u} ${a.d}`;
   case 'cash':return 'ca '+u;case 'pickup':return `pk ${u} ${G(a.k)}`;case 'plant':return 'pl '+u;case 'defuse':return 'df '+u;
   case 'hand':return `ha ${u} ${s.units.findIndex(v=>v.id===a.to)} ${G(a.k)}`;case 'end':return 'en';case 'surrender':return 'sr'
  }
  throw Error('op '+a.op)
 }
 function parseAct(s,t){
  const z=t.trim().split(/\s+/),n=i=>+z[i],P=i=>({x:n(i)%17,y:Math.floor(n(i)/17)}),id=i=>s.units[n(i)].id,K=i=>E.goods[n(i)];
  switch(z[0]){
   case 'mv':return {op:'move',id:id(1),path:z.slice(2).map((_,i)=>P(i+2))};
   case 'at':return {op:'attack',id:id(1),p:P(2),k:['shoot','knife','burst','poing'][n(3)]};
   case 'ob':{const a={op:'item',id:id(1),k:K(2),p:P(3)};if(a.k==='Lasso')a.chemin=z.slice(4).map((_,i)=>P(i+4));return a}
   case 'dm':return {op:'demonter',id:id(1),p:P(2)};
   case 'gr':return {op:'grenade',id:id(1),p:P(2),k:K(3)};case 'wa':return {op:'watch',id:id(1),d:n(2)};
   case 'rl':return {op:'reload',id:id(1)};case 'ro':return {op:'rotate',id:id(1),d:n(2)};case 'ca':return {op:'cash',id:id(1)};
   case 'pk':return {op:'pickup',id:id(1),k:K(2)};case 'pl':return {op:'plant',id:id(1)};case 'df':return {op:'defuse',id:id(1)};
   case 'ha':return {op:'hand',id:id(1),to:id(2),k:K(3)};case 'en':return {op:'end'};case 'sr':return {op:'surrender'}
  }
  throw Error('action '+t)
 }
 // applique une action de combat comme le fait l'entraînement, sans passer au round suivant
 function playRaw(a){
  const s=E.s,t=s.turn;let ok;
  if(a.op==='hand')ok=E.hand(E.unit(a.id),E.unit(a.to),a.k);else ok=E.aiApply(a);
  if(!ok)throw Error('refusé '+JSON.stringify(a));
  E.s=E.aiLabTick(E.s,t,8)
 }
 return {ser,actText,parseAct,playRaw,G}
};
