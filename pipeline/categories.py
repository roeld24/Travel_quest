"""Regole fisse che assegnano le categorie. Per estenderle basta aggiungere una riga."""
import re

CATEGORIES = {
    "monumenti": "Monumenti e attrazioni",
    "storia": "Storia e archeologia",
    "arte": "Arte, cultura e musei",
    "natura": "Natura e paesaggi",
    "spiagge": "Spiagge e località balneari",
    "esperienze": "Esperienze particolari",
    "piatti": "Gastronomia e piatti tipici",
    "ristoranti": "Ristoranti e locali caratteristici",
    "notte": "Vita notturna e divertimento",
    "shopping": "Shopping e mercati",
    "sport": "Sport e avventura",
    "nascosti": "Luoghi nascosti e poco conosciuti",
    "eventi": "Eventi e tradizioni locali",
    "dintorni": "Escursioni e dintorni",
}


def _rule(words):
    return re.compile(r"\b(?:" + words + r")", re.I)


SEE_RULES = [
    ("spiagge", _rule(r"spiagg|beach|plazh|playa|praia|plage\b|baia\b|bay\b|lungomare")),
    ("arte", _rule(r"muse|galler(?:ia|y|ie) d|art galler|pinacotec|teatr|theat|opera hous|bibliotec|library|art cent|centro cultural|cultural cent")),
    ("storia", _rule(r"archeolog|archaeolog|rovin|ruins?\b|castel|castle|fortezz|fortress|citadel|cittadell|roman|necropol|catacomb|anfiteatr|amphitheat|acquedott|aqueduct|tomb|foro\b|forum\b|mura\b|city wall|antic[ao] |ancient")),
    ("natura", _rule(r"parc[ho]|park|giardin|garden|jardin|lago|lake|laghi|mont[ei]\b|mount|cascat|waterfall|grott|cave\b|caves\b|fiume|river|isol[ae]|island|riserva|reserve|laguna|lagoon|bosco|forest|orto botanic|botanic|panoram|viewpoint|belvedere|canyon|gorge|valle\b|valley")),
]
DO_RULES = [
    ("spiagge", _rule(r"spiagg|beach")),
    ("sport", _rule(r"hik|trek|escursionism|kayak|cano[ae]|raft|div(?:e|ing)\b|immersion|snorkel|surf|sci\b|ski|snowboard|arrampic|climb|bici|bike|bicycl|cycl|golf|tennis|nuot|swim|piscin|pool|stadi|vela\b|sail|parapend|paraglid|equitaz|horse|calcio|football|soccer|fishing|pesca|maraton|marathon|jogging|running")),
    ("arte", _rule(r"teatr|theat|opera|cinema|concert|muse")),
    ("eventi", _rule(r"festival|carneval|carnival|sagra|parade")),
]
# Edifici religiosi, piazze e simili restano monumenti anche se il testo parla d'altro.
MONUMENT = _rule(r"chies[ae]|church|cattedral|cathedral|basilic|moschea|mosque|tempi[oe]|temple|piazz|square|palazz|palace|torre\b|tower|statua|statue|fontan|fountain|monument|ponte\b|bridge|duomo|synagog|sinagog|santuari|shrine|abbazi|abbey|monaster")
# Solo l'inizio della descrizione dice che cos'è il luogo; il resto parla d'altro.
DEFINITION = 45
STADIUM = _rule(r"stadio|stadium|stade\b|arena sport|autodromo")
CAFE = _rule(r"caff[eè]|cafe|coffee|gelat|pasticc|bakery|tea ?house|sala da t")


def categorize(kind, name, description):
    """Categorie di un luogo; la prima è la principale."""
    if kind == "eat":
        return ["ristoranti"]
    if kind == "drink":
        return ["ristoranti"] if CAFE.search(name) else ["notte"]
    if kind == "buy":
        return ["shopping"]
    if kind == "event":
        return ["eventi"]
    if kind == "dish":
        return ["piatti"]
    if kind == "see" and STADIUM.search(name):
        return ["sport"]
    first_words = description[:DEFINITION]
    if kind == "do":
        found = [key for key, rule in DO_RULES if rule.search(name)]
        found += [key for key, rule in DO_RULES if key not in found and rule.search(first_words)]
        return found[:2] or ["esperienze"]
    found = [key for key, rule in SEE_RULES if rule.search(name)]
    if MONUMENT.search(name):
        # «Trinità dei Monti» è una chiesa, non un paesaggio.
        return (["monumenti"] + [c for c in found if c in ("storia", "arte")])[:2]
    found += [key for key, rule in SEE_RULES if key not in found and rule.search(first_words)]
    return found[:2] or ["monumenti"]
