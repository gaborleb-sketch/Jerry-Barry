# Jerry contre Barry

Jeu tactique sur grille, interface web Vercel et projet distinct d’entraînement PPO local avec PyTorch.

- Site public : https://jerry-contre-barry-online.vercel.app
- Dépôt source : https://github.com/gaborleb-sketch/Jerry-Barry
- [Accès Vercel, variables et reprise](docs/ACCES-ET-REPRISE.md)
- [État précis du transfert et éléments à exporter](docs/ETAT-DU-TRANSFERT.md)
- [Dossier technique V2.2](docs/Jerry-Barry-V22.md)
- [Règles en PDF](docs/Regles-du-jeu.pdf)

## Dossiers

| Chemin | Contenu |
| --- | --- |
| `ia/` | Entraînement PPO V2.2. Son moteur JavaScript est intégré au script |
| `archives/` | Versions V1, V2, V2.1 et extraits historiques du site |
| `docs/` | Règles, technique, état du transfert et accès |
| `site/` | Sources de déploiement disponibles et copie servie de l’interface et du worker |
| `outils/` | Export et contrôle des sources Vercel |

## IA locale

Sous Windows avec Python 3.12 et Node.js, crée l’environnement puis lance le contrôle :

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install numpy torch
.\.venv\Scripts\python.exe .\ia\JerryBarry_V22.py
~~~

Deux commandes de contrôle sont disponibles :

~~~powershell
.\.venv\Scripts\python.exe .\ia\JerryBarry_V22.py --games 100 --parallel 4
.\.venv\Scripts\python.exe .\ia\JerryBarry_V22.py --omega 120 --parallel 4
~~~

La première entraîne et écrit des fichiers localement. La seconde évalue le modèle contre Oméga. Le modèle appris n’est pas dans GitHub. Voir la procédure de reprise pour le chemin d’origine et les précautions.

## Site web et Vercel

`site/public/index.html` et `site/public/omega-410-worker.js` sont des copies du contenu **servi par le déploiement de production** du 12 décembre 2026. La compilation Vercel transforme les sources. Ces deux copies sont une référence de l’interface publiée, pas les entrées brutes de compilation.

Le déploiement a 17 fichiers sources. L’export complet depuis le compte Vercel nécessite un jeton temporaire saisi localement. Exécuter :

~~~powershell
py -3.12 .\outils\exporter_sources_vercel.py
~~~

Le script télécharge le déploiement exact, vérifie les empreintes des 17 fichiers, valide l’archive et écrit son SHA-256. Révoquer le jeton après usage. Il n’est jamais nécessaire de le transmettre dans le dépôt ou à un agent.

Les salons en ligne nécessitent les fonctions Vercel et Vercel Blob. Les variables à configurer sont documentées, leurs valeurs secrètes sont uniquement dans les paramètres Vercel. Développer et tester avec un projet Preview et un stockage dédié avant la production.

## Ce qui n’est pas dans ce dépôt

Les valeurs secrètes Vercel, les mots de passe et codes de récupération sont exclus. Les poids PyTorch V2.2, checkpoints, progression locale et replays de l’ordinateur source ne sont pas inclus. Le code source serveur Vercel doit être téléchargé avec le script d’export, puis ajouté depuis l’archive générée.
