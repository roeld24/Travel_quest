"""Interrogazioni a Wikidata, con cache su disco e rispetto dei limiti del servizio."""
import hashlib
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from wikitext import coordinate

ENDPOINT = "https://query.wikidata.org/sparql"
AGENT = "MyTravelQuest/0.1 (personal travel catalogue)"

# Classe Wikidata: categorie. Le sottoclassi sono comprese.
NEARBY_CLASSES = {
    "Q40080": ["spiagge"],
    "Q839954": ["storia"],
    "Q23413": ["storia"],
    "Q57831": ["storia"],
    "Q33506": ["arte"],
    "Q24354": ["arte"],
    "Q23397": ["natura"],
    "Q23442": ["natura"],
    "Q34038": ["natura"],
    "Q35509": ["natura"],
    "Q187223": ["natura"],
    "Q46169": ["natura"],
    "Q473972": ["natura"],
    "Q22698": ["natura"],
    "Q16970": ["monumenti"],
    "Q32815": ["monumenti"],
    "Q44613": ["monumenti"],
    "Q4989906": ["monumenti"],
    "Q174782": ["monumenti"],
    "Q483453": ["monumenti"],
    "Q570116": ["monumenti"],
    "Q330284": ["shopping"],
}


def query(sparql, cache, attempts=4):
    cache = Path(cache)
    cache.mkdir(parents=True, exist_ok=True)
    stored = cache / (hashlib.sha1(sparql.encode()).hexdigest() + ".json")
    if stored.exists():
        return json.loads(stored.read_text("utf-8"))
    body = urllib.parse.urlencode({"query": sparql, "format": "json"}).encode()
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(ENDPOINT, body, {"User-Agent": AGENT})
            with urllib.request.urlopen(request, timeout=70) as response:
                rows = json.load(response)["results"]["bindings"]
            break
        except (urllib.error.URLError, TimeoutError) as error:
            # Un 500 indica quasi sempre una richiesta troppo pesante: ripeterla non serve.
            if attempt == attempts - 1 or getattr(error, "code", None) == 500:
                raise
            wait = getattr(error, "headers", None) and error.headers.get("Retry-After")
            time.sleep(int(wait) if wait and wait.isdigit() else 5 * 2**attempt)
    rows = [{k: v["value"].removeprefix("http://www.wikidata.org/entity/") for k, v in r.items()} for r in rows]
    stored.write_text(json.dumps(rows, ensure_ascii=False), "utf-8")
    return rows


def subclasses(cache):
    """Tutte le sottoclassi delle classi turistiche: classe -> categorie."""
    result = {}
    for parent, categories in NEARBY_CLASSES.items():
        for row in query(f"SELECT ?c WHERE {{ ?c wdt:P279* wd:{parent} }}", cache):
            known = result.setdefault(row["c"], [])
            known += [c for c in categories if c not in known]
    return result


def nearby(position, radius_km, classes, cache, min_links=2):
    """Luoghi di interesse intorno a una posizione: identificativo -> categorie.

    Le classi si confrontano qui e non nella richiesta: per le grandi città
    risalire tutte le sottoclassi sul server supera i 60 secondi concessi.
    """
    rows = query(
        f"""SELECT ?item ?class WHERE {{
  SERVICE wikibase:around {{ ?item wdt:P625 ?c.
    bd:serviceParam wikibase:center "Point({position[1]} {position[0]})"^^geo:wktLiteral; wikibase:radius "{radius_km}". }}
  ?item wikibase:sitelinks ?links; wdt:P31 ?class. FILTER(?links >= {min_links})
  FILTER NOT EXISTS {{ ?item wdt:P576|wdt:P582 ?ended }} }}""",
        cache,
    )
    found = {}
    for row in rows:
        for category in classes.get(row["class"], []):
            if category not in found.setdefault(row["item"], []):
                found[row["item"]].append(category)
    return found


