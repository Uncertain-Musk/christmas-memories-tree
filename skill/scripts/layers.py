"""Local photo-to-layer pipeline. The uncropped source is never embedded."""
import os, hashlib, io, base64, urllib.request, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageEnhance
from scipy import ndimage as nd

SIZE = (1000,1500)
L = Image.Resampling.LANCZOS
MODELS = {
    "birefnet-general-lite": ("BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx","5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333"),
    "u2netp": ("u2netp.onnx","309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"),
    "u2net": ("u2net.onnx", None),
}

def find_model(key):
    roots = [Path.home()/'.rembg/models', Path.home()/'.u2net']
    if os.getenv('U2NET_HOME'):
        roots.insert(0,Path(os.environ['U2NET_HOME']))
    for root in roots:
        for f in (root/key/(key+'.onnx'),root/(key+'.onnx')):
            if f.is_file():
                return f

def fetch_model(key):
    filename, sha = MODELS[key]
    if not sha:
        raise ValueError(key)
    dst = Path.home()/'.rembg/models'/key/(key+'.onnx')
    dst.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dst.parent) as tmp:
        p = Path(tmp)/'weights'
        h = hashlib.sha256()
        with urllib.request.urlopen('https://github.com/danielgatis/rembg/releases/download/v0.0.0/'+filename, timeout=45) as src, p.open('wb') as out:
            while chunk:=src.read(1024*1024):
                h.update(chunk)
                out.write(chunk)
        if h.hexdigest()!=sha:
            raise RuntimeError('模型校验失败')
        p.replace(dst)
    return dst

def infer(im,key,path):
    import onnxruntime as ort
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=min(os.cpu_count() or 2,6)
    opt.inter_op_num_threads=1
    opt.log_severity_level=3
    ses=ort.InferenceSession(str(path),opt,providers=['CPUExecutionProvider'])
    n=1024 if key.startswith('biref') else 320
    a=np.asarray(im.resize((n,n),L),np.float32)
    a=(a/max(float(a.max()),1)-[.485,.456,.406])/[.229,.224,.225]
    m=ses.run([ses.get_outputs()[0].name],{ses.get_inputs()[0].name:a.transpose(2,0,1)[None].astype('float32')})[0].squeeze()
    if key.startswith('biref'):
        m=1/(1+np.exp(-np.clip(m,-60,60)))
    if not np.isfinite(m).all() or np.ptp(m)<.08:
        raise ValueError('无明确前景')
    return Image.fromarray(np.uint8(255*(m-m.min())/np.ptp(m))).resize(im.size,L)

def measure(mask, trusted=False):
    a=np.asarray(mask.resize((128,192),Image.Resampling.BILINEAR),np.float32)/255
    fg=a>.5
    fill=float(fg.mean())
    mid=float(((a>.1)&(a<.9)).mean())
    s=np.linalg.svd(a,compute_uv=False)
    rank=float(1-s[0]**2/max(float(s@s),1e-6))
    components,count=nd.label(fg)
    largest=float(np.bincount(components.ravel())[1:].max()/fg.sum()) if count else 0.
    ok=.003<fill<.985 and (trusted or (rank>.001 and mid<.48 and largest>.19))
    score=largest*.23+min(.2,rank)+min(.14,fill,1-fill)-mid*.63
    return dict(valid=bool(ok),coverage=round(fill,4),rank=round(rank,5),soft=round(mid,4),score=round(score,4))

def matte(rgb,alpha):
    if alpha.getextrema()[0]<15:
        stats=measure(alpha,True)
        if stats['valid']:
            return alpha,'alpha',{'alpha':stats}
    candidates=[]
    report={}
    for k in MODELS:
        if k=='u2net' and candidates:
            break
        try:
            path=find_model(k)
            if not path:
                if k=='u2netp' and not candidates:
                    path=fetch_model(k)
                else:
                    continue
            m=infer(rgb,k,path)
            stats=report[k]=measure(m)
            if stats['valid']:
                candidates.append((stats['score']+(.19 if k.startswith('biref') else 0),k,m))
        except Exception as e:
            report[k]=str(e)[:280]
    if not candidates:
        raise RuntimeError(f'无法可靠分离主体，请提供对齐的透明主体或修正遮罩。{report}')
    _,name,m=max(candidates,key=lambda x:x[0])
    return m,name,report

