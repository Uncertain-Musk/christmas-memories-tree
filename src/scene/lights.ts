import * as T from "three";
import { mainGroup } from "./ornaments.js";

const tau = Math.PI * 2;
const rand = Math.random;
const polar = (r: number, a: number, y: number) =>
  new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
const pointVert = `
attribute vec3 tint;
attribute vec3 motion;
uniform float time, density, growth, burst, ribbon, snow, flash, gallery, spinAngle;
varying float frost;
varying vec3 light;
varying float star;
void main(){
  star=0.;
  frost=0.;
  vec3 hue=tint;
  float kind = motion.z;
  float seed = motion.y;
  vec3 p = position;
  float power = 1.;
  float size = motion.x;
  float twinkle = .76+.24*sin(time*(.6+fract(seed)*2.)+seed);
  if(kind<2.5){
    float h = (p.y+9.)/18.;
    float sprout = smoothstep(h-.025,h+.085,growth);
    power = sprout;
    p.y -= (1.-sprout)*2.;
    // Gather the rising needles into a tip beneath the crystal.
    if(growth<1.15){
      float cone=smoothstep(.0,.31,growth-h);
      p.xz*=mix(.12,1.,cone);
      hue=mix(vec3(1.,.83,.56),hue,cone);
      power*=1.+1.8*(1.-cone);
    }
    float turn = (1.-sprout)*2.1;
    p.xz = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
    if(kind>1.5) power *= smoothstep(h-.015,h+.075,ribbon);
    float phi = seed+time*.045;
    vec3 cloud = normalize(vec3(sin(phi),cos(phi*8.13),cos(phi))) * (9.+17.*fract(seed*.31));
    // A golden leading edge and a delayed ice-blue echo run from the skirt to the star.
    float travel=mod(time*.093+.11,1.32)-.1;
    float d=travel-h;
    float gold=exp(-abs(d)*39.);
    float ice=exp(-abs(d-.085)*50.);
    if(kind<.5){
      frost=1.;
      float phase=atan(p.z,p.x);
      float drift=.13*sin(time*1.45+phase*4.+h*17.);
      p.y+=drift+.05*sin(2.*time+seed);
      p.xz*=1.+.015*sin(phase*6.+time)+.06*gold;
      hue=mix(hue,vec3(1.,.73,.32),.88*gold);
      power*=.78+gold*1.8+ice*1.6;
      size*=1.+.26*ice;
    }else if(kind>1.5){
      float lead=exp(-abs(d)*380.);
      float tail=exp(-abs(d)*48.)*step(0.,d);
      size*=1.+lead*.72+.26*tail;
      power*=.88+2.7*lead+.99*tail;
      star=lead;
    }
    // Carry the tree's fine particles along two curved arms into the gallery.
    if(kind<.5){
      float arm=step(.5,fract(seed*.17))*3.14159;
      float r=.95+pow(fract(seed*.84),1.35)*6.8;
      float a=arm+r*.96+spinAngle+.15*sin(time*.64-r)+.32*sin(seed*6.)+1.8*(1.-burst);
      vec3 spiral=vec3(cos(a)*r,.19*r*sin(a)+.24*sin(seed*7.)+.25,sin(a)*r);
      cloud=mix(cloud,spiral,gallery);
      power*=1.+1.85*gallery;
      float spin=burst*(1.-burst)*5.4;
      p.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p.xz;
    }
    p = mix(p,cloud,burst);
    power *= 1.-burst*.84;
    if(kind<1.5) power*=.82+.18*gallery;
    float wave = exp(-abs(1.-h-flash)*22.);
    power *= (1.+wave*3.);
    size *= 1.+wave;
    // Adjacent tips share a slow envelope, with independent short glints.
    vec3 patchId=floor(position*vec3(.7,.94,.7));
    float k=fract(sin(dot(patchId,vec3(17.8,49.1,81.3)))*483.73);
    float beat=time*(.13+.23*k)+k*31.;
    float glint=pow(max(0.,sin(beat*6.283+sin(1.54*time+seed)*.36)),15.);
    float pulse=glint*(.22+.78*fract(seed*3.71));
    power*=.89+pulse*(kind>1.5?1.15:1.78);
    size*=1.+pulse*.43;
    if(kind<1.5 && fract(seed*35.7)>.972){
      float sparkle=pow(max(0.,sin(time*(1.2+fract(seed)*3.)+seed*4.7)),33.);
      star=sparkle;
      size+=mix(1.15,.22,frost)*sparkle;
      power+=sparkle*sprout*(1.-burst)*2.65;
    }
  }else if(kind<3.5){
    p.y = mod(p.y-time*(.38+fract(seed)*1.45)+20.,41.)-20.;
    p.x += sin(seed+time*.57)*.67;
    power = snow;
  }else if(kind<4.5){
    p.y += .37*sin(time*.21+seed);
    p.x += .66*cos(time*.18+seed);
  }else if(kind<5.5){
    power = (1.-burst)*smoothstep(0.,.8,growth);
  }else{
    float age=fract(time*(.084+.113*fract(seed*.27))+seed);
    float life=smoothstep(0.,.13,age)*(1.-smoothstep(.53,1.,age));
    float phase=atan(p.z,p.x)+age*(.36+.7*fract(seed))+.13*sin(time*.89+seed);
    float radius=length(p.xz)+age*(2.+5.*fract(seed*.83));
    float h=(p.y+9.)/18.;
    p.xz=radius*vec2(cos(phase),sin(phase));
    p.y+=age*(1.5+5.*fract(seed*.71))+.4*sin(time*1.37+seed);
    power=life*(1.-burst)*smoothstep(h,h+.08,growth);
    twinkle=.75+.25*sin(time*3.6+seed);
    size*=.72+.62*life;
  }
  vec4 mv = modelViewMatrix*vec4(p,1.);
  light = hue*power*twinkle;
  star = max(star,float(fract(seed*43.)>.948 && kind!=3.));
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*density/max(-mv.z,1.),1.1+frost*.5,140.);
  if (power<.008) gl_Position=vec4(3.,3.,3.,1.);
}`;
const pointFrag = `
varying float frost;
varying vec3 light;
varying float star;
void main(){
  vec2 xy=abs(gl_PointCoord*2.-1.);
  float r=length(xy);
  if(r>1.)discard;
  float core=exp(-r*r*62.)+.22*exp(-r*r*7.)+.065*(1.-r);
  core=mix(core,exp(-r*r*5.5),frost);
  float rays=star*.56*exp(-min(xy.x,xy.y)*57.)*pow(1.-r,2.);
  gl_FragColor=vec4(light*(core+rays),0.);
}`;

