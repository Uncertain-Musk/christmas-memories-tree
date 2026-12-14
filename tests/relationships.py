"""Check gift.json choices independently from the demo and rendering pipeline."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skill" / "scripts"))
from prepare_cards import card_finish, gift_defaults


class RelationshipTests(unittest.TestCase):
    def test_card_finish(self):
        small = (250, 350, 750, 1150)
        self.assertEqual(card_finish({}, small), {"finish": "pearl", "closeup": 1})
        for large in [(20, 200, 950, 1200), (100, 20, 660, 1450)]:
            self.assertEqual(card_finish({}, large)["closeup"], 0.55)
        for option in [{"contain": True}, {"second": "b.jpg"}]:
            self.assertEqual(card_finish({**option, "closeup": 1.3}, small)["closeup"], 0)
        for finish in ("gold", "silver", "original", "pearl"):
            values = {"finish": finish, "closeup": 0.7}
            self.assertEqual(card_finish(values, small), values)
        for invalid in [{"finish": "pink"}, {"closeup": -1}, {"closeup": 1.4}, {"closeup": True}]:
            with self.assertRaises(ValueError):
                card_finish(invalid, small)

    def test_neutral(self):
        for config in [{}, {"relationship": "同学"}, {"relationship": "未说明"}]:
            self.assertEqual(gift_defaults(config), config)
            self.assertNotIn("letter", gift_defaults(config))

    def test_tone_and_alias(self):
        gifts = [gift_defaults({"relationship": name})
                 for name in ("闺蜜", "朋友", "家人", "同事", "情侣")]
        self.assertEqual(len({gift["letter"] for gift in gifts}), 5)
        self.assertTrue(all(len(gift["finale"]) == 3 for gift in gifts))
        self.assertIn("闺蜜", gifts[0]["letter"])
        self.assertTrue(all("牵着你的手" not in gift["letter"] for gift in gifts[:-1]))
        self.assertEqual(gift_defaults({"relationship": "伴侣"})["letter"], gifts[-1]["letter"])

    def test_author_text_has_priority(self):
        config = {"relationship": "闺蜜", "letter": "留给你的信", "wish": "下次再见！",
                  "finale": ["第一句", "第二句", "最后一句"], "wishes": ["一颗星"]}
        self.assertEqual(gift_defaults(config), config)
        del config["finale"]
        self.assertEqual(gift_defaults(config)["finale"][-1], config["wish"])


if __name__ == "__main__":
    unittest.main()
