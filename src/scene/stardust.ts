import * as T from "three";

// An orbital stream and a short wish sequence. The CPU supplies only the clock
// and layout. Each trail is a set of samples along one trajectory, not a blur.
const vertex = `
uniform float clock, age, narrow, gallery, visibility, density, festive, spin, opening, awakened, tip;
attribute vec3 path;
varying vec3 tint;
varying float shine;
void main() {
  float size=1.;
  float energy=1.;
  float seed=position.z;
  float turn=6.2831853;
  float pulse=.5+.5*sin(seed*116.+clock*(1.6+fract(seed*38.)*3.2));
  vec3 p;
  vec3 gold=vec3(1.,.61,.21);
  vec3 blue=vec3(.26,.76,1.);
  vec3 ivory=vec3(1.,.94,.71);
  shine=0.;
  if(festive<.5){
    // Three strands, interlaced at the foot of the tree, lift to the gallery.
    // Wrap angular differences before blending, even after a long session.
    float baseAngle=clock*(.17+path.x*.042);
    float a=position.x*turn+baseAngle+gallery*(mod(spin-baseAngle+3.141593,turn)-3.141593);
    float braid=sin(3.*a+path.x*2.094+clock*.56);
    float scatter=position.y;
    float w=cos(3.*a+path.x*2.094+clock*.56);
    float front=cos(a);
    float radius=mix(mix(9.05,7.34,narrow),mix(13.,6.48,narrow),gallery)
                   +(.4+.25*gallery)*braid+scatter;
    vec3 base=vec3(radius*sin(a),-8.78+.38*w+.2*scatter+.19*sin(2.*a+clock),radius*front);
    vec3 orbit=vec3(radius*sin(a)*(1.-.27*max(front,0.)),1.45-5.24*front+.32*w+scatter*.7,radius*.85*front);
    p=mix(base,orbit,gallery);
    if(opening>.001){
      float radius=mix(5.15,3.95,narrow)+1.04*w+scatter;
      float azimuth=a+.42*clock+1.4*path.x+awakened*1.05;
      vec3 loop=vec3(radius*sin(azimuth),.55+radius*.53*cos(azimuth),radius*.72*cos(azimuth));
      float roll=path.x*1.047+clock*.136;
      loop.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*loop.xy;
      loop*=1.-.48*awakened+.04*sin(clock*2.);
      loop.y+=tip;
      p=mix(p,loop,opening);
    }
    float head=fract((clock*.165+path.x*.333)-position.x);
    float streak=exp(-head*13.);
    float hot=exp(-head*170.);
    float flash=pow(pulse,12.)*step(.91,seed);
    p.y+=sin(seed*turn+clock)*.19*scatter;
    tint=mix(path.x<1.?blue:gold,ivory,streak*.75+flash*.25);
    size=(.082+seed*.094+.23*streak+.48*hot+.63*flash);
    energy=(.31+.57*pulse+streak*1.7+hot*1.6+flash)*visibility*(.82+.3*gallery);
    shine=hot+flash;
  }else{
    float group=path.x;
    float tail=path.y;
    float side=mod(group,2.)<.5?-1.:1.;
    float row=floor(group*.5);
    float delay=group*.305;
    float t=age-delay;
    float arc=clamp((t-.37*tail)/.69,0.,1.);
    float elapsed=t-.69;
    float life=max(0.,elapsed-tail*.48);
    float span=mix(11.6,5.25,narrow);
    float scale=mix(1.,.76,narrow);
    vec3 origin=vec3(0.,mix(10.15,1.,gallery),-.4);
    vec3 end=vec3(side*span*(row<.5?1.:row<1.5?1.31:.61),
        (row<.5?6.35:row<1.5?.22:9.22)+narrow*(row<.5?3.2:row<1.5?1.:3.),-3.);
    p=mix(origin,end,arc);
    p.y+=sin(arc*3.141593)*(2.6+row*.45);
    p.x+=side*tail*.18*sin(arc*11.+seed*18.);
    vec3 color=group==1.||group==2.?blue:group==4.?vec3(1.,.32,.37):gold;
    if(path.z<0.){
      // The small leading comet reunites with the bloom at the apex.
      size=.16+1.18*pow(1.-tail,4.);
      shine=1.-tail;
      energy=step(0.,t-tail*.37)*(1.-smoothstep(.66,.76,t-tail*.37))*(1.-tail)*1.3;
      tint=mix(color,ivory,.65);
    }else{
      float angle=position.x;
      float expansion=(1.-exp(-life*2.28))*position.y*scale;
      vec3 dir=vec3(cos(angle),sin(angle),path.z-.5);
      p=end+expansion*dir;
      p.y-=1.81*life*life*scale;
      p.x+=.36*life*life;
      float fade=1.-smoothstep(.65+seed*.62,1.95+seed*.44,elapsed);
      float flicker=.43+.57*pow(pulse,3.);
      energy=step(0.,elapsed-tail*.48)*fade*(1.-tail*.88)*flicker*2.2;
      size=(.115+.098*seed+.225*pow(1.-tail,7.))*mix(1.,.92,narrow);
      tint=mix(color,ivory,(1.-tail)*.62);
      shine=(1.-tail)*flicker;
    }
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*density/max(1.,-mv.z),1.35,78.);
  if(energy<.01)gl_Position=vec4(3.,3.,3.,1.);
  tint*=energy;
}`;
const fragment = `
varying vec3 tint;
varying float shine;
void main(){
  vec2 d=abs(gl_PointCoord*2.-1.);
  float r=dot(d,d);
  if(r>1.)discard;
  float rays=exp(-min(d.x,d.y)*37.)*(1.-r)*shine;
  gl_FragColor=vec4(tint*(exp(-22.*r)+.13*exp(-4.*r)+.46*rays),0.);
}`;

