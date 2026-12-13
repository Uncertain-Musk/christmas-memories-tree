// Camera + Google's MediaPipe Gesture Recognizer (open source, runs on-device in the browser).
// Reports up to two hands per frame and draws the hand skeleton over the mirrored camera feed.
let GestureRecognizer;

// Only unpack the offline resources after camera permission, inside this document.
async function resources(urls) {
  const embedded = document.getElementById("local-vision");
  if (!embedded) {
    const vision = await import(
      /* @vite-ignore */ new URL("./vision_bundle.mjs", document.baseURI).href
    );
    return {
      vision,
      fileset: await vision.FilesetResolver.forVisionTasks("./wasm"),
      model: { modelAssetPath: "./models/gesture_recognizer.task" },
    };
  }
  const pack = JSON.parse(embedded.textContent);
  async function bytes(key) {
    const chunks = atob(pack[key]);
    const raw = new Uint8Array(chunks.length);
    for (let i = 0; i < raw.length; i++) raw[i] = chunks.charCodeAt(i);
    const decoded = new Blob([raw])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(decoded).arrayBuffer());
  }
  async function resource(key, mime = "text/javascript") {
    const url = URL.createObjectURL(
      new Blob([await bytes(key)], { type: mime }),
    );
    urls.push(url);
    return url;
  }
  const script = await resource("vision_bundle.mjs");
  const vision = await import(/* @vite-ignore */ script);
  const simd = await vision.FilesetResolver.isSimdSupported();
  const prefix = simd
    ? "wasm/vision_wasm_internal"
    : "wasm/vision_wasm_nosimd_internal";
  const fileset = {
    wasmLoaderPath: await resource(prefix + ".js"),
    wasmBinaryPath: await resource(prefix + ".wasm", "application/wasm"),
  };
  return {
    vision,
    fileset,
    model: { modelAssetBuffer: await bytes("models/gesture_recognizer.task") },
  };
}
const TIPS = new Set([4, 8, 12, 16, 20]);

export async function startHands(video, overlay, onFrame, onFailure, signal) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });
  const stopVideo = () => {
    stream.getTracks().forEach((t) => t.stop());
    if (video.srcObject === stream) video.srcObject = null;
  };
  if (signal.aborted) {
    stopVideo();
    return;
  }
  signal.addEventListener("abort", stopVideo, { once: true });
  // A stream can end while the model is loading, before the first inference.
  const track = stream.getVideoTracks()[0];
  if (!track || track.readyState === "ended") {
    stopVideo();
    return onFailure();
  }
  track.addEventListener("ended", onFailure, { signal });
  document.getElementById("handState").textContent = "正在加载手势模型…";
  video.srcObject = stream;
  let recognizer;
  let fileset, model;
  const urls = [];
  const release = () =>
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
  signal.addEventListener("abort", release, { once: true });
  try {
    await video.play();
    const data = await resources(urls);
    if (signal.aborted) {
      release();
      return;
    }
    GestureRecognizer = data.vision.GestureRecognizer;
    fileset = data.fileset;
    model = data.model;
    try {
      recognizer = await GestureRecognizer.createFromOptions(
        fileset,
        options("GPU"),
      );
    } catch (error) {
      recognizer = await GestureRecognizer.createFromOptions(
        fileset,
        options("CPU"),
      );
    }
  } catch (error) {
    // Do not leave the camera light on when start-up fails.
    stopVideo();
    release();
    throw error;
  }
  // Phones pause the video when the tab is hidden; resume it when it comes back.
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible" && video.paused)
        video.play().catch(() => {});
    },
    { signal },
  );
  function options(delegate) {
    return {
      baseOptions: {
        ...model,
        delegate,
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    };
  }

  const ctx = overlay.getContext("2d");
  let lastTime = -1;
  let fellBack = false;
  const close = () => {
    recognizer?.close?.();
    recognizer = null;
    stopVideo();
  };
  if (signal.aborted) {
    close();
    return;
  }
  signal.addEventListener("abort", close, { once: true });
  let interval = 42,
    at = -Infinity;
  const tick = (time) => {
    if (signal.aborted) return;
    requestAnimationFrame(tick);
    if (time - at < interval || document.hidden) return;
    at = time;
    const begin = performance.now();
    if (!recognizer || video.readyState < 2 || video.currentTime === lastTime)
      return;
    lastTime = video.currentTime;
    try {
      const result = recognizer.recognizeForVideo(video, performance.now());
      const hands = (result.landmarks || []).map((landmarks, i) => {
        const top = result.gestures?.[i]?.[0];
        return {
          landmarks,
          world: result.worldLandmarks?.[i],
          gesture: top ? top.categoryName : "None",
          score: top ? top.score : 0,
        };
      });
      drawSkeleton(ctx, overlay, video, hands);
      onFrame(hands);
      interval = Math.min(
        103,
        Math.max(40, interval * 0.8 + (performance.now() - begin) * 0.45),
      );
    } catch (error) {
      // Some phone GPUs fail at run time, not at creation: rebuild once on the CPU and carry on.
      console.warn("gesture recognizer error", error);
      if (fellBack) return onFailure();
      fellBack = true;
      const old = recognizer;
      recognizer = null;
      old.close?.();
      GestureRecognizer.createFromOptions(fileset, options("CPU"))
        .then((r) => {
          if (signal.aborted) r.close();
          else recognizer = r;
        })
        .catch(onFailure);
    }
  };
  requestAnimationFrame(tick);
}

// The video is shown with object-fit: cover and mirrored, so map landmarks the same way.
function drawSkeleton(ctx, canvas, video, hands) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const vw = video.videoWidth || 16;
  const vh = video.videoHeight || 9;
  const scale = Math.max(w / vw, h / vh);
  const dx = (w - vw * scale) / 2;
  const dy = (h - vh * scale) / 2;
  const map = (p) => [w - (dx + p.x * vw * scale), dy + p.y * vh * scale];
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.fillStyle = "#fff";
  // Fine lines: the camera is often a small inset, so keep the skeleton delicate.
  ctx.lineWidth = w < 600 ? 1 : 1.5;
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  hands.forEach(({ landmarks }) => {
    GestureRecognizer.HAND_CONNECTIONS.forEach(({ start, end }) => {
      const [x1, y1] = map(landmarks[start]);
      const [x2, y2] = map(landmarks[end]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });
    landmarks.forEach((p, i) => {
      const [x, y] = map(p);
      ctx.beginPath();
      ctx.arc(
        x,
        y,
        (TIPS.has(i) ? 2.6 : 1.6) * (w < 600 ? 0.8 : 1),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    });
  });
}

// Short label of what MediaPipe's built-in classifier sees, for the debug line.
export function classifyPose(hands) {
  return hands.map((h) => h.gesture).join(" + ") || "None";
}
