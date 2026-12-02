#!/usr/bin/env python3
"""Готовит фотографии для галактики.

1. Сложи фото в папку photos/originals/ (jpg, jpeg, png, webp, heic не поддерживается).
2. Запусти:  pip install pillow   и   python3 tools/make_photos.py
3. Скрипт сделает три размера каждой фотографии:
     photos/thumb/  — крошечное превью для галактики (96 px)
     photos/medium/ — чёткая версия, когда подлетаешь близко (640 px)
     photos/full/   — для просмотра на весь экран (1800 px)
   и запишет список в js/photos-data.js, отсортированный по дате съёмки.
4. Подписи: открой photos/captions.json и впиши текст напротив имени файла.
   Там же можно поправить дату, если она определилась неверно. Потом запусти скрипт ещё раз.
"""
import json
import os
import sys
from datetime import datetime
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Нужен Pillow: pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "photos" / "originals"
SIZES = {"thumb": (96, 70), "medium": (640, 82), "full": (1800, 86)}
CAPTIONS = ROOT / "photos" / "captions.json"
OUT_JS = ROOT / "js" / "photos-data.js"
EXT = {".jpg", ".jpeg", ".png", ".webp"}


def shot_date(img, path):
    try:
        exif = img.getexif()
        raw = exif.get_ifd(0x8769).get(36867) or exif.get(306)
        if raw:
            return datetime.strptime(str(raw)[:10], "%Y:%m:%d").strftime("%Y-%m-%d")
    except Exception:
        pass
    return datetime.fromtimestamp(os.path.getmtime(path)).strftime("%Y-%m-%d")


def main():
    if not SRC.exists():
        SRC.mkdir(parents=True)
        sys.exit(f"Положи фотографии в {SRC} и запусти снова.")
    files = sorted(p for p in SRC.iterdir() if p.suffix.lower() in EXT)
    if not files:
        sys.exit(f"В {SRC} нет фотографий.")
    captions = json.loads(CAPTIONS.read_text("utf-8")) if CAPTIONS.exists() else {}
    for d in SIZES:
        (ROOT / "photos" / d).mkdir(parents=True, exist_ok=True)

    items = []
    for i, path in enumerate(files, 1):
        name = path.stem + ".jpg"
        with Image.open(path) as im:
            date = shot_date(im, path)
            im = ImageOps.exif_transpose(im).convert("RGB")
            w, h = im.size
            for folder, (side, q) in SIZES.items():
                out = ROOT / "photos" / folder / name
                if out.exists() and out.stat().st_mtime > path.stat().st_mtime:
                    continue
                copy = im.copy()
                copy.thumbnail((side, side), Image.LANCZOS)
                copy.save(out, "JPEG", quality=q, optimize=True, progressive=True)
        entry = captions.get(path.name, {})
        if isinstance(entry, str):
            entry = {"caption": entry}
        captions[path.name] = {"caption": entry.get("caption", ""), "date": entry.get("date", date)}
        items.append({
            "thumb": f"photos/thumb/{name}", "medium": f"photos/medium/{name}", "full": f"photos/full/{name}",
            "w": w, "h": h, "date": captions[path.name]["date"], "caption": captions[path.name]["caption"],
        })
        print(f"\r{i}/{len(files)}", end="", flush=True)

    items.sort(key=lambda x: x["date"])
    CAPTIONS.write_text(json.dumps(captions, ensure_ascii=False, indent=2), "utf-8")
    body = json.dumps(items, ensure_ascii=False, indent=1)
    OUT_JS.write_text(
        "// Этот файл перезаписывается скриптом tools/make_photos.py — руками его править не нужно.\n"
        "// Подписи к фото редактируй в photos/captions.json.\n"
        f"export default {body};\n", "utf-8")
    print(f"\nГотово: {len(items)} фото. Подписи можно вписать в {CAPTIONS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
