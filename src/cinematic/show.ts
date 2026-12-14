import { Experience, smooth } from "../interaction/state.ts";
export function direct(s: Experience, now: number) {
  const t = now - s.started;
  if (t >= 30) {
    s.setMode("free", now);
    return;
  }
  const ease = (at: number, d: number) => smooth((t - at) / d);
  s.rotation = 1.2 * ease(0, 6) + 3.2 * ease(6, 7) + 0.8 * ease(23, 7);
  s.treeZoom =
    1.13 -
    0.21 * ease(2, 5) +
    0.2 * ease(7, 4) +
    0.28 * ease(12, 3) -
    0.4 * ease(15, 2);
  s.layout = t < 12 ? "tree" : t < 23 ? "gallery" : t < 27 ? "heart" : "tree";
  s.orbit = 3.6 * ease(12, 5);
  if (t < 2.15) {
    if (s.selected !== s.first) s.open(s.first);
    s.aim(0.43 - 0.93 * ease(0, 2.15), -0.16);
    s.zoom = 1.6 - 0.72 * ease(0, 2.15);
  } else if (t >= 17 && t < 22.65) {
    const pick = s.first + Math.min(s.visible - 1, 1);
    if (s.selected !== pick) s.open(pick);
    s.aim(
      -0.12 + 0.5 * ease(17.4, 1.7) - 0.38 * ease(19.2, 1),
      0.14 * Math.sin(t * 2),
    );
    s.back = t >= 20.25 && t < 22.05;
  } else if (s.inspecting) s.close();
}
export function levels(s: Experience, now: number) {
  const t = now - s.started;
  if (s.mode === "show") {
    return {
      growth: 1.15 * smooth((t - 2.6) / 3.5),
      decor: 1.1 * smooth((t - 4.4) / 2.35),
      star: smooth((t - 6.1) / 0.65),
      snow: 1,
      wake: t,
      flash: (t - 6.45) * 0.92,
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
