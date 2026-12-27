"""Assegna alla destinazione più vicina i luoghi che nessuna guida elenca."""
import json
import re
from collections import defaultdict

from places import distance, normalized

RADIUS_METERS = 15_000
GRID = 0.25
# Laghi e monti hanno molte voci create in automatico: serve una notorietà maggiore.
MIN_LINKS = {"natura": 7}
DEFAULT_LINKS = 4
# Nomi che dicono solo «spiaggia» nella lingua del posto: non aiutano a scegliere.
GENERIC = {
    "beach", "public beach", "swimming beach", "swim beach", "spiaggia", "spiaggia libera", "playa", "praia", "plage",
    "strand", "badestrand", "badestelle", "badplats", "uimaranta", "szabadstrand", "plaja", "plaza", "fkk", "пляж",
    "дикии пляж", "hundestrand", "dog beach",
}  # fmt: skip


def worth(sight):
    return sight["links"] >= MIN_LINKS.get(sight["categories"][0], DEFAULT_LINKS)


def nearest(items, centers, position_of):
    """Destinazione -> elementi entro il raggio, ognuno assegnato una volta sola."""
    grid = defaultdict(list)
    for key, center in centers.items():
        if center:
            grid[int(center[0] // GRID), int(center[1] // GRID)].append((key, center))
    result = defaultdict(list)
    for item in items:
        position = position_of(item)
        row, column = int(position[0] // GRID), int(position[1] // GRID)
        # Verso i poli i riquadri si stringono: qui bastano tre colonne per lato.
        near = [
            (distance(position, center), key)
            for r in range(row - 1, row + 2)
            for c in range(column - 3, column + 4)
            for key, center in grid.get((r, c), ())
        ]
        if near and min(near)[0] <= RADIUS_METERS:
            result[min(near)[1]].append(item)
    return result


def read_beaches(path):
    with open(path, encoding="utf-8") as stream:
        beaches = [json.loads(line) for line in stream]
    return [b for b in beaches if normalized(b["name"]) not in GENERIC]


def readable(names):
    """Il primo nome in lettere latine, se esiste."""
    return next((n for n in names if re.search("[a-z]", n, re.I)), names[0])


def beach_place(beach):
    name = readable([beach["name"], *beach["names"]])
    return {
        "name": name,
        "names": [n for n in beach["names"] if n != name],
        "kind": "see",
        "categories": ["spiagge"],
        "description": "",
        "lang": None,
        "position": beach["position"],
        "wikidata": beach["wikidata"],
        "image": None,
        "alt": None,
        "sources": [{"source": "openstreetmap", "page": beach["id"]}],
    }