export function stardust(scene: T.Scene, mobile: boolean) {
  const uniforms = {
    clock: { value: 0 },
    age: { value: 0 },
    narrow: { value: 0 },
    gallery: { value: 0 },
    visibility: { value: 0 },
    spin: { value: 0 },
    opening: { value: 0 },
    awakened: { value: 0 },
    tip: { value: 0 },
    density: { value: 1 },
  };
  function batch(positions: number[], path: number[], event: boolean) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("path", new T.Float32BufferAttribute(path, 3));
    const mat = new T.ShaderMaterial({
      uniforms: { ...uniforms, festive: { value: +event } },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
    });
    const cloud = new T.Points(geo, mat);
    cloud.frustumCulled = false;
    scene.add(cloud);
    return cloud;
  }
  const orbit: number[] = [],
    strand: number[] = [],
    flowers: number[] = [],
    delay: number[] = [];
  for (let i = 0; i < (mobile ? 2700 : 6000); i++) {
    orbit.push(
      Math.random(),
      (Math.random() - 0.5) * Math.random() ** 3 * 1.6,
      Math.random(),
    );
    strand.push(i % 3, 0, 0);
  }
  const samples = mobile ? 9 : 15;
  for (let k = 0; k < 6; k++) {
    for (let j = 0; j < 85; j++) {
      flowers.push(0, 0, Math.random());
      delay.push(k, j / 85, -1);
    }
    const spokes = mobile ? 72 : 114;
    for (let j = 0; j < spokes; j++) {
      const theta = ((j + Math.random() * 0.56) / spokes) * Math.PI * 2;
      const seed = Math.random(),
        z = Math.random();
      const radius =
        (3.2 + seed * 2.3) * (j % 3 === 0 ? 0.56 : 1) * (k >= 4 ? 0.79 : 1);
      for (let t = 0; t < samples; t++) {
        flowers.push(theta, radius, seed);
        delay.push(k, t / samples, z);
      }
    }
  }
  const belt = batch(orbit, strand, false),
    blooms = batch(flowers, delay, true);
  return (
    time: number,
    age: number,
    portrait: boolean,
    amount: number,
    visibility: number,
    density: number,
    spin: number,
    opening: number,
    awakened: number,
    tip: number,
  ) => {
    uniforms.spin.value = spin;
    uniforms.tip.value = tip;
    uniforms.opening.value = opening;
    uniforms.awakened.value = awakened;
    uniforms.clock.value = time;
    uniforms.narrow.value = +portrait;
    uniforms.gallery.value = amount;
    uniforms.visibility.value = visibility;
    uniforms.density.value = density;
    belt.visible = visibility > 0.01;
    blooms.visible = age >= 0 && age < 4.8;
    uniforms.age.value = blooms.visible ? age : 0;
  };
}
