import { Experience, smooth } from "../interaction/state.ts";

const heartStart = 16;
export const showDuration = (s: Experience) =>
  heartStart + Math.max(12, s.finaleSeconds) + 2;

export function direct(s: Experience, now: number) {
  const t = now - s.started;
  const end = showDuration(s);
  if (t >= end) {
    s.setMode("free", now);
    return;
  }
  const ease = (at: number, d: number) => smooth((t - at) / d);
  s.rotation = 1.2 * ease(0, 4) + 3.2 * ease(4, 5) + 0.8 * ease(end - 2, 2);
  s.treeZoom = 1.13 - 0.21 * ease(0, 4) + 0.08 * ease(4, 2);
  s.layout =
    t < 6
      ? "tree"
      : t < heartStart
        ? "gallery"
        : t < end - 2
          ? "heart"
          : "tree";
  s.orbit = 3.6 * ease(6, 3.25);
  if (t >= 9.25 && t < 15.45) {
    const pick =
      s.showCard >= 0 ? s.showCard : s.first + Math.min(s.visible - 1, 1);
    if (s.selected !== pick) s.open(pick);
    s.aim(
      -0.13 + 0.34 * ease(10.55, 0.85) - 0.3 * ease(13.1, 1.55),
      0.085 * Math.sin(t * 2),
    );
    s.back = t >= 12.75 && t < 15.1;
  } else if (s.inspecting) s.close();
}
export function levels(s: Experience, now: number) {
  const t = now - s.started;
  if (s.mode === "show") {
    return {
      growth: 1.15 * smooth(t / 3.5),
      decor: 1.12 * smooth(t / 3.5),
      star: smooth((t - 3.5) / 0.65),
      snow: 1,
      wake: t,
      flash: (t - 3.85) * 0.92,
    };
  }
  if (s.mode === "build") {
    const age = now - s.lastStep;
    // A single rising front carries branches, lights and photographs.
    const remaining = (1 - s.lift) * 1.45;
    const growth =
      s.stage < 2
        ? s.lift
        : s.stage === 2 && remaining > 0
          ? s.lift + (1 - s.lift) * smooth(age / remaining)
          : 1;
    return {
      growth: 1.15 * growth,
      decor: 1.12 * growth,
      star: smooth((growth - 0.46) / 0.42),
      snow: 0.34 + 0.66 * growth,
      wake: s.stage === 0 ? 0 : s.stage === 1 ? age : 2,
      flash: s.stage === 2 ? (age - remaining) * 1.45 : -2,
    };
  }
  return { growth: 1.15, decor: 1.1, star: 1, snow: 1, wake: 2, flash: -2 };
}
