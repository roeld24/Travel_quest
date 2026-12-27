"""Estrae destinazioni e luoghi da Wikivoyage e unisce i duplicati."""
import functools
import gzip
import json
import math
import re
import unicodedata
from difflib import SequenceMatcher

from categories import categorize
from wikitext import coordinate, find_templates, lead, plain, section_finder, strip_comments

LISTINGS = ["see", "do", "eat", "drink", "buy", "listing"]
# I template generici valgono solo nelle sezioni turistiche.
SECTIONS = {
    "see": ["see", "cosa vedere", "da vedere", "sites", "museums"],
    "do": ["do", "cosa fare", "see and do"],
    "eat": ["eat", "eat and drink", "a tavola", "dove mangiare"],
    "drink": ["drink", "come divertirsi", "locali notturni"],
    "buy": ["buy", "acquisti"],
    "event": ["eventi e feste", "events"],
    "nearby": ["nei dintorni", "nearby"],
}
SECTION_KIND = {name: kind for kind, names in SECTIONS.items() for name in names}

FIELDS = {
    "name": ["name", "nome"],
    "alt": ["alt"],
    "url": ["url", "sito"],
    "address": ["address", "indirizzo"],
    "directions": ["directions", "indicazioni"],
    "hours": ["hours", "orari"],
    "price": ["price", "prezzo"],
    "description": ["content", "descrizione", "description"],
}
EN_TYPE = re.compile(
    r"\{\{\s*(?:outline|usable|guide|star)(city|region|park|ruralarea|country|continent|district)\b", re.I
)
IT_TYPE = {
    "città": "city",
    "regione nazionale": "region",
    "regione continentale": "region",
    "distretto": "district",
    "parco": "park",
    "stato": "country",
    "continente": "continent",
    "sito archeologico": "park",
    "monte": "park",
    "lago": "park",
}


def load_wikidata_ids(path):
    """Collega ogni articolo al suo identificativo Wikidata."""
    with gzip.open(path, "rt", encoding="utf-8", errors="replace") as stream:
        return {
            int(page): qid
            for line in stream
            for page, qid in re.findall(r"\((\d+),'wikibase_item','(Q\d+)'", line)
        }


def first(params, names):
    return next((params[n] for n in names if params.get(n)), "")


def article_type(lang, text):
    """Tipo di destinazione, oppure None per itinerari, frasari e simili."""
    if lang == "en":
        match = EN_TYPE.search(text)
        return match[1].lower().replace("ruralarea", "region") if match else None
    for _, _, params in find_templates(text, ["quickfooter"]):
        return IT_TYPE.get(params.get("1", "").lower())
    return None


def article_position(lang, text):
    if lang == "en":
        for _, _, params in find_templates(text, ["geo"]):
            return coordinate(params.get("1"), params.get("2"))
        return None
    for _, _, params in find_templates(text, ["quickbar\\w*"]):
        return coordinate(params.get("lat"), params.get("long"))
    return None


def article_parent(lang, text):
    if lang == "en":
        for _, _, params in find_templates(text, ["ispartof"]):
            return params.get("1", "").replace("_", " ") or None
        return None
    for _, _, params in find_templates(text, ["quickfooter"]):
        levels = ["regione nazionale" + (str(n) if n > 1 else "") for n in range(9, 0, -1)]
        return first(params, ["città", *levels, "stato", "regione continentale", "continente"]) or None
    return None


def read_places(lang, page, text):
    section_of = section_finder(text)
    for pos, template, params in find_templates(text, LISTINGS):
        name = plain(first(params, FIELDS["name"]))
        if not name:
            continue
        section = SECTION_KIND.get(section_of(pos).lower())
        kind = template
        if template == "listing":
            if section is None:
                continue
            kind = "see" if section == "nearby" else section
        elif section == "event":
            kind = "event"
        description = plain(first(params, FIELDS["description"]))
        place = {
            "name": name,
            "kind": kind,
            "categories": categorize(kind, name, description),
            "description": description,
            "lang": lang if description else None,
            "position": coordinate(params.get("lat"), params.get("long")),
            "wikidata": (re.findall(r"Q\d+", params.get("wikidata", "")) or [None])[0],
            "image": plain(first(params, ["image", "immagine"])).removeprefix("File:") or None,
            "updated": params.get("lastedit") or None,
            "sources": [{"source": f"{lang}wikivoyage", "page": page["title"], "revision": page["timestamp"][:10]}],
        }
        if section == "nearby":
            place["categories"] = (place["categories"][:1] + ["dintorni"])[:2]
        for field in ("alt", "url", "address", "directions", "hours", "price"):
            place[field] = plain(first(params, FIELDS[field])) or None
        yield place


DISH_SECTIONS = {"a tavola", "dove mangiare", "eat", "eat and drink"}
DISH_LINE = re.compile(r"^\*+\s*'{2,5}(?:\[\[)?([^'\n]{3,60}?)(?:\]\])?'{2,5}\s*(.*)$", re.M)


