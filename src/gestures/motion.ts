// Mirrored screen coordinates. Distances are measured relative to the hand in view.
export type Point = { x: number; y: number; z?: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const limit = (v: number, max: number) => Math.max(-max, Math.min(max, v));

// Normalize in camera time, so a slow phone doesn't need more real time to
// confirm the same pose. Small movements are damped, decisive ones catch up.
export class HandTrack {
  private sample?: Point;
  private at = -1;
  reset() {
    this.sample = undefined;
    this.at = -1;
  }
  update(p: Point, now: number) {
    const dt = now - this.at,
      previous = this.sample;
    this.at = now;
    const distance = previous ? dist(p, previous) : 0;
    if (!previous || dt <= 0 || dt > 0.21 || distance > 0.245) {
      this.sample = { x: p.x, y: p.y };
      return { ...this.sample, dx: 0, dy: 0 };
    }
    const speed = distance / Math.max(0.025, dt);
    const response = 1 - Math.exp(-dt * (10 + Math.min(45, speed * 36)));
    const dx = distance < 0.003 ? 0 : (p.x - previous.x) * response;
    const dy = distance < 0.003 ? 0 : (p.y - previous.y) * response;
    this.sample = { x: previous.x + dx, y: previous.y + dy };
    return { ...this.sample, dx, dy };
  }
}

export class PoseHold {
  private pose = "";
  private start = 0;
  private seen = -1;
  private delivered = false;
  reset() {
    this.pose = "";
    this.seen = -1;
    this.delivered = false;
  }
  update(pose: string, time: number, wait: number) {
    if (time - this.seen > 0.19) this.reset();
    if (!pose) return false;
    this.seen = time;
    if (this.pose !== pose) {
      this.pose = pose;
      this.start = time;
      this.delivered = false;
    }
    if (this.delivered || time - this.start < wait) return false;
    this.delivered = true;
    return true;
  }
}

// Track one palm from the wake pose. Let a continuous opening/lifting
// movement carry through without waiting for a second static hold.
export class PalmLift {
  private anchor?: Point;
  private at = -1;
  private base = 0;
  private span = 1;
  private value = 0;
  reset() {
    this.anchor = undefined;
    this.at = -1;
  }
  update(p: Point[], time: number, progress = 0) {
    const c = p[9];
    if (
      !this.anchor ||
      time - this.at > 0.32 ||
      time < this.at ||
      Math.abs(c.x - this.anchor.x) > 0.3
    ) {
      this.anchor = { x: c.x, y: c.y };
      this.value = this.base = progress;
      // Freeze calibration until re-entry. Leave room for the fingertips above the palm.
      const reach = Math.min(0.31, Math.max(0.19, dist(p[0], c) * 1.68));
      this.span = Math.min(
        reach,
        Math.max(0.09, (c.y - 0.18) / Math.max(0.1, 1 - progress)),
      );
    }
    this.at = time;
    const delta = this.anchor.y - c.y;
    const target = this.base + delta / this.span;
    if (target < 0) this.anchor.y = c.y + this.base * this.span;
    if (Math.abs(target - this.value) > 0.018 || target >= 1 || target <= 0)
      this.value = Math.max(0, Math.min(1, target));
    return this.value;
  }
}

// At 12 Hz the second recognition frame arrives after ~83 ms.
export const WAKE_HOLD = 0.078;
export function wakePalm(p: Point[], name: string, score: number) {
  if (name === "Closed_Fist" && score > 0.44) return false;
  if (name === "Open_Palm" && score > 0.4) return true;
  // Fallback for an oblique palm or a low-confidence label.
  return (
    [8, 12, 16, 20].filter(
      (i) => dist(p[i], p[0]) > 1.23 * dist(p[i - 2], p[0]),
    ).length >= 3 && dist(p[8], p[20]) > 0.5 * dist(p[0], p[9])
  );
}

export function pointing(p: Point[], name: string) {
  if (name === "Pointing_Up") return true;
  if (name === "Open_Palm" || name === "Closed_Fist") return false;
  const curled = [12, 16, 20].filter(
    (i) => dist(p[i], p[0]) < 1.21 * dist(p[i - 2], p[0]),
  ).length;
  return (
    curled >= 2 &&
    (dist(p[8], p[0]) > 1.08 * dist(p[6], p[0]) ||
      dist(p[8], p[5]) > dist(p[9], p[0]) * 0.74)
  );
}

// A short downward stroke may finish with a curled finger. Keep the target from before the bend.
export class FingerTap {
  private history: {
    x: number;
    y: number;
    z: number;
    t: number;
    relative: number;
  }[] = [];
  private next = 0;
  reset() {
    this.history = [];
    this.next = 0;
  }
  update(p: Point[], time: number, extended: boolean) {
    this.history = this.history.filter((a) => time - a.t <= 0.255);
    if (time < this.next) return false;
    const tip = p[8],
      base = p[5],
      scale = Math.max(0.105, Math.min(0.215, dist(p[0], p[9])));
    const relative = tip.y - base.y;
    const z = (tip.z ?? 0) - (base.z ?? 0);
    const tapped = this.history.some((a) => {
      const age = time - a.t;
      if (age < 0.028) return false;
      const down = tip.y - a.y,
        horizontal = Math.abs(tip.x - a.x);
      const stroke =
        down > Math.max(0.027, 0.23 * scale) &&
        down > age * 0.31 &&
        (relative - a.relative > 0.075 * scale ||
          down > Math.max(0.065, 0.39 * scale)) &&
        horizontal < down * 0.74;
      const bend =
        relative - a.relative > 0.196 * scale &&
        down > Math.max(0.022, 0.17 * age) &&
        horizontal < 0.042;
      const press =
        a.z - z > 0.32 * scale && Math.abs(down) < 0.045 && horizontal < 0.042;
      return stroke || bend || press;
    });
    if (tapped) {
      this.history = [];
      this.next = time + 0.5;
      return true;
    }
    if (extended)
      this.history.push({ x: tip.x, y: tip.y, z, t: time, relative });
    return false;
  }
}

// A stable change of the palm normal is a turn. Ignore the uncertain edge-on frames.
export class PalmMotion {
  private side = 0;
  private frames = 0;
  private since = 0;
  private previous = 0;
  private origin?: Point;
  private neutralYaw?: number;
  reset() {
    this.neutralYaw = undefined;
    this.side = this.frames = this.previous = 0;
    this.origin = undefined;
  }
  update(p: Point[], now: number, world?: Point[]) {
    if (now - this.previous > 0.28) this.reset();
    this.previous = now;
    const q = world ?? p;
    const u = q[5],
      v = q[17],
      w = q[0];
    const ax = u.x - w.x,
      ay = u.y - w.y,
      az = (u.z ?? 0) - (w.z ?? 0);
    const bx = v.x - w.x,
      by = v.y - w.y,
      bz = (v.z ?? 0) - (w.z ?? 0);
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    const size = dist(w, q[9]);
    const facing =
      nz / Math.max(Math.hypot(nx, ny, nz), size * size * 0.72, 0.00001);
    const direction = Math.abs(facing) > 0.36 ? Math.sign(facing) : 0;
    let flip = false;
    if (direction && this.side && direction !== this.side) {
      if (this.frames++ === 0) this.since = now;
      if (this.frames >= 2 && now - this.since >= 0.054) {
        this.side = direction;
        this.frames = 0;
        flip = true;
      }
    } else {
      if (direction) this.side = direction;
      this.frames = 0;
    }
    const center = { x: 1 - p[9].x, y: p[9].y };
    this.origin ??= center;
    const dx = center.x - this.origin.x,
      dy = center.y - this.origin.y;
    const roll = Math.atan2(p[9].x - p[0].x, p[0].y - p[9].y);
    const depth = Math.max(Math.abs(nz), 0.00001);
    const angle = Math.atan2(nx * this.side, depth);
    if (
      direction &&
      direction === this.side &&
      (this.neutralYaw === undefined || flip)
    )
      this.neutralYaw = angle;
    return {
      flip,
      facing,
      dx,
      dy,
      roll: limit(roll, 0.58),
      yaw: limit(angle - (this.neutralYaw ?? angle), 1.3),
      pitch: limit(-Math.atan2(ny * this.side, depth), 0.9),
    };
  }
}
