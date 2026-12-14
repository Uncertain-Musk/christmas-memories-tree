// Original miniature landscapes. Paint far, middle and near scenery separately.
async function illustrate(i, c, fonts) {
  const result = {},
    canvas = document.createElement("canvas"),
    g = canvas.getContext("2d");
  canvas.width = 1000;
  canvas.height = 1500;
  const save = (k) => {
    result[k] = canvas.toDataURL("image/webp", 0.94);
    g.clearRect(0, 0, 1000, 1500);
  };
  let seed = 73 + i,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gold = "#ffdf9c",
    milk = "#fff3ce",
    dark = "#142035",
    ink = "#101625",
    pink = "#f9b7af";
  const rect = (x, y, w, h, f) => {
    g.fillStyle = f;
    g.fillRect(x, y, w, h);
  };
  function oval(x, y, r, h, f, a = 0) {
    g.fillStyle = f;
    g.beginPath();
    g.ellipse(x, y, r, h, a, 0, 7);
    g.fill();
  }
  function path(d, f, s, w = 2) {
    let p = new Path2D(d);
    if (f) {
      g.fillStyle = f;
      g.fill(p);
    }
    if (s) {
      g.strokeStyle = s;
      g.lineWidth = w;
      g.stroke(p);
    }
  }
  function shade(y, h, ...colors) {
    let v = g.createLinearGradient(0, y, 0, y + h);
    colors.forEach((c, j) => v.addColorStop(j / (colors.length - 1), c));
    return v;
  }
  function glow(x, y, r, f) {
    let v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, f);
    v.addColorStop(1, "transparent");
    oval(x, y, r, r, v);
  }
  function light(x, y, r) {
    glow(x, y, 9 * r, "#ffb34d8c");
    oval(x, y, r, r, milk);
  }
  function bloom(x, y, r) {
    for (let j = 0; j < 5; j++) {
      let a = j * 1.257 + Math.sin(x);
      oval(
        x + r * 0.54 * Math.cos(a),
        y + r * 0.54 * Math.sin(a),
        0.57 * r,
        0.36 * r,
        [milk, pink, "#e3848b"][j % 3],
        a,
      );
    }
    oval(x, y, r * 0.21, r * 0.21, gold);
  }
  function city(base, snow = false) {
    for (let x = -10; x < 1030; ) {
      let w = 40 + rand() * 120,
        y = base - 80 - rand() * 330;
      rect(x, y, w, 1500 - y, rand() > 0.5 ? dark : "#243045");
      if (snow) rect(x, y, w, 11, "#c2d9ed");
      for (let k = x + 14; k < x + w - 10; k += 22)
        for (let h = y + 20; h < base; h += 35)
          if (rand() > 0.54) rect(k, h, 9, 16, rand() > 0.6 ? gold : "#a67557");
      x += w;
    }
  }
  function branch(x, y, dir, n) {
    if (!n) return;
    let dx = Math.cos(dir) * n * 39,
      dy = Math.sin(dir) * n * 33;
    path(
      "M" +
        x +
        " " +
        y +
        "q" +
        dx * 0.4 +
        " " +
        (dy * 0.65 + 12) +
        " " +
        dx +
        " " +
        dy,
      null,
      "#422239",
      n * n * 1.3,
    );
    if (n < 4)
      for (let j = 0; j < 9; j++)
        bloom(
          x + dx + rand() * 105 - 50,
          y + dy + rand() * 92 - 46,
          6 + rand() * 22,
        );
    branch(x + dx, y + dy, dir - 0.22 - rand() * 0.44, n - 1);
    branch(x + dx, y + dy, dir + 0.25 + rand() * 0.35, n - 1);
  }
  function tower(x, y) {
    rect(x - 9, y, 18, 630, ink);
    rect(x - 2, y - 130, 4, 140, gold);
    for (let j = 0; j < 6; j++)
      rect(
        x - 40 + j * 3,
        y + j * 12,
        80 - j * 6,
        9,
        [pink, milk, "#69cdf3"][j % 3],
      );
    light(x, y - 130, 5);
  }
  const palette = [
    ["#271635", "#a65073", "#ffd7b1"],
    ["#251723", "#8e4840", "#ffc17b"],
    ["#062d39", "#157369", "#efcc78"],
    ["#1f2048", "#ac5560", "#ffb258"],
    ["#13223c", "#386778", "#ffd1a1"],
    ["#100f35", "#39336a", "#e9828c"],
    ["#0c1b32", "#27537b", "#b7e1f4"],
    ["#0c1533", "#343561", "#c1806a"],
  ][i];
  rect(0, 0, 1000, 1500, shade(0, 1010, ...palette));
  for (let j = 0; j < 480; j++)
    oval(rand() * 1000, rand() * 885, rand() * 2.4, 1.7, "#fff5c677");
  for (let j = 0; j < 35000; j++)
    rect(
      rand() * 1000,
      rand() * 1500,
      2,
      2,
      rand() > 0.5 ? "#ffffff0a" : "#0505220d",
    );
  const sx = [680, 770, 745, 670, 731, 260, 750, 718][i];
  glow(sx, 754, 354, "#ffd0759c");
  oval(sx, 754, i === 3 ? 122 : 81, i === 3 ? 122 : 81, milk);
  if (i === 3 || i === 0 || i === 4) {
    for (let k = 0; k < 4; k++) {
      g.save();
      g.translate(0, k * 41);
      path(
        "M0 823 Q120 701 255 850 T570 894 Q842 945 1000 765 V1500 H0Z",
        ["#ae6770", "#804662", "#563851", dark][k],
      );
      g.restore();
    }
  } else if (i !== 2) city(1240, i === 6);
  save("horizon");
  if (i === 0 || i === 3) {
    rect(0, 948, 1000, 552, shade(948, 550, palette[2], palette[1], dark));
    for (let j = 0; j < 1600; j++) {
      let y = rand(),
        x = rand() * 1000;
      rect(
        x,
        950 + y * 550,
        rand() * (18 + 65 * y),
        1 + rand() * 4,
        Math.abs(x - sx) < rand() * (43 + y * 185) ? "#fff1b9bc" : "#2e265856",
      );
    }
    if (!i) {
      path(
        "M-30 1270 Q420 792 1040 1130 L1040 1250 Q450 920 -30 1410Z",
        ink,
        gold,
        5,
      );
      path("M-30 1190 Q420 712 1040 1050", null, ink, 13);
      for (let j = 0; j <= 24; j++) {
        let a = j / 24,
          x = 900 * a + 170 * a * a - 30,
          y = 1190 - 956 * a + 816 * a * a;
        rect(x, y - 13, 9, 103, ink);
        if (j % 4 === 1) light(x, y - 20, 10);
      }
    }
  } else if (i === 1 || i === 7) {
    for (let x of [72, 895]) rect(x, 0, 33, 1180, ink);
    rect(0, 865, 1000, 30, ink);
    for (let j = 0; j < 60; j++)
      light(rand() * 1000, 920 + rand() * 200, rand() * 5);
    rect(0, 1100, 1000, 400, shade(1100, 390, "#a96242", "#532630", "#241624"));
    for (let j = 0; j < 200; j++)
      rect(rand() * 1000, 1100 + rand() * 400, rand() * 220, 2, "#ffdc9c18");
  } else if (i === 2) {
    rect(0, 850, 1000, 650, shade(850, 650, "#297881", "#144056"));
    path(
      "M-100 1500L305 870H695L1100 1500M80 1220H920M500 870V1220",
      null,
      milk,
      9,
    );
    for (let j = 0; j < 12; j++) rect(0, 901 + j * 9, 1000, 3, dark);
    for (let j = 0; j < 90; j++) rect(j * 12, 900, 3, 103, dark);
    rect(0, 894, 1000, 15, milk);
  } else if (i === 4) {
    for (let k = 0; k < 2; k++) {
      g.save();
      g.translate(10 - k * 40, 745 + k * 213);
      g.scale(0.87 + 0.2 * k, 0.85);
      rect(190, 80, 635, 400, "#842f2d");
      for (let x = 202; x < 810; x += 106) {
        rect(x, 126, 76, 224, gold);
        for (let j = 0; j < 8; j++) rect(x + j * 10, 126, 3, 224, "#592335");
      }
      path(
        "M-10 18Q170 106 345 -61H650Q833 93 1010 18Q965 137 500 155Q46 138 -10 18Z",
        dark,
        gold,
        5,
      );
      path("M58 83Q455 199 955 82", null, "#269188", 20);
      g.restore();
    }
  } else if (i === 5) {
    tower(245, 783);
    city(1370);
    rect(0, 1210, 1000, 290, ink);
  } else {
    path(
      "M404 990 L598 990 L1200 1500 H-240Z",
      shade(990, 510, "#ffd2a8", "#819abc", "#284568"),
    );
    for (let j = 0; j < 5; j++) {
      let h = j * 68,
        x = 450 - j * 93;
      rect(x, 930 - h * 0.7, 9 + j * 2, 120 + h * 1.7, ink);
      light(x, 930 - h * 0.7, 10 + j * 4);
    }
  }
  save("vista");
  if (i === 0) {
    branch(-80, 590, 0.78, 5);
    for (let j = 0; j < 60; j++)
      oval(rand() * 990, 700 + rand() * 740, 6, 14, pink, rand() * 5);
  }
  if (i === 1) {
    for (let x of [305, 665]) {
      oval(x, 1250, 188, 45, "#261927");
      oval(x, 1228, 180, 41, "#f4c695");
      g.save();
      g.translate(x, 1070);
      oval(130, 66, 60, 52, milk, 0);
      oval(133, 66, 36, 31, "#814231");
      path(
        "M-135 0 Q-119 175 0 164 Q113 161 135 0Z",
        shade(0, 170, milk, "#cf8960"),
        milk,
        4,
      );
      oval(0, 0, 136, 40, milk);
      oval(0, 0, 122, 32, "#99542c");
      path(
        "M0 22 Q-100 -13 -41 -19 Q-12 -22 0 -8 Q29 -31 63 -11 Q79 1 0 22",
        milk,
      );
      path("M-17 -65 C-118 -172 63 -165 -16 -259", null, "#fff5cf74", 8);
      g.restore();
    }
  }

  if (i === 2) {
    for (let x of [329, 575]) {
      let y = x === 329 ? 1270 : 1170;
      oval(x, y + 85, 165, 32, "#0d243988");
      oval(x, y, 97, 97, shade(y - 98, 190, "#ffffa4", "#d6d93b", "#72932b"));
      g.save();
      g.translate(x, y);
      g.rotate(x === 329 ? 0.36 : -0.7);
      path("M-80 -55Q0 0 -79 54 M80 -55Q0 0 79 54", null, milk, 7);
      g.restore();
    }
  }
  if (i === 3) {
    path(
      "M-40 1110 Q321 1105 567 1270T1080 1365V1550H-40Z",
      shade(1110, 410, "#f3b079", "#924354"),
      milk,
      11,
    );
    for (let j = 0; j < 380; j++) {
      let x = rand() * 1000;
      oval(
        x,
        1080 + x * 0.3 + rand() * 60,
        rand() * 9,
        rand() * 4,
        "#ffeec2ac",
      );
    }
    path(
      "M212 917Q258 879 312 908Q273 891 212 917M267 906L275 813L319 894Z",
      ink,
    );
  }
  if (i === 4) {
    rect(0, 1300, 1000, 200, ink);
    for (let x = 0; x < 1020; x += 80) rect(x, 1220, 12, 140, ink);
    rect(0, 1210, 1000, 23, "#652427");
    branch(1080, 427, 2.31, 4);
  }
  if (i === 5) {
    oval(500, 1370, 402, 75, "#b07c71");
    rect(195, 1160, 610, 173, shade(1160, 175, "#ffcfc2", "#ce777e"));
    oval(500, 1330, 305, 58, "#ce777e");
    oval(500, 1160, 305, 65, milk);
    for (let j = 0; j < 11; j++) {
      let a = j * 0.571;
      oval(500 + 268 * Math.cos(a), 1137 + 52 * Math.sin(a), 32, 36, "#ba243c");
    }
    for (let x of [409, 500, 591]) {
      rect(x, 963, 18, 208, pink);
      glow(x, 945, 142, "#ffaf39ba");
      oval(x + 9, 933, 14, 36, milk, 0.18);
    }
  }
  if (i === 6) {
    for (let j = 0; j < 260; j++) {
      let r = rand() ** 3 * 10 + 1;
      oval(rand() * 1000, 590 + rand() * 910, r, r, "#fdfdffb3");
    }
    for (let j = 0; j < 8; j++) {
      let x = 435 + j * 39,
        y = 1110 + j * 43;
      oval(x + (j % 2 ? 37 : 0), y, 7 + j, 16 + j * 1.6, "#24325399", -0.33);
      oval(
        x - 95 + (j % 2 ? 34 : 0),
        y + 10,
        6 + j,
        12 + j * 1.6,
        "#24325399",
        -0.23,
      );
    }
  }
  if (i === 7) {
    rect(232, 775, 13, 411, gold);
    oval(239, 1184, 109, 23, ink);
    glow(241, 969, 343, "#ffbd4ccc");
    path("M143 711H331L416 932H62Z", shade(711, 224, "#da8039", milk), gold, 4);
    path(
      "M69 1312L134 1121Q332 1092 505 1176Q689 1097 875 1121L950 1312Q710 1277 505 1373Q304 1287 69 1312Z",
      shade(1111, 263, milk, "#d79961"),
      gold,
      10,
    );
    path("M506 1176V1364", null, "#a96443", 7);
    for (let j = 0; j < 9; j++)
      path(
        "M154 " + (1156 + j * 15) + "q165 -17 306 44m97 0q140 -59 302 -44",
        null,
        "#98583f80",
        4,
      );
    path("M671 1122L697 1119L757 1391L730 1379L709 1401Z", "#ad293a");
  }
  save("nearArt");
  for (let [key, f] of Object.entries(fonts)) {
    if (!document.fonts.check("12px " + f.family) || !window.loaded) {
      document.fonts.add(
        await new FontFace(f.family, "url(" + f.src + ")").load(),
      );
    }
  }
  window.loaded = true;
  function words(str, font, size, y, color, space = 0) {
    g.font = size + "px " + fonts[font].family;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.letterSpacing = space + "px";
    g.shadowBlur = 9;
    g.shadowColor = "#140c23";
    g.fillStyle = color;
    g.fillText(str, 500, y, 833);
    g.shadowBlur = 0;
  }
  for (let k of [0, 2]) {
    // Leave the croissant, candles, book and coffee cup clear.
    g.save();
    if (k === 0 && (i === 1 || i === 5)) {
      g.translate(253, 1300);
      g.scale(0.78, 0.78);
      g.translate(-500, -1300);
    }
    if (k === 2 && (i === 1 || i === 7)) g.translate(0, -242);
    words(
      c.titles[k],
      "zhimangxing",
      108,
      1284,
      shade(1222, 120, milk, gold, "#f7b263"),
      9,
    );
    save(k ? "titleB" : "titleA");
    words(c.titles[k + 1], "allura", 52, 1388, milk, 2);
    g.restore();
    save(k ? "subB" : "subA");
  }
  const lines = c.wish.split("\n");
  // Keep multi-line notes centered in the open sky above the illustration.
  const spacing = Math.min(102, 344 / Math.max(1, lines.length - 1));
  lines.forEach((s, j) =>
    words(
      s,
      "mashanzheng",
      Math.min(68, Math.floor(830 / Math.max(...lines.map((l) => l.length)))),
      381 + (j - (lines.length - 1) / 2) * spacing,
      milk,
      1,
    ),
  );
  save("verse");
  const images = await Promise.all(
    [c.bgB, c.fgB].map(async (url) => {
      let im = new Image();
      im.src = url;
      await im.decode();
      return im;
    }),
  );
  canvas.width = 352;
  canvas.height = 528;
  images.forEach((im) => g.drawImage(im, 0, 0, 352, 528));
  save("midB");
  return result;
}
