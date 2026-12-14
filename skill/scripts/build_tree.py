"""Produce a private, double-clickable print and a self-hosted hand-tracking edition."""
import argparse
import base64
import json
import gzip
from pathlib import Path
import shutil
import tempfile
import zipfile

SKILL = Path(__file__).resolve().parents[1]
RUNTIME = SKILL / "assets" / "runtime"
HTML = "圣诞拾光树.html"
FULL = "圣诞拾光树-完整版.zip"
SLOT = '<script type="application/json" id="collection">null</script>'
LAYERS = ("thumb", "mid", "bg", "fg")


def layer_keys(card):
    extra = ("midB","horizon","vista","nearArt","verse","titleA","titleB","subA","subB")
    return LAYERS + (("bgB","fgB") if card.get("bgB") else ()) + tuple(k for k in extra if card.get(k))


def pack(site, output):
    data = json.loads((site / "collection.json").read_text(encoding="utf8"))
    if not data["cards"]:
        raise ValueError("空相册")
    for print_data in data["cards"]:
        for key in layer_keys(print_data):
            path = (site / print_data[key]).resolve()
            if path.suffix != ".webp" or not path.is_relative_to((site / "prints").resolve()):
                raise ValueError("卡面必须是 prints 内的 WebP 文件")
            print_data[key] = "data:image/webp;base64," + base64.b64encode(path.read_bytes()).decode()
    template = (site / "index.html").read_text(encoding="utf8")
    if template.count(SLOT) != 1:
        raise RuntimeError("找不到运行时的相册入口，请重新构建")
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    # Keep both SIMD and scalar WASM available without file:// fetch requests.
    bundle = {}
    for key in ("vision_bundle.mjs", "models/gesture_recognizer.task",
                "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm",
                "wasm/vision_wasm_nosimd_internal.js", "wasm/vision_wasm_nosimd_internal.wasm"):
        packed = gzip.compress((site / key).read_bytes(), compresslevel=6, mtime=0)
        bundle[key] = base64.b64encode(packed).decode("ascii")
    assets = '<script type="application/json" id="local-vision">' + json.dumps(bundle) + '</script>'
    offline = template.replace(SLOT, assets + SLOT.replace("null", raw), 1)
    (output / HTML).write_text(offline, encoding="utf8")
    shutil.copyfile(SKILL / "scripts" / "launch.py", site / "launch.py")
    (site / "启动.cmd").write_bytes(b'@echo off\r\ncd /d "%~dp0"\r\npy -3 launch.py || python launch.py\r\npause\r\n')
    with zipfile.ZipFile(output / FULL, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(site.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(site).as_posix())


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("photos", nargs="*", type=Path)
    cli.add_argument("--config", type=Path)
    cli.add_argument("--prepared", type=Path, help="Use an existing collection and its registered prints")
    cli.add_argument("--out", type=Path, required=True)
    args = cli.parse_args()
    if not (RUNTIME / "index.html").is_file():
        cli.error("缺少运行时。源码版请先在项目根目录执行 npm ci 和 npm run build")
    if bool(args.prepared) == bool(args.photos) or (args.prepared and args.config):
        cli.error("选择照片与可选配置，或使用 --prepared")
    output = args.out.resolve()
    if any((output / name).exists() for name in (HTML, FULL, "校样")):
        cli.error("输出目录已有作品或校样，请给本次制作指定新目录")
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as tmp:
        dest = Path(tmp)
        site = dest / "site"
        shutil.copytree(RUNTIME, site)
        if args.prepared:
            manifest = args.prepared / "collection.json"
            shutil.copyfile(manifest, site / manifest.name)
            # Only copy named resources. Never zip the source photo directory.
            for card in json.loads(manifest.read_text(encoding="utf8"))["cards"]:
                for key in layer_keys(card):
                    rel = Path(card[key])
                    path = (args.prepared / rel).resolve()
                    if (rel.is_absolute() or len(rel.parts) != 2 or rel.parts[0] != "prints" or
                            rel.suffix != ".webp" or not path.is_relative_to(args.prepared.resolve())):
                        raise ValueError("仅允许 prints 中的本地 WebP")
                    (site / "prints").mkdir(exist_ok=True)
                    shutil.copyfile(path, site / rel)
        else:
            from prepare_cards import prepare_collection
            config = json.loads(args.config.read_text(encoding="utf-8-sig")) if args.config else {}
            for card in config.get("cards", []):
                for key in ("mask", "background", "second", "secondMask", "secondBackground"):
                    if card.get(key):
                        card[key] = args.config.parent / card[key]
            prepare_collection(args.photos, site, config, output / "校样")
        pack(site, dest)
        for name in (HTML, FULL):
            print((dest / name).rename(output / name))


if __name__ == "__main__":
    main()