def open_image(path):
    with Image.open(path) as img:
        im=ImageOps.exif_transpose(img).convert('RGBA')
    im.thumbnail((2700,3000),L)
    if not im.getchannel('A').getbbox():
        raise ValueError('素材完全透明')
    im.info.clear()
    return im

def clean_plate(rgb,mask):
    # Replace the hidden area using nearest known exterior colours. Keep original
    # visible pixels registered and feather the hole boundary for small shifts.
    sm=rgb.copy()
    sm.thumbnail((540,660),L)
    m=np.asarray(mask.resize(sm.size,L))>25
    hole=nd.maximum_filter(m,size=9)
    if hole.all():
        hole=m
    iy,ix=nd.distance_transform_edt(hole,return_distances=False,return_indices=True)
    plate=Image.fromarray(np.asarray(sm)[iy,ix]).filter(ImageFilter.GaussianBlur(7))
    feather=Image.fromarray(np.uint8(hole)*255).filter(ImageFilter.GaussianBlur(2))
    return Image.composite(plate.resize(rgb.size,L),rgb,feather.resize(rgb.size,L))

def fit(rgb,mask,bg,focus,transparent,contain):
    w,h=rgb.size
    # Use a single coordinate system for every layer. Letterbox wide scenes on
    # an extended, defocused plate, with soft seams instead of cutting faces.
    y,x=np.nonzero(np.asarray(mask.resize((240,240)))>127)
    if not len(x):
        raise ValueError('主体遮罩为空')
    cx,cy=(x.mean()+.5)/240,(y.mean()+.5)/240
    left,right=x.min()/240,(x.max()+1)/240
    top,btm=y.min()/240,(y.max()+1)/240
    scale=max(1000/w,1500/h)
    if not focus:
        if w/h>.7 and not transparent:
            scale=min(scale,1050/max(1,w*(right-left)))
        if w/h<.64:
            scale=min(scale,1470/max(1,h*(btm-top)))
    tw,th=round(w*scale),round(h*scale)
    fx,fy=focus or (cx,cy)
    def shift(full,need,center,lo,hi):
        if full<need:
            return round((need-full)/2)
        origin=np.clip(full*center-need/2,0,full-need)
        if not focus and (hi-lo)*full<=need:
            origin=np.clip(origin,max(0,hi*full-need),min(full-need,lo*full))
        return -round(origin)
    px=shift(tw,1000,fx,left,right)
    py=shift(th,1500,fy,top,btm)
    fg=rgb.copy()
    fg.putalpha(mask)
    if contain and not transparent:
        from PIL import ImageDraw
        scale=min(906/w,1080/h)
        tw,th=max(1,round(w*scale)),max(1,round(h*scale))
        px,py=(1000-tw)//2,685-th//2
        plate=ImageOps.fit(bg,SIZE,method=L).filter(ImageFilter.GaussianBlur(75))
        plate=ImageEnhance.Brightness(plate).enhance(.52)
        plate.paste(bg.resize((tw,th),L),(px,py))
        pen=ImageDraw.Draw(plate)
        pen.rectangle([px-4,py-4,px+tw+3,py+th+3],outline='#c6a97b',width=2)
        mid=(py+20)//2
        for radius in (24,33):
            pen.ellipse((500-radius,mid-radius,500+radius,mid+radius),outline='#efd5a3',width=2)
        for sign in (1,-1):
            pen.line((500+44*sign,mid,500+144*sign,mid),fill='#dabb89',width=2)
            pen.ellipse((500+151*sign-4,mid-4,500+151*sign+4,mid+4),fill='#efd5a3')
        subject=Image.new('RGBA',SIZE)
        subject.paste(fg.resize((tw,th),L),(px,py))
        return plate,subject
    if transparent:
        rect=mask.point(lambda a:255 if a>100 else 0).getbbox()
        fg=fg.crop(rect)
        scale=min(940/fg.width,1340/fg.height)
        tw,th=round(fg.width*scale),round(fg.height*scale)
        px,py=(1000-tw)//2,(1500-th)//2
        if rect[3]>=h-2:
            py=1500-th
    subject=Image.new('RGBA',SIZE)
    subject.paste(fg.resize((tw,th),L),(px,py))
    if transparent:
        plate=ImageOps.fit(bg,SIZE,method=L)
    elif tw>=1000 and th>=1500:
        box=(-px*w/tw,-py*h/th,min(w,(1000-px)*w/tw),min(h,(1500-py)*h/th))
        plate=bg.resize(SIZE,L,box=box)
    else:
        plate=ImageOps.fit(bg,SIZE,method=L).filter(ImageFilter.GaussianBlur(44))
        plate=ImageEnhance.Brightness(plate).enhance(.65)
        resize=(tw,th)
        soft=Image.new('L',resize,255)
        if th<1500:
            a=np.minimum(np.arange(th),np.arange(th)[::-1])
            soft=Image.fromarray(np.uint8(np.minimum(1,a/max(1,min(138,th*.2)))*255)[:,None]).resize(resize)
        if tw<1000:
            a=np.minimum(np.arange(tw),np.arange(tw)[::-1])
            soft=Image.fromarray(np.uint8(np.minimum(1,a/max(1,min(90,tw*.19)))*255)[None,:]).resize(resize)
        plate.paste(bg.resize(resize,L),(px,py),soft)
        if (th<1500 and (top<.006 or btm>.994)) or (tw<1000 and (left<.006 or right>.994)):
            cut=Image.new('L',SIZE)
            cut.paste(soft,(px,py))
            from PIL import ImageChops
            subject.putalpha(ImageChops.multiply(subject.getchannel('A'),cut))
    if not measure(subject.getchannel('A'),True)['valid']:
        raise ValueError('裁切后失去主体或背景，请调整焦点')
    return plate,subject

