"""Costruisce il catalogo mondiale e lo scrive nei file JSON letti dal sito.

Uso: python export.py cartella_dati cartella_uscita cartella_cache
La cartella dati contiene it.jsonl, en.jsonl, it.props.gz, en.props.gz e countryInfo.txt.
"""
import csv
import hashlib
import json
import shutil
import sys
import unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

import towns
import wikidata
from build import HIDDEN_LIMIT, add_names, enrich, from_wikidata, is_hidden_gem
from nearby import beach_place, nearest, read_beaches, worth
from places import deduplicate, distance, load_wikidata_ids, normalized, read_articles

SPARSE = 15
DISH_WEIGHT = 0.35
# Quante voci di Wikidata e OpenStreetMap aggiungere al massimo a ogni città.
SIGHTS_LIMIT = 60
BEACHES_LIMIT = 40
NEIGHBOUR_METERS = 20_000
NEIGHBOUR_LIMIT = 40
CONTINENTS = {
    "AF": "Africa", "AN": "Antartide", "AS": "Asia", "EU": "Europa",
    "NA": "America del Nord", "OC": "Oceania", "SA": "America del Sud",
}  # fmt: skip
STOPWORDS = {"the", "and", "les", "des", "del", "della", "dei", "delle", "dello", "degli", "van", "von", "und", "san"}


def read_language(args):
    lang, folder = args
    return read_articles(lang, folder / f"{lang}.jsonl", load_wikidata_ids(folder / f"{lang}.props.gz"))


def article_id(article):
    return article["wikidata"] or "W" + hashlib.sha1((article["lang"] + article["title"]).encode()).hexdigest()[:10]


def slugged(place):
    """Identificativo stabile: Wikidata quando c'è, altrimenti derivato dal nome."""
    return place["wikidata"] or "P" + hashlib.sha1(normalized(place["name"]).encode()).hexdigest()[:10]


class World:
    """Destinazioni unite tra le due lingue, con i legami tra i livelli."""

    def __init__(self, languages):
        self.articles = {lang: articles for lang, (articles, _) in languages.items()}
        self.redirects = {lang: redirects for lang, (_, redirects) in languages.items()}
        self.groups = {}
        self.of = {}
        for lang in ("it", "en"):
            for title, article in self.articles[lang].items():
                if article["type"] == "district" and self.resolve(lang, self.district_city(lang, article)):
                    continue
                key = article_id(article)
                self.groups.setdefault(key, []).append(article)
                self.of[lang, title] = key
        for lang in ("it", "en"):
            for article in self.articles[lang].values():
                if (lang, article["title"]) not in self.of:
                    city = self.of.get((lang, self.resolve(lang, self.district_city(lang, article))))
                    if city:
                        self.groups[city].append(article)

    def district_city(self, lang, article):
        return article["title"].split("/")[0] if "/" in article["title"] else article["parent"]

    def resolve(self, lang, title):
        title = (title or "").replace("_", " ").replace("\u200e", "").strip()
        title = self.redirects[lang].get(title, title)
        return title if title in self.articles[lang] else None

    def parent(self, key):
        for article in self.groups[key]:
            if article["type"] == "district" and article is not self.groups[key][0]:
                continue
            title = self.resolve(article["lang"], article["parent"])
            parent = self.of.get((article["lang"], title))
            if parent and parent != key:
                return parent
        return None

    def country(self, key):
        seen = set()
        while key and key not in seen:
            seen.add(key)
            if self.groups[key][0]["type"] == "country" or any(a["type"] == "country" for a in self.groups[key]):
                return key
            key = self.parent(key)
        return None


def load_countries(path):
    with open(path, encoding="utf-8") as stream:
        rows = csv.reader((line for line in stream if not line.startswith("#")), delimiter="\t", quoting=csv.QUOTE_NONE)
        return {row[0]: {"continent": row[8], "population": int(row[7] or 0)} for row in rows if row}


