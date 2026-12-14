// Both views travel half a frame so their faces meet side by side.
export const duetShader = `
float duet(float t) {
 return .5*smoothstep(0.,.36,t)+.5*smoothstep(.64,1.,t);
}
uniform vec2 centers;
vec2 portraitUV(vec2 uv,float t,float side){
 float together=4.*t*(1.-t);
 float center=side<.5?centers.x:centers.y;
 vec2 q=uv+vec2(.5*(t-side),0.);
 // Ease the crop away from the faces towards the edges of the print.
 q.x+=together*(center-.5+.23*(q.x-.5));
 q.y+=together*.17*(q.y-.56)*smoothstep(0.,.22,min(q.y,1.-q.y));
 return q;
}
float divide(vec2 uv,float t) {
 return smoothstep(-.014,.014,uv.x-1.+t+.055*(uv.y-.5)*4.*t*(1.-t));
}`;

export class Cycle {
  value = 0;
  goal = 0;
  remaining = 0;
  private random: () => number;
  constructor(index: number, random = Math.random) {
    this.random = random;
    this.value = this.goal = index % 2;
    this.remaining = 0.8 + index * 0.38 + random() * 2;
  }
  reset(view: number) {
    this.goal = this.value = view;
    this.remaining = 3 + this.random() * 5;
  }
  step(dt: number, slower = false) {
    if (this.value !== this.goal) {
      const delta = Math.min(Math.abs(this.goal - this.value), dt / 1.38);
      this.value += Math.sign(this.goal - this.value) * delta;
    } else if ((this.remaining -= dt * (slower ? 0.65 : 1)) <= 0) {
      this.goal = 1 - this.goal;
      this.remaining = 3 + this.random() * 5;
    }
  }
}
