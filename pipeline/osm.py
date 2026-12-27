"""Scarica da OpenStreetMap le spiagge con un nome, tramite Overpass.

Uso: python osm.py file_uscita.jsonl
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

SERVER = "https://overpass-api.de/api/interpreter"
AGENT = "MyTravelQuest/0.1 (personal travel catalogue)"
STEP = 45
SMALLEST = 6
PAUSE = 5


def ask(box):
    query = f"[out:json][timeout:170];nwr[natural=beach][name]({','.join(map(str, box))});out tags center qt;"
    request = urllib.request.Request(SERVER, urllib.parse.urlencode({"data": query}).encode(), {"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=200) as response:
        answer = json.load(response)
    # Overpass risponde 200 anche quando si ferma a metà: il motivo sta in «remark».
    if "remark" in answer:
        raise TimeoutError(answer["remark"])
    return answer["elements"]


def beaches(box):
    """Elementi nel riquadro; se il server non ce la fa, lo divide in quattro."""
    for attempt in range(3):
        try:
            found = ask(box)
            time.sleep(PAUSE)
            return found
        except (OSError, TimeoutError, ValueError) as error:
            print(f"{box}: {error}", file=sys.stderr)
            time.sleep(30 * (attempt + 1))
    south, west, north, east = box
    if north - south <= SMALLEST:
        raise RuntimeError(f"Overpass non risponde per {box}")
    row, column = (south + north) / 2, (west + east) / 2
    quarters = [(south, west, row, column), (south, column, row, east), (row, west, north, column), (row, column, north, east)]
    return [e for q in quarters for e in beaches(q)]


def record(element):
    center = element.get("center", element)
    if "lat" not in center:
        return None
    tags = element["tags"]
    wikidata = tags.get("wikidata", "")
    return {
        "id": f"{element['type']}/{element['id']}",
        "name": tags.get("name:it") or tags["name"],
        "names": sorted({tags[k] for k in ("name", "name:it", "name:en", "alt_name", "int_name") if tags.get(k)}),
        "position": [round(center["lat"], 5), round(center["lon"], 5)],
        "wikidata": wikidata if re.fullmatch(r"Q\d+", wikidata) else None,
    }


def main(target):
    found = {}
    for south in range(-90, 90, STEP):
        for west in range(-180, 180, STEP):
            for element in beaches((south, west, south + STEP, west + STEP)):
                if item := record(element):
                    found[item["id"]] = item
            print(f"{south},{west}: {len(found)} spiagge", flush=True)
    with open(target, "w", encoding="utf-8") as stream:
        for item in found.values():
            stream.write(json.dumps(item, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
