import * as T from "three";
import { createOrnaments, mainGroup, updateOrnaments } from "./ornaments.js";
import { createFirmament } from "./firmament";
import { createHeart, heartPose } from "./heart";
import { stardust } from "./stardust";
import { createLights, createOrrery } from "./lights";
import { HoloCard, type Collection } from "../cards/card";
import { gallery, heartSlot, heartPrintScale, treeSlot } from "../cards/layout";
import { Experience, approach, smooth, clamp } from "../interaction/state";
import { levels } from "../cinematic/show";

export function createWorld(
  canvas: HTMLCanvasElement,
  data: Collection,
  s: Experience,
  report: (msg: string) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    closeUp = new T.Scene(),
    display = new T.Scene();
  renderer.autoClear = false;
  const camera = new T.PerspectiveCamera(43, 1, 0.1, 160);
  camera.position.z = 36;
  camera.updateMatrixWorld();
  const mobile = matchMedia("(pointer: coarse)").matches;
  createOrnaments(scene, renderer, mobile, data.accent);
  const light = createLights(scene, mobile, data.accent);
  const dust = stardust(scene, mobile);
  const jewel = createOrrery(scene, data.accent);
  let lift = 0;
  let orbitGlow = 0;
  let blessing = 0;
  display.environment = closeUp.environment = scene.environment;
  closeUp.add(new T.AmbientLight(0xfff2dd, 1.45));
  const sky = createFirmament(scene, mobile, renderer);
  const heartDust = createHeart(scene, mobile);
  const ray = new T.Raycaster();
  const orbitTarget = new T.Quaternion(),
    orbitEuler = new T.Euler(),
    eye = new T.Vector3();
  const pivot = new T.Vector3(),
    offset = new T.Vector3();
  const depthOf = (p: T.Vector3) => eye.dot(p) - eye.dot(offset);
  let offAxis = 0;
  let cards: HoloCard[] = [];
  let page = -1,
    portrait = false,
    heartTurn = 0,
    heartRate = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let ratio = 1,
    pixelScale = 1,
    limit = 1,
    halfHeight = 14;
  let active: HoloCard | undefined,
    flight = 0,
    burst = 0,
    blend = 0,
    yaw = 0,
    tilt = 0,
    followX = 0,
    followY = 0,
    bank = 0,
    scale = 1;
  let blur = 0,
    layout = "tree",
    shifted = -Infinity,
    galleryTurn = 0,
    frameCost = 16,
    lastTuning = 0;
  const focusPoint = new T.Vector3(),
    projected = new T.Vector3();
  const buffer = new T.WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  });
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const veil = new T.ShaderMaterial({
    uniforms: { world: { value: buffer.texture }, strength: { value: 0 } },
    vertexShader:
      "varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform sampler2D world;uniform float strength;varying vec2 st;
      void main(){
        vec4 c=texture2D(world,st,4.1*strength);
        for(int i=0;i<12;i++){
          float a=float(i)*2.4;
          vec2 offset=vec2(cos(a)*.66,sin(a))*sqrt(float(i)+1.)*.0085;
          c+=texture2D(world,st+offset*strength,4.1*strength);
        }
        c/=13.;
        vec2 rel=st-.5;
        float halo=exp(-dot(rel*vec2(2.7,1.68),rel*vec2(2.7,1.68))*2.1);
        vec3 glow=mix(vec3(.032,.058,.108),vec3(.22,.131,.054),halo);
        gl_FragColor=vec4(c.rgb*(1.-.62*strength)+glow*strength*(.25+.42*halo),max(c.a,.48*strength));
      }`,
    depthTest: false,
    depthWrite: false,
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), veil));
  function resolution() {
    renderer.setPixelRatio(pixelScale);
    renderer.setSize(innerWidth, innerHeight, false);
    buffer.setSize(
      Math.ceil(canvas.width * 0.7),
      Math.ceil(canvas.height * 0.7),
    );
  }
  let pose: ReturnType<typeof heartPose>;
  const controls = document.querySelector(".controls")!;
  function resize() {
    ratio = innerWidth / innerHeight;
    portrait = ratio < 0.87;
    halfHeight = portrait ? Math.max(16, 8.8 / ratio) : 14.55;
    if (innerHeight < 560 && !portrait) halfHeight = 17;
    pose = heartPose(portrait, halfHeight, controls.getBoundingClientRect());
    camera.aspect = ratio;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(halfHeight / 36));
    camera.updateProjectionMatrix();
    limit = Math.min(
      devicePixelRatio,
      mobile ? 1.6 : 1.8,
      Math.sqrt(2700000 / (innerWidth * innerHeight)),
    );
    pixelScale = limit;
    resolution();
  }
  resize();
  addEventListener("resize", resize);
  function syncCards() {
    if (page !== s.page) {
      cards.forEach((c) => c.dispose());
      page = s.page;
      galleryTurn = s.galleryAngle;
      active = undefined;
      flight = 0;

      cards = data.cards.slice(s.first, s.first + s.visible).map((print, i) => {
        const c = new HoloCard(print, i + s.first);
        c.group.position.copy(
          treeSlot(i, s.visible, s.rotation, 0, portrait).p,
        );
        scene.add(c.group);
        return c;
      });
    }
    if (active?.index !== s.selected && s.inspecting) {
      if (active) {
        active.release();
        scene.add(active.group);
        active.group.position.copy(
          treeSlot(active.index - s.first, s.visible, s.rotation, 0, portrait)
            .p,
        );
        active.group.scale.setScalar(1);
      }
      active = cards[s.selected - s.first];
      closeUp.add(active.group);
      active.develop().catch((error) => report(error.message));
      if (s.mode !== "show" && active.midB?.image)
        s.view = Math.round(active.cycle.value);
      blend = s.view;
      yaw = tilt = flight = 0;
      scale = 1;
    }
  }

  function pick(x: number, y: number, snap = false) {
    if (s.inspecting || s.mode === "build") return -1;
    const pointer = new T.Vector2(x * 2 - 1, 1 - y * 2);
    ray.setFromCamera(pointer, camera);
    const candidates = cards.filter((c) => {
      const p = c.group.position;
      const silhouette = (1 - (p.y + 8.3) / 18) * 6.5;
      return (
        c.group.visible &&
        (offAxis > 0.08 ||
          p.z >= -0.9 ||
          Math.abs(p.x) > silhouette * 0.96 ||
          s.layout !== "tree")
      );
    });
    const hits = ray.intersectObjects(
      candidates.map((c) => c.front),
      false,
    );
    if (hits.length) return hits[0].object.userData.index as number;
    if (!snap) return -1;
    let nearest = -1,
      best = portrait ? 0.084 : 0.092;
    for (const c of candidates) {
      projected.copy(c.group.position).project(camera);
      const d =
        Math.hypot((projected.x - pointer.x) * ratio, projected.y - pointer.y) *
        0.5;
      if (d < best) {
        nearest = c.index;
        best = d;
      }
    }
    return nearest;
  }
  function animate(now: number, dt: number, elapsed: number) {
    syncCards();
    if (elapsed < 0.2) frameCost = approach(frameCost, elapsed * 1000, 1, dt);
    if (now - lastTuning > 2.2 && !document.hidden) {
      const target = mobile ? 36 : 21;
      const newScale = clamp(
        pixelScale *
          (frameCost > target * 1.24
            ? 0.82
            : frameCost < target * 0.92
              ? 1.1
              : 1),
        Math.min(0.72, limit),
        limit,
      );
      if (Math.abs(newScale - pixelScale) > 0.025) {
        pixelScale = newScale;
        resolution();
      }
      lastTuning = now;
    }
    const l = levels(s, now);
    if (s.mode === "build" && s.stage === 1) {
      lift = approach(lift, s.lift, 24, dt);
      l.growth = 1.15 * lift;
      l.decor = 1.12 * lift;
    } else lift = 0;
    if (layout !== s.layout) shifted = now;
    const phase = reduced.matches ? 1 : clamp((now - shifted) / 0.94);
    const entering = s.layout === "gallery" && layout !== s.layout;
    galleryTurn = entering
      ? s.galleryAngle
      : approach(
          galleryTurn,
          s.galleryAngle,
          s.dragging ? 38 : now < s.idleUntil ? 22 : 12,
          dt,
        );
    const orbitSlot = (-galleryTurn * cards.length) / (2 * Math.PI);
    const seed = s.mode === "build" ? 1 - smooth(l.growth / 1.15) : 0;
    const wake =
      s.mode === "build" && s.stage > 0
        ? s.stage === 1
          ? smooth((now - s.lastStep) / 0.42)
          : 1
        : 0;
    const tip = 0.85 + wake * (-8.05 + 17.28 * clamp(l.growth / 1.15));
    const targetBurst = s.layout === "tree" ? 0 : 1;
    burst = approach(burst, targetBurst, 3.6, dt);
    orbitGlow = approach(orbitGlow, s.layout === "gallery" ? 1 : 0, 4, dt);
    jewel(now, orbitGlow, portrait, galleryTurn);
    const heart = s.layout === "heart";

    mainGroup.rotation.y = approach(
      mainGroup.rotation.y,
      s.rotation,
      s.dragging ? 38 : 20,
      dt,
    );
    mainGroup.scale.set(1, 1, 1);
    mainGroup.position.y = 0.72 + 0.105 * Math.sin(now * 1.19) * (1 - burst);
    orbitTarget.setFromEuler(orbitEuler.set(s.elevation, -s.azimuth, 0, "YXZ"));
    camera.quaternion.slerp(
      orbitTarget,
      1 - Math.exp(-dt * (s.dragging ? 40 : 18)),
    );
    eye.set(0, 0, 1).applyQuaternion(camera.quaternion);
    // Keep the heart's raised centre fixed on screen when turning it over.
    pivot.set(0, pose.y * blessing, 5 * blessing);
    offset.copy(pivot).applyQuaternion(camera.quaternion).negate().add(pivot);
    camera.position.copy(eye).multiplyScalar(36).add(offset);
    camera.updateMatrixWorld();
    offAxis = smooth((1 - eye.z) * 4);
    const kick = s.mode === "build" && s.stage === 3;
    camera.zoom =
      s.treeZoom *
      (1 + (kick ? 0.17 : 0.085) * Math.sin(phase * 2 * Math.PI) * (1 - phase));
    camera.updateProjectionMatrix();
    blessing = approach(blessing, heart ? 1 : 0, 5, dt);
    sky(
      Math.min(elapsed, 0.15) * (reduced.matches ? 0.18 : 1),
      ratio,
      pixelScale,
      orbitGlow,
      blessing,
      galleryTurn,
      phase,
      s.layout === "tree",
      kick,
      s.mode === "free" &&
        s.layout === "tree" &&
        !reduced.matches &&
        !s.inspecting,
    );
    updateOrnaments(
      dt,
      burst,
      l.growth,
      now,
      1 - 0.88 * blessing - 0.83 * orbitGlow,
    );
    const density = (canvas.height / (halfHeight * 2)) * 36 * s.treeZoom;
    if (heart) {
      // Brake at a pointed photo so that it stays within reach during a pinch.
      const hold =
        s.inspecting ||
        flight > 0.1 ||
        (s.mode === "free" && (s.dragging || s.hovered >= 0));
      heartRate = approach(
        heartRate,
        hold ? 0 : reduced.matches ? 0.22 : 1,
        hold ? 22 : 4.5,
        dt,
      );
      heartTurn = (heartTurn + (heartRate * Math.min(elapsed, 0.15)) / 26) % 1;
    } else heartTurn = heartRate = 0;
    const { age, beat } = heartDust(
      heart,
      now,
      portrait,
      density,
      heartTurn,
      cards.length,
      pose,
    );
    dust(
      now,
      now - s.wishAt,
      portrait,
      orbitGlow,
      Math.max(seed, Math.min(1, l.decor) * (1 - burst + orbitGlow)),
      density,
      galleryTurn,
      seed,
      wake,
      tip,
    );
    light(
      now,
      density,
      l.growth,
      burst,
      l.decor,
      l.snow,
      l.star,
      l.flash,
      l.wake,
      orbitGlow,
      seed,
      wake,
      galleryTurn,
      tip,
    );
    flight = approach(flight, s.inspecting ? 1 : 0, 5.5, dt);
    // Returning a card after several rotations should take the shortest arc.
    const goalYaw = s.yaw + (s.back ? Math.PI : 0);
    const nearest = (current: number, goal: number) =>
      current + Math.round((goal - current) / (Math.PI * 2)) * Math.PI * 2;
    yaw = approach(nearest(yaw, goalYaw), goalYaw, 23, dt);
    tilt = approach(nearest(tilt, s.pitch), s.pitch, 22, dt);
    followX = approach(followX, s.followX, 21, dt);
    followY = approach(followY, s.followY, 21, dt);
    bank = approach(bank, s.roll, 15, dt);
    scale = approach(scale, s.zoom, 8, dt);
    if (active && s.inspecting) {
      const step = Math.min(elapsed, 0.1) / 0.2;
      blend += clamp(s.view - blend, -step, step);
      if (active.cycle.value !== s.view) active.cycle.reset(s.view);
    }
    if (active && !s.inspecting && flight < 0.007) {
      active.release();
      scene.add(active.group);
      active = undefined;
    }
    const slots = cards.map((_, i) =>
      treeSlot(i, cards.length, s.rotation, now, portrait),
    );
    cards.forEach((card, i) => {
      // Render front prints after the luminous dust so no highlights wash over faces.
      const parent =
        s.layout === "tree" && depthOf(card.group.position) < -0.9
          ? scene
          : display;
      if (card !== active && card.group.parent !== parent)
        parent.add(card.group);
      const hover = card.index === s.hovered;
      const slot = slots[i];
      const p = slot.p;
      const depth = clamp((p.z + 1.6) * 0.24);
      let size =
        (portrait ? 0.99 : 1.26) * (0.87 + 0.13 * depth) * (hover ? 1.12 : 1);
      // Ease hidden prints out behind the trunk instead of leaving half a face in the branches.
      const edge = (1 - (p.y + 8.3) / 18) * 6.5;
      if (s.layout === "tree") {
        const originalSize = size;
        size *= Math.max(
          smooth((p.z + 2.5) / 2.5),
          smooth((Math.abs(p.x) - edge * 0.89) / 1.36),
        );
        if (p.z < 0) {
          // Retreat behind a nearer print before their projected frames intersect.
          const scale = 36 / (36 - p.z);
          for (const { p: other } of slots) {
            if (other.z <= 0) continue;
            const k = 36 / (36 - other.z);
            const dx = Math.abs(other.x * k - p.x * scale);
            const dy = Math.abs(other.y * k - p.y * scale);
            const gap = Math.max(dx, dy / 1.5) / (portrait ? 0.99 : 1.26);
            size *= 1 - smooth(-p.z / 2.5) * (1 - smooth((gap - 1.05) / 1.08));
          }
        }
        size = T.MathUtils.lerp(
          size,
          originalSize * (0.8 + 0.2 * smooth((depthOf(p) + 4) / 6)),
          offAxis,
        );
      }
      let brightness = slot.light,
        angle = slot.angle,
        roll = slot.roll;
      if (heart) {
        const u = (i + 0.5) / cards.length;
        heartSlot(p, u + heartTurn, portrait);
        const arrival = 0.08 + Math.abs(u - 0.5) * 2 * 1.26;
        const join = smooth((age - arrival + 0.45) / 0.59);
        const sway = age * 1.28 + u * 2 * Math.PI;
        const sizePulse = 1 + 0.019 * beat;
        p.x *= sizePulse * pose.trackX;
        p.y = p.y * sizePulse * pose.trackY + pose.y;
        p.z += 0.27 * Math.sin(sway);
        size =
          Math.min(1.5, pose.scale * (portrait ? 1.04 : 1.06)) *
          heartPrintScale(cards.length, portrait) *
          (0.69 + 0.31 * join + 0.036 * beat) *
          (hover ? 1.09 : 1);
        brightness = 0.65 + 0.37 * join + 0.083 * beat;
        angle = Math.sin(sway) * 0.14;
        roll = Math.sin(sway * 0.85) * 0.067;
      } else if (s.layout === "gallery") {
        const bloom = kick ? (1 - phase) ** 3 : 0;
        p.copy(
          gallery(
            i,
            cards.length,
            orbitSlot + bloom * cards.length * 0.18,
            now,
            hover,
            portrait,
          ),
        );
        p.multiplyScalar(
          1 - 0.85 * bloom + 0.115 * Math.sin(Math.PI * phase) * (kick ? 1 : 0),
        );
        const factor = clamp((depthOf(p) + 9) / 18);
        size =
          (portrait ? 1.04 : 1.49) *
          Math.min(1, 9 / cards.length) *
          (0.78 + factor * 0.36) *
          (hover ? 1.12 : 1);
        brightness = 0.79 + factor * 0.29;
        angle = p.x * 0.036;
        roll *= 0.38;
      }
      const reveal = smooth(
        (l.decor - (0.8 * (i + 0.5)) / cards.length) / 0.25,
      );
      const selected = card === active;
      card.group.visible = selected || (reveal > 0.005 && size > 0.045);
      if (!card.group.visible) {
        card.group.position.copy(p);
        return;
      }
      size *= reveal;
      if (!selected && card.midB?.image)
        card.cycle.step(Math.min(elapsed, 0.15), reduced.matches);
      card.preview(
        depthOf(p) > -0.55 || selected,
        brightness,
        Number(hover),
        now * (1.82 + (i % 3) * 0.093) + i * 4.148,
        orbitGlow,
        Math.max(
          heart ? beat : 0,
          Math.exp(-Math.abs(now - s.wishAt - 0.42 - i * 0.12) * 3.4),
        ),
        selected,
      );
      if (selected) {
        const z = 24;
        const available = (halfHeight * (36 - z)) / 36 / s.treeZoom;
        const base = Math.min(portrait ? 0.385 : 0.465, ratio * 0.79);
        // Aim for 150%. Keep the entire print, gold rim and bottom actions on screen.
        const topInset =
          portrait || ratio < 1.29
            ? Math.max(0.098, Math.min(0.22, 75 / innerHeight))
            : 0.025;
        const bottomInset = Math.max(
          portrait ? 0.113 : 0.11,
          (portrait ? 76 : 83) / innerHeight,
        );
        const fit =
          available *
          Math.min(
            base * 1.5,
            ratio * (0.966 - 0.12 * Math.min(1, Math.abs(Math.sin(yaw)))),
            (1 - topInset - bottomInset) /
              (1.51 + 0.19 * Math.abs(Math.sin(yaw))),
          );
        const roomX = Math.max(0, available * ratio - fit * scale * 1.13);
        const roomY = Math.max(
          0,
          available * (1 - topInset - bottomInset) - fit * scale * 1.52,
        );
        focusPoint.set(
          followX * roomX,
          (bottomInset - topInset) * available + followY * roomY,
          z,
        );
        const flyby = s.mode === "show" && now - s.started < 2.15;
        if (flyby)
          focusPoint.x = available * ((now - s.started) / 2.15 - 0.5) * 1.85;
        focusPoint.applyQuaternion(camera.quaternion).add(offset);
        p.lerp(focusPoint, flight);
        p.y += Math.sin(flight * Math.PI) * 1.35;
        size = T.MathUtils.lerp(size, fit * scale, flight);
        card.group.rotation.set(
          tilt * flight,
          T.MathUtils.lerp(angle, yaw, flight),
          roll * (1 - flight) + bank * flight,
          "YXZ",
        );
        card.group.scale.setScalar(size);
        card.relief(yaw, tilt, blend, 36 - depthOf(p), flight);
      } else {
        card.group.rotation.set(-0.035, angle, roll);
        card.group.scale.setScalar(size);
      }
      card.group.quaternion.premultiply(camera.quaternion);
      const k =
        selected || (s.layout === "gallery" && now - shifted > 0.74)
          ? 1
          : 1 -
            Math.exp(
              -dt *
                (layout !== s.layout
                  ? 4
                  : s.dragging
                    ? 36
                    : now < s.idleUntil
                      ? 21
                      : 9),
            );
      card.group.position.lerp(p, k);
    });
    layout = s.layout;
    blur = smooth(flight);
    renderer.setRenderTarget(blur > 0.001 ? buffer : null);
    renderer.clear();
    renderer.render(scene, camera);
    if (display.children.length) {
      renderer.clearDepth();
      renderer.render(display, camera);
    }
    if (blur > 0.001) {
      renderer.setRenderTarget(null);
      renderer.clear();
      veil.uniforms.strength.value = blur;
      renderer.render(screen, ortho);
    }
    if (active) {
      renderer.clearDepth();
      renderer.render(closeUp, camera);
    }
  }
  const top = { x: 0, y: 0 };
  function crown() {
    projected.set(0, 10.08, 0).project(camera);
    top.x = (1 + projected.x) / 2;
    top.y = (1 - projected.y) / 2;
    return top;
  }
  function positions() {
    return cards.map((c) => {
      const p = c.group.position.clone().project(camera);
      return {
        index: c.index,
        x: (1 + p.x) / 2,
        y: (1 - p.y) / 2,
        ready: c.ready,
        viewMix: c === active ? blend : c.cycle.value,
        visible: c.group.visible,
        depth: depthOf(c.group.position),
      };
    });
  }
  function frontmost() {
    let nearest: HoloCard | undefined;
    for (const c of cards) {
      if (
        c.group.visible &&
        (!nearest ||
          depthOf(c.group.position) > depthOf(nearest.group.position))
      )
        nearest = c;
    }
    return nearest?.index ?? -1;
  }
  return {
    animate,
    pick,
    positions,
    frontmost,
    crown,
    galleryTurn: () => galleryTurn,
  };
}
