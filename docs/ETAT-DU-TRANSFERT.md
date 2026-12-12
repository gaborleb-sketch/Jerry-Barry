# État du transfert

Date : 12 décembre 2026.
Dépôt public : https://github.com/gaborleb-sketch/Jerry-Barry

## Inclus ici

- Le simulateur PPO autonome V2.2 et les versions antérieures disponibles.
- Les notes techniques sur les règles, les représentations, les récompenses, les paramètres et les résultats.
- Les scripts d’origine et les archives historiques disponibles dans l’espace de travail.
- Une copie récupérée du HTML et du worker de production actuellement servis, plus les éléments graphiques vérifiés.
- La configuration Vercel et les fichiers de pont dont l’empreinte correspond aux fichiers sources répertoriés.
- Les accès de projet, les variables à reconfigurer (noms seulement) et une procédure de transfert.
- Un script d’export qui récupère les sources brutes depuis Vercel sous le compte autorisé.

## Sources Vercel

Fait le 12 décembre 2026 : les 18 sources brutes du déploiement de production `dpl_9NReC2A3wGWf7KWudsB46KpmHPPn` ont été téléchargées par l'API Vercel, vérifiées une par une (identifiant SHA-1) et copiées dans `site/`. Les fichiers compilés sont rangés dans `site/build-reference/`. `site/outils/verifier-build.cjs` vérifie que le build les reproduit à l'identique.

## À récupérer du PC source

Le modèle courant V2.2, les checkpoints, `progression.csv` et les replays enregistrés sur le PC de l’utilisateur ne sont pas présents ici. Ils doivent être copiés séparément depuis `C:\\JerryBarryIA\\JerryBarry-V2.2\\` si la reprise de l’entraînement est souhaitée.

## Configuration volontairement absente

Les valeurs de `BLOB_READ_WRITE_TOKEN` et `JB_TEST_KEY` ne sont pas incluses. Elles sont administrées dans Vercel. Aucun mot de passe, jeton Vercel ni code de récupération n’est stocké dans ce dépôt.
