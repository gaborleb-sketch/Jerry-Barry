# Jerry contre Barry

Jeu tactique sur grille : site web sur Vercel et IA « cerveau » en Rust.

**Les règles du jeu sont écrites à un seul endroit : [`site/regles/regles.js`](site/regles/regles.js).** Le site, le serveur des salons en ligne et l’IA Rust sont construits à partir de ce fichier ([mode d’emploi](site/regles/LISEZMOI.md)).

- Site public : https://jerry-contre-barry-online.vercel.app
- Dépôt source : https://github.com/gaborleb-sketch/Jerry-Barry
- [Accès Vercel, variables et reprise](docs/ACCES-ET-REPRISE.md)
- [État précis du transfert et éléments à exporter](docs/ETAT-DU-TRANSFERT.md)
- [Dossier technique V2.2](docs/Jerry-Barry-V22.md)
- [Règles en PDF](docs/Regles-du-jeu.pdf)

## Dossiers

| Chemin | Contenu |
| --- | --- |
| `site/regles/` | **Les règles du jeu (source unique)** |
| `site/` | Le site déployé par Vercel (gabarits, API, tests) |
| `cerveau/` | L’IA en Rust et ses outils (voir `cerveau/LISEZMOI.txt`) |
| `archives/` | Anciennes versions, ancien simulateur Python V2.2 (règles périmées), anciens scripts de build |
| `docs/` | Règles, technique, état du transfert et accès |
| `outils/` | Export et contrôle des sources Vercel |

## IA locale « cerveau »

Voir `cerveau/LISEZMOI.txt`. Le dossier `cerveau/` doit rester dans le dépôt, à côté de `site/`, car il lit les règles dans `site/regles/regles.js`.

L’ancien entraînement PyTorch V2.2 est archivé (`archives/JerryBarry_V22.py`) : il utilise des règles périmées. Ses poids ne sont pas dans GitHub.

## Site web et Vercel

Voir `site/README.md`. Le projet Vercel est relié à GitHub : chaque branche obtient une page d’essai, et **toute fusion dans `main` part en production**. Les salons en ligne utilisent Vercel Blob ; les pages d’essai ont leur propre stockage de test. Les valeurs secrètes sont uniquement dans les paramètres Vercel.

## Ce qui n’est pas dans ce dépôt

Les valeurs secrètes Vercel, les mots de passe et codes de récupération sont exclus. Les poids PyTorch V2.2, checkpoints, progression locale et replays de l’ordinateur source ne sont pas inclus.
