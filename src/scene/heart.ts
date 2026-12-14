import * as T from "three";
import { heartLine, heartRadius, heartSlot } from "../cards/layout";

// A closed, domed surface behind the particles keeps the star field solid.
// Coordinates stay attached to the surface as the heartbeat expands it.
const skyVert = `
uniform float beat, radius;
varying vec2 xy;
varying float level;
void main(){
  vec3 p=position;
  level=uv.x;
  xy=p.xy/radius;
  p.xy*=1.+beat*.032;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const skyFrag = `
uniform float age,beat,pace;
varying vec2 xy;
varying float level;
float hash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float clouds(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float haze(vec2 p){
  float n=0.;
  float k=.54;
  for(int i=0;i<5;i++){
    n+=k*clouds(p);
    p=mat2(1.62,-1.31,1.31,1.62)*p+7.4;
    k*=.5;
  }
  return n;
}
void main(){
  float t=age*pace;
  vec2 p=xy;
  vec2 drift=vec2(.105*t,.22*sin(t*.52));
  float cloud=haze(p*3.4+drift)-.5;
  // A curved band of denser dust winds through the two lobes.
  float latitude=p.y-.36*p.x-.11*sin(4.7*p.x-.5*t)-.14;
  float dust=haze(vec2(p.x*4.,latitude*9.)+cloud*2.9-drift)-.5;
  float lane=latitude+.41*cloud+.14*dust;
  float veil=exp(-abs(lane)*3.4);
  float stars=exp(-abs(lane+.065)*13.);
  float f=.5+.47*sin(p.x*3.2+p.y*1.8+cloud*4.-t*.37);
  // Oxblood shadows and pomegranate light. Let light disappear into the dust
  // instead of outlining the silhouette with a luminous stroke.
  vec3 color=mix(vec3(.18,.025,.075),vec3(.32,.044,.104),f);
  color+=vec3(.44,.065,.102)*max(0.,.34+cloud+dust*.57+.17*beat);
  color+=vec3(.286,.108,.086)*veil*(.66+dust+.18*beat);
  color+=vec3(.77,.52,.36)*stars*max(.0,.41+dust*1.38);
  color+=vec3(.18,.068,.034)*exp(-abs(lane-.29+cloud*.44)*7.);
  float silk=exp(-abs(level-.78-.15*cloud)*9.);
  color+=vec3(.235,.068,.055)*silk*(.66+cloud+.22*sin(t+4.*p.x));
  color+=vec3(.072,.012,.017)*smoothstep(.27,.73,p.y);
  color.r=.907*tanh(color.r*1.34);
  float wave=fract((age-1.34)/2.24);
  color+=vec3(.15,.038,.018)*exp(-abs(level-wave*2.6)*7.)*step(1.34,age);
  float show=smoothstep(.02,.36,age+.08-p.y*.46-.32);
  float edge=level+(.11*dust+.13*cloud)*smoothstep(.53,.87,level);
  float opacity=(1.-smoothstep(.67,1.045,edge))*(1.-smoothstep(.86,1.,level));
  color*=.72+.28*smoothstep(.13,.61,length(p));
  color+=vec3(.19,.026,.069)*exp(-abs(edge-.76)*5.6)*(.55+cloud);
  gl_FragColor=vec4(color,show*opacity);
}`;
const vertex = `
uniform float age, beat, pace, density, narrow, turn, count;
uniform vec2 orbitScale;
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
  p.xy*=1.+beat*.032;
  vec3 garnet=vec3(.69,.105,.173);
  vec3 pearl=vec3(.89,.42,.321);
  vec3 champagne=vec3(1.,.87,.74);
  float gradient=.5+.5*cos(t*18.85-time*1.3+strand*1.2);
  tint=mix(garnet,pearl,gradient);
  heart=0.;
  shine=0.;
  if(kind<.5){
    // The leading pair dissolves into a diffuse ember cloud after arrival.
    float spread=.14+.43*gradient;
    p.xy+=normal2*radius*(sin(spin)*spread+noise.y*(.79-.66*head))*(1.-.84*head);
    p.z+=radius*cos(spin)*spread;
    size=(.105+.07*seed+.10*echo+.42*head+.26*glint*step(.96,seed))*radius;
    tint=mix(tint,champagne,clamp(head+echo*.23+glint*.19,0.,1.));
    shinePower=.057+.29*glint+echo*.19+head*1.42;
    shine=glint+head;
  }else if(kind<1.5){
    // Sparse stars and diffuse crimson light spill outside the silhouette.
    p.xy+=normal2*radius*(noise.y*(.58+3.65*seed*seed)+.28*cos(spin));
    p.z+=noise.z*1.3;
    p.y+=.18*sin(seed*31.+time);
    size=(.087+.22*seed+.29*glint)*radius;
    shinePower=.14+.69*glint+.38*echo;
    shine=glint;
    if(seed<.068){
      size=(2.5+1.2*gradient)*radius;
      shinePower=.012+.017*beat+.027*echo;
    }
  }else if(kind<2.5){
    // A second contour expands towards the photos with each pulse.
    float spread=1.-pow(1.-cycle,2.);
    p.xy*=1.+spread*(.23+.16*seed);
    p.xy+=normal2*noise.y*.68;
    shinePower=step(1.34,age)*(1.-cycle)*(.17+.38*glint);
    size=(.17+.18*glint)*radius;
  }else if(kind<3.5){
    float life=fract(time*.23+seed);
    p.y+=life*(4.+4.*abs(noise.z));
    p.x+=side*life*(1.65+3.2*abs(noise.y))+.43*sin(time*1.8+seed*31.);
    p.z+=life*1.9;
    size=(.16+.28*abs(noise.z))*radius;
    heart=1.;
    tint=mix(pearl,champagne,gradient);
    shinePower=smoothstep(.0,.15,life)*(1.-smoothstep(.38,1.,life))*(.6+glint);
  }
  else if(kind<4.5){
    // Embers move through the volume and illuminate the interior on each beat.
    float f=sqrt(seed);
    p.xy*=f;
    p.z+=sqrt(1.-seed)*(1.42+.75*noise.z);
    p.xy+=vec2(sin(time*1.07+noise.y*14.),cos(time*.82+noise.z*18.))*.19*(1.-seed);
    float band=exp(-abs(f-cycle*2.6)*9.)*step(1.34,age);
    tint=mix(garnet,champagne,.32+.56*glint+.10*band);
    size=(.07+.058*abs(noise.z)+.087*glint+.079*band)*radius;
    shinePower=(.12+.046*seed+.73*glint+band*.18)*mix(.81,1.,narrow)*(1.-.76*smoothstep(.72,1.,f));
    if(noise.y>.979){
      size+=glint*.69;
      shine=glint;
    }
    visible=smoothstep(.02,.38,age-.26-.065*p.y);
  }
  else {
    // A tapering train of gold grains follows each moving print.
    float lag=fract((turn-t)*count+.5);
    float wake=1.-smoothstep(.04,.84,lag);
    p.xy*=orbitScale*(1.+beat*.019)/(1.+beat*.032);
    p.xy+=normal2*radius*(noise.y*(.16+.56*lag)+.08*sin(spin*2.));
    size=(.073+.14*seed+.16*glint)*radius;
    tint=mix(vec3(1.,.55,.23),champagne,glint);
    shinePower=(.12+glint+.50*wake)*(.04+.82*wake);
    shine=glint;
    visible=smoothstep(.42,1.55,age);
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

// Reserve the header on compact screens and the wish under the lowest card.
// Fit in the plane at z=5, scaling the shell and the orbit together.
export function heartPose(
  portrait: boolean,
  halfHeight: number,
  header: DOMRect,
) {
  const plane = (halfHeight * 31) / 36;
  const ratio = innerWidth / innerHeight;
  const top = portrait ? (header.bottom + 12) / innerHeight : 0.045;
  const bottom = Math.max(0.125, (portrait ? 82 : 92) / innerHeight);
  // The diffuse heart can spill past the safe area, the photo centres cannot.
  const width = plane * ratio;
  const scale = Math.min(
    1.5,
    (width * 1.08) / heartRadius(portrait),
    ((1 - top - bottom) * plane) / (portrait ? 5.65 : 6.75),
  );
  const trackY = Math.min(
    scale,
    ((1 - top - bottom) * plane) / (portrait ? 7.47 : 8.67),
  );
  const trackX = Math.min(
    scale,
    (width - (portrait ? 1.31 : 1.78)) / (heartRadius(portrait) * 1.028),
  );
  const y = plane * (bottom - top);
  return { scale, y, trackX, trackY };
}
export function createHeart(scene: T.Scene, mobile: boolean) {
  const u = {
    age: { value: 0 },
    beat: { value: 0 },
    pace: { value: 1 },
    density: { value: 1 },
    narrow: { value: 0 },
    orbitScale: { value: new T.Vector2(1, 1) },
    radius: { value: 1 },
    turn: { value: 0 },
    count: { value: 1 },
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
  const sky = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  sky.renderOrder = 1;
  points.renderOrder = 2;
  group.add(sky, points);
  scene.add(group);
  points.frustumCulled = false;
  const xyz: number[] = [],
    normals: number[] = [],
    flow: number[] = [],
    noise: number[] = [];
  const counts = mobile
    ? [4200, 2100, 1050, 34, 7900, 1580]
    : [7200, 4400, 2200, 56, 14800, 2450];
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
    turn: number,
    count: number,
    pose: ReturnType<typeof heartPose>,
  ) => {
    group.visible = visible;
    if (!visible) {
      points.visible = false;
      return { age: 0, beat: 0 };
    }
    if (!points.visible) start = now;
    group.scale.set(pose.scale, pose.scale, 1);
    group.position.y = pose.y;
    if (shape !== portrait) {
      shape = portrait;
      const curve = heartLine(portrait);
      u.radius.value = heartRadius(portrait);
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
      sky.geometry.dispose();
      sky.geometry = new T.BufferGeometry();
      sky.geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(shell, 3),
      );
      sky.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      sky.geometry.setIndex(index);
      const trail = curve.map((_, i) =>
        heartSlot(new T.Vector3(), i / (curve.length - 1), portrait),
      );
      for (let i = 0; i < pos.count; i++) {
        const path = flow[i * 3 + 2] === 5 ? trail : curve;
        const t = flow[i * 3] * (curve.length - 1);
        const j = Math.floor(t),
          a = path[j],
          b = path[j + 1],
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
    u.turn.value = turn;
    u.count.value = count;
    u.age.value = age;
    u.beat.value = beat;
    u.density.value = density * pose.scale;
    u.pace.value = reduced.matches ? 0.36 : 1;
    u.orbitScale.value.set(pose.trackX / pose.scale, pose.trackY / pose.scale);
    u.narrow.value = +portrait;
    return { age, beat };
  };
}
