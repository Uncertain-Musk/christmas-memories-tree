import { test } from "node:test";
import { WishBook, wishContent, heartTiming } from "../src/interaction/book.ts";
test("star memories are unique and bad local data cannot unlock a letter", () => {
  const b = new WishBook(24, 5, [2, 1, 1, 24, -1, "4", null, 1.5]);
  assert.equal(b.read.size, 2);
  assert(!b.collect(1));
  assert(b.collect(0) && b.collect(3) && !b.unlocked);
  assert(b.collect(23) && b.unlocked);
  assert(new WishBook(24, 5, [...b.read]).unlocked);
});
test("gift content is isolated, with a reachable threshold and 24 default wishes", () => {
  const core = { title: "winter", wish: "snow", cards: [] };
  const w = wishContent(core);
  assert.equal(new Set(w.wishes).size, 24);
  assert.equal(w.finale.length, 3);
  assert.equal(w.threshold, 5);
  assert.notEqual(w.key, wishContent({ ...core, letter: "other" }).key);
  assert.equal(wishContent({ ...core, wishes: ["one"] }).threshold, 1);
  const demo = wishContent(
    JSON.parse(readFileSync("public/demo/collection.json", "utf8")),
  );
  assert.equal(demo.key, "tree.wishes.12apa81");
  assert.match(demo.letter, /跟你拍张合照/);
  assert.equal(demo.finale.length, 3);
  assert.equal(demo.wishes.length, 24);
});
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
import { Vector3 } from "three";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { Experience, steps } from "../src/interaction/state.ts";
import {
  heartSlot,
  heartLine,
  heartPrintScale,
  treeSlot,
  gallery,
} from "../src/cards/layout.ts";
import { direct, levels, showDuration } from "../src/cinematic/show.ts";
import { GestureEngine } from "../src/gestures/gestures.js";

test("the filled heart and its clockwise orbit keep their proportions in both orientations", () => {
  const wide = heartLine(false);
  const tall = heartLine(true);
  const ratio = wide[0].y / tall[0].y;
  for (let i = 0; i < wide.length; i++)
    assert(wide[i].distanceTo(tall[i].clone().multiplyScalar(ratio)) < 1e-6);
  const maxX = Math.max(...wide.map((v) => v.x));
  const maxY = Math.max(...wide.map((v) => v.y));
  assert(maxX / maxY > 1.1 && maxX / maxY < 1.17);
  for (const portrait of [true, false]) {
    const at = (t) => heartSlot(new Vector3(), t, portrait);
    assert(at(0.25).x > 0 && at(0.5).y < 0 && at(0.75).x < 0);
    assert(at(1).equals(at(0)));
    let min = Infinity,
      max = 0;
    for (let i = 0; i < 960; i++) {
      const a = at(i / 960);
      const d = a.distanceTo(at((i + 1) / 960));
      min = Math.min(min, d);
      max = Math.max(max, d);
      for (let count = 2; count <= 12; count++) {
        const b = at(i / 960 + 1 / count);
        const clearance = Math.max(
          Math.abs(a.x - b.x) / 2,
          Math.abs(a.y - b.y) / 3,
        );
        assert(clearance > 1.3 * heartPrintScale(count, portrait));
      }
    }
    assert(min > 0.985 * max);
  }
});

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
          for (let i = 0; i < s.visible; i++) {
            if (portrait) all.push(s.first + i);
            for (const p of [
              heartSlot(new Vector3(), (i + 0.5) / s.visible, portrait),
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
import {
  PalmLift,
  PoseHold,
  wakePalm,
  WAKE_HOLD,
} from "../src/gestures/motion.ts";

test("wake is quick and a single rising palm grows tree and cards together", () => {
  assert.deepEqual(
    steps.map((step) => step[0]),
    ["wake", "grow", "snap", "heart"],
  );
  for (const hz of [8, 12, 20, 30]) {
    const s = new Experience(8);
    s.setMode("build", 0);
    const palm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.56 }));
    palm[0].y = 0.7;
    const hold = new PoseHold(),
      lift = new PalmLift();
    assert.equal(wakePalm(palm, "Closed_Fist", 0.95), false);
    for (let i = 0; i < hz; i++) {
      const t = i / hz;
      lift.update(palm, t);
      if (
        hold.update(
          wakePalm(palm, "Open_Palm", 0.91) ? "wake" : "",
          t,
          WAKE_HOLD,
        )
      ) {
        assert(t <= 0.15 && s.advance(t, "wake"));
      }
    }
    assert.equal(s.stage, 1);
    assert.equal(lift.update(palm, 1), 0);
    for (const p of palm) p.y -= 0.115;
    s.lift = lift.update(palm, 1 + 1 / hz);
    assert(s.lift > 0.45 && s.lift < 0.55);
    const mid = levels(s, 1.2);
    assert.equal(levels(s, 4).growth, mid.growth);
    assert(mid.decor > 0.45 && mid.decor < 0.65);
    lift.reset();
    assert.equal(lift.update(palm, 1.3, s.lift), s.lift);
    for (const p of palm) p.y -= 0.15;
    s.lift = lift.update(palm, 1.4, s.lift);
    assert.equal(s.lift, 1);
    assert(s.advance(1.4, "grow"));
    assert.equal(levels(s, 1.4).growth, 1.15);
    assert(!s.advance(2.3, "circle"));
    assert(s.advance(3.2, "snap"));
    assert.equal(s.layout, "gallery");
    assert(!s.advance(3.4, "snow"));
    assert(s.advance(4, "heart"));
    assert.equal(s.layout, "heart");
    assert.equal(lift.update(palm, 5), 0);
  }
});

