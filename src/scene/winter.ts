import * as T from "three";

// A paper-cut silhouette. Paint once, then move the small quads in sky space.
function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  return new T.CanvasTexture(canvas);
}
function sleigh(c: CanvasRenderingContext2D) {
  c.fillStyle = c.strokeStyle = "#071020";
  c.lineCap = c.lineJoin = "round";
  const fill = (d: string) => c.fill(new Path2D(d));
  const pen = (d: string, width = 3) => {
    c.lineWidth = width;
    c.stroke(new Path2D(d));
  };
  c.shadowBlur = 7;
  c.shadowColor = "#98dcef";
  c.translate(34, 47);
  c.rotate(-0.068);
  pen(
    "M20 122H158 Q189 120 182 106 Q178 98 172 104 M45 115l-3 7 M142 109l6 11",
    5,
  );
  fill(
    "M1 64Q18 46 33 71 Q49 88 108 89 L143 83 Q156 57 172 73 Q150 73 154 95 Q152 114 95 115 L44 115 Q19 109 18 81 Q17 60 1 64",
  );
  fill(
    "M25 82Q6 38 38 37L29 26 54 32 48 40Q74 37 72 89ZM62 83Q53 58 78 45L80 32 101 29 106 39 113 42 108 46 111 59 101 56 106 67 137 88 75 94Z",
  );
  fill("M72 35Q81 13 100 23L105 30 76 37 74 30 64 38 67 28Z");
  c.beginPath();
  c.arc(64, 38, 5, 0, 7);
  c.fill();
  pen("M94 58Q112 81 132 58", 11);
  pen("M131 56Q178 90 254 58 T403 47 T556 35", 2);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(195 + i * 150, 10 - i * 10);
    fill(
      "M15 48L3 35Q14 34 24 43Q38 34 66 45Q78 47 87 23L78 14 94 18Q104 11 107 22L121 28 117 34 102 32Q94 67 76 66L43 63 28 73 16 66Z",
    );
    pen(
      "M98 21 Q89 7 74 6L63 -5M84 7L77 -8M96 16L96 -6 106 -15 M96 5L87 -5M70 4L52 3",
      3.5,
    );
    pen(
      i % 2
        ? "M29 57L12 73 -8 72 -24 81 M37 61L35 79 12 93 M73 60L91 78 110 74 M78 59L104 56 120 69"
        : "M27 55L6 66 -23 58 M37 58L11 77 -20 81 M80 57L112 54 131 42 M74 59L98 70 120 65",
      6,
    );
    c.restore();
  }
  c.fillStyle = "#ffdfa0";
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.arc(43 + i * 18, 98 + 4 * Math.sin(i * 0.7), 2, 0, 7);
    c.fill();
  }
}
export function winterFlight(scene: T.Scene) {
  const moon = paint(512, 512, (c) => {
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
    for (const [r, color] of [
      [0, "#fffadc"],
      [0.266, "#ffe6b6"],
      [0.27, "#ffdc9977"],
      [0.37, "#ffc87d42"],
      [0.63, "#93c5fb15"],
      [1, "#5799ff00"],
    ] as const)
      g.addColorStop(r, color);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = "#ce9c6630";
    for (let j = 0; j < 52; j++) {
      const r = 60 * Math.sqrt(j / 52);
      c.beginPath();
      c.arc(
        256 + r * Math.cos(j * 71),
        256 + r * Math.sin(j * 71),
        1 + (j % 7),
        0,
        7,
      );
      c.fill();
    }
  });
  const comet = paint(512, 32, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, "#87c5ff00");
    g.addColorStop(0.94, "#ffefcc");
    g.addColorStop(1, "#fff");
    c.shadowColor = "#8bdcff";
    c.shadowBlur = 7;
    c.fillStyle = g;
    c.fill(new Path2D("M0 16L496 13L496 19Z"));
    c.beginPath();
    c.arc(496, 16, 6, 0, 7);
    c.fill();
  });
  const quad = new T.PlaneGeometry(1, 1);
  function layer(map: T.Texture) {
    const u = {
      map: { value: map },
      fade: { value: 0 },
      box: { value: new T.Vector4() },
      rot: { value: new T.Vector2() },
      shape: { value: map.image.height / map.image.width },
    };
    const mesh = new T.Mesh(
      quad,
      new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform vec4 box;uniform float shape;uniform vec2 rot;varying vec2 v;
       void main(){v=uv;vec2 p=mat2(rot.x,rot.y,-rot.y,rot.x)*(position.xy*vec2(1.,shape))*box.zw;
       gl_Position=vec4(box.xy+p,.99995,1.);}`,
        fragmentShader: `uniform sampler2D map;uniform float fade;varying vec2 v;
       void main(){vec4 c=texture2D(map,v);gl_FragColor=vec4(c.rgb,c.a*fade);}`,
      }),
    );
    mesh.renderOrder = -95;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return (
      x: number,
      y: number,
      width: number,
      angle: number,
      alpha: number,
    ) => {
      mesh.visible = alpha > 0.002;
      if (!mesh.visible) return;
      u.fade.value = alpha;
      u.box.value.set(x, y, width / aspect, width);
      // Scale the local height before rotation.
      u.rot.value.set(Math.cos(angle), Math.sin(angle));
    };
  }
  let aspect = 1,
    clock = 0,
    fade = 0;
  const disc = layer(moon),
    ride = layer(paint(704, 208, sleigh)),
    tails = [layer(comet), layer(comet)];
  return (dt: number, ratio: number, visible: boolean) => {
    aspect = ratio;
    fade = T.MathUtils.damp(fade, +visible, 6, dt);
    if (visible) clock += dt;
    const narrow = ratio < 0.87,
      y = narrow ? 0.69 : 0.56,
      x = narrow ? 0.58 : 0.54;
    const t = (clock % 39) / 10;
    disc(x, y, narrow ? 0.41 : 0.69, 0, 0.84 * fade);
    ride(
      -1.5 + t * 3.12,
      y + 0.084 * Math.sin((t - 0.66) * 6) + 0.011 * Math.sin(t * 35),
      narrow ? 0.37 : 0.59,
      0.04 * Math.cos(t * 6),
      fade * Math.min(1, Math.max(0, (1 - t) * 9)),
    );
    tails.forEach((tail, i) => {
      const f = ((clock + i * 3.05 + 1.4) % 6.9) / 1.34;
      tail(
        (i ? 0.88 : -0.11) - f * 0.92,
        0.88 - 0.56 * f - 0.08 * i,
        narrow ? 0.26 : 0.54,
        Math.PI + 0.44 + 0.14 * i,
        f < 1 ? fade * Math.sin(Math.PI * f) * 0.9 : 0,
      );
    });
  };
}
