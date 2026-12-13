// Motion gestures built on MediaPipe hand landmarks (21 points per hand, normalised image coords).
// Each detector watches a short history and emits one event name; main.js maps events to the scene.
//
//   flat hands, both palms spread horizontally   -> 'ground'
//   fingertips meet in a peak, hands rising      -> 'grow' (one per step of height)
//   index finger drawing a circle                -> 'circle'
//   one open palm sweeping across                -> 'wipe'
//   finger snap (thumb + middle press, release)  -> 'snap'
//   two-hand heart                               -> 'heart'
//   two overlapping hands packing a snowball     -> 'squeeze' (one per squeeze)
//
// All thresholds are relative to hand size (wrist to middle knuckle), so distance to the camera matters less.
// `engine.debug` holds the live numbers; ?debug shows them on screen for tuning.

const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const size = (h) => d(h[0], h[9]) || 0.1;
const centre = (h) => {
  const ids = [0, 5, 9, 13, 17];
  return {
    x: ids.reduce((s, i) => s + h[i].x, 0) / 5,
    y: ids.reduce((s, i) => s + h[i].y, 0) / 5,
  };
};
const extended = (h, tip, pip) => d(h[tip], h[0]) > d(h[pip], h[0]) * 1.12;
const fingersOut = (h) =>
  [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ].filter(([t, p]) => extended(h, t, p)).length;
const flatness = (h) => {
  let x0 = 1,
    x1 = 0,
    y0 = 1,
    y1 = 0;
  h.forEach((p) => {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  });
  return (y1 - y0) / Math.max(x1 - x0, 1e-3); // < 1 means wider than tall
};

export class GestureEngine {
  constructor(emit) {
    this.emit = emit;
    /** @type {Record<string, number>} */
    this.debug = {};
    this.reset();
  }

  reset() {
    this.flatFrames = 0;
    this.flatLatched = false;
    this.peak = {
      frames: 0,
      lastY: 0,
      rise: 0,
      since: 0,
      lastGrow: 0,
      lastSeen: -Infinity,
    };
    this.trail = [];
    this.lastCircle = -Infinity;
    this.wipeTrail = [];
    this.lastWipe = -Infinity;
    this.snap = [{ armed: null }, { armed: null }];
    this.lastSnap = -Infinity;
    this.heartFrames = 0;
    this.heartAt = -1;
    this.heartSeen = -1;
    this.heartLatched = false;
    this.squeeze = { state: "idle", max: 0, min: 9, lastEvent: -Infinity };
  }

  // `raw` includes hands partly outside the frame; only the wipe (a fast sweep across the camera) uses it.
  update(hands, now, raw = hands) {
    // Sort left to right so slot 0/1 stay the same hand between frames (MediaPipe's order can swap).
    const sorted = [...hands].sort(
      (a, b) => centre(a.landmarks).x - centre(b.landmarks).x,
    );
    const lms = sorted.map((h) => h.landmarks);
    const names = sorted.map((h) => (h.score > 0.45 ? h.gesture : "None"));
    const dbg = { n: lms.length };
    this.status = "";
    const two = lms.length === 2;
    const heart = this.detectHeart(lms, dbg, now);
    this.detectGround(lms, two, dbg);
    const peak = heart ? false : this.detectPeak(lms, two, now, dbg);
    this.detectCircle(lms, names, now, dbg);
    this.detectWipe(
      raw.map((h) => h.landmarks),
      raw.map((h) => (h.score > 0.45 ? h.gesture : "None")),
      now,
      dbg,
    );
    if (!heart) this.detectSnap(lms, now, dbg);
    else for (const state of this.snap) state.armed = null;
    // Skipped while a heart is held, so making the heart cannot also squeeze out a snowball.
    if (!heart) this.detectSqueeze(lms, two, now, dbg);
    else this.squeeze.state = "idle";
    this.debug = dbg;
    // A short live readout of what is building up, so you can see which step a gesture is stuck on.
    if (peak) this.status = "🔺 peak ✓ raise your hands";
    else if (this.trail.length > 6)
      this.status = `☝️ circle ${Math.round(Math.min(1, (dbg.swept || 0) / 0.8) * 100)}%`;
    else if (this.squeeze.state === "pressed") this.status = "🤲 squeezing…";
    else if (two && dbg.upL + dbg.upR === 1)
      this.status = "peak: point both hands up";
    else if (two && dbg.upL && dbg.upR)
      this.status = "peak: lean fingertips together";
  }

