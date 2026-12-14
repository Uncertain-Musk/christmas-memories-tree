import * as T from "three";
import { winterFlight } from "./winter";

// A single sky for all three scenes. Low frequencies carry the light, high
// frequencies break it up into filaments. Reuse the same tile at every scale.
const shared = `
uniform float time,aspect,gallery,heart,seedSize,spin,phase,returning,impact;
mat2 turn(float a){float s=sin(a),c=cos(a); return mat2(c,s,-s,c);}
float tilt(){return mix(.32,1.08,1.-smoothstep(.65,1.38,aspect));}
float arm(float r){return 1.94*log(.27+r)-1.36+spin+.21*sin(.48*time-2.3*r);}
vec2 frame(){return vec2(aspect,1.)/max(1.,aspect*.61);}
`;
const sky = `
varying vec2 screen;
uniform sampler2D grains;
${shared}
vec2 field(vec2 p){
  vec2 n=vec2(0.);
  float a=.49;
  for(int i=0;i<OCTAVES;i++){
    n+=a*(texture2D(grains,p/256.).rg-.5);
    p=mat2(1.74,1.15,-1.15,1.74)*p+7.3;
    a*=.615;
  }
  return n;
}
void main(){
  vec2 p=(screen-vec2(0.,.065))*frame();
  vec2 q=turn(-tilt())*p;
  q.y/= .535;
  float r=length(q);
  float bend=arm(r);
  vec2 disk=turn(-bend)*q;
  // Rotate texture coordinates in the same inclined plane as the stars.
  vec2 flow=turn(-spin)*q;
  vec2 fieldPoint=mix(p,turn(tilt())*vec2(flow.x,flow.y*.535),gallery);
  vec2 wind=vec2(.048*time,.105*cos(time*.42));
  vec2 n=field(3.7*fieldPoint+wind+4.16);
  vec2 w=field(8.*(fieldPoint+.62*n)+vec2(8.,-3.)-wind*.43);
  float vapor=n.x+.6*n.y+.48*w.x+.2*w.y;
  float billow=smoothstep(-.21,.44,vapor);
  float mist=pow(max(0.,vapor+.38),2.);
  float filament=exp(-abs(vapor-.21)*22.);
  vec3 midnight=vec3(.009,.019,.051);
  // The same dust changes illumination as the tree dissolves.
  float slope=p.y-.33*p.x+.29*sin(2.3*p.x+time*.054)+vapor*.62;
  float fold=exp(-abs(slope)*2.3);
  float halo=exp(-dot(p,p)*1.6);
  vec3 winter=midnight+vec3(.008,.037,.057)*halo;
  winter+=mix(vec3(.026,.135,.15),vec3(.065,.104,.22),smoothstep(-.36,.42,p.x))*
     (.06+billow*.46+mist+.17*filament)*(.48+.93*fold);
  winter+=vec3(.20,.129,.063)*fold*(.4+mist)*halo;
  float gauze=abs(slope-.58-.17*sin(.31*time+p.x*4.+n.y*3.));
  winter+=vec3(.055,.22,.24)*exp(-gauze*6.)*(.15+billow)*smoothstep(.1,.68,abs(p.x));
  // A thin plane of light under the branches, falling away into the dark.
  float floorGlow=abs(screen.y+.69+.012*w.y);
  winter+=vec3(.39,.23,.097)*exp(-floorGlow*22.-abs(p.x)*3.)*(.57+vapor);
  float wave=abs(p.y-.36*p.x-.16*sin(p.x*4.-time*.13)+.53*vapor);
  vec3 wine=vec3(.014,.012,.039)+vec3(.111,.005,.02)*halo;
  wine+=mix(vec3(.064,.046,.128),vec3(.26,.036,.063),halo)*
      (.03+.29*billow+mist+.07*filament)*(.36+exp(-wave*2.1));
  vec3 color=mix(winter,wine,heart);
  if(gallery>.002){
    // Two dusty arms spiral all the way past the viewport. Use Cartesian
    // coordinates in the rotating frame to keep the texture continuous.
    vec2 lace=field(disk*vec2(3.1,7.7)+n*1.35+12.);
    float lane=disk.y+(.18*n.y+.23*lace.x+.06*w.x)*(1.+.45*r);
    float span=.18+.21*r;
    float arch=exp(-abs(lane)/span);
    float seam=exp(-abs(lane-.072-.115*lace.y)*16.);
    float grit=lace.x+.58*w.y+.34*n.x;
    float veins=pow(max(.0,.53+grit*1.44),2.);
    float glow=.19+smoothstep(-.38,.48,grit);
    float hue=smoothstep(-.53,.47,disk.x*.72+n.y+w.x);
    vec3 gas=mix(vec3(.071,.33,.55),vec3(.27,.23,.54),hue);
    vec3 nebula=midnight+gas*(.065+.28*billow+.38*mist);
    nebula+=gas*(.25+veins*1.6)*arch;
    nebula+=mix(vec3(.39,.75,.94),vec3(.98,.57,.39),hue)*seam*(.28+veins)*glow;
    nebula+=vec3(.9,.61,.27)*exp(-r*3.5)*(.32+glow);
    nebula*=1.-.59*exp(-abs(lane+.055+lace.y*.23)*23.);
    // Keep a pocket of dark sky behind the golden orrery.
    nebula*=.54+.46*smoothstep(.045,.43,length(p));
    color=mix(color,1.-exp(-nebula*1.15),gallery);
  }
  if(phase<1.){
    float radius=length(p);
    float front=2.32*mix(1.-pow(1.-phase,2.),pow(1.-phase,2.),returning);
    float wave=exp(-abs(radius-front+.079*w.x)*12.);
    float flare=exp(-phase*6.)*(exp(-radius*3.5)+.38*exp(-abs(p.y)*100.-abs(p.x)*1.65));
    color+=mix(vec3(1.,.69,.31),vec3(1.,.27,.21),heart)*
           (flare*1.3+wave*(.37+billow*.38)*(1.-phase));
    if(impact>.0){
      float shock=abs(radius-.83*front-.064*n.y);
      float echo=exp(-shock*28.)+.56*exp(-shock*6.);
      float corona=exp(-phase*5.)*exp(-radius*2.);
      color+=vec3(.37,.74,1.)*echo*(.4+billow)*(1.-phase)
            +vec3(1.,.88,.55)*corona*(1.7+mist);
    }
  }
  float vignette=1.-.44*smoothstep(.68,1.55,length(screen));
  float grain=texture2D(grains,gl_FragCoord.xy/256.).b-.5;
  gl_FragColor=vec4(color*vignette+grain*.013,1.);
}`;
const stars = `
varying vec2 streak;
varying float stretch;
${shared}
varying vec3 tint;
void main(){
  float r=position.x;
  float seed=position.z;
  float angle=arm(r)+position.y;
  vec2 p=r*vec2(cos(angle),.535*sin(angle));
  p=turn(tilt())*p/frame();
  p.y+=.065;
  float peak=pow(.5+.5*sin(time*(.65+fract(seed*42.)*1.6)+seed*794.),9.);
  float gold=smoothstep(.54,.96,seed);
  tint=mix(vec3(.48,.76,1.),vec3(1.,.78,.47),gold);
  tint*=(.21+.57*peak+.16*seed)*gallery*smoothstep(.04,.37,r);
  float pulse=sin(pow(phase,1.-.32*impact)*3.14159265);
  stretch=0.;
  streak=vec2(1.,0.);
  if(phase<1. && seed>.74){
    // Radial streaks share the dust draw. Only a fraction of grains elongate.
    float a=seed*571.+impact*(1.-phase)*(.4+.34*r);
    vec2 d=vec2(cos(a),sin(a));
    float travel=mix(phase,1.-phase,returning);
    float reach=(.18+.68*r)*travel*(1.8-travel*.7);
    p=vec2(0.,.065)+d*reach/frame();
    tint=mix(vec3(1.,.65,.27),vec3(.49,.78,1.),seed>.86?1.:0.)*pulse*(.6+peak);
    tint*=mix(vec3(1.),vec3(1.,.47,.46),heart);
    streak=vec2(d.x,-d.y);
    stretch=pulse*(1.+impact*EXTRA_STRETCH);
  }
  gl_Position=vec4(p,.995,1.);
  gl_PointSize=clamp((.9+seed*seed*1.64+peak*.87)*seedSize,1.,6.)+stretch*(8.+17.*peak)*min(seedSize,1.35);
}`;
export function createFirmament(
  scene: T.Scene,
  mobile: boolean,
  renderer: T.WebGLRenderer,
) {
  const data = new Uint8Array(256 * 256 * 4);
  let state = 526309;
  const random = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < data.length; i++) data[i] = random() * 256;
  const noise = new T.DataTexture(data, 256, 256);
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.needsUpdate = true;
  const u = {
    time: { value: 0 },
    aspect: { value: 1 },
    gallery: { value: 0 },
    heart: { value: 0 },
    seedSize: { value: 1 },
    spin: { value: 0 },
    phase: { value: 1 },
    returning: { value: 0 },
    impact: { value: 0 },
    grains: { value: noise },
  };
  const winter = winterFlight(scene);
  const sheet = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      defines: { OCTAVES: mobile ? 5 : 7 },
      vertexShader:
        "varying vec2 screen; void main(){screen=position.xy;gl_Position=vec4(screen,1.,1.);}",
      fragmentShader: sky,
    }),
  );
  sheet.frustumCulled = false;
  sheet.renderOrder = -100;
  const samples = new Float32Array((mobile ? 13800 : 35500) * 3);
  for (let i = 0; i < samples.length; i += 3) {
    const r = 0.05 + random() * 2.86;
    samples[i] = r;
    samples[i + 1] =
      (i % 2) * Math.PI +
      (random() + random() + random() - 1.5) *
        (0.26 + 0.29 / (0.1 + r)) *
        (i % 5 === 0 ? 4 : 1);
    samples[i + 2] = random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(samples, 3));
  const dust = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: u,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      defines: { EXTRA_STRETCH: mobile ? 0.18 : 0.48 },
      vertexShader: stars,
      fragmentShader: `varying vec3 tint;
      varying vec2 streak;
      varying float stretch;
      void main(){
        vec2 d=2.*gl_PointCoord-1.;
        d=vec2(dot(d,streak),dot(d,vec2(-streak.y,streak.x))*(1.+stretch*13.));
        gl_FragColor=vec4(tint,exp(-3.5*dot(d,d)));
      }`,
    }),
  );
  dust.renderOrder = -90;
  dust.frustumCulled = false;
  scene.add(dust);
  // Limit the cost of layered noise on touch devices. Only the diffuse
  // sky is resampled. Cards, streaks and dust remain at scene resolution.
  let paintSky: (() => void) | undefined;
  if (mobile) {
    const backdrop = new T.Scene();
    backdrop.add(sheet);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const image = new T.Mesh(
      sheet.geometry,
      new T.ShaderMaterial({
        uniforms: { clouds: { value: target.texture } },
        vertexShader: sheet.material.vertexShader,
        fragmentShader:
          "uniform sampler2D clouds; varying vec2 screen; void main(){gl_FragColor=texture2D(clouds,screen*.5+.5);}",
        depthTest: false,
        depthWrite: false,
      }),
    );
    image.frustumCulled = false;
    image.renderOrder = -100;
    scene.add(image);
    paintSky = () => {
      const { width, height } = renderer.domElement;
      const scale = Math.min(0.74, Math.sqrt(310000 / (width * height)));
      target.setSize(
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
      );
      renderer.setRenderTarget(target);
      renderer.render(backdrop, camera);
      renderer.setRenderTarget(null);
    };
  } else scene.add(sheet);
  return (
    dt: number,
    ratio: number,
    dpr: number,
    gallery: number,
    heart: number,
    spin: number,
    phase: number,
    returning: boolean,
    impact: boolean,
    festive: boolean,
  ) => {
    u.time.value += dt;
    u.impact.value = +impact;
    winter(dt, ratio, festive);
    u.aspect.value = ratio;
    u.gallery.value = gallery;
    u.heart.value = heart;
    u.seedSize.value = dpr;
    u.spin.value = spin;
    u.phase.value = phase;
    u.returning.value = +returning;
    dust.visible = gallery > 0.005 || phase < 1;
    paintSky?.();
  };
}
