"""Offline, touch and gesture-bundle checks. Writes review frames next to the delivery."""
import argparse
import base64
import hashlib
import io
import json
import re
import zipfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from build_tree import HTML, FULL, layer_keys


def check_files(folder):
    html = (folder / HTML).read_text(encoding="utf8")
    slot = re.search(r'id="collection">(.*?)</script>', html, re.S)
    data = json.loads(slot[1])
    assert data["cards"]
    with zipfile.ZipFile(folder / FULL) as z:
        assert z.testzip() is None
        manifest = json.loads(z.read("collection.json"))
        assert len(manifest["cards"]) == len(data["cards"])
        for key in ("wishes","finale","unlockAfter","letter","showCard"):
            assert data.get(key)==manifest.get(key)
        for file in ["index.html", "vision_bundle.mjs", "launch.py", "启动.cmd", "wasm/vision_wasm_internal.wasm"]:
            assert z.getinfo(file).file_size
        digest = hashlib.sha256(z.read("models/gesture_recognizer.task")).hexdigest()
        assert digest == "97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482"
        for card, external in zip(data["cards"], manifest["cards"]):
            for key in layer_keys(card):
                raw = base64.b64decode(card[key].split(",", 1)[1], validate=True)
                assert raw == z.read(external[key])
                with Image.open(io.BytesIO(raw)) as im:
                    assert im.width * 3 == im.height * 2
                    if key.startswith("fg"):
                        lo, hi = im.getchannel("A").getextrema()
                        assert lo < 64 and hi > 190
    return len(data["cards"])


def check_page(browser, url, output, mobile=False, offline=False, full_show=False):
    errors = []
    ctx = browser.new_context(viewport={"width": 390, "height": 844} if mobile else {"width": 1330, "height": 820},
                              has_touch=mobile, is_mobile=mobile, reduced_motion="reduce")
    ctx.set_offline(offline)
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:300]) if m.type == "error" else None)
    page.on("requestfailed", lambda r: errors.append(r.url[:120]))
    page.goto(url + ("&" if "?" in url else "?") + "debug&camera=off")
    page.wait_for_function("window.__starlit?.positions().length > 0")
    ev = page.evaluate
    pause = page.wait_for_timeout
    prefix = "mobile-" if mobile else ""
    def click(name):
        button = page.locator("#" + name)
        button.tap() if mobile else button.click()
    def shot(name, delay=1100):
        pause(delay)
        page.screenshot(path=output / (prefix + name + ".jpg"), quality=94)
    assert page.locator("#camera").is_visible()
    assert (page.locator("#local-vision").count() == 1) == offline
    shot("tree")
    star = page.locator(".spark").first
    for _ in range(2):
        star.tap() if mobile else star.click()
    assert page.locator(".spark.gold").count() == 1
    shot("starlight", 850)
    click("album")
    assert page.locator("#kept p").count()==1
    page.keyboard.press("Escape")
    if not mobile:
        page.keyboard.press("s")
        shot("wish",1640)
    pick = ev("""()=>__starlit.positions().filter(p=>p.visible && p.x>.07&&p.x<.93&&p.y<.81)
            .sort((a,b)=>b.depth-a.depth).find(p=>__starlit.pick(p.x,p.y)===p.index)""")
    if not pick:
        click("gallery")
        pause(1250)
        pick = ev("__starlit.positions().sort((a,b)=>b.depth-a.depth)[0]")
    width, height = page.viewport_size.values()
    (page.touchscreen.tap if mobile else page.mouse.click)(width * pick["x"], height * pick["y"])
    page.wait_for_function("__starlit.positions().some(p=>p.ready)")
    assert ev("__starlit.state.selected") == pick["index"]
    page.wait_for_function("__starlit.positions().some(p=>p.ready && p.depth>23.9)")
    shot("front")
    if page.locator("#view").is_visible():
        before=ev("__starlit.state.view")
        click("view")
        shot("foil")
        assert ev("__starlit.state.view") == 1-before
    click("flip")
    shot("back")
    assert ev("__starlit.state.back")
    n = ev("__starlit.state.count")
    if n > 1:
        for _ in range(3):
            click("next")
        assert ev("__starlit.state.selected") == (pick["index"] + 3) % n
        page.wait_for_function("__starlit.positions().filter(p=>p.ready).length===1")
    click("close")
    page.wait_for_function("__starlit.positions().every(p=>!p.ready)")
    click("free")
    click("gallery")
    shot("gallery")
    click("heart")
    shot("heart", 2410)
    assert page.locator("#message").is_visible()
    click("build")
    shot("wake", 850)
    for i, layout in enumerate(("tree", "tree", "gallery", "heart")):
        click("advance")
        page.wait_for_function(f"__starlit.state.stage==={i+1} && __starlit.state.layout==='{layout}'")
        if i == 1:
            shot("growth", 1010)
            pause(920)
        if i == 2:
            shot("unfold", 550)
    assert ev("__starlit.state.layout") == "heart"
    click("skip")
    click("show")
    page.wait_for_function("__starlit.state.mode==='show'")
    if full_show:
        duration = page.locator("#progress").evaluate("e=>e.max")
        page.wait_for_function("__starlit.state.mode==='free'", timeout=int((duration+20)*1000))
        assert ev("__starlit.state.layout==='tree' && !__starlit.state.inspecting")
    else:
        click("stop")
        assert ev("__starlit.state.mode") == "free"
    ctx.close()
    assert not errors, errors[:4]
    print(prefix + "browser OK", n, flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--url", help="Check an HTTP build instead of the offline file")
    parser.add_argument("--channel", default=None, help="msedge or chrome, default Playwright Chromium")
    parser.add_argument("--show", action="store_true", help="Run the full performance")
    args = parser.parse_args()
    folder = args.folder.resolve()
    folder.mkdir(parents=True, exist_ok=True)
    if not args.url:
        print("Verified prints", check_files(folder), flush=True)
    url = args.url or (folder / HTML).as_uri()
    output = folder / "验收"
    output.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=args.channel, args=["--enable-gpu", "--enable-unsafe-swiftshader"])
        try:
            for mobile in [False, True]:
                check_page(browser, url, output, mobile, not args.url, args.show and not mobile)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
