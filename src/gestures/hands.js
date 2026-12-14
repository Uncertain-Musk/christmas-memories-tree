// Camera + Google's MediaPipe Gesture Recognizer (open source, runs on-device in the browser).
// Reports up to two hands per frame and draws the hand skeleton over the mirrored camera feed.
import workerCode from "./recognition.worker.js?raw";
let GestureRecognizer;

// A single frame in flight keeps finger positions current even on slower phones.
async function backgroundRecognizer(data, options, signal) {
  const url = URL.createObjectURL(
    new Blob([workerCode], { type: "text/javascript" }),
  );
  let worker;
  try {
    worker = new Worker(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  let rejectPending;
  const close = () => {
    worker.terminate();
    rejectPending?.(new Error("Camera stopped"));
    signal.removeEventListener("abort", close);
  };
  signal.addEventListener("abort", close, { once: true });
  function send(message, transfer, timeout) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => fail(new Error("Gesture worker timeout")),
        timeout,
      );
      const fail = (error) => {
        clearTimeout(timer);
        rejectPending = undefined;
        reject(error);
      };
      rejectPending = fail;
      worker.onerror = (e) => fail(new Error(e.message));
      worker.onmessage = ({ data }) => {
        if (data.error) return fail(new Error(data.error));
        clearTimeout(timer);
        rejectPending = undefined;
        resolve(data);
      };
      try {
        worker.postMessage(message, transfer);
      } catch (e) {
        message.frame?.close();
        fail(e);
      }
    });
  }
  try {
    await send(
      { bundle: data.bundle, fileset: data.fileset, options },
      [],
      30000,
    );
    return {
      close,
      async recognizeForVideo(video, time) {
        const frame = await createImageBitmap(video);
        if (signal.aborted) {
          frame.close();
          throw new Error("Camera stopped");
        }
        return send({ frame, time }, [frame], 6000);
      },
    };
  } catch (error) {
    close();
    throw error;
  }
}

// Only unpack the offline resources after camera permission, inside this document.
async function resources(urls, signal, mobile) {
  const embedded = document.getElementById("local-vision");
  if (!embedded) {
    const bundle = new URL("./vision_bundle.mjs", document.baseURI).href;
    const vision = await import(/* @vite-ignore */ bundle);
    const fileset = await vision.FilesetResolver.forVisionTasks(
      new URL("./wasm", document.baseURI).href,
    );
    const path = "./models/gesture_recognizer.task";
    if (!mobile) return { vision, fileset, model: { modelAssetPath: path } };
    // Use the browser's HTTP cache. Fetch model and the selected SIMD binary concurrently.
    async function localURL(path, mime) {
      const response = await fetch(path, { signal });
      if (!response.ok) throw new Error("Cannot load hand tracking data");
      const blob = await response.blob();
      if (signal.aborted)
        throw new DOMException("Camera stopped", "AbortError");
      const url = URL.createObjectURL(
        blob.type === mime ? blob : blob.slice(0, blob.size, mime),
      );
      urls.push(url);
      return url;
    }
    const [wasmBinaryPath, modelAssetPath] = await Promise.all([
      localURL(fileset.wasmBinaryPath, "application/wasm"),
      localURL(path, "application/octet-stream"),
    ]);
    return {
      vision,
      bundle,
      fileset: { ...fileset, wasmBinaryPath },
      model: { modelAssetPath },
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
    bundle: script,
    fileset,
    model: { modelAssetBuffer: await bytes("models/gesture_recognizer.task") },
  };
}
const TIPS = new Set([4, 8, 12, 16, 20]);

export async function startHands(video, overlay, onFrame, onFailure, signal) {
  const mobile = matchMedia("(pointer: coarse)").matches;
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: "user",
      width: { ideal: mobile ? 640 : 1280 },
      height: { ideal: mobile ? 480 : 720 },
      ...(mobile ? { frameRate: { ideal: 24, max: 30 } } : {}),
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
  delete overlay.dataset.engine;
  video.srcObject = stream;
  let recognizer;
  let inWorker = false;
  let fileset, model;
  const urls = [];
  const release = () =>
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
  signal.addEventListener("abort", release, { once: true });
  try {
    await video.play();
    const data = await resources(urls, signal, mobile);
    if (signal.aborted) {
      release();
      return;
    }
    GestureRecognizer = data.vision.GestureRecognizer;
    fileset = data.fileset;
    model = data.model;
    document.getElementById("handState").textContent = "正在启动手势识别…";
    if (
      mobile &&
      window.Worker &&
      window.OffscreenCanvas &&
      window.createImageBitmap
    ) {
      try {
        recognizer = await backgroundRecognizer(data, options("CPU"), signal);
        inWorker = true;
      } catch (error) {
        if (signal.aborted) return;
        console.warn("Hand worker unavailable", error);
      }
    }
    if (!recognizer) {
      try {
        recognizer = await GestureRecognizer.createFromOptions(
          fileset,
          options("GPU"),
        );
      } catch (error) {
        if (signal.aborted) return;
        recognizer = await GestureRecognizer.createFromOptions(
          fileset,
          options("CPU"),
        );
      }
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
  let busy = false;
  let interval = mobile ? 45 : 32,
    at = -Infinity;
  const tick = async (time) => {
    if (signal.aborted) return;
    requestAnimationFrame(tick);
    if (busy || time - at < interval || document.hidden) return;
    const begin = performance.now();
    if (!recognizer || video.readyState < 2 || video.currentTime === lastTime)
      return;
    at = time;
    lastTime = video.currentTime;
    try {
      busy = true;
      const result = await recognizer.recognizeForVideo(
        video,
        performance.now(),
      );
      if (signal.aborted) return;
      overlay.dataset.engine = inWorker ? "worker" : "main";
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
        mobile ? 125 : 103,
        Math.max(
          mobile ? (inWorker ? 42 : 60) : 30,
          interval * 0.8 +
            (performance.now() - begin) * (inWorker ? 0.24 : 0.45),
        ),
      );
    } catch (error) {
      if (signal.aborted) return;
      inWorker = false;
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
    } finally {
      busy = false;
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
