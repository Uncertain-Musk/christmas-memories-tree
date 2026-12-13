// Orbital gallery and relative slots adapted from oxomkbk/tree-photos.js (MIT).
import * as T from "three";
const tau = 2 * Math.PI;
export function gallery(
  visIdx: number,
  count: number,
  focusSlotSmooth: number,
  time: number,
  isHovered: boolean,
  portrait: boolean,
) {
  const galleryPos = new T.Vector3();
  const radius = portrait ? 6.65 : 13.2;
  const step = tau / count;
  let rel = (visIdx - focusSlotSmooth) % count;
  while (rel > count * 0.5) rel -= count;
  while (rel < -count * 0.5) rel += count;
  const absRel = Math.abs(rel);
  const isCenter = Math.max(0, 1 - absRel * 1.15);

  const arcAngle = Math.PI / 2 - rel * step;
  const arcRadius =
    radius +
    isCenter * 1.05 -
    Math.min(absRel, 2.5) * 0.25 +
    (isHovered ? 0.25 : 0);
  galleryPos.set(
    Math.cos(arcAngle) *
      arcRadius *
      (1 - 0.27 * Math.max(0, Math.sin(arcAngle))),
    1.62 +
      Math.sin(time * 1.05 + visIdx) * 0.16 -
      Math.sin(arcAngle) * (portrait ? 5.2 : 5.32),
    Math.sin(arcAngle) * arcRadius * 0.86,
  );

  return galleryPos;
}

// In world space one unit on x and y projects to the same length. Keep
// that ratio on every screen. Ease the two cusps on the wider photo track.
function heartPath(orbit: boolean) {
  const path = new T.Path();
  const notch = orbit ? 0.658 : 0.436;
  const handle = orbit ? 0.102 : 0.018;
  const toe = orbit ? 0.149 : 0.022;
  path.moveTo(0, notch);
  path.bezierCurveTo(handle, notch, 0.198, 0.88, 0.501, 0.88);
  path.bezierCurveTo(0.802, 0.88, 1, 0.66, 1, 0.364);
  path.bezierCurveTo(1, -0.149, toe, -0.88, 0, -0.88);
  path.bezierCurveTo(-toe, -0.88, -1, -0.149, -1, 0.364);
  path.bezierCurveTo(-1, 0.66, -0.802, 0.88, -0.501, 0.88);
  path.bezierCurveTo(-0.198, 0.88, -handle, notch, 0, notch);
  // CurvePath.getPoint uses cumulative segment lengths and getPointAt on each cubic.
  return Array.from({ length: 961 }, (_, i) => path.getPoint(i / 960));
}
const contour = heartPath(false),
  orbit = heartPath(true);
export function heartRadius(portrait: boolean) {
  return portrait ? 4.9 : 5.69;
}
export function heartLine(portrait: boolean) {
  return contour.map((p) => p.clone().multiplyScalar(heartRadius(portrait)));
}
export function heartPrintScale(n: number, portrait: boolean) {
  return (portrait ? 0.765 : 0.96) * Math.min(1, 8 / n);
}
export function heartSlot(target: T.Vector3, phase: number, portrait: boolean) {
  const u = (phase - Math.floor(phase)) * (orbit.length - 1);
  const i = Math.floor(u),
    a = orbit[i],
    b = orbit[i + 1],
    f = u - i;
  const r = heartRadius(portrait) * 1.284;
  return target.set(
    (a.x + (b.x - a.x) * f) * r,
    (a.y + (b.y - a.y) * f) * r,
    5,
  );
}

export function treeSlot(
  i: number,
  n: number,
  rotation: number,
  time: number,
  portrait: boolean,
) {
  const level = n === 1 ? 0.49 : 0.175 + 0.655 * (i / (n - 1));
  const turn = n === 1 ? Math.sin(rotation) * 1.14 : rotation + 0.19 + i * 2.4;
  const radius = (portrait ? 1.48 : 3.42) + (1 - level) * 6.8;
  const z = Math.cos(turn);
  const p = new T.Vector3(
    Math.sin(turn) * radius,
    level * 18 - 8.55 + 0.16 * Math.sin(time * 0.83 + i),
    radius * z,
  );
  return {
    p,
    light: 0.93 + 0.14 * z,
    angle: Math.sin(turn) * 0.29,
    roll: 0.09 * Math.sin(i * 17 + time * 0.4),
  };
}
