import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Cycle } from "../src/cards/duet.ts";

test("paired previews use staggered clocks, pass through the duet and resume from the picked view", () => {
  const a = new Cycle(0, () => 0.1),
    b = new Cycle(1, () => 0.8);
  assert.equal(a.value, 0);
  assert.equal(b.value, 1);
  for (let n = 0; n < 18; n++) {
    a.step(0.1);
    b.step(0.1);
  }
  assert(a.value > 0.35 && a.value < 0.65);
  assert.equal(b.value, 1);
  a.reset(1);
  for (let n = 0; n < 31; n++) a.step(0.1);
  assert.equal(a.value, 1);
  for (let n = 0; n < 20; n++) a.step(0.1);
  assert.equal(a.value, 0);
});
test("demo uses independent scenery, lettering and two previews per memory", () => {
  const { cards, typography } = JSON.parse(
    readFileSync("dist/collection.json", "utf8"),
  );
  const seen = new Set();
  for (const card of cards) {
    assert.equal(card.titles.length, 4);
    assert(card.centers.every((n) => n > 0 && n < 1));
    for (const k of [
      "mid",
      "midB",
      "horizon",
      "vista",
      "nearArt",
      "verse",
      "titleA",
      "subA",
      "titleB",
      "subB",
    ]) {
      const bytes = readFileSync("dist/" + card[k]);
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      assert(!seen.has(card[k]));
      seen.add(card[k]);
    }
  }
  for (const face of Object.values(typography.faces)) {
    const raw = Buffer.from(face.src.split(",")[1], "base64");
    assert.equal(raw.toString("ascii", 0, 4), "wOF2");
    assert.equal(createHash("sha256").update(raw).digest("hex"), face.sha256);
    assert(typography.licenses.includes(face.name));
  }
});
