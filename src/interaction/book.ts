export type WishSettings = {
  progressId?: string;
  wishes?: string[];
  finale?: string[];
  letter?: string;
  unlockAfter?: number;
};
const winter = [
  "愿第一场雪，落在你有空看它的那天。",
  "愿你回家时，刚好赶上热汤出锅。",
  "愿明早醒来，有一条让你笑的消息。",
  "愿你有说走就走的车票，也有等你回家的灯。",
  "愿这个冬天，围巾和拥抱都够长。",
  "愿你攒了很久的假期，终于派上用场。",
  "愿你能睡到自然醒，窗外正好有阳光。",
  "愿你拍下的每一张笑脸，都有人替你也拍一张。",
  "愿你赶上末班车，也赶得上晚霞。",
  "愿今晚的烦心事，明早只剩雪地上的小脚印。",
  "愿你喜欢的那家小店，明年还在老地方。",
  "愿你想分享的琐碎，都有人认真听完。",
  "愿你偶尔迷路，也能遇见漂亮的风景。",
  "愿你有一天，能把收藏夹里的远方走一遍。",
  "愿今天有人记得，你的热可可要多放一颗棉花糖。",
  "愿你在最忙的一周，也有一个慢悠悠的下午。",
  "愿你说出心愿的时候，刚好有流星经过。",
  "愿你收到久别的问候，和一句真心的想念。",
  "愿你走进新一年，仍然喜欢镜子里的自己。",
  "愿你一抬头，就能认出属于你的那颗星。",
  "愿所有没来得及的拥抱，都能补上。",
  "愿你有勇气推开那扇想了很久的门。",
  "愿普通的星期三，也有值得庆祝的小事。",
  "愿来年拆礼物时，你已经拥有了今天许下的心愿。",
];
// Leave room for the heart to form, then give longer sentences more reading time.
export function heartTiming(lines: string[]) {
  let duration = 0;
  const starts = lines.map((text) => {
    const at = duration;
    duration += Math.max(3.55, Array.from(text.trim()).length * 0.25 + 0.75);
    return at;
  });
  return {
    seconds: duration + 1.2,
    cue(elapsed: number, loop: boolean) {
      const time = Math.max(0, elapsed - 0.64);
      const position = loop ? time % duration : time;
      return starts.filter((start) => position >= start).length - 1;
    },
  };
}
export function wishContent(
  data: WishSettings & {
    wish: string;
    title: string;
    cards: { caption?: string; wish: string }[];
  },
) {
  const wishes = data.wishes?.length ? data.wishes : winter;
  const finale = data.finale?.length
    ? data.finale
    : ["愿新的一年，", "多些开怀大笑的日子。", data.wish];
  const letter =
    data.letter ||
    "给摘下这颗星的你，\n\n这棵树上，最后一颗星里藏着一封信。你读到这里的时候，八音盒也许已经转了好几圈。\n\n愿你在新的一年里，常有这样几分钟，能把一首喜欢的曲子从头听到尾。\n\n圣诞快乐。";
  const threshold = Math.min(
    wishes.length,
    Math.max(1, Math.floor(data.unlockAfter ?? 5)),
  );
  // Keep only a collection-specific key and integer indices on disk.
  let hash = 2166136261;
  for (const ch of JSON.stringify([
    data.title,
    wishes,
    letter,
    finale,
    data.cards.map((c) => [c.caption, c.wish]),
  ]))
    hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return {
    wishes,
    finale,
    letter,
    threshold,
    key: "tree.wishes." + (data.progressId || (hash >>> 0).toString(36)),
  };
}
export class WishBook {
  read = new Set<number>();
  readonly count: number;
  readonly threshold: number;
  constructor(count: number, threshold: number, source: unknown) {
    this.count = count;
    this.threshold = threshold;
    if (Array.isArray(source)) for (const n of source) this.collect(n);
  }
  get unlocked() {
    return this.read.size >= this.threshold;
  }
  collect(i: number) {
    if (!Number.isInteger(i) || i < 0 || i >= this.count || this.read.has(i))
      return false;
    this.read.add(i);
    return true;
  }
}
