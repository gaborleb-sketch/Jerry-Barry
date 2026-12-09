"""Contrôle hors ligne des fichiers de référence avant compilation."""
from pathlib import Path
import hashlib
import sys

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = {
    "api/realtime.js": "4d8c7b0410e27499ed98386e0a310031fe053bac",
    "api/room.js": "a5fbec2964bf60e039affe8ca820aeb6592749e5",
    "balance.cjs": "e967b9c4b336949e47c645d0d083995f614f02c2",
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
    "vercel.json": "0b038482cf6252187940163762838a195514b4e7"
}

def check(folder):
    count = 0
    for name, uid in REFERENCE.items():
        path = folder / name
        if not path.is_file():
            print("Absent :", name)
        elif hashlib.sha1(path.read_bytes()).hexdigest() != uid:
            print("Différent :", name)
        else:
            count += 1
    print(f"{count}/{len(REFERENCE)} fichiers identiques à la référence du 9 décembre 2026.")
    return count == len(REFERENCE)

if __name__ == "__main__":
    sys.exit(0 if check(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT / "site") else 1)
