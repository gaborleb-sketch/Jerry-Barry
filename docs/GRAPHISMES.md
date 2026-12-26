# Graphismes : ligne directrice, liste des travaux, partage des fichiers

Demande de Gabin (26 décembre 2026) : revoir **tous** les graphismes et toutes les animations du jeu, dans l'esprit des
jeux de tactique cartoon (Mario et Lapins Crétins), quitte à abandonner le dessin à plat. Chaque arme, chaque objet, chaque
tir, chaque explosion doit se voir sur les personnages et sur le plateau.

## 1. La direction : « le jeu de société qui prend vie »

Le plateau est un vrai jeu de société posé sur une table : un cadre en bois, des cases épaisses, des murs, caisses et
véhicules comme des jouets, et des figurines vivantes dessus. Tout est en relief (three.js), vu d'en haut de biais.

**On s'inspire d'un style, on ne copie personne.** Interdits : oreilles de lapin, casquette, moustache, lettre M, dents de
lapin, champignons, blocs « ? », et tout élément reconnaissable d'une marque. Jerry et Barry sont à nous.

| Principe | Ce que ça veut dire ici |
| --- | --- |
| Silhouette d'abord | On reconnaît le camp, l'arme et l'état (dopé, armure, à terre) à 40 px de haut, en ombre chinoise. |
| Gros, rond, peu de détails | Tête énorme, mains et bottes énormes, membres mous. Arêtes adoucies, jamais de fin détail qui grésille. |
| Couleurs franches | Bleu = Jerry, rouge = Barry, réservés aux camps. Décor chaud et plus clair, moins saturé que les personnages. |
| Matière jouet | Plastique et caoutchouc satinés, liseré de lumière, ombres douces et chaudes. Pas de contour noir, pas de réalisme. |
| Animation de dessin animé | On se ramasse (anticipation), on part vite, on dépasse, on revient. Écrasement et étirement. Le visage joue toujours. |
| Drôle, jamais cruel | On est assommé, soufflé, carbonisé façon cartoon : étoiles, suie, fumée. Ni sang ni blessure. |
| Lisible avant beau | Une case, une portée, un danger se lisent d'un coup d'œil. Un effet ne cache jamais une cible plus d'une demi-seconde. |
| Chaque chose a sa façon | Deux armes ne tirent pas pareil, deux explosions ne se ressemblent pas : couleur, rythme, forme et recul différents. |

**Personnages.** Jerry : tête ronde, cagoule bleue, bandana à deux pans, corps en poire, nerveux et malin. Barry : tête
large, cagoule rouge, crête de tissu jaune, mâchoire et torse en tonneau, sûr de lui et un peu bête. Yeux immenses qui se
touchent, gants blancs, bottes.

**Unités.** 1 = une case. x va vers la droite, z vers le joueur, y vers le haut. Un personnage mesure 1,35 et regarde vers
+z ; sa main droite est du côté −x. Pas d'image ni de modèle importés : tout est construit par le code avec `style.js`.

**Budget** (téléphone moyen à 30 images par seconde, 10 personnages, 15 × 15 cases) : moins de 250 dessins et 250 000
triangles par image, ombres comprises. Un personnage : 9 000 triangles et 14 dessins au plus. Un objet : 1 200 triangles, une
arme : 1 800, un effet : des particules partagées. Fondre les pièces fixes en une seule forme (`fondre`), réutiliser les
formes (cache par clé), libérer ce qu'on crée. `prefers-reduced-motion` : ni secousse ni flash plein écran.

**Interface.** Règles inchangées : 6 couleurs ayant chacune un rôle, 2 polices, 4 tailles de texte, rien sous 13 px, un cadre
seulement si ça se touche. Interdits : fond sombre de tableau de bord, cartes arrondies identiques, barre colorée décorative,
dégradés de décoration, violet, crème et empattements, effet verre, halos, émojis, petits titres en capitales, « A · B · C ».

## 2. Comment c'est construit

