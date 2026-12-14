"""Prepare registered RuiC prints and two levels of preview for one collection."""
import json
from PIL import Image, ImageStat
from layers import prepare, SIZE

DEFAULT_WISH = "愿你今晚有空，慢慢拆礼物。"


# Relationship sets a fallback tone only. Keep the maker's own words verbatim.
GREETINGS = {
    "闺蜜": (
        "下次见面，留一下午给咱俩。",
        ["想约你吃顿饭。", "饭后再点一份甜品。", "咱俩慢慢聊，不赶时间。"],
        "给我的好闺蜜，\n\n有些事发消息也能说，可我偏想留到见面。讲到最好笑的地方，还能看见你的表情。\n\n下次吃饭，挑个能坐一下午的地方吧。圣诞快乐！",
    ),
    "朋友": (
        "愿我们各有好消息，也常常见面。",
        ["有空一起走走吧。", "走到哪儿算哪儿。", "碰上好看的灯，就停一停。"],
        "圣诞快乐！\n\n想约你找个晚上，沿着亮灯的街走一段。要是聊得起劲，就多绕一个街口。\n\n祝你新的一年，常有这样不看时间的晚上。",
    ),
    "家人": (
        "愿家里常有笑声，出门一路平安。",
        ["想和大家吃顿饭。", "碗筷晚一点再收。", "多坐一会儿，听听家常。"],
        "给亲爱的家人，\n\n新的一年，希望大家身体好，也有空做点自己喜欢的事。\n\n等有机会坐到一桌，吃完饭别急着起身。我还想听听大家最近都在忙些什么。圣诞快乐！",
    ),
    "同事": (
        "祝你工作顺手，下班后有自己的时间。",
        ["祝你手头的事进展顺利。", "合上电脑，", "刚好赶得上落日。"],
        "圣诞快乐！\n\n送你一棵可以放在桌面上的树。忙里偷闲的时候，点开一颗星，给自己放一分钟的假。\n\n祝你新的一年工作顺手，也常有好兴致。",
    ),
    "情侣": (
        "想牵着你的手，去看街上的灯。",
        ["今晚想和你散步。", "回去时，", "我们挑条远一点的路吧。"],
        "亲爱的，\n\n这棵树上的灯，点一下就亮了。街上那些，我想牵着你的手，一盏一盏看过去。\n\n要不要一起去走走？圣诞快乐。",
    ),
}
ALIASES = {"好友": "朋友", "挚友": "朋友", "恋人": "情侣", "伴侣": "情侣", "爱人": "情侣", "父母": "家人"}


def gift_defaults(config):
    relation = config.get("relationship", "")
    if not isinstance(relation, str):
        raise ValueError("relationship 应为文字")
    relation = relation.strip()
    preset = GREETINGS.get(ALIASES.get(relation, relation))
    if not preset:
        return config
    wish, finale, letter = preset
    if config.get("wish"):
        finale = [finale[0], "把这句祝福送给你。", config["wish"]]
    return {"wish": wish, "finale": finale, "letter": letter, **config}


def card_finish(options, bbox):
    """RuiC single-photo relief on the same 1000 × 1500 canvas."""
    finish = options.get("finish", "pearl")
    if finish not in ("pearl", "silver", "gold", "original"):
        raise ValueError("finish 需为 pearl、silver、gold 或 original")
    left, top, right, bottom = bbox
    near = 0.55 if bottom - top > 1200 or right - left > 815 else 1.0
    closeup = options.get("closeup", near)
    if type(closeup) not in (int, float) or not 0 <= closeup <= 1.3:
        raise ValueError("closeup 需在 0 到 1.3 之间")
    if options.get("contain") or options.get("second"):
        closeup = 0
    return {"finish": finish, "closeup": closeup}


def save_print(image, destination, quality=88):
    image.save(destination, "WEBP", quality=quality, method=4)


