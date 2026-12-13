import { Music } from "./music";
const tracks = [
  ["Jingle Bells", "Frank Sinatra", "4YHKfqC22XGMujr9DaY2dY"],
  ["All I Want for Christmas Is You", "Mariah Carey", "0bYg9bo50gSsH3LtXe2SQn"],
  ["Last Christmas", "Wham!", "2yVRURlW6lq9HZOq6ON5vI"],
  ["White Christmas", "Bing Crosby", "4Zwt04D6mzQ9B91PqJ50ZD"],
  ["Jingle Bell Rock", "Bobby Helms", "7vQbuQcyTflfCIOu3Uzzya"],
];
const el = (id: string) => document.getElementById(id)!;
// Only the track ID crosses this boundary. No third-party script runs in the photo document.
function bridge(id: string) {
  return `<!doctype html><meta name="referrer" content="no-referrer"><style>body{margin:0}iframe{border:0}</style>
 <div id="player"></div><script>
 const send=(event)=>parent.postMessage(event,'*')
 window.onSpotifyIframeApiReady=api=>api.createController(document.getElementById('player'),{width:'100%',height:80,uri:'spotify:track:${id}'},ctrl=>{
  let played=false,position=0
  ctrl.addListener('ready',()=>{send('ready'); ctrl.play()})
  ctrl.addListener('playback_update',e=>{
    const d=e.data
    if(!d.isPaused && !d.isBuffering && d.position>0){played=true;send('playing')}
    if(played && d.duration>0 && (d.position>=d.duration-180 || (d.position<300 && position>d.duration-2000))){played=false;send('ended')}
    else if(played && d.isPaused)send('paused')
    position=d.position
  })
  window.addEventListener('message',e=>{if(e.source===parent){if(e.data==='play')ctrl.play();if(e.data==='pause')ctrl.pause()}})
 })
 </script><script src="https://open.spotify.com/embed/iframe-api/v1" onerror="send('error')"></script>`;
}
export function installPlaylist(notify: (s: string) => void) {
  const box = new Music(),
    audio = new Audio(),
    controls = el("jukebox"),
    panel = el("trackList");
  const local = new Map<number, string>();
  let sleep = 0;
  function reveal() {
    clearTimeout(sleep);
    sleep = 0;
    el("spotify").classList.remove("rest");
  }
  function recede() {
    if (!sleep)
      sleep = window.setTimeout(
        () => el("spotify").classList.add("rest"),
        4700,
      );
  }
  let index = 0,
    wanted = true,
    stream: HTMLIFrameElement | undefined,
    timeout = 0,
    mode: "local" | "web" | "bells" = "web";
  let playing = false,
    attempted = false;
  const offline = new URLSearchParams(location.search).get("music") === "local";
  function mark(value: boolean) {
    playing = value;
    el("music").setAttribute("aria-pressed", String(value));
    el("music").title = value ? "暂停音乐" : "播放音乐";
    el("music").setAttribute("aria-label", el("music").title);
    el("trackState").textContent =
      (value ? "正在播放" : wanted ? "轻点播放" : "已暂停") +
      " · " +
      (mode === "local"
        ? "本地音频"
        : mode === "web"
          ? "Spotify"
          : "铃儿响叮当 · 八音盒");
  }
  function cancel() {
    clearTimeout(timeout);
    stream?.remove();
    stream = undefined;
    audio.pause();
    audio.removeAttribute("src");
    box.stop();
  }
  function bells() {
    cancel();
    mode = "bells";
    mark(false);
    if (wanted)
      box.play(() => {
        if (wanted && mode === "bells") mark(true);
      });
  }
  function play() {
    if (!wanted) return;
    if (mode === "local") {
      void audio
        .play()
        .then(() => {
          if (mode === "local" && wanted) mark(true);
        })
        .catch((e) => {
          if (
            mode === "local" &&
            wanted &&
            e.name !== "NotAllowedError" &&
            e.name !== "AbortError"
          ) {
            notify("本地音频无法播放，已切换八音盒");
            bells();
          }
        });
    } else if (mode === "web") stream?.contentWindow?.postMessage("play", "*");
    else
      box.play(() => {
        if (wanted && mode === "bells") mark(true);
      });
  }
  const rows = tracks.map(([title, artist, id], i) => {
    const row = document.createElement("div");
    const btn = document.createElement("button");
    btn.innerHTML = "<span>" + title + "</span><small>" + artist + "</small>";
    btn.onclick = () => {
      wanted = true;
      start(i);
    };
    const link = document.createElement("a");
    link.href = "https://open.spotify.com/track/" + id;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "↗";
    link.title = "在 Spotify 打开 " + title;
    row.append(btn, link);
    el("songs").append(row);
    return btn;
  });
  function start(next: number) {
    index = (next + tracks.length) % tracks.length;
    cancel();
    reveal();
    attempted = false;
    rows.forEach((btn, i) =>
      btn.setAttribute("aria-current", String(i === index)),
    );
    if (local.has(index)) {
      mode = "local";
      mark(false);
      audio.src = local.get(index)!;
      play();
      return;
    }
    if (offline || !navigator.onLine) {
      bells();
      return;
    }
    mode = "web";
    mark(false);
    const embed = document.createElement("iframe");
    stream = embed;
    embed.title = "Spotify · " + tracks[index][0];
    embed.setAttribute(
      "sandbox",
      "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox",
    );
    embed.allow =
      "autoplay *; encrypted-media *; fullscreen *; picture-in-picture *; camera 'none'; microphone 'none'";
    // A data URL keeps this bridge on an opaque origin and lets the Spotify child retain its own origin.
    embed.src =
      "data:text/html;charset=utf-8," +
      encodeURIComponent(bridge(tracks[index][2]));
    el("spotify").append(embed);
    timeout = window.setTimeout(() => {
      if (stream === embed && !playing) bells();
    }, 10000);
  }
  window.addEventListener("message", (e) => {
    if (!stream || e.source !== stream.contentWindow) return;
    if (e.data === "ready" && !navigator.userActivation?.hasBeenActive) {
      // A browser may require an explicit play action even when the player loaded.
      clearTimeout(timeout);
    }
    if (e.data === "error") bells();
    if (e.data === "playing") {
      clearTimeout(timeout);
      wanted = true;
      mark(true);
      recede();
    }
    if (e.data === "paused") {
      wanted = false;
      mark(false);
    }
    if (e.data === "ended" && wanted) start(index + 1);
  });
  audio.onended = () => {
    if (wanted && mode === "local") start(index + 1);
  };
  el("music").onclick = () => {
    if (playing) {
      wanted = false;
      clearTimeout(timeout);
      audio.pause();
      box.stop();
      stream?.contentWindow?.postMessage("pause", "*");
      mark(false);
    } else {
      wanted = true;
      play();
      if (mode === "web") {
        reveal();
        panel.hidden = false;
      }
    }
  };
  el("playlist").onclick = () => {
    panel.hidden = !panel.hidden;
  };
  el("boxOnly").onclick = () => {
    wanted = true;
    bells();
  };
  el("trackClose").onclick = () => (panel.hidden = true);
  const upload = el("musicFiles") as HTMLInputElement;
  upload.onchange = () => {
    const files = Array.from(upload.files ?? []).slice(0, tracks.length);
    if (!files.length) return;
    const simple = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    let first = -1;
    const ordered = files.map((f) =>
      tracks.findIndex(([title]) => simple(f.name).includes(simple(title))),
    );
    const available = tracks
      .map((_, i) => (i + index) % tracks.length)
      .filter((i) => !ordered.includes(i));
    files.forEach((file, i) => {
      const slot = ordered[i] < 0 ? available.shift()! : ordered[i];
      if (first < 0) first = slot;
      if (local.has(slot)) URL.revokeObjectURL(local.get(slot)!);
      local.set(slot, URL.createObjectURL(file));
      rows[slot].querySelector("small")!.textContent = "本地 · " + file.name;
    });
    upload.value = "";
    wanted = true;
    start(first);
  };
  const unlock = (e: Event) => {
    if (
      controls.contains(e.target as Node) ||
      el("music").contains(e.target as Node) ||
      el("playlist").contains(e.target as Node)
    )
      return;
    panel.hidden = true;
    if (!wanted || playing) return;
    play();
    if (mode === "web" && !attempted) {
      const current = stream;
      attempted = true;
      window.setTimeout(() => {
        if (stream === current && mode === "web" && !playing && wanted) bells();
      }, 7300);
    }
  };
  document.addEventListener("pointerdown", unlock);
  document.addEventListener("keydown", unlock);
  document.addEventListener("click", unlock);
  start(0);
  return {
    ping: (step: number) => {
      if (mode === "bells") box.ping(step);
    },
  };
}
