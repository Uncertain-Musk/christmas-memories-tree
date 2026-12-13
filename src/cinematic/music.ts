// An original eight-bar miniature. Short upper partials give each key its glassy attack.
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
  private schedule() {
    const melody = [
      81, 0, 76, 78, 0, 73, 74, 78, 83, 81, 0, 0, 80, 0, 76, 73, 71, 73, 69, 0,
      76, 0, 0, 0, 78, 0, 81, 85, 0, 83, 81, 76, 78, 74, 0, 0, 73, 76, 80, 83,
      81, 80, 81, 0, 0, 0, 0, 0,
    ];
    const root = [50, 47, 52, 45, 42, 50, 52, 45];
    if (this.next < this.ctx!.currentTime) this.next = this.ctx!.currentTime;
    while (this.next < this.ctx!.currentTime + 0.3) {
      const i = this.beat % melody.length;
      if (melody[i]) this.note(melody[i], this.next, 0.063, 2.8, true);
      const bass = root[Math.floor(i / 6)];
      this.note(
        bass + [0, 7, 14, 19, 14, 7][i % 6],
        this.next,
        i % 6 ? 0.033 : 0.075,
        3.3,
      );
      this.next += 0.415;
      this.beat++;
    }
  }
  async toggle() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    if (this.active) {
      clearInterval(this.timer);
      this.active = false;
      await this.ctx.suspend();
      return;
    }
    await this.ctx.resume();
    this.active = true;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 130);
  }
}