def prepare_collection(paths, site, config, qa):
    if not paths:
        raise ValueError("至少需要一张照片")
    config = gift_defaults(config)
    settings = config.get("cards", [])
    if settings and len(settings) != len(paths):
        raise ValueError("cards 设置需与图片一一对应")
    qa.mkdir(parents=True, exist_ok=True)
    folder = site / "prints"
    folder.mkdir(parents=True, exist_ok=True)
    collection = {
        "title": config.get("title") or "圣诞拾光树",
        "wish": config.get("wish") or DEFAULT_WISH,
        "cards": [],
    }
    if "showCard" in config:
        name = config["showCard"]
        if not isinstance(name,str) or not name.strip() or not any(card.get("caption")==name for card in settings):
            raise ValueError("showCard 需对应一张卡的 caption")
        collection["showCard"] = name
    for key,minimum,maximum in (("wishes",1,100),("finale",3,5)):
        if key in config:
            lines=config[key]
            if not isinstance(lines,list) or not minimum<=len(lines)<=maximum or not all(isinstance(t,str) and t.strip() for t in lines):
                raise ValueError(f"{key} 需要 {minimum} 至 {maximum} 条非空文字")
            collection[key]=lines
    if "letter" in config:
        if not isinstance(config["letter"],str) or not config["letter"].strip():
            raise ValueError("letter 需要非空文字")
        collection["letter"]=config["letter"]
    if "unlockAfter" in config:
        n=config["unlockAfter"]
        if type(n) is not int or not 1<=n<=len(collection.get("wishes",range(24))):
            raise ValueError("unlockAfter 必须在 1 和星愿总数之间")
        collection["unlockAfter"]=n
    reports = []
    warmth = []
    for index, path in enumerate(paths):
        print(f"制卡 {index + 1}/{len(paths)}", flush=True)
        options = settings[index] if settings else {}
        keep = options.get("contain", False)
        if keep and options.get("focus"):
            raise ValueError("contain 与 focus 不能同时使用")
        bg, fg, report = prepare(path, options.get("focus"), options.get("background"),
                                 options.get("mask"), keep)
        reports.append(report)
        combined = Image.alpha_composite(bg.convert("RGBA"), fg).convert("RGB")
        channel = fg.getchannel("A")
        bbox = channel.getbbox()
        if not bbox:
            raise ValueError(f"第 {index+1} 张主体为空")
        r, _, b = ImageStat.Stat(combined.resize((16, 24))).mean
        warmth.append(r - b)
        card = {
            "caption": options.get("caption", ""),
            "wish": options.get("wish") or collection["wish"],
            "focus": [(bbox[0] + bbox[2]) / (2 * SIZE[0]), 1 - (bbox[1] + bbox[3]) / (2 * SIZE[1])],
            "detail": not keep,
            **card_finish(options, bbox),
            "foil": min(1.6, max(0, float(options.get("foil", 0.87)))),
        }
        prefix = f"{index+1:03}"
        if options.get("second"):
            plate, subject, meta = prepare(options["second"], options.get("secondFocus"),
                                           options.get("secondBackground"), options.get("secondMask"), keep)
            report["second"] = meta
            second = Image.alpha_composite(plate.convert("RGBA"), subject).convert("RGB")
            for key, image in (("bgB", plate), ("fgB", subject), ("midB", second.resize((352,528), Image.Resampling.LANCZOS))):
                file = folder / f"{prefix}-{key}.webp"
                save_print(image, file, 93)
                card[key] = file.relative_to(site).as_posix()
            card["detail"] = True
            Image.alpha_composite(plate.convert("RGBA"), subject).convert("RGB").resize((320, 480)).save(
                qa / f"{prefix}-second.jpg", quality=92)
            subject.getchannel("A").resize((320, 480)).save(qa / f"{prefix}-second-mask.png")
        for key, image, quality in [
                ("thumb", combined.resize((144, 216), Image.Resampling.LANCZOS), 84),
                ("mid", combined.resize((352, 528), Image.Resampling.LANCZOS), 88),
                ("bg", bg.convert("RGB"), 88), ("fg", fg, 93)]:
            file = folder / f"{prefix}-{key}.webp"
            save_print(image, file, quality)
            card[key] = file.relative_to(site).as_posix()
        combined.resize((320, 480)).save(qa / f"{prefix}-front.jpg", quality=92)
        channel.resize((320, 480)).save(qa / f"{prefix}-mask.png")
        collection["cards"].append(card)
    collection["accent"] = config.get("accent") or ("#ffd997" if sum(warmth) > 0 else "#e9c784")
    (qa / "layers.json").write_text(json.dumps(reports, ensure_ascii=False, indent=2), encoding="utf-8")
    (site / "collection.json").write_text(json.dumps(collection, ensure_ascii=False, indent=2), encoding="utf-8")
    return collection
