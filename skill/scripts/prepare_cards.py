"""Prepare registered RuiC prints and two levels of preview for one collection."""
import json
from PIL import Image, ImageStat
from layers import prepare, SIZE

DEFAULT_WISH = "愿你珍藏的每一刻，都有星光。"


def save_print(image, destination, quality=88):
    image.save(destination, "WEBP", quality=quality, method=4)


def prepare_collection(paths, site, config, qa):
    if not paths:
        raise ValueError("至少需要一张照片")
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