  // Both hands spread flat (wider than tall), side by side at about the same height.
  detectGround(lms, two, dbg) {
    let flat = false;
    if (two) {
      const [a, b] = lms;
      const fa = flatness(a);
      const fb = flatness(b);
      dbg.flat = Math.max(fa, fb);
      flat =
        fa < 0.8 &&
        fb < 0.8 &&
        fingersOut(a) >= 3 &&
        fingersOut(b) >= 3 &&
        Math.abs(centre(a).y - centre(b).y) < 0.15;
    }
    this.flatFrames = flat
      ? this.flatFrames + 1
      : Math.max(0, this.flatFrames - 1);
    if (this.flatFrames >= 5 && !this.flatLatched) {
      this.flatLatched = true;
      this.emit("ground");
    }
    if (this.flatFrames === 0) this.flatLatched = false;
  }

  // Roof / peak: both hands point upwards and lean in, fingertips much closer together than the wrists
  // (they need not touch). Rising hands grow the tree. Brief tracking drops do not break it.
  detectPeak(lms, two, now, dbg) {
    const p = this.peak;
    let isPeak = false;
    let apexY = 0;
    if (two) {
      const [a, b] = lms;
      const s = (size(a) + size(b)) / 2;
      const tipPairs = [8, 12].map((k) => ({ k, dist: d(a[k], b[k]) }));
      const best =
        tipPairs[0].dist < tipPairs[1].dist ? tipPairs[0] : tipPairs[1];
      apexY = (a[best.k].y + b[best.k].y) / 2;
      const wrists = d(a[0], b[0]);
      // Fairly straight fingers pointing upwards (within ~70° of vertical); cupped, curled hands are not a peak.
      const up = (h) => {
        const v = { x: h[12].x - h[0].x, y: h[12].y - h[0].y };
        return (
          fingersOut(h) >= 2 && v.y < 0 && -v.y > 0.34 * Math.hypot(v.x, v.y)
        );
      };
      const above = ((a[0].y + b[0].y) / 2 - apexY) / s;
      const converge = best.dist < 0.9 * wrists || best.dist / s < 1.0;
      dbg.peak = best.dist / Math.max(wrists, 1e-3);
      dbg.above = above;
      dbg.upL = up(a) ? 1 : 0;
      dbg.upR = up(b) ? 1 : 0;
      isPeak = up(a) && up(b) && converge && above > 0.3;
    }
    if (isPeak) p.lastSeen = now;
    const active = isPeak || now - p.lastSeen < 0.3;
    if (!active) {
      p.frames = 0;
      return false;
    }
    if (!isPeak) return true; // hold state through a short drop-out
    p.frames++;
    if (p.frames === 3) {
      p.lastY = apexY;
      p.rise = 0;
      p.since = now;
      p.lastGrow = now;
    }
    if (p.frames < 3) return true;
    const dy = p.lastY - apexY; // image y grows downwards, so rising hands give positive dy
    if (dy > 0.003) p.rise += dy;
    p.lastY = apexY;
    dbg.rise = p.rise;
    // One tier per small step upwards; holding the peak still also grows slowly, for tight framing.
    if (p.rise >= 0.045 || now - p.lastGrow > 0.8) {
      p.rise = Math.max(0, p.rise - 0.045);
      p.lastGrow = now;
      this.emit("grow");
    }
    return true;
  }

