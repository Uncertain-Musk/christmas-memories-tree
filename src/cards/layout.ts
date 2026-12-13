// Orbital gallery, relative slots and parametric heart adapted from oxomkbk/tree-photos.js (MIT).
import * as T from "three";
function sampleHeartPoint(t: number, scaleX = 0.355, scaleY = 0.295, z = 0) {
  const s = Math.sin(t);
  const x = 16 * s * s * s * scaleX;
  const y =
    (13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)) *
    scaleY;
  return new T.Vector3(x, y + 0.35, z);
}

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
    1.6 +
      Math.sin(time * 1.45 + visIdx) * 0.09 +
      isCenter * 0.22 -
      (1 - Math.sin(arcAngle)) * 3.25,
    Math.sin(arcAngle) * arcRadius * 0.86,
  );

  return galleryPos;
}

// Equal arc-length slots avoid piling cards into the cusp of the heart.
export function heartPositions(n: number, portrait: boolean) {
  const line = new T.CatmullRomCurve3(
    Array.from({ length: 160 }, (_, i) =>
      sampleHeartPoint(
        (i * tau) / 160,
        portrait ? 0.375 : 0.64,
        portrait ? 0.4 : 0.5,
        5,
      ),
    ),
    true,
  );
  return Array.from({ length: n }, (_, i) => line.getPointAt((i + 0.5) / n));
}
export function heartLine(portrait: boolean) {
  return Array.from({ length: 241 }, (_, i) =>
    sampleHeartPoint(
      (i * tau) / 240,
      portrait ? 0.375 : 0.64,
      portrait ? 0.4 : 0.5,
      4.8,
    ),
  );
}
export function treeSlot(
  i: number,
  n: number,
  rotation: number,
  time: number,
  portrait: boolean,
) {
  const level = n === 1 ? 0.49 : 0.14 + 0.69 * (i / (n - 1));
  const turn = n === 1 ? Math.sin(rotation) * 1.14 : rotation + 0.32 + i * 2.4;
  const radius = (portrait ? 1.4 : 3.05) + (1 - level) * 6.8;
  const z = Math.cos(turn);
  const p = new T.Vector3(
    Math.sin(turn) * radius,
    level * 18 - 8.55 + 0.16 * Math.sin(time * 0.83 + i),
    radius * z,
  );
  return {
    p,
    light: 0.8 + 0.23 * z,
    angle: Math.sin(turn) * 0.29,
    roll: 0.09 * Math.sin(i * 17 + time * 0.4),
  };
}