class Glitter {
  xyz: number[] = [];
  tint: number[] = [];
  motion: number[] = [];
  add(p: T.Vector3, color: string, size: number, kind: number, brightness = 1) {
    this.xyz.push(p.x, p.y, p.z);
    const c = new T.Color(color)
      .convertLinearToSRGB()
      .multiplyScalar(brightness);
    this.tint.push(c.r, c.g, c.b);
    this.motion.push(size, rand() * 1000, kind);
  }
  mount(group: T.Object3D, uniforms: Record<string, T.IUniform>) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("tint", new T.Float32BufferAttribute(this.tint, 3));
    g.setAttribute("motion", new T.Float32BufferAttribute(this.motion, 3));
    const m = new T.ShaderMaterial({
      uniforms,
      vertexShader: pointVert,
      fragmentShader: pointFrag,
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      depthWrite: false,
    });
    const points = new T.Points(g, m);
    points.frustumCulled = false;
    group.add(points);
    return points;
  }
}

function crystal() {
  const vertices: number[] = [],
    colors: number[] = [];
  const facets = ["#eca750", "#fff4cf", "#b56522", "#fff9d6", "#ffefad"];
  for (let i = 0; i < 10; i++) {
    const a = polar(i % 2 ? 0.49 : 1.14, (i * Math.PI) / 5, 0);
    const b = polar(i % 2 ? 1.14 : 0.49, ((i + 1) * Math.PI) / 5, 0);
    vertices.push(a.x, a.z, 0, b.x, b.z, 0, 0, 0, 0.52);
    for (const brightness of [0.64, 0.98, 1.18]) {
      const c = new T.Color(facets[i % 5]).multiplyScalar(brightness);
      colors.push(c.r, c.g, c.b);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  mesh.position.y = 10.08;
  const outline = new T.LineSegments(
    new T.EdgesGeometry(geo),
    new T.LineBasicMaterial({ color: 0xffffdc }),
  );
  mesh.add(outline);
  return mesh;
}

// Reuse the tree's cut crystal, metal palette and halo as a miniature armillary.
export function createOrrery(scene: T.Scene, accent: string) {
  const center = new T.Group();
  scene.add(center);
  const gem = crystal();
  gem.position.y = 0;
  gem.scale.setScalar(1.52);
  center.add(gem);
  const bloom = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTexture(),
      opacity: 0.64,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  bloom.scale.setScalar(8.5);
  bloom.position.z = 0.6;
  center.add(bloom);
  const frame = new T.Group();
  center.add(frame);
  const gold = new T.MeshStandardMaterial({
    color: accent,
    metalness: 0.96,
    roughness: 0.21,
    emissive: 0x6f451c,
  });
  const colors = [
    gold,
    ...[0x0d6651, 0x96243b].map(
      (color) =>
        new T.MeshStandardMaterial({ color, metalness: 0.48, roughness: 0.21 }),
    ),
  ];
  const sphere = new T.SphereGeometry(1, 24, 18);
  for (let i = 0; i < 3; i++) {
    const r = 2.24 + i * 0.36;
    const rail = new T.Mesh(
      new T.TorusGeometry(r, i === 1 ? 0.024 : 0.014, 8, 128),
      gold,
    );
    rail.rotation.order = "ZXY";
    rail.rotation.z = i * 1.04;
    rail.rotation.x = i === 0 ? 0.26 : 0.94;
    frame.add(rail);
    for (let j = 0; j < 8; j++) {
      const orb = new T.Mesh(sphere, colors[j === 0 ? i : 0]);
      const a = (j * tau) / 8 + i * 1.53;
      orb.position.set(r * Math.cos(a), r * Math.sin(a), 0);
      orb.scale.setScalar(j === 0 ? 0.29 : j === 4 ? 0.15 : 0.047);
      rail.add(orb);
    }
  }
  return (time: number, amount: number, portrait: boolean) => {
    center.visible = amount > 0.005;
    if (!center.visible) return;
    center.position.y = 0.94 + 0.16 * Math.sin(time * 1.2);
    center.scale.setScalar(amount * (portrait ? 0.77 : 1.03));
    gem.rotation.y = 0.57 * Math.sin(time * 0.62);
    gem.rotation.z = 0.12 * Math.sin(time * 0.51);
    bloom.material.opacity = 0.55 + 0.12 * Math.sin(time * 1.7);
    frame.rotation.z = time * 0.21;
    frame.rotation.x = 0.28 * Math.sin(time * 0.52);
  };
}

function haloTexture() {
  const el = document.createElement("canvas");
  el.width = el.height = 512;
  const g = el.getContext("2d")!;
  g.translate(256, 256);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 254);
  for (const [position, alpha] of [
    [0, 1],
    [0.08, 0.85],
    [0.24, 0.32],
    [0.5, 0.09],
    [1, 0],
  ])
    grad.addColorStop(position, "rgba(255,191,88," + alpha + ")");
  g.fillStyle = grad;
  g.fillRect(-256, -256, 512, 512);
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    g.fillStyle = "rgba(255,238,200,.36)";
    g.beginPath();
    g.moveTo(-4, 0);
    g.lineTo(0, i % 2 ? 241 : 122);
    g.lineTo(4, 0);
    g.fill();
  }
  return new T.CanvasTexture(el);
}

