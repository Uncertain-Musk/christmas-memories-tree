import { test } from "node:test";
test("tree turns immediately and gallery orbits, pauses for picking and resumes", () => {
  const s = new Experience(8);
  s.tick(1, 0.1, false);
  assert(s.rotation > 0);
  s.showLayout("gallery");
  s.tick(2, 0.1, true);
  const orbit = s.orbit;
  assert(orbit > 0);
  s.hovered = 5;
  s.tick(3, 0.1, false);
  assert.equal(s.orbit, orbit);
  s.open(5);
  s.tick(4, 0.1, false);
  assert.equal(s.orbit, orbit);
  s.close();
  s.tick(5, 0.1, false);
  assert(s.orbit > orbit);
});
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { Experience, steps } from "../src/interaction/state.ts";
import { heartPositions, treeSlot, gallery } from "../src/cards/layout.ts";
import { direct, levels } from "../src/cinematic/show.ts";
import { GestureEngine } from "../src/gestures/gestures.js";

test("dragging right moves the nearest print right with no coast until release", () => {
  for (const n of [1, 3, 8, 12])
    for (const portrait of [true, false])
      for (const layout of ["tree", "gallery"]) {
        const s = new Experience(n);
        s.showLayout(layout);
        const x = () =>
          layout === "gallery"
            ? gallery(0, n, s.orbit, 0, false, portrait).x
            : treeSlot(0, n, s.rotation, 0, portrait).p.x;
        const start = x();
        s.beginDrag(1);
        s.dragBy(0.31, 1.1);
        const moved = x();
        assert(moved > start);
        s.tick(1.16, 0.06, false);
        assert.equal(x(), moved);
        s.endDrag(1.17, true);
        s.tick(1.21, 0.04, false);
        assert(x() > moved);
        s.beginDrag(2);
        s.dragBy(-0.3, 2.15);
        s.endDrag(2.45, true);
        assert.equal(s.velocity, 0);
      }
});

for (const count of [1, 3, 8, 12, 13, 24, 25, 79]) {
  test(
    count + " cards fit grouped galleries and can be reached exactly once",
    () => {
      const s = new Experience(count),
        all = [];
      for (let page = 0; page < s.pages; page++) {
        assert(s.visible > 0 && s.visible <= 12);
        for (const portrait of [false, true]) {
          const hearts = heartPositions(s.visible, portrait);
          for (let i = 0; i < s.visible; i++) {
            if (portrait) all.push(s.first + i);
            for (const p of [
              hearts[i],
              treeSlot(i, s.visible, 0, 1, portrait).p,
              gallery(i, s.visible, -321.5, 8, false, portrait),
            ])
              assert(p.toArray().every(Number.isFinite));
          }
        }
        s.changePage(1);
      }
      assert.deepEqual(
        all,
        Array.from({ length: count }, (_, i) => i),
      );
      s.open(count - 1);
      s.next(1);
      assert.equal(s.selected, 0);
      s.next(-1);
      assert.equal(s.selected, count - 1);
    },
  );
}
test("one input per stage, timed blessing and free play", () => {
  const s = new Experience(8);
  s.setMode("build", 0);
  assert.equal(levels(s, 0).star, 0);
  assert.equal(s.advance(0.5, "circle"), false);
  steps.forEach(([key], i) => {
    assert(s.advance(i + 1, key));
    assert(!s.advance(i + 1, key));
  });
  assert.equal(s.layout, "heart");
  s.tick(11, 0.016, false);
  assert.equal(s.layout, "heart");
  s.tick(14.3, 0.016, false);
  assert.equal(s.mode, "free");
  assert.equal(s.layout, "tree");
});
test("show cue sheet, lens hysteresis, interrupt and release", () => {
  const s = new Experience(3);
  s.setMode("show", 0);
  direct(s, 1);
  assert.equal(s.selected, 0);
  direct(s, 5);
  assert(!s.inspecting);
  direct(s, 13);
  assert.equal(s.layout, "gallery");
  direct(s, 19.1);
  assert.equal(s.view, 1);
  direct(s, 21);
  assert(s.back);
  direct(s, 24);
  assert.equal(s.layout, "heart");
  direct(s, 30);
  assert.equal(s.mode, "free");
  s.setMode("show", 31);
  direct(s, 32);
  s.interrupt();
  assert.equal(s.mode, "free");
  s.aim(0.31, 0);
  s.aim(0.24, 0);
  assert.equal(s.view, 1);
  s.aim(0.15, 0);
  assert.equal(s.view, 0);
  s.close();
  assert(!s.back && !s.inspecting);
});
function hand(gesture = "None", x = 0.5, y = 0.6) {
  const landmarks = Array.from({ length: 21 }, () => ({ x, y }));
  landmarks[0].y = y + 0.15;
  return { landmarks, gesture, score: 1 };
}
test("replay 21 landmarks for peak, horizontal palms, circle, swipe, snap and heart", () => {
  const seen = [];
  const g = new GestureEngine((evt) => seen.push(evt));
  for (const mode of ["ground", "grow", "heart"]) {
    g.reset();
    for (let i = 0; i < 12; i++) {
      const pair = [-1, 1].map((sign) => {
        const x = 0.5 + sign * 0.2,
          y = 0.68 - i * 0.01;
        const h = hand("None", x, y),
          p = h.landmarks;
        if (mode === "ground") {
          p[0] = { x: x + sign * 0.1, y };
          for (const j of [8, 12, 16, 20]) p[j] = { x: x - sign * 0.15, y };
        } else if (mode === "grow") {
          p[8] = p[12] = { x: 0.5 + sign * 0.03, y: y - 0.2 };
        } else {
          p[4] = { x: 0.5 + sign * 0.025, y };
          p[8] = { x: 0.5 + sign * 0.02, y: y - 0.16 };
        }
        return h;
      });
      g.update(pair, 1 + i * 0.045);
    }
    assert(seen.includes(mode));
  }
  g.reset();
  for (let i = 0; i < 26; i++) {
    const h = hand("Pointing_Up");
    h.landmarks[8] = {
      x: 0.5 + 0.13 * Math.cos(i * 0.3),
      y: 0.4 + 0.13 * Math.sin(i * 0.3),
    };
    g.update([h], 2 + i * 0.045);
  }
  assert(seen.includes("circle"));
  for (let i = 0; i < 8; i++)
    g.update([hand("Open_Palm", 0.2 + i * 0.055)], 4 + i * 0.04);
  assert(seen.includes("wipe"));
  const h = hand();
  h.landmarks[12] = { x: 0.48, y: 0.31 };
  h.landmarks[4] = { ...h.landmarks[12] };
  g.update([h], 5);
  h.landmarks[4] = { x: 0.64, y: 0.51 };
  g.update([h], 5.08);
  assert(seen.includes("snap"));
});
test("model digest, self-contained build and complete sample paths", () => {
  const f = (path) => readFileSync("dist/" + path);
  const hash = createHash("sha256")
    .update(f("models/gesture_recognizer.task"))
    .digest("hex");
  assert.equal(
    hash,
    "97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482",
  );
  const html = f("index.html").toString();
  assert(!html.includes("/*ENGINE*/") && !html.includes("@@FONT@@"));
  assert(html.includes('id="collection">null</script>'));
  const data = JSON.parse(f("collection.json"));
  assert.equal(data.cards.length, 8);
  for (const c of data.cards)
    for (const key of ["fg", "bg", "mid", "thumb"])
      assert(existsSync("dist/" + c[key]));
});
