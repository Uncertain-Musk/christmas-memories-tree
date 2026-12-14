// Change only the optical weight. Both prints retain their native UVs.
export const duetShader = `
float lensWeight(vec2 p, float progress) {
  float ribs = sin(610. * (p.x + .065 * p.y));
  float phase = progress + progress*(1.-progress)*(.54*ribs + .50*(p.x-.5));
  return smoothstep(.0,1.,phase);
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
      const delta = Math.min(Math.abs(this.goal - this.value), dt / 0.48);
      this.value += Math.sign(this.goal - this.value) * delta;
    } else if ((this.remaining -= dt * (slower ? 0.65 : 1)) <= 0) {
      this.goal = 1 - this.goal;
      this.remaining = 3 + this.random() * 5;
    }
  }
}