test("gallery angle maps front cards, hand and drag to one rotation", () => {
  for (const count of [1, 3, 8, 12]) {
    const s = new Experience(count);
    s.showLayout("gallery");
    s.rotate(0.35);
    assert(Math.abs(s.galleryAngle - 0.35) < 1e-6);
    const p = gallery(0, count, s.orbit, 0, false, false);
    assert(p.x > 0);
    const current = s.galleryAngle;
    s.tick(1, 0.05, false);
    assert(s.galleryAngle < current);
    s.hovered = 0;
    const paused = s.galleryAngle;
    s.tick(2, 0.05, false);
    assert.equal(s.galleryAngle, paused);
  }
});

test("a partial lift can lower, hold, then finish by button from that height", () => {
  const s = new Experience(8);
  s.setMode("build", 0);
  s.advance(0.1);
  const palm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.61 }));
  palm[0].y = 0.76;
  const l = new PalmLift();
  l.update(palm, 0.1);
  palm[9].y -= 0.15;
  const top = l.update(palm, 0.25);
  palm[9].y += 0.05;
  s.lift = l.update(palm, 0.35, top);
  assert(s.lift > 0 && s.lift < top);
  const g = levels(s, 10).growth;
  s.advance(10);
  assert.equal(levels(s, 10).growth, g);
  assert.equal(levels(s, 12).growth, 1.15);
  s.setMode("build", 12);
  assert.equal(s.lift, 0);
});
test("centering the selected print keeps the scene viewpoint on return", () => {
  const s = new Experience(8);
  s.elevation = 1.2;
  s.treeZoom = 0.88;
  s.open(2);
  s.spinCard(7, 4);
  assert.equal(s.pitch, 4);
  assert.equal(s.yaw, 7);
  s.resetView();
  assert.equal(s.pitch, 0);
  assert.equal(s.yaw, 0);
  s.close();
  assert.equal(s.elevation, 1.2);
  assert.equal(s.treeZoom, 0.88);
  s.resetView();
  assert.equal(s.elevation, 0);
  assert.equal(s.treeZoom, 1);
});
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
test("long heart messages extend the performance and stay on the final line", () => {
  const s = new Experience(1);
  const timing = heartTiming([
    "想和你说",
    "就算这局打成了平手，我也想请你喝奶茶，再陪你慢慢走回家。",
    "圣诞快乐。",
  ]);
  s.finaleSeconds = timing.seconds;
  s.setMode("show", 0);
  direct(s, 10);
  assert.equal(s.selected, 0);
  assert(showDuration(s) > 30);
  direct(s, showDuration(s) - 2.1);
  assert.equal(s.layout, "heart");
  assert.equal(timing.cue(timing.seconds - 0.1, false), 2);
  assert.equal(timing.cue(timing.seconds - 0.1, true), 0);
});
test("show cue sheet, lens hysteresis, interrupt and release", () => {
  const demo = JSON.parse(readFileSync("public/demo/collection.json", "utf8"));
  const s = new Experience(demo.cards.length);
  s.showCard = demo.cards.findIndex((c) => c.caption === demo.showCard);
  assert.equal(demo.cards[s.showCard].caption, "古宫长廊");
  s.setMode("show", 0);
  direct(s, 1);
  assert(!s.inspecting && levels(s, 1).growth > 0 && levels(s, 1).growth < 1);
  direct(s, 7);
  assert.equal(s.layout, "gallery");
  direct(s, 10);
  assert.equal(s.selected, s.showCard);
  assert.equal(s.view, 0);
  direct(s, 12);
  assert.equal(s.view, 1);
  direct(s, 14);
  assert(s.back);
  const timing = heartTiming(demo.finale);
  s.finaleSeconds = timing.seconds;
  assert.equal(showDuration(s), 30);
  for (const [offset, expected] of [
    [0, 0],
    [5, 1],
    [9, 2],
    [11.9, 2],
  ]) {
    direct(s, 16 + offset);
    assert.equal(s.layout, "heart");
    assert.equal(timing.cue(offset, false), expected);
  }
  direct(s, 28.5);
  assert.equal(s.layout, "tree");
  direct(s, 30);
  assert.equal(s.mode, "free");
  s.setMode("show", 31);
  direct(s, 32);
  s.interrupt();
  assert.equal(s.mode, "free");
  s.aim(0.31, 0);
  s.aim(0.24, 0);
  assert.equal(s.view, 1);
  s.aim(0, 0);
  assert.equal(s.view, 1);
  s.aim(-0.08, 0);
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
    for (const key of ["fg", "bg", "fgB", "bgB", "mid", "thumb"])
      assert(existsSync("dist/" + c[key]));
});
test("small opposite tilts select A/B while centering and back inspection preserve the choice", () => {
  const s = new Experience(8);
  s.open(0);
  for (const apply of [s.aim.bind(s), s.spinCard.bind(s)]) {
    apply(0.06, 0);
    assert.equal(s.view, 0);
    apply(0.07, 0);
    assert.equal(s.view, 1);
    for (const angle of [0.04, 0, -0.05, 0.01]) apply(angle, 0);
    assert.equal(s.view, 1);
    s.back = true;
    apply(-0.1, 0);
    assert.equal(s.view, 1);
    s.back = false;
    apply(-0.07, 0);
    assert.equal(s.view, 0);
  }
});
