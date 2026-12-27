"""Funzioni per leggere il wikitesto: template, sezioni e testo semplice."""
import html
import re

COMMENT = re.compile(r"<!--.*?-->", re.S)
HEADING = re.compile(r"^(={2,6})\s*(.+?)\s*\1\s*$", re.M)
FILE_LINK = re.compile(r"\[\[\s*(?:file|image|immagine|category|categoria)\s*:", re.I)


def strip_comments(text):
    return COMMENT.sub("", text)


def _closing(text, start, opening, closing):
    """Posizione subito dopo la chiusura che corrisponde all'apertura in `start`."""
    depth, i = 0, start
    while i < len(text):
        if text.startswith(opening, i):
            depth += 1
            i += 2
        elif text.startswith(closing, i):
            depth -= 1
            i += 2
            if depth == 0:
                return i
        else:
            i += 1
    return -1


def split_params(body):
    """Divide sui `|` che non stanno dentro link o template annidati."""
    parts, depth, last, i = [], 0, 0, 0
    while i < len(body):
        pair = body[i : i + 2]
        if pair in ("{{", "[["):
            depth += 1
            i += 2
        elif pair in ("}}", "]]"):
            depth = max(0, depth - 1)
            i += 2
        else:
            if body[i] == "|" and depth == 0:
                parts.append(body[last:i])
                last = i + 1
            i += 1
    parts.append(body[last:])
    return parts


def find_templates(text, names):
    """Restituisce (posizione, nome, parametri) dei template richiesti."""
    pattern = re.compile(r"\{\{\s*(" + "|".join(names) + r")\s*(?=[|}])", re.I)
    pos = 0
    while match := pattern.search(text, pos):
        end = _closing(text, match.start(), "{{", "}}")
        if end < 0:
            pos = match.end()
            continue
        params, index = {}, 0
        for part in split_params(text[match.start() + 2 : end - 2])[1:]:
            key, sep, value = part.partition("=")
            if sep and re.fullmatch(r"[\w\s-]+", key):
                params[key.strip().lower()] = value.strip()
            else:
                index += 1
                params[str(index)] = part.strip()
        yield match.start(), match[1].lower(), params
        pos = end


def section_finder(text):
    """Funzione che, data una posizione, dice il titolo della sezione principale."""
    heads = [(m.start(), m[2]) for m in HEADING.finditer(text) if m[1] == "=="]

    def find(pos):
        current = ""
        for start, title in heads:
            if start > pos:
                break
            current = title
        return current

    return find


def _remove_nested(text, pattern, opening, closing):
    while match := pattern.search(text):
        end = _closing(text, match.start(), opening, closing)
        if end < 0:
            return text[: match.start()] + text[match.end() :]
        text = text[: match.start()] + text[end:]
    return text


def plain(text):
    """Converte il wikitesto in testo semplice."""
    if not text:
        return ""
    text = strip_comments(text)
    text = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", text, flags=re.S | re.I)
    text = re.sub(
        r"\{\{\s*(km|m|mile|mi|ft|km2|eur|usd|gbp)\s*\|\s*([\d.,]+)[^{}]*\}\}",
        lambda m: f"{m[2]} {m[1].lower()}",
        text,
        flags=re.I,
    )
    text = re.sub(r"\{\{\s*lang\s*\|[^|{}]*\|([^|{}]*)[^{}]*\}\}", r"\1", text, flags=re.I)
    text = _remove_nested(text, re.compile(r"\{\{"), "{{", "}}")
    text = _remove_nested(text, FILE_LINK, "[[", "]]")
    text = re.sub(r"\[\[(?:[^\[\]|]*\|)?([^\[\]|]*)\]\]", r"\1", text)
    text = re.sub(r"\[(?:https?:)?//\S+\s+([^\]]*)\]", r"\1", text)
    text = re.sub(r"\[(?:https?:)?//\S+\]", "", text)
    text = re.sub(r"\n[:*#;]+\s*", "\n", text)
    text = re.sub(r"<br\s*/?>", " ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"'{2,}", "", text)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip(" *:;")
    return re.sub(r"\s+([.,;:])", r"\1", text)


def lead(text):
    """Primo paragrafo di testo dell'articolo."""
    intro = strip_comments(text).split("\n==", 1)[0]
    intro = _remove_nested(intro, re.compile(r"\{\{"), "{{", "}}")
    intro = _remove_nested(intro, FILE_LINK, "[[", "]]")
    for paragraph in re.split(r"\n\s*\n", intro):
        value = plain(paragraph)
        if len(value) > 30 and not value.startswith("__"):
            return value
    return ""


def coordinate(lat, lon):
    try:
        lat, lon = float(lat.replace(",", ".")), float(lon.replace(",", "."))
    except (AttributeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0):
        return None
    return [round(lat, 6), round(lon, 6)]