def read_dishes(lang, page, text):
    """Specialità elencate nelle sezioni gastronomiche: «* '''Nome''' descrizione»."""
    section_of = section_finder(text)
    for match in DISH_LINE.finditer(text):
        if section_of(match.start()).lower() not in DISH_SECTIONS or "{{" in match[1]:
            continue
        name = plain("[[" + match[1] + "]]" if "|" in match[1] else match[1])
        description = plain(match[2]).lstrip("-–—,.: ")
        # Senza descrizione non si distingue un piatto da un semplice titolo.
        if name and len(description) >= 15 and "{{" not in match[2]:
            yield {
                "name": name,
                "description": description,
                "lang": lang,
                "sources": [
                    {"source": f"{lang}wikivoyage", "page": page["title"], "revision": page["timestamp"][:10]}
                ],
            }


def read_articles(lang, dump, ids):
    """Restituisce le destinazioni di un'edizione e i reindirizzamenti."""
    articles, redirects = {}, {}
    with open(dump, encoding="utf-8") as stream:
        for line in stream:
            page = json.loads(line)
            if page["redirect"]:
                redirects[page["title"]] = page["redirect"]
                continue
            text = strip_comments(page["text"])
            kind = article_type(lang, text)
            if kind is None:
                continue
            articles[page["title"]] = {
                "title": page["title"],
                "lang": lang,
                "type": kind,
                "wikidata": ids.get(page["id"]),
                "position": article_position(lang, text),
                "parent": article_parent(lang, text),
                "description": lead(text),
                "places": list(read_places(lang, page, text)),
                "dishes": list(read_dishes(lang, page, text)),
            }
    return articles, redirects


ARTICLES = {"the", "il", "lo", "la", "l", "i", "gli", "le", "les"}


@functools.lru_cache(maxsize=200_000)
def normalized(name):
    name = unicodedata.normalize("NFKD", name.lower())
    name = "".join(c for c in name if not unicodedata.combining(c))
    words = re.findall(r"\w+", name)
    while len(words) > 1 and words[0] in ARTICLES:
        words = words[1:]
    return " ".join(words)


def distance(a, b):
    """Distanza in metri tra due posizioni."""
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 12_742_000 * math.asin(math.sqrt(h))


def names_of(place):
    names = [place["name"], *re.split(r"[,;/]", place.get("alt") or ""), *(place.get("names") or [])]
    return {n for n in map(normalized, names) if len(n) > 2}


def same_place(a, b):
    if a["wikidata"] and b["wikidata"]:
        return a["wikidata"] == b["wikidata"]
    names_a, names_b = names_of(a), names_of(b)
    apart = distance(a["position"], b["position"]) if a["position"] and b["position"] else None
    if names_a & names_b:
        return apart is None or apart < 1000
    if apart is None or apart > 120:
        return False
    return any(SequenceMatcher(None, x, y).ratio() > 0.8 for x in names_a for y in names_b)


def cell(position, row=0, column=0):
    """Riquadro di circa 200 metri di lato all'equatore, più stretto altrove."""
    return int(position[0] // 0.002) + row, int(position[1] // 0.004) + column


class Index:
    """Trova in fretta i possibili doppioni, senza confrontare ogni coppia."""

    def __init__(self, places=()):
        self.places, self.keys = [], {}
        for place in places:
            self.add(place)

    def _keys(self, place):
        if place["wikidata"]:
            yield place["wikidata"]
        yield from (("name", n) for n in names_of(place))
        if place["position"]:
            yield cell(place["position"])

    def add(self, place):
        self.places.append(place)
        self.register(place)

    def register(self, place):
        for key in self._keys(place):
            bucket = self.keys.setdefault(key, [])
            if not any(place is p for p in bucket):
                bucket.append(place)

    def match(self, place):
        keys = list(self._keys(place))
        if place["position"]:
            keys += [cell(place["position"], r, c) for r in (-1, 0, 1) for c in (-1, 0, 1)]
        for key in keys:
            for other in self.keys.get(key, ()):
                if same_place(other, place):
                    return other
        return None


def merge(target, other):
    """Completa `target` con i campi che gli mancano, conservando le fonti."""
    names = {target["name"], *(target.get("names") or []), other["name"]}
    for key, value in other.items():
        if key in ("sources", "categories", "names", "lang"):
            continue
        if value and not target.get(key):
            target[key] = value
            if key == "description":
                target["lang"] = other["lang"]
    target["names"] = sorted(names - {target["name"]})
    target["sources"] += [s for s in other["sources"] if s not in target["sources"]]
    target["categories"] += [c for c in other["categories"] if c not in target["categories"]]


def deduplicate(places):
    """L'ordine conta: le voci italiane vanno per prime e danno nome e testo."""
    index = Index()
    for place in places:
        match = index.match(place)
        if match:
            merge(match, place)
            index.register(match)
        else:
            index.add(place)
    return index.places
