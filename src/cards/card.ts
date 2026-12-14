// Geometry and relief follow the local RuiC player. Share one WebGL context across the deck.
import { Cycle, duetShader } from "./duet";
import * as T from "three";
import fragmentShader from "./ruic.frag?raw";
import vertexShader from "./ruic.vert?raw";

export type Print = {
  caption: string;
  wish: string;
  thumb: string;
  mid: string;
  bg: string;
  fg: string;
  centers?: [number, number];
  midB?: string;
  titleA?: string;
  subA?: string;
  titleB?: string;
  subB?: string;
  horizon?: string;
  vista?: string;
  nearArt?: string;
  verse?: string;
  bgB?: string;
  fgB?: string;
  focus: [number, number];
  detail: boolean;
  closeup?: number;
  finish?: "pearl" | "silver" | "gold" | "original";
  foil: number;
};
export type Collection = import("../interaction/book").WishSettings & {
  title: string;
  wish: string;
  accent: string;
  cards: Print[];
};
let shape = new T.Shape(),
  w = 1,
  h = 1.5,
  r = 0.105;
shape.moveTo(-w + r, -h);
shape.lineTo(w - r, -h);
shape.quadraticCurveTo(w, -h, w, -h + r);
shape.lineTo(w, h - r);
shape.quadraticCurveTo(w, h, w - r, h);
shape.lineTo(-w + r, h);
shape.quadraticCurveTo(-w, h, -w, h - r);
shape.lineTo(-w, -h + r);
shape.quadraticCurveTo(-w, -h, -w + r, -h);
let sides = new T.ExtrudeGeometry(shape, {
  depth: 0.026,
  bevelEnabled: true,
  bevelSegments: 3,
  bevelSize: 0.006,
  bevelThickness: 0.005,
  curveSegments: 10,
});
sides.translate(0, 0, -0.013);

const plane = new T.ShapeGeometry(shape, 12);
const edge = new T.MeshStandardMaterial({
  color: 0xffd693,
  metalness: 0.6,
  roughness: 0.24,
});
const loader = new T.TextureLoader();
const tau = Math.PI * 2;

