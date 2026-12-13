"""Exercise the distributed file with no network, simulated camera and no personal media."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser()
cli.add_argument("folder", type=Path)
cli.add_argument("--channel", default=None)
args = cli.parse_args()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel, args=[
        "--use-fake-device-for-media-stream", "--disable-gpu", "--enable-unsafe-swiftshader"
    ])
    page = browser.new_page(offline=True, permissions=["camera"])
    page.on("pageerror", lambda err:print(str(err)[:280]))
    page.add_init_script("""
        (()=>{const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        window.requests=0;
        navigator.mediaDevices.getUserMedia=opts=>{
            if(opts.audio) throw Error('Unexpected microphone request')
            window.requests++;
            return original(opts)
        }})()
    """)
    page.goto((args.folder / "圣诞拾光树.html").resolve().as_uri() + "?debug")
    page.wait_for_function("/入镜|已识别/.test(handState.textContent)", timeout=48000)
    assert page.locator("#share").is_hidden()
    print(page.evaluate("[window.requests,video.srcObject?.active,handState.textContent]"))
    assert page.evaluate("window.requests===1 && video.srcObject.active")
    page.locator("#camera").click()
    assert page.evaluate("!video.srcObject && handPanel.hidden")
    page.wait_for_function("document.querySelector('#music').getAttribute('aria-pressed')==='true'")
    assert page.locator("#music").get_attribute("title") == "暂停八音盒"
    page.locator("#camera").click()
    page.wait_for_function("/入镜|已识别/.test(handState.textContent) && video.srcObject?.active", timeout=48000)
    assert page.evaluate("window.requests===2 && video.currentTime>0")
    page.locator("#camera").click()
    assert page.evaluate("!video.srcObject && handPanel.hidden")
    page.locator("#gallery").click()
    page.wait_for_function("__starlit.state.orbit > 0.12")
    print("Embedded recognition, stream release, offline audio and idle orbit OK")
    browser.close()
