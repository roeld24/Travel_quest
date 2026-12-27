#!/usr/bin/env bash
# Scarica le fonti e costruisce il catalogo.
# Uso: pipeline/run.sh cartella_dati cartella_uscita cartella_cache
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
data=$1 target=$2 cache=$3
agent="MyTravelQuest/0.1 (personal travel catalogue)"
mkdir -p "$data"

fetch() {
  [ -s "$2" ] || { curl -fsSL --retry 4 --retry-delay 10 -A "$agent" -o "$2.part" "$1" && mv "$2.part" "$2"; }
}

for lang in it en; do
  base="https://dumps.wikimedia.org/${lang}wikivoyage/latest/${lang}wikivoyage-latest"
  fetch "$base-pages-articles.xml.bz2" "$data/$lang.xml.bz2"
  fetch "$base-page_props.sql.gz" "$data/$lang.props.gz"
  [ -s "$data/$lang.jsonl" ] || python3 "$here/extract_dump.py" "$data/$lang.xml.bz2" "$data/$lang.jsonl"
done
fetch "https://download.geonames.org/export/dump/countryInfo.txt" "$data/countryInfo.txt"
fetch "https://download.geonames.org/export/dump/cities1000.zip" "$data/cities1000.zip"
[ -s "$data/cities1000.txt" ] || python3 -c 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extract("cities1000.txt", sys.argv[2])' "$data/cities1000.zip" "$data"
[ -s "$data/beaches.jsonl" ] || python3 "$here/osm.py" "$data/beaches.jsonl"

PYTHONUNBUFFERED=1 python3 "$here/export.py" "$data" "$target" "$cache"
