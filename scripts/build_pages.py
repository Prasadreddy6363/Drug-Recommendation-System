"""Build the static GitHub Pages version of DrugGenius into docs/."""

import csv
import gzip
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import app


OUTPUT = ROOT / "docs"


def main():
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    (OUTPUT / "static" / "data").mkdir(parents=True)

    with app.test_client() as client:
        page = client.get("/").get_data(as_text=True)
    page = page.replace("/static/", "static/")
    (OUTPUT / "index.html").write_text(page, encoding="utf-8")

    shutil.copytree(ROOT / "static" / "css", OUTPUT / "static" / "css")
    shutil.copytree(ROOT / "static" / "js", OUTPUT / "static" / "js")
    shutil.copytree(ROOT / "static" / "images", OUTPUT / "static" / "images")
    shutil.copy2(ROOT / "static" / "data" / "indian_medicines.json", OUTPUT / "static" / "data")

    catalog = ROOT / "static" / "data" / "indian_medicine_catalog.csv"
    index_path = OUTPUT / "static" / "data" / "medicine_index.json.gz"
    count = 0
    with catalog.open(encoding="utf-8-sig", newline="") as source, gzip.open(index_path, "wt", encoding="utf-8", compresslevel=9) as target:
        writer = json.JSONEncoder(separators=(",", ":")).iterencode
        target.write("[")
        first = True
        for record in csv.DictReader(source):
            name = (record.get("name") or "").strip()
            if not name:
                continue
            composition = " ".join((record.get(field) or "").strip() for field in (
                "short_composition1", "short_composition2", "salt_composition"
            )).strip()
            row = [
                int(record.get("id") or count + 1), name,
                (record.get("manufacturer_name") or "").strip(),
                (record.get("type") or "").strip(),
                (record.get("pack_size_label") or "").strip(), composition,
                (record.get("Is_discontinued") or "").strip().lower() in {"true", "1", "yes"},
            ]
            if not first:
                target.write(",")
            target.write("".join(writer(row)))
            first = False
            count += 1
        target.write("]")

    print(f"Built {OUTPUT} with {count:,} medicine records.")
    print(f"Compressed catalogue: {index_path.stat().st_size / (1024 * 1024):.1f} MiB")


if __name__ == "__main__":
    main()