Les règles, l'IA et le jeu en ligne ne savent rien du relief. `relief/jeu.js` lit l'état du jeu et le plateau de la page
(`.board`, transparent, posé exactement sur le sol 3D : il reçoit les touchers et reste lisible par un lecteur d'écran), et
ne les modifie jamais. Sans WebGL 2, ou avec le réglage « à plat », l'ancien dessin s'affiche.

| Fichier (`site/public/relief/`) | Rôle | Ce que les autres en attendent |
| --- | --- | --- |
| `style.js` | palette `C`, matière `M.jouet`, formes, maths | commun à tous |
| `moteur.js` | rendu, lumière | `creerRendu()`, `eclairer(scene, rayon)` |
| `jeu.js` | vue du plateau : caméra, déplacements, cases colorées, noms et vie | `window.Relief` |
| `pose.js` | réglages d'un personnage (`REPOS`), outils | `place, entre, etapes, poings` |
| `personnages.js` | corps, visage, tenues, chien | `creerPerso(v)` → `{ racine, angle, cap, capVoulu, allure, pose, act, mort, habiller(v), jouer(geste, { delai, duree, angle, … }), relever(), maj(ms), ancre(nom), detruire() }` ; ancres : `canon, tete, mainD, mainG, dos, coeur` |
| `animations.js` | allures et gestes | `ANIMS`, `DUREES` |
| `animations-armes.js` | tenue, tir et recharge de chaque arme | `GESTES_ARMES.tir`, `.recharge`, `DEPART` |
| `armes.js` | armes, objets au sol et en main, objets portés | `creerArme(nom, matiere)` → `{ groupe, canon, appui, tenue, visee, recul, maj? }` ; `creerObjet(nom, matiere, etat)` posé sur y = 0, `userData.maj(dt)` facultatif, états `sol, piege, arme, attente, bombe` ; `creerPorte(v, matiere, dope)` → `[{ groupe, lieu, maj? }]` ; `existe(nom)` |
| `decor.js` | plateau, terrain, murs, caisses, véhicules, thèmes | `new Decor(carte)` → `{ racine, theme.ciel, hauteur(x, y), maj(carte) → [cassés], animer(dt), detruire(), c }` |
| `effets.js` | particules, projectiles, explosions, feu, fumée | `new Effets(vue)` → `maj, majCases, tempsTir, tir, explosion, lancer, texte, poussiere, debris, pouf, etincelles` |
| `evenements.js` | traduit les annonces du jeu en gestes et en effets | `jouerEvenements(…)`, `jouerGrenade(…)` |
| `portraits.js` (à créer) | images des personnages, armes et objets pour les menus | `portrait(v, options)`, `vignette(nom, options)` |
| `vendor/three.js` | three.js r188 (licence MIT), réduit à ce qui sert | refait avec `outils/graphismes/three-entree.js` : `npx esbuild three-entree.js --bundle --minify --format=esm --target=es2020 --legal-comments=none` |

Un fichier peut être découpé en plusieurs (`decors/…`, `effets/…`), mais ce que les autres en attendent ne change pas.

## 3. Travailler vite : l'atelier

```bash
node outils/graphismes/servir.cjs site/public 8131
```
```bash
node outils/graphismes/planche.cjs /tmp/p.png 'planche=[{"t":"J","w":"Pompe","act":"tir","u":0.3},{"t":"B","w":"Minigun","dope":2}]&col=2&taille=400'
```
```bash
node outils/graphismes/partie.cjs ip terrain1 /tmp/essai 8131 scenario.js
```
`planche=` prend des personnages (`t, w, act, u, allure, inv, armor, dope, cap, look`), `film={…}&images=8` déroule un geste,
`objets=Mine,Kit` montre des objets. Depuis la page de l'atelier, `import('/relief/…')` permet n'importe quel autre essai.

## 4. La liste de tout ce qui est à refaire

### Lot 1 — personnages et animations (`personnages.js`, `animations.js`)
- [ ] Jerry et Barry : modèle définitif, visage expressif (colère, peur, joie, douleur, effort, sommeil), profil et dos soignés
- [ ] Dopés aux stéroïdes : corps gonflé, veines, mains énormes, vêtement déchiré, démarche et poings à part, retour à la normale
- [ ] Armures légère et lourde portées sur le corps, qui sautent quand elles cassent ; chaussures rapides
- [ ] Chien robot : modèle, marche, morsure, mise hors service
- [ ] Agents de l'histoire : coupes, visages, accessoires, implants (`campagne/visages.js`), à terre et relevés
- [ ] Allures : repos (plusieurs tics), garde, marche, course, monter une marche, patauger dans la boue, vol, traîné, à terre
- [ ] Gestes : choisi, poing, couteau, lancer, touché, armure touchée, aveuglé, ramasser, poser et désamorcer la bombe, poser un piège, donner, recharger, se doper, soigner, électrocuté, pris au lasso, ouvrir une brèche, victoire (3), défaite, hors de combat (assommé, soufflé, brûlé, électrocuté)

### Lot 2 — armes et objets (`armes.js`, `animations-armes.js`)
- [ ] Les 10 armes : Pistolet, Double, Pompe, Assaut, AWP, Roquettes, Flammes, Minigun, Bouclier, Nonos ; pièces mobiles
- [ ] Une tenue, une visée, un tir, un recul et une recharge propres à chacune ; sur un personnage normal, avec armure, de face et de dos
- [ ] Couteau, lasso, taser, seringue, trousse, outil de brèche, télécommande : dans la main au bon moment
- [ ] Tous les objets portés visibles et rangés sans se traverser : grenades, bombe, kit, jetpack, ceinture explosive, lasso, mine, barbelés, caisse, trousse, dopant, outil, mallette, taser
- [ ] Au sol, en main, posés, armés, dégoupillés : grenades, mines, barbelés, bombe qui bat, mallette, armure du milieu, drapeaux

### Lot 3 — plateaux et décors (`decor.js`, `apercu.js`, éditeur `terrain.js`)
- [ ] Table, cadre, cases, bords, lettres ; sol différent selon le lieu
- [ ] Un thème par carte : Hangar 17, Le Carrefour, Les Trois Voies, La Place, Terrain 1, la butte, les trous, terrains des joueurs
- [ ] Murs, passages, coins, murs abîmés ; caisses (plusieurs), caisses posées par un joueur ; véhicules (camionnette, fourgon, voiture)
- [ ] Trous, boue, buttes, escaliers, sites A et B, zones de départ, éléments de décor hors du plateau
- [ ] Obstacles qui apparaissent et qui se brisent
- [ ] Histoire : chaque lieu et chaque salle, portes, objectifs, otage, coffre, ordinateurs, immeuble de 36 × 30
- [ ] Éditeur de terrain et images des cartes dans les menus

### Lot 4 — effets (`effets.js`, `evenements.js`)
- [ ] Un tir par arme : flamme de bouche, projectile, traînée, douilles, impact sur personnage, mur, caisse, armure, bouclier
- [ ] Explosions : grenade, roquette, mine, ceinture, bombe (très grosse), chacune avec souffle, fumée, débris, marque au sol
- [ ] Flash, fumigène, Molotov ; feu et fumée qui durent sur les cases ; grenade en attente ; mine qui se déclenche ; barbelés
- [ ] Taser, lasso, jetpack, dopage, soins, brèche, couteau, poings, étourdi (étoiles), aveuglé
- [ ] Textes de dégâts, tir bloqué, tir manqué, surveillance déclenchée, bombe posée, bombe désamorcée
- [ ] Secousse de caméra et arrêt sur image dosés ; replays et parties en ligne

### Lot 5 — interface (`portraits.js`, `duel.*`, `stick.*`, `fiche.*`, `victory.*`, `studio.*`, `equipment.js`, `campagne.css`)
- [ ] Portraits en relief partout où il y avait un bonhomme à plat : équipe, boutique, fiche, histoire, replays, résultats
- [ ] Icônes des armes et des objets tirées des mêmes modèles
- [ ] Accueil et écran-titre, choix du mode et de la carte, salon en ligne
- [ ] Boutique, pose des objets, placement, barre d'actions, fiche d'agent, pause, réglages, règles
- [ ] Fin de manche et victoire en scène animée ; studio
- [ ] Histoire : QG, caserne, infirmerie, laboratoire, opérations, rapports

### Socle et assemblage (`style.js`, `moteur.js`, `pose.js`, `jeu.js`, `relief.css`)
- [ ] Caméra, qualité qui s'adapte à l'appareil, réglage « Vue du plateau : relief ou à plat », petits et grands écrans, paysage
- [ ] Surbrillance des cases, noms, vie, alertes ; toucher un personnage ; clavier et lecteur d'écran
- [ ] Déplacements locaux, de l'ordinateur, en ligne, replays, salles de l'histoire, très grande carte
- [ ] Tests, documents, mesures

## 5. Reprendre le travail

Tout est sur GitHub. Le socle est sur la branche `claude/graphismes`. Chaque lot a la sienne, partie du commit `11b81d8` :
`claude/graphismes-personnages`, `-armes`, `-decors`, `-effets`, `-interface`. Rien n'est fusionné dans `main`.

Pour assembler : fusionner les cinq branches dans `claude/graphismes`, puis
`cd site && node construire.cjs && node tests/relief.mjs` (dit ce qui manque encore), puis une partie avec
`outils/graphismes/partie.cjs`. À faire à ce moment-là : montrer les objets en main pendant les gestes (`creerMain`), agrandir
un peu les personnages sur téléphone, ajouter `tests/relief.mjs` aux contrôles automatiques, ouvrir la demande de fusion.
