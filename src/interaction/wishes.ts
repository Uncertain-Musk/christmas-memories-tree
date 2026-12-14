import { wishContent, WishBook } from "./book";
import type { Collection } from "../cards/card";
import type { Experience } from "./state";

const el = (id: string) => document.getElementById(id)!;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const locations = [
  [
    [0.165, 0.26],
    [0.815, 0.21],
    [0.095, 0.46],
    [0.88, 0.44],
    [0.235, 0.59],
    [0.765, 0.62],
  ],
  [
    [0.13, 0.197],
    [0.87, 0.259],
    [0.2, 0.36],
    [0.92, 0.42],
    [0.065, 0.52],
    [0.915, 0.56],
  ],
];
const seconds = 3.55;
export function wishes(
  data: Collection,
  s: Experience,
  ping: (n: number) => void,
  chime: () => void,
) {
  const { wishes, finale, key, threshold, letter } = wishContent(data);
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? "[]");
  } catch {}
  const book = new WishBook(wishes.length, threshold, saved);
  s.finaleSeconds = seconds * finale.length + 1.2;
  const root = el("constellation"),
    crown = el("crown"),
    stanza = el("stanza"),
    mail = el("mail") as HTMLDialogElement;
  const totalPages = Math.ceil(wishes.length / 6);
  let page = 0,
    timer = 0,
    active = false,
    heartAt = -1,
    line = -1,
    showLetter = false;
  const pos = Array.from({ length: 7 }, () => ({ x: -1, y: -1 }));
  const buttons = Array.from({ length: 6 }, (_, i) => {
    const b = document.createElement("button");
    b.className = "spark";
    b.style.setProperty("--delay", -i * 0.83 + "s");
    b.style.setProperty("--period", 2.26 + ((i * 7) % 5) * 0.18 + "s");
    b.onclick = () => select(i);
    el("sparks").append(b);
    return b;
  });
  el("starHelp").textContent =
    "轻点树旁蓝白色的星，或用食指瞄准后捏合。收集 " +
    threshold +
    " 颗不同的星，就能摘下树顶星读信。点「星愿」可重读或换一片星空。进度保存在当前浏览器。";
  function layout() {
    const coords = locations[+(innerWidth / innerHeight < 0.87)];
    buttons.forEach((b, i) => {
      const [x, y] = coords[i];
      pos[i].x = x;
      pos[i].y = y;
      b.style.left = x * 100 + "%";
      b.style.top = y * 100 + "%";
    });
  }
  addEventListener("resize", layout);
  layout();
  function render() {
    buttons.forEach((b, i) => {
      const id = page * 6 + i;
      b.hidden = id >= wishes.length;
      b.classList.toggle("gold", book.read.has(id));
      b.setAttribute(
        "aria-label",
        (book.read.has(id) ? "重读星愿 " : "摘取星愿 ") + (id + 1),
      );
    });
    el("album").querySelector("span")!.textContent =
      "星愿 " + book.read.size + " / " + wishes.length;
    crown.classList.toggle("lit", book.unlocked);
    crown.title = book.unlocked
      ? "摘下树顶的信"
      : "再摘 " + (threshold - book.read.size) + " 颗星读信";
  }
  render();
  function nextPage() {
    page = (page + 1) % totalPages;
    render();
  }
  function popup(i: number, headline: string, text: string, small: string) {
    clearTimeout(timer);
    const b = i === 6 ? crown : buttons[i];
    stanza.hidden = false;
    stanza.querySelector("small")!.textContent = headline;
    stanza.querySelector("p")!.textContent = text;
    stanza.querySelector("em")!.textContent = small;
    if (!motion.matches) {
      const p = pos[i];
      const dx = (p.x - 0.5) * innerWidth,
        dy = (p.y - 0.45) * innerHeight;
      const star = document.createElement("i");
      star.className = "flying";
      root.append(star);
      const fly = star.animate(
        [
          { transform: "translate(" + dx + "px," + dy + "px) scale(.35)" },
          {
            transform:
              "translate(" +
              dx * 0.25 +
              "px," +
              (dy * 0.5 - 36) +
              "px) scale(1.2) rotate(100deg)",
          },
          {
            transform: "translate(0,-44px) scale(.4) rotate(185deg)",
            opacity: 0,
          },
        ],
        { duration: 670, easing: "ease-out" },
      );
      fly.onfinish = () => star.remove();
      stanza.animate(
        [
          { opacity: 0, transform: "translate(-50%,-42%) scale(.82)" },
          { opacity: 1, transform: "translate(-50%,-50%)" },
        ],
        { duration: 600, delay: 260, fill: "backwards" },
      );
      b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
    }
    timer = window.setTimeout(() => {
      if (!motion.matches && !stanza.hidden) {
        for (let j = 0; j < 14; j++) {
          const mote = document.createElement("i");
          mote.className = "mote";
          const u = j / 13 - 0.5;
          mote.style.left = 50 + u * 65 + "%";
          root.append(mote);
          const wave = mote.animate(
            [
              { transform: "translateY(20px)", opacity: 0 },
              { opacity: 1, offset: 0.24 },
              {
                transform:
                  "translate(" +
                  u * 140 +
                  "px," +
                  (-64 - ((j * 31) % 67)) +
                  "px)",
                opacity: 0,
              },
            ],
            {
              duration: 850 + 17 * j,
              delay: (j * 43) % 170,
              easing: "ease-out",
              fill: "both",
            },
          );
          wave.onfinish = () => mote.remove();
        }
        stanza.animate(
          [
            { opacity: 1 },
            {
              opacity: 0,
              filter: "blur(9px)",
              transform: "translate(-50%,-62%)",
            },
          ],
          { duration: 650 },
        );
      }
      timer = window.setTimeout(() => {
        stanza.hidden = true;
        if (
          i !== 6 &&
          buttons.every((b, j) => b.hidden || book.read.has(6 * page + j)) &&
          book.read.size < wishes.length
        )
          nextPage();
      }, 680);
    }, 4200);
  }
  function dialog(isLetter: boolean) {
    showLetter = isLetter;
    mail.classList.toggle("letter", isLetter);
    stanza.hidden = true;
    clearTimeout(timer);
    el("postmark").textContent = isLetter
      ? "A letter for you"
      : "Christmas wishes";
    el("mailTitle").textContent = isLetter ? "树顶的信" : "收集的星愿";
    el("mailText").textContent = isLetter
      ? letter
      : (book.unlocked
          ? "树顶星已点亮，信已送达。"
          : "再摘 " +
            (threshold - book.read.size) +
            " 颗不同的星，就能读到树顶的信。") +
        "\n第 " +
        (page + 1) +
        " 片星空 · 共 " +
        totalPages +
        " 片";
    const kept = el("kept");
    kept.replaceChildren();
    if (!isLetter)
      for (const id of book.read) {
        const p = document.createElement("p");
        p.textContent = "✦　" + wishes[id];
        kept.append(p);
      }
    kept.scrollTop = 0;
    el("turnSky").hidden = isLetter || totalPages === 1;
    el("seal").textContent = isLetter
      ? "把信收好"
      : book.unlocked
        ? "读信"
        : "去摘星";
    if (!mail.open) mail.showModal();
    mail.scrollTop = 0;
  }
  el("turnSky").onclick = () => {
    nextPage();
    mail.close();
  };
  el("seal").onclick = () => {
    if (book.unlocked && !showLetter) dialog(true);
    else mail.close();
  };
  el("album").onclick = () => dialog(false);
  crown.onclick = () => select(6);
  function select(i: number) {
    if (!active || mail.open) return;
    if (i === 6) {
      if (book.unlocked) {
        chime();
        dialog(true);
      } else
        popup(
          i,
          "树顶藏着一封信",
          "再摘 " + (threshold - book.read.size) + " 颗星，就能打开。",
          "轻点树旁蓝白色的星",
        );
      return;
    }
    const id = 6 * page + i;
    if (!wishes[id]) return;
    const was = book.unlocked;
    if (book.collect(id)) {
      try {
        localStorage.setItem(key, JSON.stringify([...book.read]));
      } catch {}
      render();
    }
    if (!was && book.unlocked) {
      s.resetView();
      chime();
    } else ping(i);
    popup(
      i,
      "星愿  ·  " + String(id + 1).padStart(2, "0"),
      wishes[id],
      !was && book.unlocked
        ? "树顶星亮了，去摘下那封信吧"
        : !book.unlocked
          ? "再摘 " + (threshold - book.read.size) + " 颗星，打开树顶的信"
          : "✦  已收藏  " + book.read.size + " / " + wishes.length,
    );
  }
  function target(x: number, y: number) {
    if (!active) return -1;
    let best = Math.min(45, innerWidth * 0.086),
      hit = -1;
    pos.forEach((p, i) => {
      if (i === 6 ? crown.hidden : buttons[i].hidden) return;
      const d = Math.hypot((x - p.x) * innerWidth, (y - p.y) * innerHeight);
      if (d < best) {
        hit = i;
        best = d;
      }
    });
    return hit < 0 ? -1 : s.count + hit;
  }
  function update(t: number, top: { x: number; y: number }) {
    const visible = s.mode === "free" && s.layout === "tree" && !s.inspecting;
    if (active !== visible) {
      active = visible;
      root.hidden = !active;
      if (!active) {
        stanza.hidden = true;
        clearTimeout(timer);
      }
    }
    if (active && (pos[6].x !== top.x || pos[6].y !== top.y)) {
      pos[6].x = top.x;
      pos[6].y = top.y;
      crown.hidden =
        top.x < 0.02 || top.x > 0.98 || top.y < 0.04 || top.y > 0.94;
      crown.style.transform =
        "translate(" +
        top.x * innerWidth +
        "px," +
        top.y * innerHeight +
        "px) translate(-50%,-50%)";
    }
    if (s.layout === "heart") {
      if (heartAt < 0) heartAt = t;
      const cue =
        s.mode === "show"
          ? finale.length - 1
          : Math.floor(Math.max(0, t - heartAt - 0.64) / seconds) %
            finale.length;
      if (cue !== line) {
        const p = el("wish");
        p.textContent = finale[cue];
        if (!motion.matches && line !== -1)
          p.animate(
            [
              { opacity: 0, filter: "blur(5px)", transform: "translateY(6px)" },
              { opacity: 1, filter: "none", transform: "none" },
            ],
            { duration: 720 },
          );
        line = cue;
      }
    } else heartAt = line = -1;
  }
  return { target, select, update };
}
