// Objets qui restent d'une manche à l'autre : Barry difficile s'équipe selon les pièges posés contre lui.
//   node js/test-rounds.cjs
const E=require('./engine.cjs'),C=require('./common.cjs')(E),{cerveau}=require('./partie.cjs');
let ok=0,ko=0;const T=(nom,c,d='')=>{c?ok++:ko++;console.log((c?'  ok  ':' ECHEC ')+nom+(c?'':'  '+d))};
const BRECHE=E.goods.indexOf('Outil de brèche');
(async()=>{const b=cerveau('difficile',[8,6,4,1]);
 // outils achetés en moyenne par Barry à la manche 2 (il attaque), avec n pièges de `camp` sur la rangée du milieu
 const outils=async(n,camp)=>{let t=0;const essais=12;for(let g=1;g<=essais;g++){E.init({carte:'terrain1',budget:750});const s=E.s;s.round=2;E.prepareRound();s.money.J=s.money.B=1000;
   for(let i=0,x=2;i<n;x++)if(!E.solid(x,10)){s.pieges.push({k:i%3?'Barbelés':'Mine',x,y:10,owner:camp,source:camp+'1',arme:true});i++}
   s.shopTeam='B';await b.ask('NEW');await b.ask('SEED '+g);
   t+=(await b.ask('SHOP 1 '+C.ser(s))).split('#')[0].split(';').filter(z=>+z.split(' ')[1]===BRECHE).length}
  return t/essais};
 const r={rien:await outils(0,'J'),deux:await outils(2,'J'),huit:await outils(8,'J'),siens:await outils(8,'B')};
 console.log('outils de brèche achetés en moyenne :',JSON.stringify(r));
 T('beaucoup de pièges en face : il achète plus d’outils',r.huit>=r.rien+1,JSON.stringify(r));
 T('deux pièges : pas moins que sans piège',r.deux>=r.rien);
 T('ses propres pièges n’y changent rien',r.siens===r.rien);
 b.close();console.log(`\n${ok} ok, ${ko} échec(s)`);process.exit(ko?1:0)})();
