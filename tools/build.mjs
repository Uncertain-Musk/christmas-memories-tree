import { build } from "vite";
import { cp, readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";

const runtime = "skill/assets/runtime";
const vision = "node_modules/@mediapipe/tasks-vision/";
const bundle = await build({
  publicDir: false,
  build: {
    write: false,
    lib: { entry: "src/main.ts", name: "Starlit", formats: ["iife"] },
    target: "es2022",
    minify: "esbuild",
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const code = [bundle].flat()[0].output.find((c) => c.isEntry).code;
const font = await readFile(
  "node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2",
  "base64",
);
const css = (await readFile("src/style.css", "utf8"))
  .replace("@@FONT@@", font)
  .replace("@@VILLAGE@@", await readFile("src/scene/village.webp", "base64"))
  .replace(
    "@@PORTRAIT@@",
    await readFile("src/scene/village-portrait.webp", "base64"),
  );
const notes = await Promise.all(
  (await readdir("licenses"))
    .sort()
    .map(
      async (file) =>
        file + "\n" + (await readFile("licenses/" + file, "utf8")),
    ),
);
const script =
  code + "\n/*\n" + notes.join("\n").replaceAll("*/", "* /") + "\n*/";
const html = (await readFile("src/index.html", "utf8"))
  .replace("/*STYLE*/", () => css)
  .replace("/*ENGINE*/", () => script.replace(/<\/script/gi, "<\\/script"));
await mkdir(runtime, { recursive: true });
await writeFile(runtime + "/index.html", html);
for (const path of [
  "licenses",
  "public/models",
  vision + "vision_bundle.mjs",
  vision + "wasm",
]) {
  await cp(path, runtime + "/" + path.split("/").pop(), { recursive: true });
}
await rm("dist", { recursive: true, force: true });
await cp(runtime, "dist", { recursive: true });
await cp("public/demo", "dist", { recursive: true });
// The preview belongs only to the public demo, never to a personalized gift.
await cp("docs/tree.jpg", "dist/preview.jpg");
await writeFile(
  "dist/index.html",
  html.replace(
    "</head>",
    `<meta property="og:title" content="圣诞拾光树 · Christmas Memories Tree">
<meta property="og:description" content="在飘雪的小镇里，亲手点亮一棵藏着回忆的树。">
<meta property="og:type" content="website">
<meta property="og:image" content="https://uncertain-musk.github.io/christmas-memories-tree/preview.jpg?v=13">
<meta name="twitter:card" content="summary_large_image">
</head>`,
  ),
);
console.log("Published local build to dist/ and Skill runtime.");
