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
    page.goto(args.url + "?debug&camera=off&gallery=1")
    page.wait_for_function("window.__starlit?.state.layout==='gallery'")
    assert page.evaluate("handPanel.hidden")
    page.locator("#free").click()
    page.wait_for_function("window.__starlit?.positions().length===8")
    page.wait_for_timeout(900)
    # A pointed pinch should collect a single star without picking a card.
    assert page.evaluate("""()=> {
        const a=__starlit,s=a.state;
        const b=document.querySelector('.spark'),r=b.getBoundingClientRect();
        const tip={x:.5-((r.x+r.width/2)/innerWidth-.5)/1.28,
                   y:.5+((r.y+r.height/2)/innerHeight-.5)/1.24};
        const landmarks=Array.from({length:21},()=>({x:.38,y:.42}));
        landmarks[0].y=.58;landmarks[8]=tip;
        const hand={score:1,gesture:'Pointing_Up',landmarks};
        for(let i=0;i<7;i++)a.feed([hand],.1+i*.05);
        landmarks[4]={...tip};
        a.feed([hand],.49);
        a.feed([],.91);
        return b.classList.contains('gold') && !s.inspecting;
    }""")
    page.reload()
    page.locator("#free").click()
    page.wait_for_selector(".spark.gold")
    # Replay the actual four-stage controller with one continuous palm lift.
    assert page.evaluate("""()=>{
        const {state:s,feed}=__starlit;
        s.setMode('build',0);
        const p=Array.from({length:21},()=>({x:.5,y:.6}));
        p[0].y=.75;
        const h={gesture:'Open_Palm',score:.95,landmarks:p};
        feed([h],.01);feed([h],.11);
        if(s.stage!==1)return false;
        for(const q of p)q.y-=.12;
        feed([h],.21);
        if(s.stage!==1 || s.lift<.43 || s.lift>.55)return false;
        const held=s.lift;
        feed([h],.31);
        if(s.lift!==held)return false;
        for(const q of p)q.y-=.15;
        feed([h],.41);
        if(s.stage!==2)return false;
        h.gesture="None";
        p[4]={x:.48,y:p[9].y-.17};p[12]={...p[4]};
        feed([h],2.1);p[4]={x:.64,y:p[9].y+.03};feed([h],2.18);
        if(s.stage!==3||s.layout!=='gallery')return false;
        const pair=[-1,1].map(side=>{
            const q=Array.from({length:21},()=>({x:.5+side*.2,y:.52}));
            q[0].y=.68;q[4]={x:.5+side*.03,y:.52};q[8]={x:.5+side*.03,y:.32};
            return {landmarks:q,gesture:'None',score:1}
        });
        for(let i=0;i<6;i++)feed(pair,3+i*.065);
        const ok=s.layout==='heart'&&s.stage===4;
        s.setMode('free',0);
        return ok;
    }""")
    print("Single palm, lift, snap gallery and heart OK",flush=True)
    # Replay a snap while browsing, then verify gesture routing in both orientations.
    assert page.evaluate("""()=>{
        const {state:s,feed}=__starlit;
        const p=Array.from({length:21},()=>({x:.5,y:.6}));
        p[0].y=.75;p[4]={x:.48,y:.31};p[12]={...p[4]}
        const h={gesture:"None",score:1,landmarks:p};
        feed([h],1);p[4]={x:.64,y:.51};feed([h],1.08);
        if(s.wishAt!==1.08 || s.inspecting) return false;
        for(const t of [2,4]){
            s.showLayout('tree');
            const pair=[-1,1].map(side=>{
              const q=Array.from({length:21},()=>({x:.5+side*.2,y:.52}));
              q[0].y=.68;q[4]={x:.5+side*.03,y:t===2?.32:.52};
              q[8]={x:.5+side*.03,y:t===2?.52:.32};
              return {landmarks:q,gesture:'None',score:1}
            })
            for(let i=0;i<6;i++)feed(pair,t+i*.07);
            if(s.layout!=='heart')return false;
        }
        s.showLayout('tree');
        return !s.inspecting
    }""")
    # A moving card remains selectable and rejoins the same orbit on return.
    page.locator("#heart").click()
    page.wait_for_timeout(1650)
    page.evaluate("window.orbitStart=__starlit.positions()[0]")
    page.wait_for_function("""()=>{const p=__starlit.positions()[0];
        return Math.hypot(p.x-orbitStart.x,p.y-orbitStart.y)>.026}""", timeout=7000)
    x,y = page.evaluate("()=>{const p=__starlit.positions()[0]; return [innerWidth*p.x,innerHeight*p.y]}")
    page.mouse.move(x,y)
    page.wait_for_function("__starlit.state.hovered===0", timeout=3000)
    page.wait_for_timeout(650)
    page.mouse.click(x,y)
    page.wait_for_function("__starlit.state.selected===0 && __starlit.positions()[0].ready")
    page.locator("#close").click()
    page.wait_for_function("__starlit.state.layout==='heart' && !__starlit.positions()[0].ready")
    page.evaluate("window.orbitStart=__starlit.positions()[0]")
    page.wait_for_function("""()=>{const p=__starlit.positions()[0];
        return Math.hypot(p.x-orbitStart.x,p.y-orbitStart.y)>.03}""", timeout=8000)
    page.locator("#heart").click()
    page.locator("#world").dblclick(position={"x":95,"y":290})
    assert page.evaluate("Number.isFinite(__starlit.state.wishAt)")
    page.locator("#free").click()
    page.wait_for_timeout(950)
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
    page.locator("#gallery").click()
    page.wait_for_timeout(1150)
    assert page.evaluate("""()=>{
        const {state:s,positions,feed,frontmost}=__starlit
        const all=positions().sort((a,b)=>b.depth-a.depth)
        const front=all[0].index
        if(front!==frontmost())return false
        const off=all.find(a=>a.index!==front&&a.x<.45)
        const p=Array.from({length:21},()=>({x:.52,y:.48,z:0}))
        p[0].y=.64;p[5].x=.45;p[17].x=.59
        p[8]={x:.5-(off.x-.5)/1.28,y:.5+(off.y-.5)/1.24,z:0}
        const h={landmarks:p,gesture:"Pointing_Up",score:1}
        for(let i=0;i<4;i++)feed([h],13+i*.055)
        if(s.hovered!==off.index)return false
        p[8].y+=.06
        feed([h],13.24)
        if(s.selected!==front)return false
        h.gesture='Open_Palm'
        s.view=0
        feed([h],13.37)
        const move=(dx,t)=>{p.forEach(v=>v.x-=dx);feed([h],t);return s.view}
        if(move(.04,13.385)!==1 || move(-.04,13.4)!==1)return false
        if(move(-.04,13.415)!==0 || move(.04,13.43)!==0)return false
        p.forEach(v=>{v.x-=.084;v.y-=.038})
        feed([h],13.45)
        if(s.followX<.10||s.followY<.06)return false
        const temp=p[5];p[5]=p[17];p[17]=temp
        feed([h],13.56);feed([h],13.62);feed([h],13.75)
        if(!s.back)return false
        const other=p[5];p[5]=p[17];p[17]=other
        feed([h],13.98);feed([h],14.05)
        return !s.back && s.selected===front
    }""")
    page.locator("#close").click()
    page.locator("#free").click()
    page.wait_for_timeout(1100)
    assert page.evaluate("""()=>{
        const {state:s,positions,feed}=__starlit
        const q=positions().sort((a,b)=>b.depth-a.depth)[0]
        const p=Array.from({length:21},()=>({x:.4,y:.5,z:0}))
        p[0].y=.65;p[8]={x:.5-(q.x-.5)/1.28,y:.5+(q.y-.5)/1.24,z:0}
        const h={landmarks:p,gesture:"Pointing_Up",score:1}
        feed([h],17);feed([h],17.07);p[8].y+=.054;feed([h],17.14)
        return s.selected===q.index
    }""")
    page.locator("#close").click()
    page.wait_for_timeout(950)
    page.evaluate("""()=>{const d=navigator.mediaDevices;
        window.cameraFn=d.getUserMedia.bind(d);
        d.getUserMedia=()=>Promise.reject(new DOMException("denied","NotAllowedError"))
    }""")
    page.locator("#camera").click()
    page.wait_for_function("tip.textContent.includes('权限')")
    page.evaluate("()=>{navigator.mediaDevices.getUserMedia=window.cameraFn;tip.textContent=''}")
    # Device lost during model initialization must not leave an inert camera panel.
    def disconnect(route):
        page.evaluate("video.srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended'))")
        route.abort()
    page.route("**/vision_bundle.mjs", disconnect)
    page.locator("#camera").click()
    page.wait_for_function("handPanel.hidden && tip.textContent.includes('手势识别不可用')")
    assert page.evaluate("!video.srcObject")
    page.unroute("**/vision_bundle.mjs", disconnect)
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
    print("point, pinch, down tap, front card, palm flip, following, lost tracking, permission denied, failed module, audio toggle OK")
    b.close()
