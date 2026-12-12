// Plateau en texte : J1/B3 = pion (minuscule = surveille), jd/bd = chien, ## caisse, a/b site, @@ bombe, ** feu, ~~ fumée
module.exports=(E,s)=>{
 const g=[];for(let y=0;y<17;y++){g.push([]);for(let x=0;x<17;x++){let c=E.site(x,y)?' '+E.site(x,y).toLowerCase():' .';if(s.crates.includes(x+','+y))c='##';
  for(const e of s.effects)if(e.cells.includes(x+','+y))c=e.type==='fire'?'**':'~~';if(s.bomb&&s.bomb.x===x&&s.bomb.y===y)c='@@';g[y].push(c)}}
 for(const u of s.units)if(u.hp>0&&u.x>=0){let c=u.dog?u.t.toLowerCase()+'d':(u.watch!=null?u.t.toLowerCase():u.t)+u.id[1];g[u.y][u.x]=c}
 return g.map(r=>r.join('')).join('\n')
};
