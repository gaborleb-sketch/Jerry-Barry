"""Vérifie les 17 fichiers bruts extraits de l'archive Vercel."""
from pathlib import Path
import hashlib
import sys
from exporter_sources_vercel import SOURCE_IDS


def main():
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("src")
    failures = 0
    for name, expected in SOURCE_IDS.items():
        path = root / name
        if not path.is_file():
            print("ABSENT", name)
            failures += 1
        else:
            actual = hashlib.sha1(path.read_bytes()).hexdigest()
            if actual != expected:
                print("EMPREINTE INVALIDE", name, actual)
                failures += 1
            else:
                print("OK", name)
    print(f"{len(SOURCE_IDS) - failures}/{len(SOURCE_IDS)} sources valides.")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