function artwork(draw: (ctx: CanvasRenderingContext2D) => void) {
  const page = document.createElement("canvas");
  page.width = 1000;
  page.height = 1500;
  draw(page.getContext("2d")!);
  return new T.CanvasTexture(page);
}
function jewel(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let j = 0; j < 8; j++) {
    const a = (j * tau) / 8,
      size = j % 2 ? r * 0.23 : r;
    g.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size * 1.45);
  }
  g.closePath();
  g.fill();
}
function strokeFrame(g: CanvasRenderingContext2D) {
  const metal = g.createLinearGradient(0, 160, 1000, 1240);
  ["#825633", "#fff1b5", "#c58b4c", "#fff7c6", "#bd864c"].forEach((v, i) =>
    metal.addColorStop(i / 4, v),
  );
  g.strokeStyle = g.fillStyle = metal;
  for (const m of [10, 28]) {
    g.lineWidth = m === 10 ? 14 : 2;
    g.beginPath();
    g.roundRect(m, m, 1000 - 2 * m, 1500 - 2 * m, 50 - m);
    g.stroke();
  }
  for (const x of [59, 941]) for (const y of [61, 1439]) jewel(g, x, y, 13);
}
function backArt(print: Print, index: number) {
  return artwork((g) => {
    const blue = g.createRadialGradient(490, 550, 10, 500, 700, 850);
    blue.addColorStop(0, "#193956");
    blue.addColorStop(1, "#050c21");
    g.fillStyle = blue;
    g.fillRect(0, 0, 1000, 1500);
    strokeFrame(g);
    g.save();
    g.translate(500, 554);
    for (let k = 0; k < 290; k++) {
      const angle = k * 2.4 + index,
        r = Math.sqrt(k / 290) * 418;
      g.globalAlpha = 0.25 + (0.6 * (k % 9)) / 9;
      jewel(g, r * Math.cos(angle), r * Math.sin(angle), k % 17 ? 2 : 8);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      g.lineWidth = i === 0 ? 3 : 1.5;
      g.beginPath();
      g.ellipse(0, 0, 345, 345 - i * 54, i * 0.71 + index * 0.26, 0, tau);
      g.stroke();
    }
    jewel(g, 0, 0, 90);
    jewel(g, 345 * Math.cos(index), 345 * Math.sin(index), 21);
    g.restore();
    g.textAlign = "center";
    g.fillStyle = "#fff0c6";
    g.font = '46px "Songti SC",SimSun,serif';
    const lines: string[] = [];
    let line = "";
    for (const char of print.wish) {
      if (char === "\n" || g.measureText(line + char).width > 785) {
        lines.push(line);
        line = "";
      }
      if (char !== "\n") line += char;
    }
    lines.push(line);
    const step = Math.min(66, 340 / lines.length);
    g.font = Math.min(46, step * 0.78) + 'px "Songti SC",SimSun,serif';
    lines.forEach((s, i) =>
      g.fillText(s, 500, 1160 + (i - (lines.length - 1) / 2) * step, 830),
    );
    g.font = "italic 36px Georgia,serif";
    g.fillText("Merry Christmas", 500, 1390);
  });
}
const frame = artwork(strokeFrame);
const sparks = artwork((g) => {
  g.fillStyle = "#fff1ca";
  for (let i = 0; i < 34; i++)
    jewel(
      g,
      67 + ((i * 239) % 866),
      95 + ((i * 147) % 1300),
      i % 7 === 0 ? 9 : 2,
    );
});
// A thin rim, a traveling pair of glints and two differently timed corner stars.
// Shared geometry keeps these highlights aligned even while a card is banking.
const aureole = new T.PlaneGeometry(5.6, 6.6);
const shineFragment = `
varying vec2 xy;
uniform float phase, light, gallery, wish;
float star(vec2 p,float radius) {
  vec2 q=abs(p)/radius;
  float r=length(q);
  vec2 beams=exp(-q*vec2(2.9,2.4)-q.yx*39.);
  return (1.2*beams.x+beams.y+1.65*exp(-r*r*190.)+.23*exp(-r*5.))*max(0.,1.-r);
}
void main(){
  vec2 a=abs(xy)-vec2(.90,1.40);
  float d=length(max(a,0.))+min(max(a.x,a.y),0.)-.1;
  float wave=.5+.5*sin(phase*1.56);
  vec3 gold=vec3(1.,.69,.31), ice=vec3(.48,.88,1.);
  vec3 tint=mix(gold,ice,.5+.5*sin(phase*.88+xy.y*1.85-xy.x*.76));
  float pulse=pow(wave,4.);
  float halo=(.19+.09*wave+.17*gallery+.19*wish)*exp(-abs(d)*4.8)
               +.49*exp(-abs(d)*36.);
  vec3 rgb=halo*tint*smoothstep(-.052,.015,d);
  float u=mod(phase*.85,10.);
  vec2 trail=vec2(clamp(u-1.,-1.,1.)-clamp(u-5.,0.,2.),
                  1.5-clamp(u-2.,0.,3.)+clamp(u-7.,0.,3.));
  float flash=star(xy-trail,.55+.45*gallery+.32*wish);
  float first=star(xy-vec2(.975,1.47),.76+.73*pulse+.34*gallery);
  float other=star(xy+vec2(.974,1.47),.65+.79*pow(1.-wave,3.)+.32*gallery);
  rgb+=vec3(1.,.92,.67)*first*(.31+1.72*pulse+wish)
      +vec3(.74,.9,1.)*other*(.32+1.85*pow(1.-wave,4.))
      +mix(ice,gold,wave)*flash*(1.+gallery+wish);
  gl_FragColor=vec4(rgb*light,0.);
}`;
const previewFragment = `
varying vec2 st;
uniform sampler2D photo, photoB;
uniform float progress;
${duetShader}
uniform float light, glow, phase, gallery, wish;
void main(){
  vec2 p=st;
  float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y)*1.5);
  vec3 gold=mix(vec3(.71,.43,.19),vec3(1.,.96,.73),.5+.5*sin(phase+8.*p.y+3.*p.x));
  float t=duet(progress);
  vec3 col=mix(texture2D(photo,portraitUV(p,t,0.)).rgb,
    texture2D(photoB,portraitUV(p,t,1.)).rgb, divide(p,t));
  float band=pow(.5+.5*sin(phase+6.*p.x+3.*p.y),17.);
  vec3 film=.67+.33*cos(vec3(0.,2.1,4.2)+p.x*6.+phase);
  float luminance = dot(col,vec3(.21,.72,.07));
  col = mix(col, sqrt(max(col,vec3(0.))), .22*(1.-luminance));
  float outer=smoothstep(.18,.48,length((p-.5)*vec2(1.,1.12)));
  col+=film*band*(.045+.14*outer+.09*gallery*outer+.09*glow+.18*wish);
  col+=outer*film*pow(.5+.5*sin(phase*1.5+15.*p.x-8.*p.y),16.)*.086;
  float rim=1.-smoothstep(.019,.023,edge);
  rim+=.66*(1.-smoothstep(.003,.006,abs(edge-.041)));
  col=mix(col,gold+film*(.23+.41*band+.3*wish),clamp(rim,0.,1.));
  gl_FragColor=vec4(col*light*1.13+glow*.09,1.);
}`;

