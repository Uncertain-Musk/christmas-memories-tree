"""Render the demo's layered art with the RuiC font library and Edge."""
from pathlib import Path
import sys, json, base64
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
lib = Path(sys.argv[1])
sys.path.insert(0, str(lib / 'scripts'))
from lettering import build_fonts

titles = [
    ('樱花小路','Cherry Blossom Lane','回头见你','There You Are'),
    ('冰拿铁','Iced Latte','分你一半','Half for You'),
    ('再来一局','One More Game','请你吃冰','My Treat'),
    ('落日入海','Into the Sunset','听海','Listen to the Waves'),
    ('花簪','Pink Blossoms','檐下等你','Under the Eaves'),
    ('烛光许愿','Make a Wish','万家灯火','City Lights'),
    ('捧一杯暖','Warm Hands','等雪落下','Let It Snow'),
    ('枕边夜话','Bedtime Stories','再读一页','One More Page'),
]
folder = root / 'public/demo'
manifest = folder / 'collection.json'
data = json.loads(manifest.read_text('utf8'))
centers = [[.54,.61],[.55,.46],[.53,.55],[.58,.64],[.63,.62],[.51,.64],[.56,.49],[.51,.46]]
views = []
for card,(a,sa,b,sb) in zip(data['cards'], titles,strict=True):
    card['centers'] = centers[len(views)//3]
    card['titles'] = [a,sa,b,sb]
    views.extend([dict(title=a,sub=sa),dict(title=b,sub=sb),
                  dict(inscription=dict(lines=card['wish'].splitlines()))])
styles = {k:dict(font=v) for k,v in zip(('title','subtitle','verse'),('zhimangxing','allura','mashanzheng'))}
faces, licenses = build_fonts(styles,views,{},root,lib)
data['typography'] = dict(styles=styles,faces=faces,licenses=licenses)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge')
    page = browser.new_page()

    page.add_script_tag(path=str(root/'tools/illustrate.js'))
    for i,card in enumerate(data['cards']):
        card = card.copy()
        for k in ('bgB','fgB'):
            card[k]='data:image/webp;base64,'+base64.b64encode((folder/card[k]).read_bytes()).decode()
        layers = page.evaluate('([i,c,f])=>illustrate(i,c,f)',[i,card,faces])
        for key,src in layers.items():
            rel = f'prints/{i+1:03}-{key}.webp'
            (folder/rel).write_bytes(base64.b64decode(src.split(',')[1]))
            data['cards'][i][key]=rel
    browser.close()
manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8',newline='\n')