  // Fit several windows. A short pause before drawing must not bias the centre.
  // Normalize the two axes separately to allow foreshortened ellipses.
  detectCircle(lms, names, now, dbg) {
    const i = lms.findIndex(
      (h, k) =>
        names[k] === "Pointing_Up" ||
        (names[k] !== "Closed_Fist" &&
          (extended(h, 8, 6) || d(h[8], h[5]) > 0.68 * size(h)) &&
          fingersOut(h) <= 3),
    );
    const last = this.trail.at(-1);
    if (last && now - last.t > 0.45) this.trail = [];
    if (i < 0 || lms.length !== 1 || now - this.lastCircle < 0.56) return;
    const p = lms[i][8];
    this.trail = this.trail.filter((q) => now - q.t < 3.35);
    if (this.trail.length && d(last, p) < 0.006) return;
    this.trail.push({ x: p.x, y: p.y, t: now });
    for (let k = 0; k <= this.trail.length - 7; k += 3) {
      const path = this.trail.slice(k);
      if (now - path[0].t < 0.25) continue;
      const xs = path.map((q) => q.x),
        ys = path.map((q) => q.y);
      const left = Math.min(...xs),
        top = Math.min(...ys);
      const rx = (Math.max(...xs) - left) * 0.5,
        ry = (Math.max(...ys) - top) * 0.5;
      if (
        Math.min(rx, ry) < 0.018 ||
        Math.min(rx, ry) < 0.24 * Math.max(rx, ry)
      )
        continue;
      let sum = 0,
        travel = 0,
        previous,
        good = 0;
      for (const q of path) {
        const x = (q.x - left) / rx - 1,
          y = (q.y - top) / ry - 1;
        const r = Math.hypot(x, y);
        if (r < 0.28) continue;
        if (r > 0.54) good++;
        const angle = Math.atan2(y, x);
        if (previous !== undefined) {
          const delta = Math.atan2(
            Math.sin(angle - previous),
            Math.cos(angle - previous),
          );
          if (Math.abs(delta) > 2.2) {
            travel = Infinity;
            break;
          }
          sum += delta;
          travel += Math.abs(delta);
        }
        previous = angle;
      }
      const turn = Math.abs(sum) / (2 * Math.PI);
      if (Math.abs(sum) < travel * 0.66 || good < path.length * 0.65) continue;
      dbg.swept = Math.max(dbg.swept || 0, turn);
      const gap = Math.hypot((p.x - path[0].x) / rx, (p.y - path[0].y) / ry);
      if (turn >= 0.68 && gap < 1.63) {
        this.lastCircle = now;
        this.trail = [];
        this.emit("circle");
        return;
      }
    }
  }

  // Wipe: one open palm swept across in front of the camera. Fast sweeps blur and lose tracking for a
  // few frames and may start or end at the frame edge, so gaps are bridged and partly visible hands count.
  detectWipe(lms, names, now, dbg) {
    const ok =
      lms.length === 1 && (fingersOut(lms[0]) >= 3 || names[0] === "Open_Palm");
    if (ok) {
      this.wipeTrail.push({ x: centre(lms[0]).x, t: now });
    } else if (
      this.wipeTrail.length &&
      now - this.wipeTrail[this.wipeTrail.length - 1].t > 0.35
    ) {
      this.wipeTrail = [];
    }
    this.wipeTrail = this.wipeTrail.filter((q) => now - q.t < 0.43);
    // Longest run in one direction (small back-steps from jitter are tolerated).
    let best = 0;
    let start = null;
    let dir = 0;
    for (let k = 1; k < this.wipeTrail.length; k++) {
      const dx = this.wipeTrail[k].x - this.wipeTrail[k - 1].x;
      if (Math.abs(dx) < 0.004) continue;
      const sgn = Math.sign(dx);
      if (sgn !== dir) {
        if (dir && Math.abs(dx) < 0.03) continue; // jitter, not a turn
        dir = sgn;
        start = this.wipeTrail[k - 1].x;
      }
      best = Math.max(best, Math.abs(this.wipeTrail[k].x - start));
    }
    dbg.wipe = best;
    if (best > 0.275 && now - this.lastWipe > 0.68) {
      this.lastWipe = now;
      this.wipeTrail = [];
      this.emit("wipe");
    }
  }

  // Snap: thumb and middle fingertip pressed together, then flicked apart within a moment.
  detectSnap(lms, now, dbg) {
    lms.slice(0, 2).forEach((h, k) => {
      const s = size(h);
      const tm = d(h[4], h[12]) / s;
      const ti = d(h[4], h[8]) / s;
      const st = this.snap[k];
      if (k === 0) dbg.snap = tm;
      // Snap set-up: thumb on the middle finger, ring and pinky curled in (an open hand never looks like this).
      const middleOut = d(h[12], centre(h)) / s > 0.9; // middle finger reaches out to the thumb, not curled into a fist
      const ready =
        tm < 0.35 &&
        tm < ti &&
        middleOut &&
        !extended(h, 16, 14) &&
        !extended(h, 20, 18);
      if (ready) st.armed = now;
      else if (
        st.armed !== null &&
        tm > 0.55 &&
        now - st.armed < 0.35 &&
        now - this.lastSnap > 0.4
      ) {
        st.armed = null;
        this.lastSnap = now;
        this.emit("snap");
      }
      if (st.armed !== null && now - st.armed > 0.35) st.armed = null;
    });
  }