export class HoloCard {
  group = new T.Group();
  front: T.Mesh<T.ShapeGeometry, T.ShaderMaterial>;
  aura: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  thumb: T.Texture;
  mid?: T.Texture;
  midB?: T.Texture;
  cycle: Cycle;
  private gaps: number[] = [];
  ready = false;
  plates: T.Mesh<T.ShapeGeometry, T.ShaderMaterial>[] = [];
  private full: T.Texture[] = [];
  private revision = 0;
  constructor(
    readonly print: Print,
    readonly index: number,
  ) {
    this.cycle = new Cycle(print.midB ? index : 0);
    if (print.midB) this.midB = loader.load(print.midB);
    this.thumb = loader.load(print.thumb);
    const mat = new T.ShaderMaterial({
      vertexShader,
      fragmentShader: previewFragment,
      uniforms: {
        photo: { value: this.thumb },
        centers: { value: new T.Vector2(...(print.centers ?? [0.5, 0.5])) },
        photoB: { value: this.thumb },
        progress: { value: 0 },
        light: { value: 1 },
        glow: { value: 0 },
        phase: { value: 0 },
        gallery: { value: 0 },
        wish: { value: 0 },
      },
    });
    this.aura = new T.Mesh(
      aureole,
      new T.ShaderMaterial({
        uniforms: mat.uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
        vertexShader:
          "varying vec2 xy; void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: shineFragment,
      }),
    );
    this.aura.position.z = 0.038;
    this.group.add(this.aura);
    this.front = new T.Mesh(plane, mat);
    this.front.position.z = 0.027;
    this.front.userData.index = index;
    this.group.add(new T.Mesh(sides, edge), this.front);
  }
  preview(
    near: boolean,
    brightness: number,
    glow: number,
    phase: number,
    gallery: number,
    wish: number,
    selected: boolean,
  ) {
    const u = this.front.material.uniforms;
    if (near && !this.mid) this.mid = loader.load(this.print.mid);
    u.photo.value = near && this.mid?.image ? this.mid : this.thumb;
    u.photoB.value = this.midB?.image ? this.midB : u.photo.value;
    u.progress.value = this.midB?.image ? this.cycle.value : 0;
    u.light.value = brightness;
    u.glow.value = glow;
    u.phase.value = phase;
    u.gallery.value = gallery;
    u.wish.value = wish;
    this.aura.visible = !selected;
    if (this.ready) this.plates[0].material.uniforms.shimmer.value = phase;
  }
  async develop() {
    const token = ++this.revision;
    const paths = [this.print.bg, this.print.fg];
    if (this.print.bgB && this.print.fgB)
      paths.push(this.print.bgB, this.print.fgB);
    const art = [
      this.print.titleA,
      this.print.subA,
      this.print.titleB,
      this.print.subB,
      this.print.horizon,
      this.print.vista,
      this.print.nearArt,
      this.print.verse,
    ];
    const illustrated =
      paths.length === 4 && art.every((p): p is string => !!p);
    if (illustrated) paths.push(...(art as string[]));
    const assets = await Promise.allSettled(
      paths.map((path) => loader.loadAsync(path)),
    );
    const loaded = assets.flatMap((r) =>
      r.status === "fulfilled" ? [r.value] : [],
    );
    if (token !== this.revision || loaded.length !== paths.length) {
      loaded.forEach((t) => t.dispose());
      if (token === this.revision)
        throw Error("完整图层加载失败，可返回树上再试");
      return;
    }
    const [bg, fg] = loaded,
      back = illustrated ? loaded[8] : backArt(this.print, this.index);
    this.full = illustrated ? loaded : [...loaded, back];
    const uniforms = {
      centers: this.front.material.uniforms.centers,
      paired: { value: Number(!!this.print.bgB) },
      illustrated: { value: Number(illustrated) },
      bgA: { value: bg },
      fgA: { value: fg },
      bgB: { value: loaded[2] || bg },
      fgB: { value: loaded[3] || fg },
      txA: { value: frame },
      reverseArt: { value: back },
      fx: { value: sparks },
      focus: { value: new T.Vector2(...this.print.focus) },
      eye: { value: new T.Vector2() },
      shift: { value: 0 },
      detail: {
        value:
          this.print.detail && !this.print.bgB ? (this.print.closeup ?? 1) : 0,
      },
      depth: { value: 1 },
      foil: { value: this.print.foil },
      finish: {
        value: { pearl: 0, silver: 1, gold: 2, original: 3 }[
          this.print.finish ?? "pearl"
        ],
      },
      shimmer: { value: 0 },
    };
    for (const [i, name] of [
      "background",
      "subject",
      "foreground",
      "frame",
      "back",
      ...(illustrated
        ? [
            "vista",
            "nearArt",
            "verse",
            "backFrame",
            "titleA",
            "subA",
            "titleB",
            "subB",
          ]
        : []),
    ].entries()) {
      const mat = new T.ShaderMaterial({
        vertexShader,
        fragmentShader: fragmentShader.replace("// DUET", duetShader),
        uniforms: {
          ...uniforms,
          clipPlane: { value: new T.Vector2() },
          layer: { value: i },
          reverseArt: {
            value:
              [
                back,
                loaded[9],
                loaded[10],
                loaded[11],
                frame,
                ...loaded.slice(4, 8),
              ][i - 4] ?? back,
          },
        },
        transparent: true,
        depthWrite: false,
      });
      const mesh = new T.Mesh(plane, mat);
      mesh.name = name;
      mesh.renderOrder = i === 3 || i === 8 ? 40 : i + 20;
      if (i >= 4 && i <= 8) mesh.rotation.y = Math.PI;
      this.group.add(mesh);
      this.plates.push(mesh);
    }
    this.gaps = [
      0, 0.123, 0, 0, 0, 0.073, 0.153, 0.201, 0, 0.185, 0.207, 0.185, 0.207,
    ];
    this.front.visible = false;
    this.ready = true;
  }
  relief(
    yaw: number,
    tilt: number,
    blend: number,
    dist: number,
    amount: number,
  ) {
    if (!this.ready) return;
    const facing = Math.cos(yaw) * Math.cos(tilt);

    const u = this.plates[0].material.uniforms;
    u.eye.value.set(Math.sin(yaw) * 1.45, Math.sin(tilt) * 1.45);
    u.shift.value = blend;
    for (const [i, mesh] of this.plates.entries()) {
      const front = i < 4 || i >= 9;
      mesh.visible = facing >= 0 === front;
      const z = 0.025 + this.gaps[i] * facing * facing * amount + 0.00024 * i;
      mesh.position.z = (front ? 1 : -1) * z;
      mesh.scale.setScalar(1 - (z * this.group.scale.x) / dist);
      mesh.material.uniforms.clipPlane.value.set(
        (z - 0.025) / mesh.scale.x,
        mesh.scale.x / (1 - (0.025 * this.group.scale.x) / dist),
      );
    }
  }
  release() {
    this.revision++;
    for (const mesh of this.plates) {
      this.group.remove(mesh);
      mesh.material.dispose();
    }
    this.full.forEach((tex) => tex.dispose());
    this.full = [];
    this.plates = [];
    this.front.visible = true;
    this.ready = false;
  }
  dispose() {
    this.release();
    this.thumb.dispose();
    this.mid?.dispose();
    this.midB?.dispose();
    this.aura.material.dispose();
    this.front.material.dispose();
    this.group.removeFromParent();
  }
}
