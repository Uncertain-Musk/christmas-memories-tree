"""Additional end-to-end checks using synthetic inputs. Never opens a physical camera."""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--url", default="http://127.0.0.1:4173/")
parser.add_argument("--channel", default=None)
args = parser.parse_args()

with sync_playwright() as p:
    b = p.chromium.launch(channel=args.channel, args=["--use-fake-device-for-media-stream", "--enable-unsafe-swiftshader"])
    context = b.new_context(permissions=["camera"], reduced_motion="reduce", viewport={"width": 1100, "height": 720})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(args.url + "?debug&camera=off&music=local")
    page.wait_for_function("window.__starlit?.positions().length===8")
    page.wait_for_timeout(900)
    assert page.evaluate("""() => {
        const {state:s,positions,feed}=__starlit;
        const chosen=positions().sort((a,b)=>b.depth-a.depth)[0];
        const tip={x:.5-(chosen.x-.5)/1.28,y:.5+(chosen.y-.5)/1.24};
        const landmarks=Array.from({length:21},()=>({x:.38,y:.42}));
        landmarks[0].y=.58;
        landmarks[8]=tip;
        const hand={score:1,gesture:'Pointing_Up',landmarks};
        for(let i=0;i<7;i++)feed([hand],10+i*.05);
        if(s.hovered!==chosen.index) return false;
        landmarks[4]={...tip};
        feed([hand],10.37);
        if(s.selected!==chosen.index)return false;
        for(let i=0;i<6;i++)feed([],11+i*.1);
        return s.selected===chosen.index&&s.hovered===-1;
    }""")
    page.wait_for_function("__starlit.positions().some(p=>p.ready)")
    page.locator("#close").click()
    page.wait_for_function("__starlit.positions().every(p=>!p.ready)")
    page.evaluate("""()=>{const d=navigator.mediaDevices;
        window.cameraFn=d.getUserMedia.bind(d);
        d.getUserMedia=()=>Promise.reject(new DOMException("denied","NotAllowedError"))
    }""")
    page.locator("#camera").click()
    page.wait_for_function("tip.textContent.includes('权限')")
    page.evaluate("()=>{navigator.mediaDevices.getUserMedia=window.cameraFn;tip.textContent=''}")
    page.route("**/vision_bundle.mjs", lambda route: route.abort())
    page.locator("#camera").click()
    page.wait_for_function("tip.textContent.includes('模型')")
    assert page.evaluate("!video.srcObject && handPanel.hidden")
    page.locator("#gallery").click()
    page.wait_for_function("__starlit.state.layout==='gallery'")
    if page.locator("#music").get_attribute("aria-pressed") != "true":
        page.locator("#music").click()
    page.wait_for_function("document.querySelector('#music').getAttribute('aria-pressed')==='true'")
    page.locator("#music").click()
    assert not errors, errors
    print("point + pinch, lost tracking, permission denied, failed module, audio toggle OK")
    b.close()