export function createLights(scene: T.Scene, mobile: boolean, accent: string) {
  const u = {
    time: { value: 0 },
    density: { value: 1 },
    growth: { value: 1.15 },
    burst: { value: 0 },
    ribbon: { value: 1.15 },
    snow: { value: 1 },
    flash: { value: -2 },
    gallery: { value: 0 },
    spinAngle: { value: 0 },
  };
  const fir = new Glitter(),
    air = new Glitter(),
    floor = new Glitter();
  // Whorls of short luminous twigs break up the silhouette of the cone.
  for (let tier = 0; tier < 19; tier++) {
    const h = tier / 19;
    const count = Math.round(58 * (1 - h) + 11);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * tau + tier * 0.6 + rand() * 0.05;
      const radius = (6.82 * (1 - h) + 0.26) * (0.81 + rand() * 0.26);
      const y = h * 17.55 - 8.46 + rand() * 0.59;
      const n = mobile ? 18 : 31;
      for (let j = 0; j < n; j++) {
        const f = rand();
        const p = polar(
          radius * (0.34 + f * 0.68),
          a + (rand() - 0.5) * 0.16,
          y + (0.85 - f) * 1.08 + rand() * 0.47 + Math.sin(f * 5) * 0.12,
        );
        const tip = j % 13 === 0;
        fir.add(
          p,
          tip ? accent : rand() < 0.2 ? "#61b68c" : "#158b71",
          tip ? 0.18 + rand() * 0.32 : 0.12 + rand() * 0.33,
          1,
          tip ? 0.7 : 0.18 + rand() * 0.28,
        );
      }
    }
  }
  // Crystal flecks gather at the tips of scalloped boughs. Same Points draw as the needles.
  for (let tier = 0; tier < 8; tier++) {
    const h = (tier + 0.22) / 8.45;
    const n = Math.round((mobile ? 1210 : 2830) * (1 - h * 0.8));
    for (let i = 0; i < n; i++) {
      const a = rand() * tau;
      const lobe = Math.sin(a * (16 - tier) + tier * 3.7);
      const spread = rand() ** 2;
      const r =
        (7.18 * (1 - h) + 0.25) *
        (1 + lobe * 0.047 - spread * 0.32 + (rand() - 0.5) * 0.09);
      const y =
        17.55 * h -
        8.54 +
        spread * 1.35 +
        (rand() - 0.5) * 0.29 +
        0.16 * Math.sin(a * 5 + tier) -
        lobe * 0.12;
      fir.add(
        polar(r, a, y),
        i % 7 === 0 ? "#fff1bd" : i % 3 === 0 ? "#72dfee" : "#c1fffb",
        0.045 + rand() ** 3 * 0.115,
        0,
        (0.34 + rand() * 0.79) * (1 - spread * 0.52),
      );
    }
  }
  for (let k = 0; k < 2; k++) {
    const steps = k ? 660 : 2450;
    for (let i = 0; i < steps; i++) {
      const h = i / steps;
      const a = h * tau * (k ? 3.25 : 4.25) + (k ? 2.8 : 0.35);
      const r = (k ? 7.38 : 8.03) * (1 - h) + 0.48 + 0.17 * Math.sin(a * 2);
      const p = polar(r, a, h * 17.6 - 8.62);
      const bulb = i % (k ? 26 : 47) === 0;
      fir.add(
        p,
        k ? "#ffae53" : "#ffe5a1",
        bulb ? 0.68 : k ? 0.15 : 0.152,
        2,
        bulb ? 2.34 : k ? 0.99 : 1.56,
      );
      if (!k && i % 4 === 0)
        fir.add(
          polar(r + rand() * 0.38, a, h * 17.6 - 8.62 - rand() * 0.42),
          accent,
          0.16,
          2,
          0.86,
        );
      if (bulb) fir.add(p, "#ffa32f", 2.1, 2, 0.33);
    }
  }
  for (let i = 0; i < (mobile ? 880 : 1900); i++) {
    const snow = i % 3 === 0;
    const p = new T.Vector3(
      (rand() - 0.5) * 84,
      (rand() - 0.5) * 51,
      rand() * 43 - 27,
    );
    air.add(
      p,
      snow ? "#cbe8ff" : rand() > 0.5 ? "#ffe1aa" : "#94badb",
      (0.1 + rand() ** 4 * 0.48) * (snow ? 1.45 : 1),
      snow ? 3 : 4,
      0.22 + rand() * 0.95,
    );
  }
  for (let i = 0; i < 85; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    air.add(
      new T.Vector3(
        side * (8 + rand() * 20),
        rand() * 26 - 13,
        rand() * 12 + 3,
      ),
      i % 3 ? "#ffc36c" : "#93e0f9",
      rand() * 2 + 0.7,
      4,
      0.06 + rand() * 0.21,
    );
  }
  for (let i = 0; i < 2700; i++) {
    const r = rand() ** 1.8 * 15 + 1;
    floor.add(
      polar(r, rand() * tau, -9.52 - rand() * 0.12),
      i % 4 ? accent : "#84e8de",
      0.05 + rand() * 0.24,
      5,
      0.22 + rand() * 0.73,
    );
  }
  // The short, scattered reflection fades with distance below the tree.
  for (let i = 0; i < fir.xyz.length; i += 21) {
    const y = fir.xyz[i + 1] + 8.7;
    if (y > 5.5 || y < 0) continue;
    const p = new T.Vector3(
      fir.xyz[i] + (rand() - 0.5) * 0.6,
      -9.58 - y * 0.87,
      fir.xyz[i + 2],
    );
    floor.add(
      p,
      i % 4 ? accent : "#65d7ba",
      0.66 + rand() * 0.88,
      5,
      0.16 * (1 - y / 5.5),
    );
  }
  for (let i = 0; i < (mobile ? 340 : 740); i++) {
    const h = rand() * 0.93;
    fir.add(
      polar((1 - h) * 6.87 + 0.24, tau * rand(), 17.6 * h - 8.54),
      i % 6 === 0 ? "#fff7dc" : i % 7 === 0 ? "#8ae8cd" : "#ffc366",
      0.11 + rand() ** 2 * 0.54,
      6,
      1.8 + rand() * 0.7,
    );
  }
  fir.mount(mainGroup, u);
  air.mount(scene, u);
  floor.mount(scene, u);
  const glow = haloTexture();
  const star = crystal();
  const radiant = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  radiant.position.set(0, 10.08, 0.61);
  scene.add(star, radiant);
  const shimmer = new T.Mesh(
    new T.PlaneGeometry(16, 10),
    new T.MeshBasicMaterial({
      map: glow,
      color: 0xffab53,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.32,
    }),
  );
  shimmer.rotation.x = -Math.PI / 2;
  shimmer.position.set(0, -9.6, 4.6);
  scene.add(shimmer);
  const rings = [0, 1, 2].map(() => {
    const ring = new T.Mesh(
      new T.RingGeometry(0.995, 1, 180),
      new T.MeshBasicMaterial({
        color: 0xffca7a,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    ring.position.y = -9.47;
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    return ring;
  });
  const tail = new T.BufferGeometry();
  tail.setAttribute(
    "position",
    new T.Float32BufferAttribute([-4, 1.4, 0, 0, 0, 0], 3),
  );
  tail.setAttribute(
    "color",
    new T.Float32BufferAttribute([0, 0, 0, 1, 0.9, 0.66], 3),
  );
  const meteor = new T.Line(
    tail,
    new T.LineBasicMaterial({
      transparent: true,
      vertexColors: true,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(meteor);
  return (
    time: number,
    density: number,
    growth: number,
    burst: number,
    ribbon: number,
    snow: number,
    light: number,
    flash: number,
    wake: number,
    gallery: number,
    opening: number,
    awakened: number,
    spinAngle: number,
  ) => {
    u.spinAngle.value = spinAngle;
    u.time.value = time;
    u.density.value = density;
    u.growth.value = growth;
    u.burst.value = burst;
    u.ribbon.value = ribbon;
    u.snow.value = snow;
    u.flash.value = flash;
    u.gallery.value = gallery;
    const brightness =
      (light + opening * (1.69 + 0.42 * awakened)) * (1 - burst);
    star.position.y = radiant.position.y = T.MathUtils.lerp(
      10.08,
      0.85 + awakened * 1.42 + 0.22 * Math.sin(time * 1.7),
      opening,
    );
    star.rotation.z =
      opening * (0.18 * Math.sin(time * 1.2) + 1.257 * awakened);
    radiant.material.opacity =
      0.52 +
      0.08 * Math.sin(time * 1.42) +
      0.29 * Math.exp(-Math.abs(((time * 0.093 + 0.11) % 1.32) - 1.1) * 24);
    star.scale.setScalar(brightness * (1 + 0.025 * Math.sin(time * 2)));
    star.rotation.y = Math.sin(time * 0.9) * 0.27;
    radiant.scale.setScalar(brightness * (7 + Math.sin(time * 2) * 0.6));
    shimmer.material.opacity = 0.36 * brightness;
    const t = time % 10;
    meteor.visible = t < 1.75;
    meteor.material.opacity = 0.7 * Math.sin((t / 1.75) * Math.PI);
    meteor.position.set(-30 + t * 14, 19 - t * 4.9, -12);
    rings.forEach((ring, i) => {
      const ripple = Math.min(1, Math.max(0, wake - i * 0.12));
      ring.material.opacity =
        ripple *
        (1 - burst) *
        (0.39 - i * 0.085 + 0.06 * Math.cos(time * 1.5 + i));
      ring.scale.setScalar(
        (7.65 + i * 0.68) * (1 - (1 - ripple) ** 3) +
          Math.sin(time * 1.1 + i) * 0.12,
      );
    });
  };
}
