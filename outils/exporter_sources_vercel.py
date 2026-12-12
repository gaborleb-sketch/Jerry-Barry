"""Télécharge et vérifie les sources d'un déploiement Vercel précis."""
from datetime import datetime, timezone
from pathlib import Path
import base64
import getpass
import hashlib
import json
import sys
import urllib.error
import urllib.request
import zipfile

TEAM_ID = "team_gwk2OtJqSRfR0LOTTYUTtSzA"
DEPLOYMENT_ID = "dpl_9NReC2A3wGWf7KWudsB46KpmHPPn"
PROJECT = "jerry-contre-barry-online"
SOURCE_IDS = {
    "api/realtime.js": "4d8c7b0410e27499ed98386e0a310031fe053bac",
    "api/room.js": "a5fbec2964bf60e039affe8ca820aeb6592749e5",
    "balance.cjs": "e967b9c4b336949e47c645d0d083995f614f02c2",
    "equilibrage.cjs": "b81bf8f933a2e58441c70e2bba22bc9ee39234e3",
    "harmonise.cjs": "0c19df8ae0798656341b2c5105144ea1f81768ca",
    "lib/bridge.js": "94468c89db4ab967e0514110f21403fceac3b45a",
    "lib/engine.js": "cd217c185635617b5b16b4fd6a97f4ed2c2022ae",
    "package.json": "9c7b3ec7634df53767cfefe4d6c8c35697a6286c",
    "public/car.svg": "7ead5b50041479a7052cfb211d95608434b4ead0",
    "public/crate.svg": "259f3e07d7ad8c641ca05358b23b785fe4c89f3f",
    "public/hangar.svg": "c318447d9272c2bd998f232f3acb2ed441325507",
    "public/icon.png": "f1b66b97191f0de20accf63b9142c09c2b9e1010",
    "public/index.html": "ba1d07708142da466222984fad3959a6e8193c49",
    "public/omega-410-worker.js": "a8cb162b6919593eccbebf857ef8753c71960159",
    "public/truck.svg": "51df8f8a820dae17bf015753758e960a4eff8842",
    "public/van.svg": "edb3cda740ab3ef855f1870fbb9f178b6f974399",
    "regles1212.cjs": "2675728f0a64abeb5ebfffa3e9d04bf5c9461d16",
    "vercel.json": "f803d9c4222b7fd0e75a2d31c8029449db04b8cd",
}


def fetch_source(path: str, expected_uid: str, token: str) -> bytes:
    url = f"https://api.vercel.com/v8/deployments/{DEPLOYMENT_ID}/files/{expected_uid}?teamId={TEAM_ID}"
    request = urllib.request.Request(
        url, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"}
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        payload = json.load(response)
    content = base64.b64decode(payload["data"], validate=True)
    actual_uid = hashlib.sha1(content).hexdigest()
    if actual_uid != expected_uid:
        raise ValueError(f"Empreinte invalide pour {path}")
    return content


def main() -> int:
    if not sys.stdin.isatty():
        print("Ouvre PowerShell ou un terminal interactif pour saisir le jeton masqué.")
        return 2
    print(f"Export en lecture seule du déploiement {DEPLOYMENT_ID} ({PROJECT}).")
    print("Ne colle pas ce jeton dans un chat. Il ne sera pas enregistré dans l’archive.")
    token = getpass.getpass("Jeton Vercel temporaire : ").strip()
    if not token:
        print("Jeton vide.")
        return 2

    output_dir = Path.cwd() / ("Jerry-Barry-Vercel-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S-UTC"))
    output_dir.mkdir()
    archive = output_dir / "Jerry-Barry-sources-vercel.zip"
    hashes = []
    try:
        sources = {}
        for index, (path, uid) in enumerate(SOURCE_IDS.items(), 1):
            content = fetch_source(path, uid, token)
            sources[path] = content
            hashes.append(f"{hashlib.sha256(content).hexdigest()}  src/{path}")
            print(f"{index}/{len(SOURCE_IDS)} OK  {path}")

        manifest = "\n".join(hashes) + "\n"
        metadata = {
            "project": PROJECT,
            "team_id": TEAM_ID,
            "deployment_id": DEPLOYMENT_ID,
            "exported_at_utc": datetime.now(timezone.utc).isoformat(),
            "source_file_count": len(sources),
            "source_ids": SOURCE_IDS,
        }
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
            for path, content in sources.items():
                bundle.writestr("src/" + path, content)
            bundle.writestr("SHA256.txt", manifest)
            bundle.writestr("Deployment.json", json.dumps(metadata, indent=2))
        with zipfile.ZipFile(archive) as bundle:
            if bundle.testzip() is not None or len(sources) != len(SOURCE_IDS):
                raise ValueError("Archive incomplète ou endommagée.")
            for path, content in sources.items():
                if bundle.read("src/" + path) != content:
                    raise ValueError(f"Contrôle ZIP invalide pour {path}")
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        (output_dir / "Empreinte-archive-SHA256.txt").write_text(
            f"{digest}  {archive.name}\n", encoding="ascii"
        )
        print(f"Archive vérifiée : {archive}")
        print(f"Fichiers sources : {len(sources)}/{len(SOURCE_IDS)}")
        print(f"SHA-256 : {digest}")
        print("Révoque maintenant le jeton temporaire dans Vercel.")
        return 0
    except urllib.error.HTTPError as error:
        print(f"Erreur HTTP {error.code}. Vérifie le jeton et l’accès à l’équipe Vercel.")
        return 1
    except (OSError, KeyError, ValueError, zipfile.BadZipFile) as error:
        print(f"Export interrompu : {type(error).__name__}. Aucune archive valide n’a été créée.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
