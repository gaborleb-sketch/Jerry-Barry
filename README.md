# Jerry contre Barry

Jeu tactique 5 contre 5 au tour par tour. Chaque match se joue en trois manches gagnantes sur une grille de 17 × 17 cases.

**[Jouer en ligne](https://jerry-contre-barry-online.vercel.app)** · [Règles et documentation technique](docs/Jerry-Barry-V22.md)

## Contenu

| Dossier | État |
| --- | --- |
| [ia](ia/) | Entraînement PPO V2.2 autonome avec moteur JavaScript embarqué |
| [docs](docs/) | Règles du simulateur, représentation de l’état, résultats et limites |
| [site](site/) | Copie partielle des sources de production du 9 décembre 2026. Ne pas déployer en l’état |
| [outils](outils/) | Contrôle d’intégrité hors ligne des 16 fichiers de référence |
| [archives](archives/) | Anciennes versions V1, V2, V2.1 et extraits historiques du site. Certains composants dépendent de fichiers externes |

## Tester le simulateur

Prérequis utilisés sous Windows : Python 3.12, Node.js 26, NumPy et PyTorch. Depuis la racine du dépôt, ces commandes préparent une installation CPU pour les tests.

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install numpy torch
.\.venv\Scripts\python.exe .\ia\JerryBarry_V22.py
~~~

Sans argument, le programme vérifie le moteur et joue deux BO5 en mémoire. Pour démarrer ou poursuivre un entraînement, puis évaluer le modèle contre Oméga, utiliser les deux commandes suivantes dans cet ordre.

~~~powershell
.\.venv\Scripts\python.exe .\ia\JerryBarry_V22.py --games 100 --parallel 4
.\.venv\Scripts\python.exe .\ia\JerryBarry_V22.py --omega 120 --parallel 4
~~~

Les résultats restent sous ia/JerryBarry-V2.2/ sur la machine locale. Les poids entraînés, journaux de parties et secrets ne sont pas inclus. Le simulateur est indépendant du site. Modifier l’un ne met pas à jour l’autre.

## Compléter le site

Les fichiers présents dans site/ ont été comparés aux identifiants de production. Il manque notamment les API, le moteur serveur, le client, le worker, les scripts de compilation et plusieurs illustrations. Les fichiers de archives/site/ appartiennent à une autre version.

Sur une copie des sources complètes obtenue par un administrateur, vérifier les octets avant compilation depuis la racine du dépôt.

~~~powershell
py -3.12 .\outils\verifier_site.py
~~~

Le contrôle retourne 1 si un fichier de référence est absent ou modifié. Une fois les 16 fichiers vérifiés, tester une copie isolée avec Node.js 26, npm install puis node harmonise.cjs depuis site/. Le script de compilation transforme des fichiers. Les salons en ligne nécessitent les fonctions Vercel et un stockage Blob privé dédié aux tests. Ne jamais copier les secrets du service dans le dépôt.
