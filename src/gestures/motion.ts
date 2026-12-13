// Mirrored screen coordinates. Distances are measured relative to the hand in view.
export type Point = { x: number; y: number; z?: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const limit = (v: number, max: number) => Math.max(-max, Math.min(max, v));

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
    this.history = this.history.filter((a) => time - a.t <= 0.33);
    if (time < this.next) return false;
    const tip = p[8],
      base = p[5],
      scale = Math.max(0.055, dist(p[0], p[9]));
    const relative = tip.y - base.y;
    const z = (tip.z ?? 0) - (base.z ?? 0);
    const tapped = this.history.some((a) => {
      const age = time - a.t;
      if (age < 0.028) return false;
      const down = tip.y - a.y,
        horizontal = Math.abs(tip.x - a.x);
      const stroke =
        down > Math.max(0.027, 0.23 * scale) &&
        down > age * 0.19 &&
        horizontal < down * 0.85;
      const bend =
        relative - a.relative > 0.205 * scale &&
        down > 0.014 &&
        horizontal < 0.042;
      const press =
        a.z - z > 0.26 * scale && Math.abs(down) < 0.045 && horizontal < 0.042;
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
  reset() {
    this.side = this.frames = this.previous = 0;
    this.origin = undefined;
  }
  update(p: Point[], now: number, world?: Point[]) {
    if (now - this.previous > 0.48) this.reset();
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
    const direction = Math.abs(facing) > 0.31 ? Math.sign(facing) : 0;
    let flip = false;
    if (direction && this.side && direction !== this.side) {
      if (this.frames++ === 0) this.since = now;
      if (this.frames >= 2 && now - this.since >= 0.036) {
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
    return {
      flip,
      facing,
      dx,
      dy,
      roll: limit(roll, 0.58),
      yaw: limit(Math.atan2(nx * this.side, depth), 1.3),
      pitch: limit(-Math.atan2(ny * this.side, depth), 0.9),
    };
  }
}
