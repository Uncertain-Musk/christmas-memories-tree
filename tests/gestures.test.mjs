import { test } from "node:test";
import assert from "node:assert/strict";
import { GestureEngine } from "../src/gestures/gestures.js";
import {
  HandTrack,
  PoseHold,
  FingerTap,
  PalmMotion,
} from "../src/gestures/motion.ts";

import { Experience } from "../src/interaction/state.ts";

test("wish can only fire in exploration, retriggers after the trails fade", () => {
  const s = new Experience(8);
  assert(s.celebrate(1));
  assert(!s.celebrate(2));
  assert(s.celebrate(6));
  s.open(4);
  assert(!s.celebrate(11));
  assert.equal(s.wishAt, -Infinity);
  for (const mode of ["build", "show"]) {
    s.setMode(mode, 12);
    assert(!s.celebrate(14));
  }
  s.setMode("free", 15);
  s.showLayout("gallery");
  assert(s.celebrate(16));
  s.showLayout("heart");
  assert.equal(s.wishAt, -Infinity);
});
for (const shape of ["thumbs up", "thumbs down", "mismatched", "closed gap"]) {
  test("two-hand heart: " + shape, () => {
    const events = [];
    const engine = new GestureEngine((name) => events.push(name));
    const pair = [-1, 1].map((side) => {
      const p = hand(0.5 + side * 0.2);
      const top =
        shape === "thumbs up" || (shape === "mismatched" && side === 1);
      p[4] = { x: 0.5 + side * 0.04, y: top ? 0.33 : 0.52 };
      p[8] = {
        x: 0.5 + side * 0.038,
        y: shape === "closed gap" ? 0.51 : top ? 0.51 : 0.34,
      };
      return { landmarks: p, gesture: "None", score: 1 };
    });
    for (let i = 0; i < 11; i++)
      engine.update(
        i === 2 ? pair.slice(1) : i % 2 ? [...pair].reverse() : pair,
        i * 0.06,
      );
    assert.equal(
      events.filter((e) => e === "heart").length,
      shape.startsWith("thumbs") ? 1 : 0,
    );
    assert(!events.includes("snap"));
  });
}
test("slow drift and reacquisition are not taps or rotations", () => {
  const taps = new FingerTap(),
    track = new HandTrack();
  for (let i = 0; i < 12; i++) {
    const p = hand();
    for (const v of p) v.y += i * 0.012;
    assert.equal(taps.update(p, i * 0.06, true), false);
    const point = track.update(
      { x: 0.5 + 0.001 * Math.sin(i), y: 0.3 },
      i * 0.06,
    );
    assert.equal(point.dx, 0);
  }
  assert.equal(track.update({ x: 0.73, y: 0.31 }, 1.1).dx, 0);
  assert(track.update({ x: 0.755, y: 0.31 }, 1.16).dx > 0.011);
});
test("a pose fires once across different tracking rates and one lost sample", () => {
  for (const fps of [8, 12, 20, 30]) {
    const hold = new PoseHold(),
      events = [];
    for (let i = 0; i < fps; i++)
      if (hold.update(i === 4 ? "" : "open", i / fps, 0.285))
        events.push(i / fps);
    assert.equal(events.length, 1);
    assert(events[0] >= 0.285 && events[0] < 0.43);
  }
});
function hand(x = 0.5) {
  const p = Array.from({ length: 21 }, () => ({ x, y: 0.5, z: 0 }));
  p[0].y = 0.66;
  p[5].x = x - 0.065;
  p[17].x = x + 0.065;
  p[8].y = 0.29;
  return p;
}
test("tilt follows palm, edge-on ambiguity does not double flip", () => {
  const tracker = new PalmMotion();
  let flips = 0;
  for (const [frame, width] of [
    0.06, 0.04, 0.01, -0.01, 0.02, -0.06, -0.06, -0.06, -0.07, 0.008, 0.06,
    0.06,
  ].entries()) {
    const p = hand(0.5 - frame * 0.01);
    p[5].x = 0.5 - width - frame * 0.01;
    p[17].x = 0.5 + width - frame * 0.01;
    const m = tracker.update(p, frame * 0.06);
    if (m.flip) flips++;
    if (frame === 3) assert(m.dx > 0.02);
    if (frame === 7) assert.equal(flips, 1);
  }
  assert.equal(flips, 2);
});
test("a downward click fires once, horizontal movement and jitter are ignored", () => {
  const tap = new FingerTap();
  for (let i = 0; i < 12; i++) {
    const p = hand(0.37 + 0.01 * i);
    p[8].y += 0.005 * Math.sin(i);
    assert.equal(tap.update(p, i * 0.06, true), false);
  }
  const h = hand(0.48);
  h[8].y += 0.05;
  assert(tap.update(h, 0.73, false));
  assert(!tap.update(h, 0.78, true));
});
test("small slow ellipses, both directions, brief tracking loss", () => {
  for (const dir of [-1, 1]) {
    const events = [],
      e = new GestureEngine((v) => events.push(v));
    for (let i = 0; i <= 36; i++) {
      const p = hand(),
        angle = (i * dir * Math.PI) / 18;
      p[8] = {
        x: 0.5 + 0.044 * Math.cos(angle),
        y: 0.3 + 0.078 * Math.sin(angle),
      };
      e.update(
        i === 18 ? [] : [{ landmarks: p, gesture: "None", score: 0 }],
        i * 0.082,
      );
    }
    assert.equal(events.filter((v) => v === "circle").length, 1);
  }
});
test("a straight or diagonal stroke is not a circle", () => {
  const events = [],
    e = new GestureEngine((v) => events.push(v));
  for (let i = 0; i < 22; i++) {
    const p = hand();
    p[8] = { x: 0.3 + i * 0.009, y: 0.33 - i * 0.006 };
    e.update([{ landmarks: p, gesture: "Pointing_Up", score: 1 }], i * 0.06);
  }
  assert(!events.includes("circle"));
});
test("heart tolerates separated tips and a missing frame, ignores two parallel hands", () => {
  const events = [],
    e = new GestureEngine((v) => events.push(v));
  const pair = [hand(0.3), hand(0.7)].map((landmarks) => ({
    landmarks,
    gesture: "None",
    score: 0,
  }));
  for (let i = 0; i < 6; i++) e.update(pair, i * 0.06);
  assert(!events.includes("heart"));
  pair[0].landmarks[8] = { x: 0.414, y: 0.34 };
  pair[1].landmarks[8] = { x: 0.586, y: 0.34 };
  pair[0].landmarks[4] = { x: 0.412, y: 0.5 };
  pair[1].landmarks[4] = { x: 0.588, y: 0.5 };
  for (let i = 0; i < 9; i++)
    e.update(i === 2 ? pair.slice(0, 1) : pair, 1 + i * 0.055);
  assert.equal(events.filter((t) => t === "heart").length, 1);
});