def compose(job):
    """Unisce, arricchisce e ordina i luoghi di una destinazione."""
    key, position, listed, dishes, info = job
    places = deduplicate(listed)
    for place in places:
        add_names(place, info.get(place["wikidata"]))
    places = deduplicate(places)
    for place in places:
        # L'unione può aver dato un identificativo Wikidata a voci che non lo avevano.
        add_names(place, info.get(place["wikidata"]))
        enrich(place, info.get(place["wikidata"]))
    known = set()
    for dish in dishes:
        if normalized(dish["name"]) not in known:
            known.add(normalized(dish["name"]))
            place = {**dish, "kind": "dish", "categories": ["piatti"], "position": None}
            place.setdefault("image", None)
            place.setdefault("wikidata", None)
            enrich(place, info.get(place["wikidata"]))
            # I piatti nazionali sono notissimi e coprirebbero i luoghi della città.
            place["importance"] = round(place["importance"] * DISH_WEIGHT, 1)
            places.append(place)
    gems = sorted((p for p in places if is_hidden_gem(p)), key=lambda p: -p["importance"])
    for place in gems[: min(HIDDEN_LIMIT, len(places) // 5)]:
        place["categories"].append("nascosti")
    if position:
        for place in places:
            if place["position"] and distance(place["position"], position) > 8000 and "dintorni" not in place["categories"]:
                place["categories"].append("dintorni")
    places.sort(key=lambda p: -p["importance"])
    used, result = set(), []
    for place in places:
        place["id"] = slugged(place)
        if place["id"] not in used:
            used.add(place["id"])
            result.append(place)
    return key, result


def compact(place):
    """Solo i campi presenti: quelli mancanti non compaiono nel file."""
    fields = {
        "id": place["id"], "name": place["name"], "cat": place["categories"], "desc": place["description"][:1500],
        "lang": place["lang"], "pos": place["position"], "img": place["image"], "wiki": place.get("wikipedia"),
        "imp": place["importance"], "addr": place.get("address"), "dir": place.get("directions"),
        "hours": place.get("hours"), "price": place.get("price"), "url": place.get("url"),
        "near": place.get("near"), "from": place.get("from"), "src": [[s["source"], s["page"], s.get("revision")] for s in place["sources"]],
    }  # fmt: skip
    return {k: v for k, v in fields.items() if v}


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")


def search_words(name):
    return {w for w in normalized(name).split() if len(w) > 2 and w not in STOPWORDS}


def bucket(word):
    """Nome di file sicuro per le parole che iniziano con le stesse tre lettere."""
    return "-".join(f"{ord(c):x}" for c in word[:3])


def main(source, target, cache):
    source, target = Path(source), Path(target)
    with ProcessPoolExecutor(2) as pool:
        languages = dict(zip(("it", "en"), pool.map(read_language, [("it", source), ("en", source)])))
    world = World(languages)
    countries = load_countries(source / "countryInfo.txt")
    dish_ids = wikidata.dishes(cache)
    ids = {a["wikidata"] for g in world.groups.values() for a in g if a["wikidata"]}
    ids |= {p["wikidata"] for g in world.groups.values() for a in g for p in a["places"] if p["wikidata"]}
    centers = {
        key: next((a["position"] for a in group if a["position"]), None)
        for key, group in world.groups.items()
        if group[0]["type"] in ("city", "park") and not any(a["type"] == "country" for a in group)
    }
    sights = {q: s for q, s in wikidata.sights(wikidata.subclasses(cache), cache).items() if q not in ids and worth(s)}
    around = nearest(sights.items(), centers, lambda s: s[1]["position"])
    around = {key: sorted(found, key=lambda s: -s[1]["links"])[:SIGHTS_LIMIT] for key, found in around.items()}
    shores = nearest(read_beaches(source / "beaches.jsonl"), centers, lambda b: b["position"])
    ids |= {d for v in dish_ids.values() for d in v}
    added = {q for found in around.values() for q, _ in found}
    added |= {b["wikidata"] for found in shores.values() for b in found if b["wikidata"]}
    print(f"{len(ids)} elementi delle guide, {len(added - ids)} aggiunti nei dintorni")
    info = {**wikidata.details(ids, cache), **wikidata.details(added - ids, cache)}
    extra = {}
    for key in {*around, *shores}:
        beaches = [beach_place(b) for b in shores.get(key, [])]
        # Prima le spiagge note, poi quelle più vicine al centro.
        beaches.sort(key=lambda b: (not b["wikidata"], distance(b["position"], centers[key])))
        extra[key] = [
            p for q, sight in around.get(key, []) if q in info and (p := from_wikidata(q, info[q], sight["categories"], "see"))
        ] + beaches[:BEACHES_LIMIT]
    iso = {r["c"]: r["iso"] for r in wikidata.query("SELECT ?c ?iso WHERE { ?c wdt:P297 ?iso }", cache)}
    print(f"{len(world.groups)} destinazioni, {len(info)} elementi Wikidata")

    destinations = {}
    for key, group in world.groups.items():
        facts = info.get(key)
        first = group[0]
        position = next((a["position"] for a in group if a["position"]), None) or (facts and facts["position"])
        italian = next((a for a in group if a["lang"] == "it"), None)
        described = next((a for a in group if a["description"]), None)
        kind = "country" if any(a["type"] == "country" for a in group) else first["type"]
        destinations[key] = {
            "id": key,
            "type": "city" if kind == "district" else kind,
            "name": italian["title"] if italian else (facts and facts["it"]) or first["title"],
            "alt": next((a["title"] for a in group if a["lang"] == "en"), None) if italian or facts else None,
            "position": position,
            "description": described["description"][:1500] if described else (facts and (facts["dit"] or facts["den"])),
            "lang": described["lang"] if described else None,
            "image": facts and facts["image"],
            "wikipedia": facts and facts["wikipedia"],
            "links": facts["links"] if facts else 0,
            "parent": world.parent(key),
            "country": world.country(key),
            "guides": [[a["lang"] + "wikivoyage", a["title"]] for a in group[:2] if a["type"] != "district"],
        }

    grid = defaultdict(list)
    for key, group in world.groups.items():
        for places in [*(a["places"] for a in group), extra.get(key, [])]:
            for place in places:
                if place["position"] and place["kind"] != "event":
                    grid[int(place["position"][0] * 5), int(place["position"][1] * 5)].append((key, place))

    def neighbours(key, position):
        row, column = int(position[0] * 5), int(position[1] * 5)
        found = [
            (distance(place["position"], position), owner, place)
            for r in range(row - 1, row + 2)
            for c in range(column - 2, column + 3)
            for owner, place in grid.get((r, c), ())
            if owner != key
        ]
        found = sorted((f for f in found if f[0] < NEIGHBOUR_METERS), key=lambda f: f[0])[:NEIGHBOUR_LIMIT]
        return [dict(place, near=owner, **{"from": destinations[owner]["name"]}) for _, owner, place in found]

    def jobs():
        for key, group in world.groups.items():
            place_info = destinations[key]
            listed = [p for a in group for p in a["places"]] + extra.get(key, [])
            if place_info["type"] == "city" and len(listed) < SPARSE and place_info["position"]:
                listed = listed + neighbours(key, place_info["position"])
            listed = [dict(p, sources=list(p["sources"]), categories=list(p["categories"])) for p in listed]
            dishes = []
            level, seen = key, set()
            while level and level not in seen and (place_info["type"] != "continent"):
                seen.add(level)
                dishes += [dict(d, sources=list(d["sources"])) for a in world.groups[level] for d in a["dishes"]]
                own = sorted((d for d in dish_ids.get(level, []) if d in info), key=lambda d: -info[d]["links"])
                limit = 60 if level == key else 12
                dishes += [d for q in own[:limit] if (d := from_wikidata(q, info[q], ["piatti"], "dish"))]
                level = world.parent(level) if level != place_info["country"] else None
            needed = {p["wikidata"] for p in [*listed, *dishes] if p.get("wikidata")}
            # Solo per le città ha senso dire che un luogo è nei dintorni.
            center = place_info["position"] if place_info["type"] == "city" else None
            yield key, center, listed, dishes, {q: info[q] for q in needed if q in info}

    if target.exists():
        shutil.rmtree(target)
    children, words, summary, totals = defaultdict(list), defaultdict(list), [], Counter()
    for key, item in destinations.items():
        if item["parent"]:
            children[item["parent"]].append(key)
    shown = {}
    counts = {key: sum(len(a["places"]) for a in group) + len(extra.get(key, [])) for key, group in world.groups.items()}
    by_country = defaultdict(list)
    for key, item in destinations.items():
        if item["type"] == "city" and item["country"]:
            by_country[item["country"]].append(key)

    def cards(keys):
        """Dati essenziali per mostrare altre destinazioni senza aprirne i file."""
        fields = [(destinations[k], counts[k]) for k in keys]
        fields.sort(key=lambda f: -f[0]["links"])
        return [
            {k: v for k, v in {"id": d["id"], "name": d["name"], "type": d["type"], "img": d["image"], "n": n}.items() if v}
            for d, n in fields
        ]

    def trail(key):
        """Livelli superiori, dal Paese in giù."""
        if destinations[key]["type"] == "country":
            return []
        result, seen, level = [], {key}, destinations[key]["parent"]
        while level and level not in seen and destinations[level]["type"] != "continent":
            seen.add(level)
            result.insert(0, [level, destinations[level]["name"]])
            if level == destinations[key]["country"]:
                break
            level = destinations[level]["parent"]
        return result

    with ProcessPoolExecutor(4) as pool:
        for key, places in pool.map(compose, jobs(), chunksize=50):
            item = destinations[key]
            shown[key] = len(places)
            totals["luoghi"] += sum(not p.get("near") and p["kind"] != "dish" for p in places)
            code = iso.get(item["country"])
            write(
                target / "d" / f"{key}.json",
                {
                    **{k: v for k, v in item.items() if v and k != "links"},
                    "iso": code,
                    "trail": trail(key),
                    "children": cards(children.get(key, [])),
                    "top": cards(by_country.get(key, []))[:24],
                    "places": [compact(p) for p in places],
                },
            )
            local = not item["type"] == "country"
            for place in places:
                if place.get("near") or (place["kind"] == "dish" and local):
                    continue
                entry = [place["name"], place["id"], key, place["categories"][0], round(place["importance"])]
                # Anche i nomi alternativi portano al luogo: Colosseum trova Colosseo.
                names = [place["name"], *(place.get("names") or [])]
                for prefix in {bucket(w) for n in names for w in search_words(n)}:
                    words[prefix].append(entry + [" ".join(place.get("names") or [])[:120]])
    for prefix, entries in words.items():
        entries.sort(key=lambda e: -e[4])
        write(target / "s" / f"{prefix}.json", entries)
    for key, item in destinations.items():
        x = item["position"] or [None, None]
        code = iso.get(item["country"])
        summary.append([
            key, item["name"], item["alt"] if item["alt"] != item["name"] else None, item["type"], code,
            item["parent"], x[0] and round(x[0], 3), x[1] and round(x[1], 3), shown[key], item["links"],
        ])  # fmt: skip
    # Località senza guida: un indice per la ricerca e uno per identificativo.
    spots = defaultdict(list)
    for key, item in destinations.items():
        if item["type"] == "city" and item["position"]:
            spots[int(item["position"][0] * 5), int(item["position"][1] * 5)].append((item["name"], item["alt"], item["position"]))

    def around_spot(cells, position):
        row, column = int(position[0] * 5), int(position[1] * 5)
        return [x for r in range(row - 1, row + 2) for c in range(column - 2, column + 3) for x in cells.get((r, c), ())]

    town_words, town_ids = defaultdict(list), defaultdict(dict)
    found_towns = towns.without_guide(
        towns.read_towns(source / "cities1000.txt"),
        lambda p: around_spot(spots, p),
        lambda p: (place["position"] for _, place in around_spot(grid, p)),
    )
    country_of = {code: key for key, code in iso.items() if key in destinations and destinations[key]["type"] == "country"}
    for town in found_towns:
        totals["località senza guida"] += 1
        country = country_of.get(town["iso"])
        town_ids[int(town["id"][1:]) % towns.SHARDS][town["id"]] = [
            town["name"], town["iso"], *town["position"], country, country and destinations[country]["name"],
        ]  # fmt: skip
        for prefix in {bucket(w) for n in (town["name"], town["ascii"]) for w in search_words(n)}:
            town_words[prefix].append([town["id"], town["name"], town["ascii"], town["iso"], town["population"]])
    for prefix, entries in town_words.items():
        entries.sort(key=lambda e: -e[4])
        write(target / "t" / f"{prefix}.json", entries)
    for shard, entries in town_ids.items():
        write(target / "g" / f"{shard}.json", entries)
    summary.sort(key=lambda r: -r[9])
    write(target / "destinations.json", summary)
    write(
        target / "countries.json",
        [
            {
                "id": key, "name": item["name"], "iso": iso.get(key), "image": item["image"], "pos": item["position"],
                "continent": CONTINENTS.get(countries.get(iso.get(key), {}).get("continent")),
                "cities": sum(1 for d in destinations.values() if d["country"] == key and d["type"] == "city"),
            }
            for key, item in destinations.items()
            if item["type"] == "country"
        ],
    )  # fmt: skip
    # In evidenza: la città più nota di ogni Paese, tra quelle con molte cose da fare.
    famous = {}
    for card in cards(k for k, d in destinations.items() if d["type"] == "city" and d["image"] and counts[k] >= 60):
        famous.setdefault(destinations[card["id"]]["country"], card)
    write(
        target / "meta.json",
        {
            "built": date.today().isoformat(),
            "destinations": len(destinations),
            "places": totals["luoghi"],
            "featured": list(famous.values())[:12],
        },
    )
    print(dict(totals), Counter(d["type"] for d in destinations.values()), "senza Paese",
          sum(not d["country"] for d in destinations.values()))  # fmt: skip


if __name__ == "__main__":
    main(*sys.argv[1:4])
