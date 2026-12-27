import unittest

from categories import categorize
from places import deduplicate, normalized
from wikitext import find_templates, plain


def place(name, wikidata=None, position=None, description=""):
    return {
        "name": name, "alt": None, "wikidata": wikidata, "position": position, "description": description,
        "lang": "it", "categories": ["monumenti"], "sources": [{"source": "x", "page": name}],
    }  # fmt: skip


class WikitextTest(unittest.TestCase):
    def test_nested_template_does_not_split_parameters(self):
        text = "* {{see | name=Torre | content=Alta {{m|30}} e [[Pisa|bella]] }}"
        _, kind, params = next(find_templates(text, ["see"]))
        self.assertEqual(kind, "see")
        self.assertEqual(plain(params["content"]), "Alta 30 m e bella")

    def test_plain_removes_markup(self):
        self.assertEqual(plain("'''Il''' [https://a.it sito]<ref>x</ref>"), "Il sito")


class PlacesTest(unittest.TestCase):
    def test_normalized_ignores_accents_and_articles(self):
        self.assertEqual(normalized("The Louvre"), "louvre")
        self.assertEqual(normalized("Vlorë"), "vlore")

    def test_same_wikidata_is_merged_and_keeps_both_sources(self):
        result = deduplicate([place("Colosseo", "Q1"), place("Colosseum", "Q1", description="Arena")])
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["description"], "Arena")
        self.assertEqual(len(result[0]["sources"]), 2)

    def test_same_name_far_apart_stays_separate(self):
        result = deduplicate([place("San Marco", position=[45.0, 9.0]), place("San Marco", position=[45.1, 9.0])])
        self.assertEqual(len(result), 2)

    def test_different_wikidata_is_never_merged(self):
        self.assertEqual(len(deduplicate([place("Duomo", "Q1"), place("Duomo", "Q2")])), 2)


class CategoriesTest(unittest.TestCase):
    def test_main_kinds(self):
        self.assertEqual(categorize("eat", "Da Enzo", ""), ["ristoranti"])
        self.assertEqual(categorize("see", "Stadio Olimpico", "Complesso sportivo"), ["sport"])
        self.assertEqual(categorize("see", "Chiesa della Trinità dei Monti", ""), ["monumenti"])
        self.assertIn("spiagge", categorize("see", "Spiaggia di Mondello", ""))


if __name__ == "__main__":
    unittest.main()
