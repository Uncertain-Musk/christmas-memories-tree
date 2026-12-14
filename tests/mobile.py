"""Verify mobile startup, sharing and actual inference on a simulated camera."""
import argparse
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser()
cli.add_argument("--url", default="http://127.0.0.1:4173/")
cli.add_argument("--channel")
args = cli.parse_args()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel, args=[
        "--use-fake-device-for-media-stream", "--disable-gpu", "--enable-unsafe-swiftshader"
    ])
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True,
                            is_mobile=True, permissions=["camera"])
    requests, errors = [], []
    page.on("request", lambda req: requests.append(req.url))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
      Object.defineProperty(navigator,"share",{configurable:true,value: async data=>window.shared=data})
      Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>window.copied=text}})
      window.calls=0
      const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia=options=>{
        window.calls++;
        if(options.audio!==false || !options.video)throw Error("Only camera access expected");
        if(location.search.includes("holdPermission"))
          return new Promise((_,reject)=>window.denyCamera=()=>reject(new DOMException("Denied","NotAllowedError")));
        return get(options);
      }
    """)
    page.goto(args.url+"?holdPermission")
    page.wait_for_function("window.calls===1 && !!window.denyCamera")
    assert page.evaluate("!handPanel.hidden && !video.srcObject")
    page.evaluate("window.denyCamera()")
    page.wait_for_function("handPanel.hidden && tip.textContent.includes('权限')")
    page.locator("#gallery").tap()
    page.wait_for_function("document.getElementById('gallery').getAttribute('aria-pressed')==='true'")
    assert page.evaluate("window.calls===1")
    page.goto(args.url+"?debug&camera=off&test=private")
    page.wait_for_function("window.__starlit?.positions().length===8")
    for width in [320,360,390]:
        page.set_viewport_size({"width":width,"height":844})
        page.wait_for_timeout(360)
        assert page.evaluate("""()=>{
          const a=document.querySelector('.wordmark').getBoundingClientRect()
          const b=document.querySelector('.controls').getBoundingClientRect()
          return a.right<=b.left+.1 && b.right<=innerWidth
        }"""), width
    assert page.evaluate("handPanel.hidden && !window.calls")
    assert not any(k in url for url in requests for k in ["/wasm/", "/models/", "vision_bundle"])
    print("Automatic request, denial fallback, camera=off and header OK. No model before consent", flush=True)
    # Check the projected card on the screen, not just the sign of an internal angle.
    touch=page.context.new_cdp_session(page)
    for name in ["tree","gallery"]:
        if name=="gallery":
            page.locator("#gallery").tap()
        page.wait_for_timeout(1100)
        idx=page.evaluate("__starlit.frontmost()")
        def left():
            return page.evaluate("i=>__starlit.positions().find(p=>p.index===i).x",idx)
        for direction in [1,-1]:
            x=left()
            before=page.evaluate("__starlit.galleryTurn()")
            for i in range(7):
                touch.send("Input.dispatchTouchEvent",{"type":"touchStart" if i==0 else "touchMove",
                          "touchPoints":[{"x":168+direction*i*9,"y":413}]})
            page.wait_for_timeout(225)
            assert (left()-x)*direction>.025,(name,direction,x,left())
            if name=="gallery":
                turn,goal=page.evaluate("[__starlit.galleryTurn(), __starlit.state.galleryAngle]")
                assert (turn-before)*direction>.1 and abs(turn-goal)<.06,(turn,before,goal)
            touch.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            page.wait_for_timeout(150)
    page.locator("#free").tap()
    def vertical(y,dy):
        for i in range(7):
            touch.send("Input.dispatchTouchEvent",{"type":"touchStart" if i==0 else "touchMove",
                       "touchPoints":[{"x":185,"y":y+dy*i/6}]})
        touch.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        page.wait_for_timeout(380)
    for name in ["tree","gallery","heart"]:
        if name!="tree":
            page.locator("#"+name).tap()
        vertical(510,-145)
        assert page.evaluate("__starlit.state.elevation<-.6")
        page.locator("#reset").tap()
        assert page.evaluate("__starlit.state.elevation===0")
    page.locator("#build").tap()
    page.locator("#advance").tap()
    vertical(610,-159)
    level=page.evaluate("__starlit.state.lift")
    assert .42<level<.55,level
    vertical(600,-195)
    assert page.evaluate("__starlit.state.stage===2 && __starlit.state.lift===1")
    page.locator("#skip").tap()
    print("Touch rotation, reset, incremental lift OK",flush=True)
    page.locator("#share").tap()
    target=urlsplit(page.evaluate("shared.url"))
    assert target.netloc == urlsplit(args.url).netloc and target.path==urlsplit(args.url).path
    assert parse_qs(target.query)=={}
    page.locator("#gallery").tap()
    page.locator("#share").tap()
    assert parse_qs(urlsplit(page.evaluate("shared.url")).query)=={"gallery":["1"]}
    page.locator("#heart").tap()
    page.locator("#share").tap()
    assert parse_qs(urlsplit(page.evaluate("shared.url")).query)=={"heart":["1"]}
    page.locator("#heart").tap()
    page.evaluate("Object.defineProperty(navigator,'share',{value:undefined})")
    page.locator("#show").tap()
    page.locator("#share").tap()
    page.wait_for_function("!!window.copied")
    assert parse_qs(urlsplit(page.evaluate("copied")).query)=={"demo":["1"]}
    page.locator("#stop").tap()
    print("Sharing and copy fallback OK", flush=True)
    # Stop while the model fetch is still pending, then restart.
    page.evaluate("""()=>{
      const original=window.fetch
      window.fetch=(path,init)=>{
        if(!String(path).includes('gesture_recognizer.task')) return original(path,init)
        window.fetch=original
        window.pending=true
        return new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>{
          window.cancelled=true
          reject(new DOMException('Stopped','AbortError'))
        },{once:true}))
      }
    }""")
    page.locator("#camera").tap()
    page.wait_for_function("window.pending",timeout=30000)
    page.locator("#camera").tap()
    assert page.evaluate("window.cancelled && handPanel.hidden && !video.srcObject")
    for engine in ["worker","main"]:
        if engine=="main":
            page.evaluate("window.Worker=undefined")
        page.locator("#camera").tap()
        page.wait_for_function("skeleton.dataset.engine && video.srcObject?.active",timeout=65000)
        assert page.evaluate("skeleton.dataset.engine")==engine
        page.locator("#camera").tap()
        assert page.evaluate("handPanel.hidden && !video.srcObject")
        print(engine,"inference and shutdown OK",flush=True)
    assert not errors,errors
    browser.close()
