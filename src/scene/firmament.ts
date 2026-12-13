import * as T from "three";

// A single sky for all three scenes. Low frequencies carry the light, high
// frequencies break it up into filaments. Reuse the same tile at every scale.
const shared = `
uniform float time,aspect,gallery,heart,seedSize;
mat2 turn(float a){float s=sin(a),c=cos(a); return mat2(c,s,-s,c);}
float tilt(){return mix(.32,1.08,1.-smoothstep(.65,1.38,aspect));}
float arm(float r){return 1.94*log(.27+r)-1.36+.09*sin(.16*time)+.023*time;}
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
  vec2 wind=vec2(.024*time,.04*cos(time*.25));
  vec2 n=field(3.7*p+wind+4.16);
  vec2 w=field(8.*(p+.62*n)+vec2(8.,-3.)-wind*.43);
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
  float vignette=1.-.44*smoothstep(.68,1.55,length(screen));
  float grain=texture2D(grains,gl_FragCoord.xy/256.).b-.5;
  gl_FragColor=vec4(color*vignette+grain*.013,1.);
}`;
const stars = `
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
  gl_Position=vec4(p,.995,1.);
  gl_PointSize=clamp((.9+seed*seed*1.64+peak*.87)*seedSize,1.,6.);
}`;
export function createFirmament(scene: T.Scene, mobile: boolean) {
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
    grains: { value: noise },
  };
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
      vertexShader: stars,
      fragmentShader: `varying vec3 tint;void main(){
      vec2 d=2.*gl_PointCoord-1.;
      gl_FragColor=vec4(tint,exp(-4.*dot(d,d)));
    }`,
    }),
  );
  dust.renderOrder = -90;
  dust.frustumCulled = false;
  scene.add(sheet, dust);
  return (
    dt: number,
    ratio: number,
    dpr: number,
    gallery: number,
    heart: number,
  ) => {
    u.time.value += dt;
    u.aspect.value = ratio;
    u.gallery.value = gallery;
    u.heart.value = heart;
    u.seedSize.value = dpr;
    dust.visible = gallery > 0.005;
  };
}
