// Génère les tableaux de règles du moteur Rust depuis site/regles/regles.js.
// Appelé automatiquement par build.rs à chaque « cargo build » : ne rien recopier à la main dans engine.rs.
//   node js/regles-rust.cjs <fichier de sortie .rs>
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const REGLES = path.join(__dirname, '..', '..', 'site', 'regles', 'regles.js');
const ctx = vm.createContext({});
// Les règles appellent quelques fonctions d'affichage ou d'accroche : elles ne sont pas exécutées ici.
vm.runInContext(fs.readFileSync(REGLES, 'utf8') + '\n;globalThis.__r={W,accessories,OBJETS,ARMURES,CASH,ARMURE_MILIEU,SHOES,hallSegments,baseCrates,vehicles,vehicleCells,deployZones,CARTES,site};', ctx);
const R = ctx.__r;

const ARMES = ['Pistolet', 'Pompe', 'Assaut', 'Nonos', 'Roquettes', 'AWP', 'Double', 'Flammes', 'Bouclier', 'Minigun', 'Chien'];
const OBJETS = { EXPLOSIVE: 'Explosive', FUMI: 'Fumigène', FLASH: 'Flashbang', MOLOTOV: 'Molotov', KIT: 'Kit', SHOES: R.SHOES };
const erreur = m => { throw new Error('regles-rust : ' + m + '\nLe moteur Rust (cerveau/src/engine.rs) doit être adapté à ce changement de règles.'); };
if (JSON.stringify(Object.keys(R.W)) !== JSON.stringify(ARMES)) erreur('la liste des armes a changé : ' + Object.keys(R.W).join(', '));
for (const k of Object.values(OBJETS)) if (!(k in R.accessories)) erreur('accessoire absent : ' + k);
if (Object.keys(R.accessories).length !== 6) erreur('la liste des accessoires a changé : ' + Object.keys(R.accessories).join(', '));
const NOUVEAUX = ['Dopant', 'Trousse de soins', 'Lasso', 'Barbelés', 'Mine', 'Caisse', 'Outil de brèche', 'Jetpack', 'Taser', 'Ceinture explosive'];
if (JSON.stringify(Object.keys(R.OBJETS)) !== JSON.stringify(NOUVEAUX)) erreur('la liste des objets a changé : ' + Object.keys(R.OBJETS).join(', '));
if (JSON.stringify(Object.keys(R.ARMURES)) !== '["Légère","Lourde"]') erreur('la liste des armures a changé');
for (const [k, a] of Object.entries(R.W)) for (const c of Object.keys(a)) if (!['d', 'r', 'm', 'p', 'reload'].includes(c)) erreur(`propriété d'arme inconnue ${k}.${c}`);

const cellules = l => l.map(k => k.split(',').map(Number));
const caisses = R.baseCrates.filter(k => !R.vehicleCells.includes(k));
const zone = z => `Zone{x:${z.x},y:${z.y},w:${z.w},h:${z.h},site:b'${z.site}'}`;
// Cartes de l'escarmouche : la 0 est le Hangar 17, puis celles de CARTES, dans l'ordre. Même numérotation que common.cjs.
const HANGAR = {
  taille: 17, bord: 0, segments: R.hallSegments, caisses, vehicules: R.vehicles, mallette: { x: R.CASH.x, y: R.CASH.y },
  zones: { attack: R.deployZones.attack, defense: R.deployZones.defense }, sites: { A: { x: 13, y: 3, w: 3, h: 3 }, B: { x: 1, y: 12, w: 3, h: 3 } }
};
for (const [k, z] of Object.entries(HANGAR.sites)) for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++)
  if ((x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) !== (R.site(x, y) === k)) erreur(`le site ${k} du Hangar a changé`);
const points = l => '&[' + l.map(([x, y]) => `(${x},${y})`).join(',') + ']';
const carte = c => `Carte{b:${c.bord},f:${c.bord + c.taille},cash:(${c.mallette.x},${c.mallette.y}),zones_att:[${c.zones.attack.map(zone).join(', ')}],zones_def:[${c.zones.defense.map(zone).join(', ')}],sites:[${['A', 'B'].map(k => zone({ ...c.sites[k], site: k })).join(', ')}],
  vehicles:&[${c.vehicules.map(v => points(cellules(v.cells))).join(', ')}],
  segments:&[${c.segments.map(s => '[' + s.join(',') + ']').join(',')}],
  caisses:${points(cellules(c.caisses))},hauteurs:${points(cellules([...(c.hauteurs || [])]))},escaliers:${points(cellules([...(c.escaliers || [])]))},trous:${points(cellules([...(c.trous || [])]))},boues:${points(cellules([...(c.boues || [])]))}}`;
const cartes = [HANGAR, ...Object.values(R.CARTES)];
const rs = `// FICHIER GÉNÉRÉ depuis site/regles/regles.js par cerveau/js/regles-rust.cjs : ne pas modifier.
pub const WS: [Wp; 11] = [${ARMES.map(k => { const a = R.W[k]; return `Wp{d:${a.d},r:${a.r},m:${a.m},p:${a.p},reload:${!!a.reload}}`; }).join(', ')}];
${Object.entries(OBJETS).map(([c, k]) => `pub const PRIX_${c}: i32 = ${R.accessories[k]};`).join('\n')}
pub const PRIX_OBJETS: [i32; 10] = [${NOUVEAUX.map(k => R.OBJETS[k]).join(', ')}];
pub const PRIX_LEGERE: i32 = ${R.ARMURES['Légère']};
pub const PRIX_LOURDE: i32 = ${R.ARMURES['Lourde']};
pub const CASH_GAIN: i32 = ${R.CASH.reward};
pub const CASH_COUT: i32 = ${R.CASH.cost};
pub const ARMURE_COUT: i32 = ${R.ARMURE_MILIEU.cost};
pub const ARMURE_RETOUR: i32 = ${R.ARMURE_MILIEU.retour};
pub static CARTES: [Carte; ${cartes.length}] = [
${cartes.map(carte).join(',\n')}
];
`;
const sortie = process.argv[2];
if (sortie) fs.writeFileSync(sortie, rs); else process.stdout.write(rs);
