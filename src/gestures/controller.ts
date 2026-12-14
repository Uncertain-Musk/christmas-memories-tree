import { Experience, clamp } from "../interaction/state";
import { startHands, classifyPose } from "./hands.js";
import { GestureEngine } from "./gestures.js";
import { PoseLibrary, poseFeatures } from "./poses.js";

import {
  FingerTap,
  HandTrack,
  PoseHold,
  PalmLift,
  wakePalm,
  WAKE_HOLD,
  PalmMotion,
  pointing as isPointer,
  type Point,
} from "./motion";
type Hand = {
  landmarks: Point[];
  world?: Point[];
  gesture: string;
  score: number;
};
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const el = (id: string) => document.getElementById(id)!;
export function gestures(
  s: Experience,
  pick: (x: number, y: number, snap: boolean) => number,
  notify: (msg: string) => void,
  frontmost: () => number,
  collect: (id: number) => void,
) {
  const cursor = new HandTrack(),
    hand = new HandTrack(),
    pose = new PoseHold();
  const lift = new PalmLift();
  const tap = new FingerTap(),
    palm = new PalmMotion();
  let tracked = -1,
    flipAt = -10,
    modeKey = "";
  let poses = new PoseLibrary();
  let recording = 0,
    samples: ReturnType<typeof poseFeatures>[] = [];
  const training = el("training") as HTMLDialogElement;
  const pointer = el("pointer");
  let last = -10,
    time = 0,
    lastCount = 0,
    span = 0,
    drift = 0,
    pinched = false;
  let lock = -1,
    since = 0,
    latch = -1,
    expiry = 0,
    lastMoved = -1,
    lastAction = -1;
  let camera: AbortController | undefined;
  function dispatch(name: string) {
    if (s.mode === "build") {
      s.advance(time, name);
      return;
    }
    if (
      s.mode === "show" ||
      (name !== "heart" &&
        time - lastAction <
          (name === "wipe" ? 0.49 : name === "fist" ? 0.2 : 0.29))
    )
      return;
    if (s.inspecting) {
      if (name === "snap") s.back = !s.back;
      else if (name === "wipe") s.next(drift < 0 ? 1 : -1);
      else if (name === "fist") s.close();
      else return;
    } else {
      if (name === "snap") {
        if (!s.celebrate(time)) return;
      } else if (name === "heart" && s.layout !== "heart")
        s.showLayout("heart");
      else if (name === "fist") s.showLayout("tree");
      else if (name === "open" && s.layout === "tree") s.showLayout("gallery");
      else return;
    }
    lastAction = time;
  }
  const engine = new GestureEngine(dispatch);
  function reset() {
    engine.reset();
    lift.reset();
    palm.reset();
    tap.reset();
    s.releaseHand();
    tracked = -1;
    drift = 0;
    pointer.hidden = true;
    pose.reset();
    cursor.reset();
    hand.reset();
    lastCount = 0;
    lock = latch = -1;
    span = 0;
    pinched = false;
    s.hovered = -1;
    last = -10;
  }
  function feed(hands: Hand[], now = performance.now() / 1000) {
    time = now;
    if (!el("debug").hidden)
      el("debug").textContent =
        classifyPose(hands) +
        " · " +
        JSON.stringify(engine.debug, (_, v) =>
          typeof v === "number" ? +v.toFixed(2) : v,
        );
    if (training.open) {
      if (recording) {
        const elapsed = time - recording;
        const single = (el("pose") as HTMLSelectElement).value === "wake";
        if (elapsed >= 2 && elapsed < 4 && hands.length === (single ? 1 : 2))
          samples.push(poseFeatures(hands));
        el("calibration").textContent =
          elapsed < 2
            ? "准备 " + Math.ceil(2 - elapsed)
            : single
              ? "保持单手张开…"
              : "保持双手姿势…";
        if (elapsed >= 4) {
          const total =
            samples.length >= 5
              ? poses.add((el("pose") as HTMLSelectElement).value, samples)
              : 0;
          el("calibration").textContent = total
            ? "已录入 " + total + " 帧"
            : "没有看清手势，请重试";
          recording = 0;
        }
      }
      return;
    }
    if (s.dragging || document.querySelector("dialog[open]")) {
      reset();
      return;
    }
    if (time - last > 0.32 && last > 0) reset();
    const key = s.mode + "/" + s.layout + "/" + s.page + "/" + s.stage;
    if (key !== modeKey) {
      if (s.stage === 0) lift.reset();
      tap.reset();
      palm.reset();
      lock = latch = -1;
      pose.reset();
      cursor.reset();
      hand.reset();
      expiry = 0;
      modeKey = key;
      engine.reset();
    }
    if (s.selected !== tracked) {
      tracked = s.selected;
      pose.reset();
      cursor.reset();
      hand.reset();
      palm.reset();
      tap.reset();
      latch = lock = -1;
      span = 0;
      expiry = 0;
      engine.reset();
    }
    if (lastCount !== hands.length) {
      lift.reset();
      pose.reset();
      hand.reset();
      cursor.reset();
      tap.reset();
      span = 0;
      drift = 0;
      if (hands.length === 2) palm.reset();
      lastCount = hands.length;
    }
    if (!hands.length) {
      if (time - last > 0.12) {
        latch = lock = s.hovered = -1;
        expiry = 0;
        pose.reset();
      }
      el("handState").textContent =
        s.mode === "build" && s.stage === 3 ? "等待双手比心" : "等待手掌入镜";
      pointer.hidden = true;
      return;
    }
    const h = hands[0],
      p = h.landmarks,
      center = p[9],
      nx = 1 - center.x;
    const dt = clamp(time - last, 0.01, 0.2);
    const { dx, dy } = hand.update({ x: nx, y: center.y }, time);
    if (Math.hypot(dx, dy) / dt > 0.34) lastMoved = time;
    drift = drift * Math.exp(-dt * 7) + dx;
    last = time;
    el("handState").textContent =
      hands.length === 2 ? "双手已识别" : "单手已识别";
    const two = hands.length === 2;
    if (s.mode === "build" && (s.stage === 1 || (s.stage === 0 && !two))) {
      const opened = two
        ? hands.every((h) => h.gesture !== "Closed_Fist")
        : wakePalm(p, h.gesture, h.score) ||
          poses.match(hands, new Set(["wake"]))?.ok;
      if (!opened) {
        pose.reset();
        lift.reset();
        return;
      }
      // A two-hand peak uses the same height control, independent of hand ordering.
      const sample = two
        ? p.map((q, i) => ({
            x: (q.x + hands[1].landmarks[i].x) / 2,
            y: (q.y + hands[1].landmarks[i].y) / 2,
          }))
        : p;
      const fraction = lift.update(sample, time, s.lift);
      if (s.stage === 0) {
        if (pose.update("wake", time, WAKE_HOLD)) {
          dispatch("wake");
          s.lift = fraction;
        }
      } else {
        el("handState").textContent =
          "向上托起 " + Math.round(fraction * 100) + "%";
        s.lift = fraction;
        if (fraction >= 1) dispatch("grow");
      }
      return;
    }
    const before = s.selected,
      stage = s.stage,
      lastWish = s.wishAt;
    engine.update(hands, time, hands);
    if (s.stage !== stage || s.selected !== before || lastWish !== s.wishAt) {
      tap.reset();
      latch = lock = -1;
      return;
    }
    const learned = two ? poses.match(hands, new Set(["grow", "gifts"])) : null;
    const open = h.gesture === "Open_Palm" && h.score > 0.46;
    const fist = h.gesture === "Closed_Fist" && h.score > 0.55;
    const gesture = two
      ? learned?.ok
        ? learned.name === "gifts"
          ? "heart"
          : learned.name
        : ""
      : fist
        ? "fist"
        : open
          ? "open"
          : "";
    if (s.mode === "build" && s.stage === 2)
      el("handState").textContent = "拇指和中指贴合，再弹开";
    if (gesture === "open" && time - lastMoved < 0.08) pose.reset();
    else if (
      pose.update(
        gesture,
        time,
        gesture === "heart" ? 0.12 : gesture === "fist" ? 0.16 : 0.19,
      )
    )
      dispatch(gesture);
    if (s.selected !== before) return;
    pointer.hidden = true;
    if (
      s.mode === "build" &&
      s.layout === "gallery" &&
      !two &&
      open &&
      Math.abs(dx) < 0.18 &&
      Math.abs(dx) > 0.002
    ) {
      s.idleUntil = time + 0.48;
      s.rotate(dx * 3.35);
    }
    if (s.mode !== "free") return;
    if (s.inspecting) {
      if (two) {
        const d = distance(center, hands[1].landmarks[9]);
        if (span > 0.08 && d > 0.08 && Math.abs(d - span) < 0.15)
          s.zoom = clamp(s.zoom * Math.pow(d / span, 0.84), 0.65, 1.8);
        span = d;
      } else {
        span = 0;
        if (!fist) {
          const motion = palm.update(p, time, h.world);
          if (motion.flip && time - flipAt > 0.28) {
            s.back = !s.back;
            flipAt = time;
            lastAction = time;
          }
          s.followX = clamp(motion.dx * 2.15, -0.84, 0.84);
          s.followY = clamp(-motion.dy * 2.4, -0.86, 0.86);
          s.roll = motion.roll * 0.6;
          s.aim(
            motion.dx * 1.85 + motion.yaw * 0.9,
            motion.dy * 1.05 + motion.pitch * 0.47,
          );
          el("handState").textContent = s.back
            ? "翻回掌心 · 握拳收回"
            : "左倾 A · 右倾 B · 翻手看背面";
        }
      }
      return;
    }
    const ratio = distance(p[4], p[8]) / Math.max(distance(p[0], p[9]), 0.025);
    const pointing = isPointer(p, h.score > 0.34 ? h.gesture : "None");
    const tapped = !two && !open && !fist && tap.update(p, time, pointing);
    if (tapped) {
      const index =
        s.layout === "gallery"
          ? frontmost()
          : time < expiry
            ? latch
            : time - since >= 0.06
              ? lock
              : -1;
      if (index >= 0) {
        if (index >= s.count) collect(index);
        else s.open(index);
        lastAction = time;
        latch = lock = -1;
        return;
      }
    }
    if (two || open || fist) tap.reset();
    if (
      !two &&
      !open &&
      ratio < 0.36 &&
      !pinched &&
      latch >= 0 &&
      time < expiry &&
      !fist
    ) {
      if (latch >= s.count) collect(latch);
      else s.open(latch);
      pinched = true;
      latch = -1;
      lastAction = time;
      return;
    }
    if (ratio < 0.36) pinched = true;
    if (ratio > 0.51) pinched = false;

    if (!two && pointing) {
      const tip = cursor.update(p[8], time);
      const u = clamp(0.5 + (0.5 - tip.x) * 1.28),
        v = clamp(0.5 + (tip.y - 0.5) * 1.24);
      pointer.hidden = false;
      pointer.style.left = u * 100 + "%";
      pointer.style.top = v * 100 + "%";
      const hit = pick(u, v, true);
      if (hit !== lock) {
        lock = hit;
        since = time;
        if (hit >= 0 && hit !== latch) expiry = 0;
      }
      if (lock >= 0 && time - since >= 0.055) {
        latch = lock;
        expiry = time + 0.32;
      }
      pointer.classList.toggle("locked", time < expiry);
      el("handState").textContent =
        s.layout === "gallery"
          ? "下点打开最前一张"
          : time < expiry
            ? latch >= s.count
              ? "捏合摘星"
              : "已瞄准 · 下点或捏合"
            : "食指指向照片";
      s.idleUntil = time + 0.55;
    } else {
      lock = -1;
      cursor.reset();
      if (!two && open) {
        s.idleUntil = time + 0.48;
        s.velocity = 0;
        if (Math.abs(dx) < 0.18 && Math.abs(dx) > 0.002)
          s.rotate(dx * (s.layout === "gallery" ? 3.35 : 4.15));
      }
    }
    s.hovered = time < expiry ? latch : lock;
    pointer.style.background = time < expiry ? "#ffd69388" : "transparent";
  }
  function stop() {
    camera?.abort();
    camera = undefined;
    reset();
    el("handPanel").hidden = true;
    el("camera").setAttribute("aria-pressed", "false");
    el("camera").querySelector("span")!.textContent = "摄像头";
    training.close();
  }
  async function toggle() {
    if (camera) {
      stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      notify("请在 HTTPS 或本机服务中开启摄像头");
      return;
    }
    camera = new AbortController();
    const current = camera;
    el("handPanel").hidden = false;
    el("camera").setAttribute("aria-pressed", "true");
    el("camera").querySelector("span")!.textContent = "关闭相机";
    el("handState").textContent = "请允许使用摄像头…";
    const failure = () => {
      if (camera === current) {
        stop();
        notify("手势识别不可用，仍可拖动和点击");
      }
    };
    try {
      await startHands(
        el("video"),
        el("skeleton"),
        feed,
        failure,
        current.signal,
      );
    } catch (e) {
      if (camera !== current) return;
      stop();
      notify(
        e instanceof DOMException && e.name === "NotReadableError"
          ? "摄像头被占用或无法读取，关闭其他摄像应用后重试"
          : e instanceof DOMException && e.name === "NotAllowedError"
            ? "请在地址栏的权限设置中允许摄像头，再点右上角重试"
            : "无法启动摄像头或识别模型，请用鼠标或触屏继续",
      );
    }
  }
  el("camera").onclick = toggle;
  el("diagnose").onclick = () => {
    el("debug").hidden = !el("debug").hidden;
    notify("手势调试已" + (el("debug").hidden ? "关闭" : "开启"));
  };
  el("teach").onclick = () => training.showModal();
  el("record").onclick = () => {
    recording = performance.now() / 1000;
    samples = [];
    el("calibration").textContent = "准备 2";
  };
  el("restore").onclick = () => {
    try {
      localStorage.removeItem("starlit-poses-v1");
    } catch {}
    poses = new PoseLibrary();
    recording = 0;
    el("calibration").textContent = "已恢复预设";
  };
  training.onclose = () => {
    recording = 0;
    reset();
  };
  addEventListener("pagehide", stop);
  return {
    feed,
    stop,
    reset,

    request: () => {
      if (!camera) void toggle();
    },
  };
}
