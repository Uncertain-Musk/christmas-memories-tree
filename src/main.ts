import {
  createIcons,
  Sparkles,
  Camera,
  Music2,
  Share2,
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
import { wishes } from "./interaction/wishes";
import { createWorld } from "./scene/world";
import { gestures } from "./gestures/controller";
import { Experience, clamp, steps } from "./interaction/state";
import { startMusicBox } from "./cinematic/music";
import { direct, showDuration } from "./cinematic/show";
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
      Share2,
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
  document.title = data.title + " · Christmas Memories Tree";
  el("offlineNote").hidden = !inline;

  el("full").hidden = !document.fullscreenEnabled;
  const online =
    location.protocol === "https:" || location.protocol === "http:";
  el("share").hidden = !online;
  const canvas = el("world") as HTMLCanvasElement;
  const state = new Experience(data.cards.length),
    s = state;
  if (data.showCard)
    s.showCard = data.cards.findIndex((card) => card.caption === data.showCard);
  const world = createWorld(canvas, data, s, notify);
  const music = startMusicBox();
  const stars = wishes(
    data,
    s,
    (n) => music.ping(n),
    () => music.blessing(),
  );
  const hands = gestures(
    s,
    (x, y, snap) => {
      const star = stars.target(x, y);
      return star >= 0 ? star : world.pick(x, y, snap);
    },
    notify,
    world.frontmost,
    (id) => stars.select(id - s.count),
  );
  let until = now() + 22;
  const params = new URLSearchParams(location.search);
  s.started = now();
  const cameraMode = params.get("camera");
  if (cameraMode === "on" || (cameraMode !== "off" && !params.has("demo"))) {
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
        galleryTurn: world.galleryTurn,
        frontmost: world.frontmost,
        feed: hands.feed,
        pick: world.pick,
      },
    });
  if (params.has("demo")) s.setMode("show", now());
  else if (params.get("build") === "1") s.setMode("build", now());
  else if (params.get("heart") === "1") s.showLayout("heart");
  else if (params.get("gallery") === "1") s.showLayout("gallery");
  let previewWish = params.get("wish") === "1" && !params.has("demo");
  function click(id: string, fn: () => void) {
    el(id).onclick = () => {
      fn();
      until = now() + 22;
    };
  }
  // Share the scene only. The recipient's browser handles its own camera permissions.
  if (online) {
    click("share", async () => {
      const link = new URL(location.pathname, location.origin);
      if (s.mode === "show") link.searchParams.set("demo", "1");
      else if (s.mode === "build" && s.layout === "tree")
        link.searchParams.set("build", "1");
      else if (s.layout !== "tree") link.searchParams.set(s.layout, "1");
      const url = link.href;
      if (navigator.share) {
        try {
          await navigator.share({
            title: document.title,
            text: "送你一棵圣诞拾光树，摘一张照片，翻面看看。",
            url,
          });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        notify("链接已复制，可以发给朋友了");
      } catch {
        window.prompt("复制链接，分享圣诞树", url);
      }
    });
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
    guide("上下左右拖动环看 · 轻点摘卡");
  });
  click("reset", () => {
    s.resetView();
    guide("已回到正面");
  });
  click("build", build);
  click("restart", build);
  click("advance", () => {
    if (s.stage < steps.length) s.advance(now());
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
  function switchPrint() {
    // Re-anchor the next palm sample so a held hand cannot undo a button press.
    hands.reset();
    s.switchView();
  }
  click("view", switchPrint);
  // After dragging the canvas, a browser may suppress the next synthetic click.
  // Consume the touch once, leaving mouse and keyboard activation native.
  const viewButton = el("view");
  let tapStart: Touch | undefined;
  viewButton.addEventListener("touchstart", (e) => {
    tapStart = e.touches.length === 1 ? e.touches[0] : undefined;
  });
  viewButton.addEventListener("touchcancel", () => {
    tapStart = undefined;
  });
  viewButton.addEventListener(
    "touchend",
    (e) => {
      const start = tapStart,
        end = e.changedTouches[0];
      tapStart = undefined;
      if (!e.cancelable) return;
      e.preventDefault();
      if (!start || e.touches.length || start.identifier !== end.identifier)
        return;
      if (
        Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) <=
          14 &&
        viewButton.contains(document.elementFromPoint(end.clientX, end.clientY))
      )
        viewButton.click();
    },
    { passive: false },
  );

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
    pitch = 0,
    startLift = 0,
    lifting = false;
  function pinch() {
    const [a, b] = [...fingers.values()];
    return Math.max(
      8,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    );
  }
  function zoom(factor: number) {
    if (s.inspecting) s.zoom = clamp(s.zoom * factor, 0.6, 1.85);
    else s.treeZoom = clamp(s.treeZoom * factor, 0.72, 1.55);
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
      s.endDrag(now(), false);
      multi = true;
      span = pinch();
      return;
    }
    s.releaseHand();
    start = e;
    dragged = taking;
    multi = false;
    lifting = s.mode === "build" && s.stage === 1;
    startLift = s.lift;
    yaw = s.yaw;
    pitch = s.pitch;
    s.beginDrag(e.timeStamp / 1000);
    s.hovered = -1;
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
    if (lifting) {
      if (s.stage === 1) {
        s.lift = clamp(
          startLift -
            dy /
              Math.min(innerHeight * 0.39, Math.max(100, start.clientY - 40)),
        );
        if (s.lift >= 1) s.advance(now(), "grow");
      }
      return;
    }
    if (s.inspecting)
      s.spinCard(
        yaw + (dx * 5.25) / Math.min(innerWidth, 780),
        pitch + (dy * 5.25) / Math.min(innerHeight, 780),
      );
    else {
      if (s.mode === "free")
        s.elevation +=
          ((e.clientY - prev.clientY) * 4.45) / Math.min(innerHeight, 900);
      const gain =
        s.layout === "gallery" ? 3.15 : innerWidth < innerHeight ? 2.92 : 4.65;
      s.dragBy(
        ((e.clientX - prev.clientX) * gain) / (innerWidth * s.treeZoom),
        e.timeStamp / 1000,
      );
      s.hovered = -1;
    }
  };
  let blankTap: PointerEvent | undefined;
  function release(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (s.dragging)
      s.endDrag(
        e.timeStamp / 1000,
        dragged && !multi && !s.inspecting && e.type === "pointerup",
      );
    if (!multi && start && e.type === "pointerup") {
      const dx = e.clientX - start.clientX;
      if (!dragged) {
        if (s.inspecting) flip();
        else if (s.mode === "build") s.advance(now());
        else {
          const id = hit(e);
          if (id >= 0) {
            blankTap = undefined;
            s.open(id);
          } else if (
            blankTap &&
            e.timeStamp - blankTap.timeStamp < 420 &&
            Math.hypot(
              e.clientX - blankTap.clientX,
              e.clientY - blankTap.clientY,
            ) < 40
          ) {
            s.celebrate(now());
            blankTap = undefined;
          } else blankTap = e;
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
    if (e.code === "KeyR" && s.mode === "free") {
      s.resetView();
      return;
    }
    if (e.code === "KeyS" && !e.repeat && s.mode === "free" && !s.inspecting) {
      s.celebrate(now());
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
        switchPrint();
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
    prevStage = 0,
    lastLift = -1;
  let lastHint = "",
    hintDue = 0;
  const hintPools = {
    tree: [
      "指向蓝白色的星，捏合收藏星愿",
      "张开手掌，让照片散成画廊",
      "双手比心，拇指朝上或朝下都可以",
      "打个响指，许一个圣诞愿望",
      "伸出食指，指向照片再轻轻下点",
      "指向照片后捏合，摘取一张闪卡",
    ],
    gallery: [
      "食指向下点一下，打开最前方的照片",
      "左右移动手掌，转动画廊",
      "打个响指，看看星光会飞向哪里",
      "握拳把星光聚回树上",
      "双手比心，让照片围成心形",
    ],
    heart: ["握拳回到圣诞树", "指向喜欢的照片，捏合摘取"],
    manual: [
      "点树旁蓝白色的星，收集星愿",
      "点右上角摄像头，试试手势摘卡",
      "拖动树身，看看背后的照片",
      "双击空白处，许一个圣诞愿望",
      "点击右侧爱心，展开祝福",
      "点一下照片，摘取全息卡",
      "点轨道图标，打开旋转画廊",
    ],
    manualGallery: [
      "点最前面的照片，打开闪卡",
      "左右拖动，找一张喜欢的照片",
      "双击空白处，看看星光会飞向哪里",
      "再点一次轨道图标，回到树上",
    ],
    manualHeart: ["点一张照片，翻到背面读祝福", "再点一次爱心，回到树上"],
  };
  function randomHint(t: number) {
    if (
      t < hintDue ||
      s.mode !== "free" ||
      s.inspecting ||
      start ||
      s.hovered >= 0 ||
      document.hidden ||
      document.querySelector("dialog[open]")
    )
      return;
    const camera = !el("handPanel").hidden;
    const pool = camera
      ? hintPools[s.layout]
      : s.layout === "tree"
        ? hintPools.manual
        : s.layout === "gallery"
          ? hintPools.manualGallery
          : hintPools.manualHeart;
    const available = pool.filter((msg) => msg !== lastHint);
    lastHint = available[Math.floor(Math.random() * available.length)];
    guide(lastHint);
    hintDue = t + 8 + Math.random() * 4;
  }
  function ui(t: number) {
    const show = s.mode === "show",
      build = s.mode === "build",
      view = s.inspecting;
    const home = !view && !show && !build;
    const reset = el("reset");
    const adjusted = view
      ? Math.abs(s.pitch) + Math.abs(s.yaw) > 0.45 || s.zoom !== 1
      : Math.abs(s.elevation) + Math.abs(s.azimuth) > 0.075 || s.treeZoom !== 1;
    const hidden = show || build || !adjusted;
    if (reset.hidden !== hidden) reset.hidden = hidden;
    if (build && s.stage === 1) {
      const percent = Math.round(s.lift * 100);
      if (percent !== lastLift) {
        lastLift = percent;
        el("advance").style.setProperty("--rise", percent + "%");
        el("advance").textContent = "2 / 4　上托 " + percent + "%";
      }
    }
    if (show) {
      const bar = el("progress") as HTMLProgressElement;
      bar.max = showDuration(s);
      bar.value = t - s.started;
    }
    const current = [
      s.mode,
      s.layout,
      s.stage,
      el("handPanel").hidden,
      s.selected,
      s.page,
      s.view,
      s.back,
    ].join("/");
    if (key === current) return;
    key = current;
    if (s.layout === "heart" && !document.body.classList.contains("blessing"))
      music.blessing();
    document.body.classList.toggle("blessing", s.layout === "heart");
    document.body.classList.toggle("closeup", view);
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
    if (
      build &&
      prevStage !== s.stage &&
      s.stage > 0 &&
      s.stage < steps.length
    ) {
      if (s.stage === 3) music.wish();
      else music.ping(s.stage - 1);
    }
    prevCard = s.selected;
    prevStage = s.stage;
    const next = [
      s.mode,
      s.layout,
      s.stage,
      s.selected,
      s.page,
      el("handPanel").hidden,
    ].join("/");
    if (phase === next) return;
    phase = next;
    hintDue = t + 6.5;
    until = t + 22;
    if (show) guide("");
    else if (view)
      guide(
        s.selected +
          1 +
          " / " +
          s.count +
          (!el("handPanel").hidden
            ? "　移动手掌 · 翻手翻面 · 握拳放回"
            : "　慢拖旋转 · 轻点翻面 · 快划换卡"),
      );
    else if (build) {
      const step = steps[s.stage];
      el("advance").classList.toggle("rising", s.stage === 1);
      lastLift = -1;
      el("advance").textContent = step
        ? s.stage + 1 + " / " + steps.length + "　" + step[1]
        : "自由探索";
      guide(
        step
          ? s.stage === 0 && el("handPanel").hidden
            ? "开摄像头张掌，或轻点唤醒"
            : s.stage === 1
              ? el("handPanel").hidden
                ? "按住画面向上托 · 轻点自动长成"
                : "慢慢抬高手掌 · 停下就能留住星光"
              : step[2]
          : "",
        false,
      );
    } else if (s.layout === "tree")
      guide("拖动环看 · 点照片摘卡 · 点蓝星读祝福");
    else if (s.layout === "gallery")
      guide(
        !el("handPanel").hidden
          ? "食指下点 · 打开最前方的闪卡"
          : "左右转动画廊 · 上下改变视角",
      );
    else guide("");
  }
  let sounded = -Infinity,
    cardWait = 0;
  function frame() {
    const t = now(),
      elapsed = t - last,
      dt = Math.min(0.075, elapsed);
    last = t;
    if (s.mode === "show") {
      // Do not spend the opening on shader compilation or the A shot on network I/O.
      const frameAge = Math.min(elapsed, t - s.started);
      if (!s.inspecting) cardWait = 0;
      const loading = s.inspecting && world.loadingCard() && cardWait < 4;
      if (loading) cardWait += frameAge;
      s.started += loading ? frameAge : Math.max(0, frameAge - 0.125);
      direct(s, t);
    }
    if (start) s.idleUntil = t + 1.25;
    s.tick(t, dt, reduce.matches);
    if (previewWish && t - s.started > 1.35 && !document.hidden) {
      previewWish = false;
      if (s.mode === "free" && !s.inspecting) s.celebrate(t);
    }
    if (s.wishAt > sounded) {
      sounded = s.wishAt;
      hintDue = t + 7;
      guide("");
      music.wish();
    }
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
    randomHint(t);
    world.animate(t, dt, elapsed);
    stars.update(t, world.crown());
    requestAnimationFrame(frame);
  }
  frame();
}
run().catch((e) => {
  console.error(e);
  el("tip").textContent = "加载失败，请检查 WebGL 2 和作品文件。";
});