def sights(classes, cache, min_links=3, size=150):
    """Luoghi di interesse di tutto il mondo: identificativo -> categorie, notorietà e posizione."""
    found = {}

    def collect(group):
        values = " ".join(f"wd:{c}" for c in group)
        try:
            rows = query(
                f"""SELECT ?item ?class ?links ?point WHERE {{
  VALUES ?class {{ {values} }}
  ?item wdt:P31 ?class; wikibase:sitelinks ?links; wdt:P625 ?point.
  FILTER(?links >= {min_links}) FILTER NOT EXISTS {{ ?item wdt:P576|wdt:P582 ?ended }} }}""",
                cache,
                attempts=3,
            )
        except (OSError, ValueError):
            # Troppi risultati in una volta: si riprova con metà delle classi.
            if len(group) == 1:
                raise
            collect(group[: len(group) // 2])
            collect(group[len(group) // 2 :])
            return
        for row in rows:
            # Le posizioni su altri pianeti hanno un prefisso diverso e si scartano.
            point = re.fullmatch(r"Point\((\S+) (\S+)\)", row["point"])
            position = point and coordinate(point[2], point[1])
            if not position:
                continue
            item = found.setdefault(row["item"], {"categories": [], "links": int(row["links"]), "position": position})
            item["categories"] += [c for c in classes[row["class"]] if c not in item["categories"]]

    ordered = sorted(classes)
    for start in range(0, len(ordered), size):
        collect(ordered[start : start + size])
    return found


def details(ids, cache, size=300):
    """Nomi, descrizioni, notorietà, posizione, immagine e pagine Wikipedia."""
    ids, result = sorted(set(ids)), {}

    def ask(start):
        values = " ".join(f"wd:{q}" for q in ids[start : start + size])
        return query(
            f"""SELECT ?item ?links (SAMPLE(?it_) AS ?it) (SAMPLE(?en_) AS ?en) (SAMPLE(?dit_) AS ?dit) (SAMPLE(?den_) AS ?den)
 (SAMPLE(?img_) AS ?img) (SAMPLE(?lat_) AS ?lat) (SAMPLE(?lon_) AS ?lon) (SAMPLE(?wit_) AS ?wit) (SAMPLE(?wen_) AS ?wen) WHERE {{
  VALUES ?item {{ {values} }}
  ?item wikibase:sitelinks ?links.
  OPTIONAL {{ ?item rdfs:label ?it_ FILTER(LANG(?it_) = "it") }}
  OPTIONAL {{ ?item rdfs:label ?en_ FILTER(LANG(?en_) = "en") }}
  OPTIONAL {{ ?item schema:description ?dit_ FILTER(LANG(?dit_) = "it") }}
  OPTIONAL {{ ?item schema:description ?den_ FILTER(LANG(?den_) = "en") }}
  OPTIONAL {{ ?item wdt:P18 ?img_ }}
  OPTIONAL {{ ?item p:P625/psv:P625 ?node. ?node wikibase:geoLatitude ?lat_; wikibase:geoLongitude ?lon_ }}
  OPTIONAL {{ ?wit_ schema:about ?item; schema:isPartOf <https://it.wikipedia.org/> }}
  OPTIONAL {{ ?wen_ schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> }}
}} GROUP BY ?item ?links""",
            cache,
        )

    # Il servizio accetta fino a cinque richieste insieme per indirizzo.
    with ThreadPoolExecutor(4) as pool:
        for row in (r for rows in pool.map(ask, range(0, len(ids), size)) for r in rows):
            image = row.get("img")
            result[row["item"]] = {
                "links": int(row["links"]),
                "it": row.get("it"),
                "en": row.get("en"),
                "dit": row.get("dit"),
                "den": row.get("den"),
                "image": urllib.parse.unquote(image.rsplit("/", 1)[1]) if image else None,
                "position": coordinate(row.get("lat"), row.get("lon")),
                "wikipedia": row.get("wit") or row.get("wen"),
            }
    return result


def dishes(cache):
    """Piatti tipici per Paese, regione o città di origine."""
    rows = query(
        """SELECT DISTINCT ?item ?origin WHERE {
  ?item wdt:P31/wdt:P279* wd:Q746549; wdt:P495|wdt:P2341|wdt:P1071 ?origin; wikibase:sitelinks ?links.
  FILTER(?links >= 2) }""",
        cache,
    )
    result = {}
    for row in rows:
        result.setdefault(row["origin"], []).append(row["item"])
    return result
