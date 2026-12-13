// Music-box arrangement of the traditional Jingle Bells refrain. Short upper partials give each key its glassy attack.
export class Music {
  private ctx?: AudioContext;
  private master?: GainNode;
  private beat = 0;
  private next = 0;
  private timer?: number;
  active = false;
  private note(
    midi: number,
    when: number,
    level: number,
    duration: number,
    bell = false,
  ) {
    const ctx = this.ctx!;
    for (const [partial, gain] of bell
      ? [
          [1, 1],
          [2.01, 0.34],
          [3.98, 0.15],
          [6.02, 0.05],
        ]
      : [
          [1, 1],
          [2, 0.26],
          [3, 0.07],
        ]) {
      const o = ctx.createOscillator(),
        envelope = ctx.createGain();
      o.frequency.value = 440 * 2 ** ((midi - 69) / 12) * partial;
      envelope.gain.setValueAtTime(0.00001, when);
      envelope.gain.exponentialRampToValueAtTime(level * gain, when + 0.016);
      envelope.gain.exponentialRampToValueAtTime(
        0.00001,
        when + duration / Math.sqrt(partial),
      );
      o.connect(envelope).connect(this.master!);
      o.start(when);
      o.stop(when + duration + 0.1);
    }
  }
  ping(step = 0) {
    if (this.active)
      this.note(
        [81, 85, 88, 90, 93, 97][step % 6],
        this.ctx!.currentTime,
        0.055,
        2.25,
        true,
      );
  }
  blessing() {
    if (!this.active) return;
    const start = this.ctx!.currentTime;
    [72, 76, 79, 84, 88, 91, 96, 79, 84, 88].forEach((n, i) =>
      this.note(
        n,
        start + [0.07, 0.29, 0.54, 0.73, 0.96, 1.15, 1.34, 1.38, 1.46, 1.75][i],
        0.034,
        3.25,
        true,
      ),
    );
  }
  wish() {
    if (!this.active) return;
    const start = this.ctx!.currentTime;
    [72, 79, 84, 88, 91, 96, 91, 100].forEach((n, i) =>
      this.note(
        n,
        start + [0, 0.12, 0.23, 0.34, 0.5, 0.79, 1.27, 1.82][i],
        0.044,
        2.65,
        true,
      ),
    );
  }
  private schedule() {
    const melody = [
      76, 76, 76, 0, 76, 76, 76, 0, 76, 79, 72, 74, 76, 0, 0, 0, 77, 77, 77, 77,
      77, 76, 76, 76, 76, 74, 74, 76, 74, 0, 79, 0, 76, 76, 76, 0, 76, 76, 76,
      0, 76, 79, 72, 74, 76, 0, 0, 0, 77, 77, 77, 77, 77, 76, 76, 76, 79, 79,
      77, 74, 72, 0, 0, 0,
    ];
    const root = [
      48, 48, 48, 48, 53, 48, 55, 55, 48, 48, 48, 48, 53, 48, 55, 48,
    ];
    if (this.next < this.ctx!.currentTime) this.next = this.ctx!.currentTime;
    while (this.next < this.ctx!.currentTime + 0.3) {
      // Follow the refrain with a quieter 6/8 music-box setting of Silent Night.
      const night = [
        79, 0, 81, 79, 76, 0, 79, 0, 81, 79, 76, 0, 86, 0, 86, 83, 0, 0, 84, 0,
        84, 79, 0, 0, 81, 0, 81, 84, 83, 81, 79, 0, 81, 79, 76, 0, 81, 0, 81,
        84, 83, 81, 79, 0, 81, 79, 76, 0, 86, 0, 86, 89, 86, 83, 84, 0, 88, 0,
        0, 0, 84, 79, 76, 79, 77, 74, 72, 0, 0, 0, 0, 0,
      ];
      const bar = this.beat % (melody.length + night.length);
      if (bar >= melody.length) {
        const n = bar - melody.length;
        if (night[n]) this.note(night[n], this.next, 0.046, 3.6, true);
        const low = [48, 48, 43, 48, 53, 48, 53, 48, 43, 48, 43, 48][
          Math.floor(n / 6)
        ];
        this.note(
          low + [0, 7, 12, 19, 12, 7][n % 6],
          this.next,
          n % 6 ? 0.023 : 0.053,
          3.6,
        );
        this.next += 0.395;
        this.beat++;
        continue;
      }
      const i = bar;
      if (melody[i]) this.note(melody[i], this.next, 0.063, 2.8, true);
      const bass = root[Math.floor(i / 4)];
      this.note(
        bass + [0, 7, 12, 19][i % 4],
        this.next,
        i % 4 ? 0.033 : 0.075,
        3.3,
      );
      this.next += 0.31;
      this.beat++;
    }
  }
  play(onStarted: () => void) {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.68;
      this.master.connect(this.ctx.destination);
      const delay = this.ctx.createDelay(),
        wet = this.ctx.createGain();
      delay.delayTime.value = 0.214;
      wet.gain.value = 0.14;
      this.master.connect(delay).connect(wet).connect(this.ctx.destination);
    }
    const ctx = this.ctx;
    if (this.active) {
      onStarted();
      return;
    }
    void ctx
      .resume()
      .then(() => {
        if (this.ctx !== ctx || this.active || ctx.state !== "running") return;
        this.active = true;
        this.schedule();
        this.timer = window.setInterval(() => this.schedule(), 130);
        onStarted();
      })
      .catch(() => {});
  }
  stop() {
    clearInterval(this.timer);
    this.active = false;
    if (this.ctx) void this.ctx.close();
    this.ctx = undefined;
    this.beat = this.next = 0;
  }
}
export function startMusicBox() {
  const music = new Music(),
    button = document.getElementById("music")!;
  let wanted = true;
  function render() {
    button.setAttribute("aria-pressed", String(music.active));
    button.title = music.active ? "暂停八音盒" : "播放八音盒";
    button.setAttribute("aria-label", button.title);
  }
  function attempt() {
    if (!wanted || music.active || !window.AudioContext) return;
    music.play(render);
  }
  function unlock(e: Event) {
    if (!button.contains(e.target as Node)) attempt();
  }
  button.onclick = () => {
    wanted = !music.active;
    if (wanted) attempt();
    else music.stop();
    render();
  };
  for (const type of ["pointerdown", "touchend", "click", "keydown"])
    document.addEventListener(type, unlock, { passive: true });
  render();
  attempt();
  return music;
}
