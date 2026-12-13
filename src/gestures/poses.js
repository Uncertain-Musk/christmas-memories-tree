// Taught hand poses: record what a gesture looks like on your own hands, then recognise it by
// nearest-template matching. Templates come from poses.json (baked in) plus anything recorded in
// teach mode on this browser (localStorage).
import DEFAULT_POSES from "./poses.json";

const STORE = "starlit-poses-v1";
const MAX_SAMPLES = 24;

const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const size = (h) => d(h[0], h[9]) || 0.1;
const centreX = (h) => (h[0].x + h[5].x + h[9].x + h[13].x + h[17].x) / 5;

// Pose features: every landmark relative to its wrist, scaled by hand size (so position and distance to
// the camera do not matter). Two hands are sorted left to right and also record where the right hand is
// relative to the left one.
export function poseFeatures(hands) {
  const lms = hands
    .map((h) => h.landmarks)
    .sort((a, b) => centreX(a) - centreX(b));
  if (!lms.length || lms.length > 2) return null;
  const f = [];
  lms.forEach((h) => {
    const s = size(h);
    h.forEach((p) => f.push((p.x - h[0].x) / s, (p.y - h[0].y) / s));
  });
  if (lms.length === 2) {
    const s = (size(lms[0]) + size(lms[1])) / 2;
    f.push((lms[1][0].x - lms[0][0].x) / s, (lms[1][0].y - lms[0][0].y) / s);
  }
  return { hands: lms.length, f: f.map((v) => Math.round(v * 100) / 100) };
}

// Mean distance per landmark between two feature vectors of the same hand count.
function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 2)
    sum += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]);
  return sum / (a.length / 2);
}

export class PoseLibrary {
  constructor() {
    this.poses = {};
    const saved = (() => {
      try {
        return JSON.parse(localStorage.getItem(STORE) || "{}");
      } catch (e) {
        return {};
      }
    })();
    Object.entries({ ...DEFAULT_POSES, ...saved }).forEach(([name, pose]) => {
      this.poses[name] = pose;
    });
    Object.keys(this.poses).forEach((name) => this.calibrate(name));
  }

  count(name) {
    return this.poses[name]?.samples.length || 0;
  }

  add(name, samples) {
    const usable = samples.filter(Boolean);
    if (!usable.length) return 0;
    // Keep the hand count most samples agree on.
    const hands =
      usable.filter((s) => s.hands === 2).length > usable.length / 2 ? 2 : 1;
    const kept = usable.filter((s) => s.hands === hands).map((s) => s.f);
    const prev =
      this.poses[name]?.hands === hands ? this.poses[name].samples : [];
    let all = [...prev, ...kept];
    if (all.length > MAX_SAMPLES) {
      const step = all.length / MAX_SAMPLES;
      all = Array.from(
        { length: MAX_SAMPLES },
        (_, i) => all[Math.floor(i * step)],
      );
    }
    this.poses[name] = { hands, samples: all };
    this.calibrate(name);
    this.save();
    return kept.length;
  }

  clear(name) {
    delete this.poses[name];
    this.save();
  }

  // Match threshold from how consistent the recorded samples are: a few times the typical spread.
  calibrate(name) {
    const pose = this.poses[name];
    const s = pose.samples;
    const nn = s.map((a, i) =>
      Math.min(...s.map((b, j) => (i === j ? Infinity : distance(a, b)))),
    );
    const finite = nn.filter(Number.isFinite).sort((x, y) => x - y);
    const median = finite.length ? finite[Math.floor(finite.length / 2)] : 0.1;
    // Floor of 0.22: samples recorded while holding still are tighter than live frames on another day.
    pose.threshold = Math.min(0.6, Math.max(0.22, median * 4));
  }

  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.poses));
    } catch (e) {
      /* private mode: keep in memory */
    }
  }

  // Best matching taught pose for this frame, or null. Needs a clear winner over the runner-up.
  // `allowed` (optional Set) limits which poses may win, e.g. only the ones that make sense at this build stage.
  match(hands, allowed) {
    const feat = poseFeatures(hands);
    if (!feat) return null;
    const scored = Object.entries(this.poses)
      .filter(
        ([name, p]) =>
          p.hands === feat.hands &&
          p.samples.length &&
          (!allowed || allowed.has(name)),
      )
      .map(([name, p]) => ({
        name,
        dist: Math.min(...p.samples.map((s) => distance(s, feat.f))),
        threshold: p.threshold,
      }))
      .sort((a, b) => a.dist / a.threshold - b.dist / b.threshold);
    const best = scored[0];
    if (!best) return null;
    const second = scored[1];
    const clear =
      !second ||
      second.dist / second.threshold > (best.dist / best.threshold) * 1.25;
    return { ...best, ok: best.dist < best.threshold && clear };
  }

  export() {
    return JSON.stringify(this.poses);
  }
}
