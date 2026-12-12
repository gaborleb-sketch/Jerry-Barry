const fs=require('fs');
for(const file of ['public/index.html','public/omega-410-worker.js','lib/engine.js']){
let s=fs.readFileSync(file,'utf8').replace(/(AWP:\{[^}]*?\bp:)400\b/g,(_,prefix)=>prefix+'500');
if(!/AWP:\{[^}]*?\bp:500\b/.test(s))throw Error(file+' AWP');
if(!s.includes("function canAttack(u,p,kind='shoot'){")||!s.includes('Roquettes:{d:2,r:3,m:2,p:450'))throw Error(file+' source inattendue');
s=s.replaceAll('Roquettes:{d:2,r:3,m:2,p:450','Roquettes:{d:2,r:3,m:2,p:700').replaceAll("function canAttack(u,p,kind='shoot'){","function canAttack(u,p,kind='shoot'){if(u?.w==='Roquettes'&&kind!=='knife'){const foe=at(p.x,p.y,u.id);if(!foe||!alive(foe)||foe.t===u.t)return false;}");
if(file.endsWith('html'))s=s.replace("function shotRange(u,p,kind){","function shotRange(u,p,kind){if(u?.w==='Roquettes'&&kind!=='knife')return canAttack(u,p,kind);").replace("b.append(svgIcon(k));b.append(el('b',","if(k==='Roquettes')b.title='Cible obligatoire • case occupée par un adversaire';b.append(svgIcon(k));b.append(el('b',");
s=s.replaceAll('100*target','(target===2?250:100)').replaceAll("'Lourde':200","'Lourde':250").replaceAll(">=200&&u.armor<2",">=250&&u.armor<2").replaceAll('Explosive:100','Explosive:50').replaceAll('Bouclier:{d:1,r:1,m:2','Bouclier:{d:1,r:1,m:3').replaceAll('Pompe:{d:3','Pompe:{d:2');
for(const key of ['target===2?250:100','Explosive:50','Bouclier:{d:1,r:1,m:3','Pompe:{d:2'])if(!s.includes(key))throw Error(file+key);
if(file.endsWith('html'))s=s.replace('<button id="replayOpen"',`<button onclick="document.getElementById('notesJB').showModal()">Patch notes</button><dialog id="notesJB" style="border:1px solid #597782;border-radius:14px;background:#17242d;color:white;line-height:1.7"><strong>Équilibrage · 8 décembre</strong><ul><li>AWP · 400 € → 500 €</li><li>Armure lourde · 250 €</li><li>Grenade explosive · 50 €</li><li>Bouclier · 3 cases par déplacement</li><li>Fusil à pompe · 2 dégâts</li><li>Lance-roquettes · 700 €, cible ennemie obligatoire</li></ul><form method="dialog"><button>Fermer</button></form></dialog><button id="replayOpen"`);
fs.writeFileSync(file,s);
}
fs.writeFileSync('public/balance-version.txt','700-250-50-3-2-awp500');