  // Use converging fingers and a vertical opening. A small gap, crossed
  // fingertips or a middle finger completing the arch are all acceptable.
  detectHeart(lms, dbg, now) {
    let heart = false;
    if (lms.length === 2) {
      const [a, b] = lms;
      const scale = (size(a) + size(b)) * 0.5;
      const base = d(centre(a), centre(b)) / scale;
      const thumbs = d(a[4], b[4]) / scale;
      const fingers = Math.min(
        ...[8, 12].flatMap((i) =>
          [8, 12].map((j) => {
            // Both hands must agree on which side of the opening the thumbs occupy.
            const left = (a[4].y - a[i].y) / scale;
            const right = (b[4].y - b[j].y) / scale;
            if (left * right <= 0 || Math.abs(left + right) < 0.4)
              return Infinity;
            if (d(a[4], a[i]) + d(b[4], b[j]) < 0.76 * scale) return Infinity;
            return d(a[i], b[j]) / scale;
          }),
        ),
      );
      const inward =
        a[4].x > centre(a).x - 0.1 * scale &&
        b[4].x < centre(b).x + 0.1 * scale;
      dbg.heart = Math.max(fingers, thumbs);
      heart =
        base > 0.85 &&
        inward &&
        fingers < 1.28 &&
        thumbs < 1.42 &&
        fingers < base * 0.8 &&
        thumbs < base * 0.91;
    }
    if (now - this.heartSeen > 0.25) {
      this.heartFrames = 0;
      this.heartLatched = false;
    }
    if (heart) {
      if (!this.heartFrames) this.heartAt = now;
      this.heartSeen = now;
    }
    this.heartFrames = heart
      ? Math.min(5, this.heartFrames + 1)
      : Math.max(0, this.heartFrames - 1);
    if (
      this.heartFrames >= 2 &&
      now - this.heartAt >= 0.115 &&
      !this.heartLatched
    ) {
      this.heartLatched = true;
      this.emit("heart");
    }
    if (!this.heartFrames) this.heartLatched = false;
    return heart;
  }

  // Squeeze, like packing a snowball between two overlapping hands. Overlapping hands often merge into
  // one detection, so once two hands have come close, a lone hand still counts for a moment. A squeeze is
  // the fingers drawing in clearly (no full fist needed) and opening again; counted on the release.
  detectSqueeze(lms, two, now, dbg) {
    const q = this.squeeze;
    const curl = (h) => {
      const c = centre(h);
      const s = size(h);
      return [8, 12, 16, 20].reduce((sum, i) => sum + d(h[i], c) / s, 0) / 4;
    };
    let value = null;
    if (two) {
      const [a, b] = lms;
      const overlap = d(centre(a), centre(b)) / ((size(a) + size(b)) / 2);
      dbg.overlap = overlap;
      if (overlap < 2.0) {
        q.lastNear = now;
        value = (curl(a) + curl(b)) / 2;
      }
    } else if (lms.length === 1 && now - (q.lastNear ?? -9) < 0.6) {
      q.lastNear = now; // still merged
      value = curl(lms[0]);
    }
    if (value === null) {
      q.state = "idle";
      return;
    }
    dbg.curl = value;
    if (q.state === "idle") {
      q.state = "open";
      q.peak = value;
      q.low = 0;
    }
    if (q.state === "open") {
      q.peak = Math.max(q.peak * 0.98, value); // slowly forget old openness
      q.low = value < q.peak * 0.85 ? q.low + 1 : 0;
      if (q.low >= 3) {
        q.state = "pressed";
        q.trough = value;
      }
    } else if (q.state === "pressed") {
      q.trough = Math.min(q.trough, value);
      if (value > q.trough * 1.1 && value > q.trough + 0.07) {
        q.state = "open";
        q.peak = value;
        if (now - q.lastEvent > 0.5) {
          q.lastEvent = now;
          this.emit("squeeze");
        }
      }
    }
  }
}
