import * as T from "three";
import { heartLine } from "../cards/layout";

// The same arc-length parameter drives the photo slots, twin leading sparks,
// orbiting filaments and the ripple that follows each heartbeat.
// A domed, closed silhouette beneath the glitter. Every contour ring shares the
// same boundary as the photo orbit. The projected normals drive the ruby sheen.
const rubyVert = `
uniform float age,beat,pace;
varying vec2 xy;
varying float level;
void main(){
  vec3 p=position;
  level=uv.x;
  xy=p.xy;
  p.xy*=1.+beat*.049;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const rubyFrag = `
uniform float age,beat,pace,narrow;
varying vec2 xy;
varying float level;
void main(){
  vec2 uv=xy/vec2(mix(10.24,6.,narrow),mix(7.2,5.8,narrow));
  float t=age*pace;
  float rim=pow(level,5.);
  float bloom=exp(-dot(uv,uv)*2.9);
  float gleam=sin(uv.x*4.+2.6*uv.y+sin(uv.y*5.-t)*.65+t*.74);
  float vein=sin(uv.y*8.+2.*sin(uv.x*4.+t*.67)-1.27*t);
  vec3 ruby=mix(vec3(.18,.008,.069),vec3(.71,.027,.147),.52+.26*gleam+.21*vein);
  ruby+=vec3(.16,.023,.045)*bloom*(.78+beat);
  float ribbon=uv.y+.22*sin(4.*uv.x+.81*t)+.36*cos(.96*t)-.27*uv.x;
  ruby+=vec3(.26,.073,.048)*exp(-abs(ribbon)*12.);
  ruby+=vec3(.2,.048,.15)*exp(-abs(ribbon-.12)*23.);
  ruby+=vec3(.5,.16,.055)*rim;
  vec2 left=uv-vec2(-.53+.06*sin(t),.48);
  vec2 right=uv-vec2(.56,.50+.038*cos(t));
  ruby+=vec3(.55,.31,.23)*(exp(-dot(left,left)*13.)+.56*exp(-dot(right,right)*19.));
  float wave=fract((age-1.34)/2.24);
  ruby+=vec3(.32,.11,.075)*exp(-abs(level-wave*2.6)*11.)*step(1.34,age);
  float show=smoothstep(.02,.36,age+.08-uv.y*.46-.32);
  gl_FragColor=vec4(ruby,show*.97);
}`;
const vertex = `
uniform float age, beat, pace, density, narrow;
attribute vec3 flow;
attribute vec3 noise;
attribute vec2 normal2;
varying vec3 tint;
varying float heart,shine;
void main(){
  float t=flow.x;
  float strand=flow.y;
  float kind=flow.z;
  float seed=noise.x;
  float time=age*pace;
  float side=t<.5?1.:-1.;
  float progress=abs(t-.5)*2.;
  float travel=(age-.08)/1.26;
  float visible=smoothstep(-.04,.015,travel-progress);
  float head=exp(-abs(travel-progress)*52.);
  float cycle=fract((age-1.34)/2.24);
  float echo=exp(-abs(progress+cycle*1.34-1.04)*18.)*step(1.34,age);
  float glint=pow(.5+.5*cos(time*(2.+seed*3.)+seed*76.),8.);
  float spin=6.28318*(t*7.+strand*.25)-time*2.3;
  float radius=mix(1.,.69,narrow);
  float shinePower=1.;
  float size=.15;
  vec3 p=position;
  p.xy*=1.+beat*.049;
  vec3 blush=vec3(1.,.14,.29);
  vec3 honey=vec3(1.,.58,.18);
  vec3 champagne=vec3(1.,.92,.64);
  float gradient=.5+.5*cos(t*18.85-time*1.3+strand*1.2);
  tint=mix(blush,honey,gradient);
  heart=0.;
  shine=0.;
  if(kind<.5){
    // Dense threads twist in depth, their tips flare when the two halves meet.
    float spread=strand<.5?.036:.15+.13*gradient;
    p.xy+=normal2*radius*(sin(spin)*spread+noise.y*.16);
    p.z+=radius*cos(spin)*spread;
    size=(.113+.07*seed+.16*echo+.52*head+.44*glint*step(.96,seed))*radius;
    tint=mix(tint,champagne,clamp(head+echo*.47+glint*.34,0.,1.));
    shinePower=(.52+1.35*glint+echo*1.4+head*3.)*(strand<.5?1.35:.76);
    shine=glint+head;
  }else if(kind<1.5){
    // A cloud of off-axis motes, with the edge of the heart kept in focus.
    p.xy+=normal2*radius*(noise.y*(.41+2.9*seed*seed)+.28*cos(spin));
    p.z+=noise.z*1.3;
    p.y+=.18*sin(seed*31.+time);
    size=(.087+.22*seed+.29*glint)*radius;
    shinePower=.26+.92*glint+.63*echo;
    shine=glint;
    if(seed<.068){
      size=(2.5+1.2*gradient)*radius;
      shinePower=.052+.067*beat+.086*echo;
    }
  }else if(kind<2.5){
    // A second contour expands away from the photos with each pulse.
    float spread=1.-pow(1.-cycle,2.);
    p.xy*=1.+spread*(.23+.16*seed);
    p.xy+=normal2*noise.y*.11;
    shinePower=step(1.34,age)*(1.-cycle)*(.57+.83*glint);
    size=(.17+.18*glint)*radius;
  }else if(kind<3.5){
    float life=fract(time*.23+seed);
    p.y+=life*(4.+4.*abs(noise.z));
    p.x+=side*life*(1.65+3.2*abs(noise.y))+.43*sin(time*1.8+seed*31.);
    p.z+=life*1.9;
    size=(.19+.41*abs(noise.z))*radius;
    heart=1.;
    tint=mix(blush,champagne,gradient*.7);
    shinePower=smoothstep(.0,.15,life)*(1.-smoothstep(.38,1.,life))*(.6+glint);
  }
  else{
    // Embers move through the volume and illuminate the interior on each beat.
    float f=sqrt(seed);
    p.xy*=f;
    p.z+=sqrt(1.-seed)*(1.42+.75*noise.z);
    p.xy+=vec2(sin(time*1.07+noise.y*14.),cos(time*.82+noise.z*18.))*.19*(1.-seed);
    float band=exp(-abs(f-cycle*2.6)*9.)*step(1.34,age);
    tint=mix(vec3(1.,.13,.27),champagne,.35+.32*glint+.26*band);
    size=(.10+.088*abs(noise.z)+.113*glint+.20*band)*radius;
    shinePower=.16+.28*seed+.74*glint+band*.51;
    if(noise.y>.979){
      size+=glint*.93;
      shine=glint;
    }
    visible=smoothstep(.02,.38,age-.26-.065*p.y);
  }
  if (kind<.5 && strand<.5 && progress>.997){
    float kiss=exp(-abs(age-1.35)*4.);
    shine=1.4;
    tint=champagne;
    size=(1.35+kiss*4.+beat*1.15)*radius;
    shinePower=.34+.56*kiss+.17*beat;
  }
  tint*=visible*shinePower;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*density/max(-mv.z,1.),1.32,140.);
  if(visible<.001)gl_Position=vec4(3.,3.,3.,1.);
}`;
const fragment = `
varying vec3 tint;
varying float heart,shine;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.)discard;
  float energy;
  if(heart>.5){
    p.y=-p.y+.21-.88*sqrt(abs(p.x));
    energy=1.-smoothstep(.34,.54,dot(p,p));
  }else{
    energy=exp(-r*21.)+.25*exp(-r*4.5)+.45*shine*exp(-min(abs(p.x),abs(p.y))*39.)*(1.-r);
  }
  gl_FragColor=vec4(tint*energy,0.);
}`;

export function heartPose(portrait: boolean) {
  return portrait ? { scale: 0.97, y: 2.52 } : { scale: 0.92, y: 3.24 };
}
export function createHeart(scene: T.Scene, mobile: boolean) {
  const u = {
    age: { value: 0 },
    beat: { value: 0 },
    pace: { value: 1 },
    density: { value: 1 },
    narrow: { value: 0 },
  };
  const geometry = new T.BufferGeometry();
  const material = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
  });
  const points = new T.Points(geometry, material);
  const group = new T.Group();
  const ruby = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: rubyVert,
      fragmentShader: rubyFrag,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  ruby.renderOrder = 1;
  points.renderOrder = 2;
  group.add(ruby, points);
  scene.add(group);
  points.frustumCulled = false;
  const xyz: number[] = [],
    normals: number[] = [],
    flow: number[] = [],
    noise: number[] = [];
  const counts = mobile
    ? [4200, 2100, 1050, 68, 7900]
    : [7200, 4400, 2200, 120, 17600];
  counts.forEach((n, kind) => {
    for (let i = 0; i < n; i++) {
      flow.push(
        kind === 0 ? (Math.floor(i / 4) * 4) / n : Math.random(),
        i % 4,
        kind,
      );
      noise.push(Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1);
      xyz.push(0, 0, 0);
      normals.push(0, 0);
    }
  });
  const pos = new T.Float32BufferAttribute(xyz, 3),
    wings = new T.Float32BufferAttribute(normals, 2);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("normal2", wings);
  geometry.setAttribute("flow", new T.Float32BufferAttribute(flow, 3));
  geometry.setAttribute("noise", new T.Float32BufferAttribute(noise, 3));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let start = 0,
    shape: boolean | undefined;
  points.visible = false;
  return (
    visible: boolean,
    now: number,
    portrait: boolean,
    density: number,
  ) => {
    group.visible = visible;
    if (!visible) {
      points.visible = false;
      return { age: 0, beat: 0 };
    }
    if (!points.visible) start = now;
    if (shape !== portrait) {
      shape = portrait;
      const curve = heartLine(portrait);
      const { scale, y } = heartPose(portrait);
      group.scale.set(scale, scale, 1);
      group.position.y = y;
      const shell: number[] = [],
        uv: number[] = [],
        index: number[] = [];
      for (let ring = 0; ring <= 18; ring++) {
        const f = ring / 18;
        curve.forEach((v, j) => {
          shell.push(v.x * f, v.y * f, 4.81 + 1.45 * Math.sqrt(1 - f * f));
          uv.push(f, j / (curve.length - 1));
          if (ring && j) {
            const k = ring * curve.length + j,
              m = k - curve.length;
            index.push(m - 1, m, k, k, m - 1, k - 1);
          }
        });
      }
      ruby.geometry.dispose();
      ruby.geometry = new T.BufferGeometry();
      ruby.geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(shell, 3),
      );
      ruby.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      ruby.geometry.setIndex(index);
      for (let i = 0; i < pos.count; i++) {
        const t = flow[i * 3] * (curve.length - 1);
        const j = Math.floor(t),
          a = curve[j],
          b = curve[j + 1],
          f = t - j;
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const length = Math.hypot(dx, dy) || 1;
        pos.setXYZ(i, a.x + dx * f, a.y + dy * f, 4.9);
        wings.setXY(i, -dy / length, dx / length);
      }
      pos.needsUpdate = wings.needsUpdate = true;
    }
    points.visible = true;
    const age = now - start;
    const t = (age - 1.34) % 2.24;
    const beat =
      age < 1.34
        ? 0
        : (Math.exp(-((t - 0.15) ** 2) * 46) +
            0.63 * Math.exp(-((t - 0.51) ** 2) * 53)) *
          (reduced.matches ? 0.4 : 1);
    u.age.value = age;
    u.beat.value = beat;
    u.density.value = density;
    u.pace.value = reduced.matches ? 0.36 : 1;
    u.narrow.value = +portrait;
    return { age, beat };
  };
}
