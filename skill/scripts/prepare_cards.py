"""Prepare registered RuiC prints and two levels of preview for one collection."""
import json
from PIL import Image, ImageStat
from layers import prepare, SIZE

DEFAULT_WISH = "愿你珍藏的每一刻，都有星光。"


# Used only when the maker did not supply the corresponding text.
# The relationship is a writing instruction, not metadata to expose in the gift.
GREETINGS = {
    "闺蜜": (
        "下次见面，留一下午给咱俩。",
        ["谢谢你总能接住我的笑点。", "愿咱俩的聊天记录里，", "永远有下一次出发的计划。"],
        "给我的好闺蜜，\n\n碰到好笑的事，第一个念头就是赶紧讲给你听。把这棵树送给你，也想听听你最近攒下的小事。\n\n下次见面，先吃顿好的，再聊到店家打烊。圣诞快乐！",
    ),
    "朋友": (
        "愿我们各有好消息，也常常见面。",
        ["这一年，谢谢你。", "愿我们各自忙碌，", "也常有时间坐下来聊聊。"],
        "老朋友，圣诞快乐！\n\n想把这一年的好心情分给你一点。愿你有空走走停停，遇见有意思的人和事。下回见面，换你给我讲故事。",
    ),
    "家人": (
        "愿家里人都平安，常常围坐一桌。",
        ["愿家里常有笑声，", "出门一路平安，", "回家总有热饭。"],
        "给亲爱的家人，\n\n翻着照片，想起大家坐在一张桌子前，边吃边聊的样子。新的一年，希望我们都照顾好自己，多留些时间一起吃饭。\n\n圣诞快乐，平安健康。",
    ),
    "同事": (
        "愿工作顺手，下班后有自己的好时光。",
        ["谢谢这一年的并肩。", "愿付出都有回音，", "也有时间好好休息。"],
        "圣诞快乐！\n\n谢谢你这一年的支持。祝你新的一年工作顺利，想做的事都有好进展，也能给自己的兴趣多留一点时间。",
    ),
    "情侣": (
        "下一场雪，还想和你一起看。",
        ["想把今夜的星光，分一半给你。", "另一半，留给我们回家的路。", "往后的每一场雪，都想和你一起看。"],
        "亲爱的，\n\n我喜欢和你走路时的样子。走过一盏灯，又一盏，明明可以抄近道，还是想慢一点。\n\n新的一年，想牵着你的手，再走好多这样的路。圣诞快乐。",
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
            "foil": min(1.6, max(0, float(options.get("foil", 0.87)))),
        }
        prefix = f"{index+1:03}"
        if options.get("second"):
            plate, subject, meta = prepare(options["second"], options.get("secondFocus"),
                                           options.get("secondBackground"), options.get("secondMask"), keep)
            report["second"] = meta
            for key, image in (("bgB", plate), ("fgB", subject)):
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
