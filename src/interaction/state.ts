export type Mode = "free" | "build" | "show";
export type Layout = "tree" | "gallery" | "heart";
export const steps = [
  ["wake", "唤醒", "张开一只手，掌心朝向镜头"],
  ["grow", "生长", "向上托起手掌，让回忆生长"],
  ["snap", "星河", "打个响指，展开星云画廊"],
  ["heart", "祝福", "双手比心，送出祝福"],
];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
export const approach = (a: number, b: number, k: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-dt * k));
export const VIEW_TILT = (4 * Math.PI) / 180;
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
  lift = 0;
  elevation = 0;
  azimuth = 0;
  resetView() {
    this.hovered = -1;
    if (this.inspecting) {
      this.yaw = this.pitch = 0;
      this.zoom = 1;
      this.back = false;
      this.releaseHand();
      return;
    }
    this.elevation = this.azimuth = this.velocity = 0;
    this.treeZoom = 1;
  }
  rotation = 0;
  velocity = 0;
  dragging = false;
  private dragSpeed = 0;
  private movedAt = 0;
  beginDrag(at: number) {
    this.dragging = true;
    this.velocity = this.dragSpeed = 0;
    this.movedAt = at;
  }
  dragBy(delta: number, at: number) {
    const dt = clamp(at - this.movedAt, 1 / 240, 0.14);
    this.movedAt = at;
    this.rotate(delta);
    const v = clamp(delta / dt, -6, 6);
    if (this.dragSpeed * v < 0) this.dragSpeed = 0;
    this.dragSpeed = approach(this.dragSpeed, v, 22, dt);
  }
  endDrag(at: number, coast: boolean) {
    this.dragging = false;
    this.velocity =
      coast && at - this.movedAt < 0.104 ? this.dragSpeed * 0.49 : 0;
    this.idleUntil = at + 1.6;
  }
  orbit = 0;
  get galleryAngle() {
    return (-this.orbit * 2 * Math.PI) / this.visible;
  }
  page = 0;
  stage = 0;
  started = 0;
  lastStep = 0;
  heartUntil = 0;
  finaleSeconds = 8.2;
  showCard = -1;
  wishAt = -Infinity;
  celebrate(now: number) {
    if (this.mode !== "free" || this.inspecting || now - this.wishAt < 4.8)
      return false;
    this.wishAt = now;
    return true;
  }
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
    if (mode === "show" && this.showCard >= 0)
      this.page = Math.floor(this.showCard / this.groupSize);
    this.layout = "tree";
    this.stage = 0;
    this.lift = 0;
    this.resetView();
    this.started = now;
    this.lastStep = now;
    this.rotation = 0;
    this.velocity = 0;
    this.dragging = false;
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
    this.resetView();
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
    this.chooseView(this.yaw);
  }
  private chooseView(angle: number) {
    if (this.back) return;
    // Crossing neutral holds the last print until the opposite tilt.
    if (angle >= VIEW_TILT) this.view = 1;
    if (angle <= -VIEW_TILT) this.view = 0;
  }
  spinCard(x: number, y: number) {
    this.yaw = x;
    this.pitch = y;
    if (Math.cos(x) > 0 && Math.cos(y) > 0)
      this.chooseView(Math.atan2(Math.sin(x), Math.cos(x)));
  }
  switchView() {
    this.pitch = 0;
    this.back = false;
    this.view = 1 - this.view;
    this.yaw = 0;
  }
  close() {
    this.wishAt = -Infinity;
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
    // A positive drag must carry the nearest card right: x = sin((i - orbit)*step).
    if (this.layout === "gallery")
      this.orbit -= (dx * this.visible) / (2 * Math.PI);
    else if (this.layout === "tree") this.rotation += dx;
    else this.azimuth += dx;
  }
  advance(now: number, action?: string) {
    if (this.mode !== "build" || this.stage >= steps.length) return false;
    if (action && steps[this.stage][0] !== action) return false;
    this.stage++;
    this.lastStep = now;

    if (this.stage === 2) this.idleUntil = now + 0.65;
    if (this.stage === 3) {
      this.layout = "gallery";
      this.treeZoom = 1;
      this.velocity = 0;
      this.idleUntil = 0;
    }
    if (this.stage === steps.length) {
      this.layout = "heart";
      this.heartUntil = now + this.finaleSeconds;
    }
    return true;
  }
  tick(now: number, dt: number, reduced: boolean) {
    if (this.heartUntil && now >= this.heartUntil) this.setMode("free", now);
    if (this.inspecting || this.mode === "show") return;
    if (this.dragging) return;
    const decay = Math.exp(-6.4 * dt);
    this.rotate((this.velocity * (1 - decay)) / 6.4);
    this.velocity *= decay;
    if (this.hovered >= 0 || now < this.idleUntil) return;
    const pace = reduced ? 0.24 : 1;
    if (this.layout === "tree") {
      this.rotation +=
        dt *
        pace *
        (0.142 + 0.085 * Math.exp(-Math.max(0, now - this.started) / 6));
    } else if (this.layout === "gallery") {
      this.orbit += (dt * pace * this.visible) / 34;
    }
  }
}
