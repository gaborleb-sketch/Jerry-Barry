# Accès et reprise de Jerry contre Barry

État constaté le 12 décembre 2026.

## Liens

- Site public : https://jerry-contre-barry-online.vercel.app
- Tableau de bord Vercel : https://vercel.com/gaborleb-3168/jerry-contre-barry-online
- Dépôt GitHub public : https://github.com/gaborleb-sketch/Jerry-Barry
- Ancien projet Vercel séparé : https://vercel.com/gaborleb-3168/jerry-contre-barry

Équipe Vercel : `gaborleb-3168`, identifiant `team_gwk2OtJqSRfR0LOTTYUTtSzA`.
Projet principal : `jerry-contre-barry-online`, identifiant `prj_7Ckkt21vfsOE5xVn7XAVwEXmDuuH`.
Déploiement de production de référence : `dpl_EmdzfL5gmrCMt3u2Tdk4mZyH9QXx`, alias `jerry-contre-barry-online.vercel.app`.

Le projet Vercel utilise Node.js 26.x, un dossier de sortie `public`, la région `cdg1`, une route API pour les salons et une route WebSocket. La compilation lance `node construire.cjs` (règles dans `site/regles/regles.js`). Le projet utilise Vercel Blob pour les données des salons.

## Donner un accès à une personne ou à un autre agent

Le code contenu dans ce dépôt public peut être lu sans compte GitHub. Les changements sur `main` sont publics.

Pour autoriser quelqu’un à modifier ou déployer le site, le propriétaire doit l’ajouter à l’équipe ou au projet Vercel depuis le tableau de bord Vercel, avec le niveau de droits nécessaire. Un autre agent IA devra être connecté à GitHub ou Vercel sous son propre accès autorisé. Le dépôt seul ne lui donne aucun droit sur le compte Vercel, les déploiements, le stockage ou les variables secrètes.

Pour un transfert permanent, utiliser le flux « Transfer Project » dans Settings → General du projet Vercel, puis vérifier les domaines, le stockage Blob, les intégrations, la facturation et les variables d’environnement sous le nouveau propriétaire.

## Variables d’environnement

Noms observés dans la configuration du projet, leurs valeurs ne sont pas incluses :

| Nom | Cibles observées | Utilisation |
| --- | --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Production, Preview, Development | Accès Vercel Blob |
| `JB_TEST_KEY` | Preview | Clé de test |

Récupérer ou renouveler leurs valeurs dans Vercel → Project → Settings → Environment Variables. Configurer les valeurs dans Vercel ou dans un gestionnaire de secrets. Ne jamais les ajouter à GitHub, à un ticket ou à une conversation. Après le transfert, le propriétaire doit renouveler les valeurs si d’anciens collaborateurs les connaissaient.

## Lancer l’IA PyTorch

Le simulateur local et le site Vercel sont deux composants distincts. L’IA PyTorch V2.2 se trouve dans `archives/JerryBarry_V22.py` (archivée : règles périmées). Elle appelle Node, utilise PyTorch et contient son moteur de jeu JavaScript. Le modèle appris n’est pas inclus dans le dépôt. Sur le PC Windows d’origine, il se trouvait sous `C:\\JerryBarryIA\\JerryBarry-V2.2\\checkpoints\\current.pt`. Pour poursuivre l’apprentissage, récupérer séparément ce fichier, les archives de checkpoints et les journaux souhaités depuis le PC source.

Exemples depuis PowerShell, après installation des dépendances Python et Node :

```powershell
.\\.venv\\Scripts\\python.exe .\\archives\\JerryBarry_V22.py
.\\.venv\\Scripts\\python.exe .\\archives\\JerryBarry_V22.py --games 100 --parallel 4
.\\.venv\\Scripts\\python.exe .\\archives\\JerryBarry_V22.py --omega 120 --parallel 4
```

Sans argument, le script vérifie le moteur et joue deux BO5 de contrôle en mémoire. `--games` modifie ou crée les sauvegardes locales. `--omega` évalue le modèle existant.

## Export complet des sources Vercel

Depuis le 12 décembre 2026, les sources brutes complètes sont dans `site/` et les fichiers compilés dans `site/build-reference/`. Le script ci-dessous ne sert plus qu’à refaire un export de contrôle.

Le déploiement comprend 17 fichiers sources. L’API Vercel a permis de confirmer les noms et empreintes de ces fichiers, mais la lecture intégrée coupe les gros fichiers. Utiliser `outils/exporter_sources_vercel.py` pour faire le téléchargement complet depuis le compte Vercel autorisé. Le script demande localement un jeton de courte durée, sans l’écrire dans le dossier. Il vérifie les empreintes des fichiers avant de créer une archive distincte.

Sous Windows avec Python 3.12 :

```powershell
py -3.12 .\\outils\\exporter_sources_vercel.py
```

Créer le jeton sur https://vercel.com/account/tokens, limité à l’équipe si l’interface le permet. Le coller seulement dans l’invite locale masquée du script, puis le révoquer après export. Le jeton ne doit jamais être envoyé à un agent ni ajouté au dépôt. L’archive générée doit contenir 17 fichiers, passer le contrôle ZIP et conserver le fichier SHA256.

Après extraction des sources, remplacer la copie compilée de `site/public` par les sources brutes de l’archive dans un dossier de travail. Les règles se modifient uniquement dans `site/regles/regles.js` (voir `site/regles/LISEZMOI.md`). Utiliser Vercel Preview et un Blob de test isolé avant toute publication.
