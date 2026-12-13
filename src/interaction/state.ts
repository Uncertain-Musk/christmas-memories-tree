export type Mode = "free" | "build" | "show";
export type Layout = "tree" | "gallery" | "heart";
export const steps = [
  ["ground", "唤醒", "双手平放，唤起星光"],
  ["grow", "生长", "指尖相靠，双手上抬"],
  ["circle", "装饰", "食指慢慢画一圈，顺逆时针都可以"],
  ["snap", "点亮", "打个响指，点亮树顶星"],
  ["snow", "飘雪", "双掌朝向镜头展开"],
  ["heart", "祝福", "食指在上、拇指在下，双手相对比心"],
];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
export const approach = (a: number, b: number, k: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-dt * k));
export class Experience {
  mode: Mode = "free";
  layout: Layout = "tree";
  selected = -1;
  hovered = -1;
  yaw = 0;
  pitch = 0;
  followX = 0;
  followY = 0;
  roll = 0;
  releaseHand() {
    this.followX = this.followY = this.roll = 0;
  }
  zoom = 1;
  treeZoom = 1;
  view = 0;
  back = false;
  rotation = 0;
  velocity = 0;
  orbit = 0;
  page = 0;
  stage = 0;
  started = 0;
  lastStep = 0;
  heartUntil = 0;
  idleUntil = 0;
  count: number;
  constructor(count: number) {
    this.count = count;
  }
  get inspecting() {
    return this.selected >= 0;
  }
  get pages() {
    return Math.ceil(this.count / 12);
  }
  get groupSize() {
    return Math.ceil(this.count / this.pages);
  }
  get first() {
    return this.page * this.groupSize;
  }
  get visible() {
    return Math.min(this.groupSize, this.count - this.first);
  }
  setMode(mode: Mode, now: number) {
    this.close();
    this.mode = mode;
    this.layout = "tree";
    this.stage = 0;
    this.started = now;
    this.lastStep = now;
    this.rotation = 0;
    this.velocity = 0;
    this.orbit = 0;
    this.treeZoom = 1;
    this.heartUntil = 0;
  }
  interrupt() {
    if (this.mode === "show") {
      this.mode = "free";
      this.velocity = 0;
      this.treeZoom = 1;
    }
  }
  showLayout(next: Layout) {
    this.interrupt();
    this.close();
    this.layout = next;
    this.velocity = 0;
    this.heartUntil = 0;
    this.treeZoom = 1;
  }
  changePage(delta: number) {
    this.close();
    this.page = (this.page + delta + this.pages) % this.pages;
    this.orbit = 0;
  }
  aim(x: number, y: number) {
    this.yaw = clamp(x, -0.55, 0.55);
    this.pitch = clamp(y, -0.38, 0.38);
    if (this.back) return;
    if (this.yaw > 0.265) this.view = 1;
    if (this.yaw < 0.155) this.view = 0;
  }
  switchView() {
    this.back = false;
    this.view = 1 - this.view;
    this.yaw = this.view ? 0.31 : -0.12;
  }
  close() {
    this.releaseHand();
    this.selected = -1;
    this.hovered = -1;
    this.yaw = this.pitch = this.view = 0;
    this.zoom = 1;
    this.back = false;
  }
  open(index: number) {
    if (index < 0 || index >= this.count || this.mode === "build") return;
    this.close();
    this.page = Math.floor(index / this.groupSize);
    this.selected = index;
  }
  next(delta: number) {
    this.open((this.selected + delta + this.count) % this.count);
  }
  rotate(dx: number) {
    if (this.layout === "gallery") this.orbit += dx * 2.1;
    else this.rotation += dx;
  }
  advance(now: number, action?: string) {
    if (this.mode !== "build" || this.stage >= steps.length) return false;
    if (
      action &&
      (steps[this.stage][0] !== action || now - this.lastStep < 0.45)
    )
      return false;
    this.stage++;
    this.lastStep = now;
    if (this.stage === 6) {
      this.layout = "heart";
      this.heartUntil = now + 4.3;
    }
    return true;
  }
  tick(now: number, dt: number, reduced: boolean) {
    if (this.heartUntil && now >= this.heartUntil) this.setMode("free", now);
    if (this.inspecting || this.mode === "show" || this.layout === "heart")
      return;
    this.rotate(this.velocity * dt);
    this.velocity *= Math.exp(-4.2 * dt);
    if (this.hovered >= 0 || now < this.idleUntil) return;
    const pace = reduced ? 0.24 : 1;
    if (this.layout === "tree") {
      this.rotation +=
        dt *
        pace *
        (0.142 + 0.085 * Math.exp(-Math.max(0, now - this.started) / 6));
    } else if (this.layout === "gallery") {
      this.orbit += (dt * pace * this.visible) / 48;
    }
  }
}
