import {
  createIcons,
  Sparkles,
  Camera,
  Music2,
  ListMusic,
  CircleHelp,
  Maximize,
  Orbit,
  Heart,
  Compass,
  WandSparkles,
  Play,
  RotateCcw,
  Square,
  ChevronLeft,
  Layers2,
  FlipHorizontal2,
  ChevronRight,
  X,
} from "lucide";
import { createWorld } from "./scene/world";
import { gestures } from "./gestures/controller";
import { Experience, clamp, steps } from "./interaction/state";
import { installPlaylist } from "./cinematic/playlist";
import { direct } from "./cinematic/show";
import type { Collection } from "./cards/card";

const el = (id: string) => document.getElementById(id)!;
const now = () => performance.now() / 1000;
let tipTimer = 0,
  guideTimer = 0;
function notify(msg: string) {
  clearTimeout(tipTimer);
  el("tip").textContent = msg;
  tipTimer = window.setTimeout(() => (el("tip").textContent = ""), 4200);
}
function guide(msg: string, fade = true) {
  clearTimeout(guideTimer);
  el("guide").textContent = msg;
  el("guide").classList.remove("fade");
  if (fade)
    guideTimer = window.setTimeout(
      () => el("guide").classList.add("fade"),
      4700,
    );
}

async function run() {
  createIcons({
    icons: {
      Sparkles,
      Camera,
      Music2,
      ListMusic,
      CircleHelp,
      Maximize,
      Orbit,
      Heart,
      Compass,
      WandSparkles,
      Play,
      RotateCcw,
      Square,
      ChevronLeft,
      Layers2,
      FlipHorizontal2,
      ChevronRight,
      X,
    },
  });
  const inline = JSON.parse(el("collection").textContent!);
  const data: Collection =
    inline || (await (await fetch("./collection.json")).json());
  if (!data.cards?.length) throw new Error("找不到照片");
  el("title").textContent = data.title;
  el("wish").textContent = data.wish;
  document.title = data.title + " · Starlit Christmas Tree";
  el("offlineNote").hidden = !inline;

  el("full").hidden = !document.fullscreenEnabled;
  const canvas = el("world") as HTMLCanvasElement;
  const state = new Experience(data.cards.length),
    s = state;
  const world = createWorld(canvas, data, s, notify);
  const hands = gestures(s, world.pick, notify);
  const music = installPlaylist(notify);
  let until = now() + 22;
  const params = new URLSearchParams(location.search);
  s.started = now();
  if (params.get("camera") !== "off" && !params.has("demo")) {
    const request = () => {
      if (!document.hidden) {
        document.removeEventListener("visibilitychange", request);
        hands.request();
      }
    };
    if (document.hidden) document.addEventListener("visibilitychange", request);
    else request();
  }
  if (params.has("debug")) el("debug").hidden = false;
  if (params.has("debug"))
    Object.assign(window, {
      __starlit: {
        state,
        positions: world.positions,
        feed: hands.feed,
        pick: world.pick,
      },
    });
  if (params.has("demo")) s.setMode("show", now());
  function click(id: string, fn: () => void) {
    el(id).onclick = () => {
      fn();
      until = now() + 22;
    };
  }
  const free = () => s.setMode("free", now());
  const build = () => {
    hands.reset();
    s.setMode("build", now());
  };
  const close = () => {
    if (s.mode === "show") s.interrupt();
    else if (s.inspecting) s.close();
    else free();
  };
  const flip = () => {
    s.back = !s.back;
    music.ping(1);
  };
  click("free", () => {
    free();
    guide("拖动旋转 · 点击照片摘取闪卡");
  });
  click("build", build);
  click("restart", build);
  click("advance", () => {
    if (s.stage < 6) s.advance(now());
    else free();
  });
  click("skip", free);
  click("show", () => s.setMode("show", now()));
  click("stop", () => s.interrupt());
  click("gallery", () =>
    s.showLayout(s.layout === "gallery" ? "tree" : "gallery"),
  );
  click("heart", () => s.showLayout(s.layout === "heart" ? "tree" : "heart"));
  click("page", () => s.changePage(1));
  click("prev", () => s.next(-1));
  click("next", () => s.next(1));
  click("close", close);
  click("flip", flip);
  click("view", () => s.switchView());

  click("help", () => (el("instructions") as HTMLDialogElement).showModal());
  click("full", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  });
  const fingers = new Map<number, PointerEvent>();
  let start: PointerEvent | undefined,
    multi = false,
    span = 0,
    dragged = false,
    yaw = 0,
    pitch = 0;
  function pinch() {
    const [a, b] = [...fingers.values()];
    return Math.max(
      8,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    );
  }
  function zoom(factor: number) {
    if (s.inspecting) s.zoom = clamp(s.zoom * factor, 0.6, 1.85);
    else if (s.layout !== "heart")
      s.treeZoom = clamp(s.treeZoom * factor, 0.72, 1.55);
  }
  const hit = (e: PointerEvent) =>
    world.pick(
      e.clientX / innerWidth,
      e.clientY / innerHeight,
      e.pointerType === "touch",
    );
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    until = now() + 22;
    const taking = s.mode === "show";
    s.interrupt();
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
    if (fingers.size > 1) {
      multi = true;
      span = pinch();
      return;
    }
    start = e;
    dragged = taking;
    multi = false;
    yaw = s.yaw;
    pitch = s.pitch;
    s.velocity = 0;
    s.idleUntil = now() + 2;
  };
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) {
      if (s.mode === "free" && !s.inspecting) {
        s.hovered = hit(e);
        canvas.style.cursor = s.hovered < 0 ? "grab" : "pointer";
      }
      return;
    }
    fingers.set(e.pointerId, e);
    if (multi) {
      if (fingers.size === 2) {
        const d = pinch();
        zoom(d / span);
        span = d;
      }
      return;
    }
    if (!start) return;
    const dx = e.clientX - start.clientX,
      dy = e.clientY - start.clientY;
    dragged = dragged || Math.hypot(dx, dy) > 6;
    if (!dragged) return;
    if (s.inspecting)
      s.aim(
        yaw + (dx / Math.min(innerWidth, 750)) * 1.7,
        pitch + (dy / innerHeight) * 1.2,
      );
    else {
      const delta = ((e.clientX - prev.clientX) / innerWidth) * 5;
      s.rotate(delta);
      s.velocity = clamp(
        (delta * 640) / Math.max(8, e.timeStamp - prev.timeStamp),
        -4,
        4,
      );
      s.hovered = -1;
    }
  };
  function release(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (!multi && start && e.type === "pointerup") {
      const dx = e.clientX - start.clientX;
      if (!dragged) {
        if (s.inspecting) flip();
        else if (s.mode === "build") s.advance(now());
        else {
          const id = hit(e);
          if (id >= 0) s.open(id);
        }
      } else if (
        s.inspecting &&
        Math.abs(dx) > Math.min(160, innerWidth * 0.25) &&
        e.timeStamp - start.timeStamp < 330 &&
        Math.abs(dx) > Math.abs(e.clientY - start.clientY) * 1.5
      )
        s.next(dx < 0 ? 1 : -1);
    }
    if (!fingers.size) start = undefined;
  }
  canvas.onpointerup = canvas.onpointercancel = release;
  canvas.onpointerleave = () => (s.hovered = -1);
  canvas.onwheel = (e) => {
    e.preventDefault();
    s.interrupt();
    zoom(Math.exp(-e.deltaY * 0.001));
  };
  addEventListener("keydown", (e) => {
    if (
      document.querySelector("dialog[open]") ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    if (e.key === "Escape") {
      close();
      return;
    }
    if (s.mode === "show") {
      s.interrupt();
      return;
    }
    if (
      e.code === "Space" &&
      document.activeElement instanceof HTMLButtonElement &&
      !s.inspecting
    )
      return;
    if (s.inspecting) {
      if (e.key === "ArrowRight") s.next(1);
      if (e.key === "ArrowLeft") s.next(-1);
      if (e.code === "Space") {
        e.preventDefault();
        flip();
      }
      if (e.code === "KeyA" || e.code === "KeyB") {
        s.view = Number(e.code === "KeyA");
        s.switchView();
      }
    } else if (s.mode === "build" && e.code === "Space") {
      e.preventDefault();
      s.advance(now());
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      s.rotate(e.key === "ArrowRight" ? 0.42 : -0.42);
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let last = now(),
    key = "",
    phase = "",
    prevCard = -1,
    prevStage = 0;
  function ui(t: number) {
    const show = s.mode === "show",
      build = s.mode === "build",
      view = s.inspecting;
    const home = !view && !show && !build;
    if (show) (el("progress") as HTMLProgressElement).value = t - s.started;
    const current = [
      s.mode,
      s.layout,
      s.stage,
      s.selected,
      s.page,
      s.view,
      s.back,
    ].join("/");
    if (key === current) return;
    key = current;
    el("modes").hidden = el("side").hidden = !home;
    el("viewer").hidden = show || !view;
    el("prev").hidden = el("next").hidden = s.count === 1;
    el("view").hidden = view && !data.cards[s.selected].detail;
    el("building").hidden = !build;
    el("showing").hidden = !show;
    el("message").hidden = s.layout !== "heart" || view;
    el("gallery").setAttribute("aria-pressed", String(s.layout === "gallery"));
    el("heart").setAttribute("aria-pressed", String(s.layout === "heart"));
    el("page").hidden = s.pages === 1;
    el("page").textContent = s.page + 1 + " / " + s.pages;
    el("view").setAttribute(
      "aria-pressed",
      String(s.view && !s.back ? true : false),
    );
    el("flip").setAttribute("aria-pressed", String(s.back));
    if (view && prevCard !== s.selected) music.ping(2);
    if (build && prevStage !== s.stage) music.ping(Math.max(0, s.stage - 1));
    prevCard = s.selected;
    prevStage = s.stage;
    const next = [s.mode, s.layout, s.stage, s.selected, s.page].join("/");
    if (phase === next) return;
    phase = next;
    until = t + 22;
    if (show) guide("");
    else if (view)
      guide(
        s.selected + 1 + " / " + s.count + "　拖动倾斜 · 轻点翻面 · 横划换卡",
      );
    else if (build) {
      const step = steps[s.stage];
      el("advance").textContent = step
        ? s.stage + 1 + " / 6　" + step[1]
        : "自由探索";
      guide(step?.[2] || "", false);
    } else if (s.layout === "tree") guide("拖动旋转 · 点击照片摘取闪卡");
    else if (s.layout === "gallery") guide("左右拖动画廊 · 点击照片摘取闪卡");
    else guide("");
  }
  function frame() {
    const t = now(),
      elapsed = t - last,
      dt = Math.min(0.075, elapsed);
    last = t;
    if (s.mode === "show") direct(s, t);
    if (start) s.idleUntil = t + 1.25;
    s.tick(t, dt, reduce.matches);
    if (
      t > until &&
      s.pages > 1 &&
      s.mode === "free" &&
      !s.inspecting &&
      s.hovered < 0 &&
      !start &&
      !reduce.matches
    )
      s.changePage(1);
    ui(t);
    world.animate(t, dt, elapsed);
    requestAnimationFrame(frame);
  }
  frame();
}
run().catch((e) => {
  console.error(e);
  el("tip").textContent = "加载失败，请检查 WebGL 2 和作品文件。";
});
