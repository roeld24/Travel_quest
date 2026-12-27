"""Legge un archivio XML di Wikivoyage e salva gli articoli in un file JSONL.

Uso: python extract_dump.py archivio.xml.bz2 uscita.jsonl
"""
import bz2
import json
import sys
import xml.etree.ElementTree as ET


def pages(path):
    with bz2.open(path, "rb") as stream:
        context = ET.iterparse(stream, events=("start", "end"))
        _, root = next(context)
        for event, elem in context:
            if event != "end" or not elem.tag.endswith("}page"):
                continue
            ns = elem.tag[: elem.tag.index("}") + 1]
            if elem.findtext(f"{ns}ns") == "0":
                redirect = elem.find(f"{ns}redirect")
                revision = elem.find(f"{ns}revision")
                yield {
                    "id": int(elem.findtext(f"{ns}id")),
                    "title": elem.findtext(f"{ns}title"),
                    "redirect": redirect.get("title") if redirect is not None else None,
                    "timestamp": revision.findtext(f"{ns}timestamp"),
                    "text": "" if redirect is not None else revision.findtext(f"{ns}text") or "",
                }
            root.clear()


def main(source, target):
    count = 0
    with open(target, "w", encoding="utf-8") as out:
        for page in pages(source):
            out.write(json.dumps(page, ensure_ascii=False) + "\n")
            count += 1
    print(f"{target}: {count} articoli")


if __name__ == "__main__":
    main(*sys.argv[1:3])
