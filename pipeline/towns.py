"""Località di GeoNames che non hanno una guida: il sito mostra i luoghi vicini."""
import csv

from places import distance, normalized

SAME_NAME_METERS = 8000
SAME_SPOT_METERS = 2000
NEAR_METERS = 15_000
MIN_PLACES = 3
SHARDS = 500


def read_towns(path):
    with open(path, encoding="utf-8") as stream:
        for row in csv.reader(stream, delimiter="\t", quoting=csv.QUOTE_NONE):
            # PPLX sono quartieri, PPLH e PPLQ località abbandonate.
            if row[7] in ("PPLX", "PPLH", "PPLQ", "PPLW"):
                continue
            yield {
                "id": "G" + row[0],
                "name": row[1],
                "ascii": row[2],
                "names": {normalized(n) for n in (row[1], row[2], *row[3].split(","))},
                "position": [round(float(row[4]), 4), round(float(row[5]), 4)],
                "iso": row[8],
                "population": int(row[14] or 0),
            }


def is_covered(town, destinations):
    """Vero se una destinazione con guida è la stessa località."""
    for name, alt, position in destinations:
        apart = distance(position, town["position"])
        if apart < SAME_SPOT_METERS or (apart < SAME_NAME_METERS and {normalized(name), normalized(alt or "")} & town["names"]):
            return True
    return False


def without_guide(towns, cities, places):
    """`cities` e `places` danno, per una posizione, gli elementi dei riquadri vicini."""
    for town in towns:
        if is_covered(town, cities(town["position"])):
            continue
        count = 0
        for position in places(town["position"]):
            count += distance(position, town["position"]) < NEAR_METERS
            if count >= MIN_PLACES:
                yield town
                break