def prepare(path,focus=None,background=None,maskfile=None,contain=False):
    im=open_image(path)
    rgb=im.convert('RGB')
    if maskfile:
        inp=open_image(maskfile)
        m=inp.getchannel('A') if inp.getchannel('A').getextrema()[0]<20 else inp.convert('L')
        m=m.resize(im.size,L)
        stats=measure(m,True)
        if not stats['valid']:
            raise ValueError('提供的遮罩无效')
        method,report='mask',{'mask':stats}
    else:
        m,method,report=matte(rgb,im.getchannel('A'))
    trans=method=='alpha'
    if background:
        bg=ImageOps.fit(open_image(background).convert('RGB'),im.size,method=L) if not trans else open_image(background).convert('RGB')
    elif trans:
        avg=Image.new('RGB',im.size,(41,42,59))
        avg.paste(rgb,(0,0),m)
        bg=ImageOps.fit(avg,(125,188)).filter(ImageFilter.GaussianBlur(26))
        bg=ImageEnhance.Brightness(bg).enhance(.68)
    else:
        bg=clean_plate(rgb,m)
    plate,subject=fit(rgb,m,bg,focus,trans,contain)
    return plate,subject,dict(selected=method,candidates=report,final=measure(subject.getchannel('A'),True))

def encode(im,quality=91):
    data=io.BytesIO()
    im.save(data,format='WEBP',quality=quality,method=5)
    return 'data:image/webp;base64,'+base64.b64encode(data.getvalue()).decode()

def textures(bg,fg):
    line=fg.convert('L').filter(ImageFilter.FIND_EDGES).point(lambda v:max(0,min(255,(v-30)*2)))
    return dict(bg=encode(bg),fg=encode(fg,94),line=encode(line,78))
