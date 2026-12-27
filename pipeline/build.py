"""Compone la scheda completa di una destinazione da tutte le fonti."""
import math

import wikidata
from categories import categorize
from places import deduplicate, distance, normalized, same_place

NEARBY_LIMIT = 150
OUTSIDE_METERS = 8000
# Sotto questa soglia si aggiungono le voci delle località vicine.
SPARSE = 60
HIDDEN_LIMIT = 25


def collect(articles, qid):
    """Voci di Wikivoyage di una destinazione e dei suoi quartieri, prima l'italiano."""
    found = []
    for lang in ("it", "en"):
        main = next((a for a in articles[lang].values() if a["wikidata"] == qid), None)
        if not main:
            continue
        found.append(main)
        found += [
            a
            for a in articles[lang].values()
            if a["type"] == "district"
            and (a["parent"] == main["title"] or a["title"].startswith(main["title"] + "/"))
        ]
    return found


def add_names(place, info):
    """Usa i nomi di Wikidata, preferendo quello italiano per le voci solo inglesi."""
    if not info:
        return
    names = {*(place.get("names") or []), place["name"], info["it"], info["en"]} - {None}
    # Il nome viene dalla prima fonte: se è la guida inglese, l'etichetta italiana è migliore.
    if place["sources"][0]["source"] == "enwikivoyage" and place["kind"] == "see" and info["it"]:
        place["name"] = info["it"][0].upper() + info["it"][1:]
    place["names"] = sorted(names - {place["name"]})


def specialities(articles, found):
    """Piatti descritti nella guida della destinazione e, risalendo, in regione e Paese."""
    result = []
    for lang in ("it", "en"):
        article = next((a for a in found if a["lang"] == lang), None)
        seen = set()
        while article and article["title"] not in seen and article["type"] != "continent":
            seen.add(article["title"])
            result += article["dishes"]
            article = articles[lang].get(article["parent"])
    return result


def neighbours(articles, position, own, radius):
    """Voci con posizione, prese dalle guide delle località vicine."""
    for article in (a for lang in ("it", "en") for a in articles[lang].values()):
        if article["title"] in own or not article["position"]:
            continue
        if abs(article["position"][0] - position[0]) > 0.6 or distance(article["position"], position) > 60_000:
            continue
        for place in article["places"]:
            if place["position"] and distance(place["position"], position) < radius:
                yield place


def enrich(place, info):
    """Aggiunge i dati di Wikidata e il punteggio di importanza."""
    place["links"] = info["links"] if info else 0
    if info:
        place["position"] = place["position"] or info["position"]
        place["image"] = place["image"] or info["image"]
        place["wikipedia"] = info["wikipedia"]
        if not place["description"] and (short := info["dit"] or info["den"]):
            place["description"] = short
            place["lang"] = "it" if info["dit"] else "en"
        if not any(s["source"] == "wikidata" for s in place["sources"]):
            place["sources"].append({"source": "wikidata", "page": place["wikidata"]})
    guides = {s["source"] for s in place["sources"]} & {"itwikivoyage", "enwikivoyage"}
    place["importance"] = round(
        10 * math.log2(1 + place["links"]) + 8 * len(guides) + 3 * bool(place["image"]) + 2 * bool(place["description"]), 1
    )


def from_wikidata(qid, info, categories, kind):
    name = info["it"] or info["en"]
    if not name:
        return None
    description = info["dit"] or info["den"] or ""
    return {
        "name": name,
        "kind": kind,
        "categories": list(categories),
        "description": description,
        "lang": ("it" if info["dit"] else "en") if description else None,
        "position": info["position"] if kind != "dish" else None,
        "wikidata": qid,
        "image": info["image"],
        "alt": info["en"] if info["en"] != name else None,
        "sources": [{"source": "wikidata", "page": qid}],
    }


def is_hidden_gem(place):
    """Descritto da una guida, ma quasi assente dalle altre fonti."""
    return (
        place["kind"] in ("see", "do")
        and place["links"] <= 2
        and len(place["description"]) >= 150
        and "piatti" not in place["categories"]
    )


def build(articles, qid, position, dishes, ancestors, classes, cache, radius_km=15):
    found = collect(articles, qid)
    listed = [p for a in found for p in a["places"]]
    if len(listed) < SPARSE:
        listed += neighbours(articles, position, {a["title"] for a in found}, radius_km * 1000)
    raw = [dict(p, sources=list(p["sources"]), categories=list(p["categories"])) for p in listed]
    places = deduplicate(raw)

    around = wikidata.nearby(position, radius_km, classes, cache)
    known = {p["wikidata"] for p in places if p["wikidata"]}
    own_dishes = [d for a in ancestors for d in dishes.get(a, [])]
    info = wikidata.details([*known, *around, *own_dishes], cache)

    for place in places:
        add_names(place, info.get(place["wikidata"]))
    places = deduplicate(places)

    extra = [
        from_wikidata(q, info[q], categories, "see")
        for q, categories in sorted(around.items(), key=lambda x: -info.get(x[0], {"links": 0})["links"])
        if q not in known and q in info and q != qid
    ]
    for place in [p for p in extra if p][:NEARBY_LIMIT]:
        match = next((p for p in places if not p["wikidata"] and same_place(p, place)), None)
        if match:
            match["wikidata"] = place["wikidata"]
        else:
            places.append(place)
    for place in places:
        enrich(place, info.get(place["wikidata"]))
        if place["position"] and distance(position, place["position"]) > OUTSIDE_METERS:
            if "dintorni" not in place["categories"]:
                place["categories"].append("dintorni")
    gems = sorted((p for p in places if is_hidden_gem(p)), key=lambda p: -p["importance"])
    for place in gems[:HIDDEN_LIMIT]:
        if "nascosti" not in place["categories"]:
            place["categories"].append("nascosti")

    names = set()
    for dish in specialities(articles, found):
        if normalized(dish["name"]) not in names:
            names.add(normalized(dish["name"]))
            place = {**dish, "kind": "dish", "categories": ["piatti"], "position": None, "image": None, "wikidata": None}
            enrich(place, None)
            places.append(place)
    for index, origin in enumerate(ancestors):
        local = sorted((d for d in dishes.get(origin, []) if d in info), key=lambda d: -info[d]["links"])
        for dish in local if index < len(ancestors) - 1 else local[:15]:
            place = from_wikidata(dish, info[dish], categorize("dish", "", ""), "dish")
            if place and normalized(place["name"]) not in names:
                names.add(normalized(place["name"]))
                enrich(place, info[dish])
                places.append(place)

    places.sort(key=lambda p: -p["importance"])
    return {
        "id": qid,
        "description": next((a["description"] for a in found if a["description"]), None),
        "position": position,
        "raw": len(raw),
        "places": places,
    }
