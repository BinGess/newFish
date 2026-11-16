"""Generate iOS, Android and in-app icons from the supplied square image.

Requires Pillow: python3 -m pip install Pillow
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageOps

app = Path(__file__).resolve().parents[1]
demo = app.parent / "aquarium-demo"
parser = argparse.ArgumentParser(description="更新观鱼 App 图标")
parser.add_argument(
    "--source", type=Path,
    default=demo / "src/assets/app-icon-source.png",
)
parser.add_argument("--export-icon", type=Path)
args = parser.parse_args()

with Image.open(args.source) as image:
    image = ImageOps.exif_transpose(image).convert("RGB")
    # Keep the full square artwork; let iOS and Android apply their own masks.
    if image.width != image.height:
        raise ValueError("请提供正方形图标原图，避免裁切鱼儿")
    master = image.resize((1024, 1024), Image.Resampling.LANCZOS)
    ios = app / "ios/Runner/Assets.xcassets/AppIcon.appiconset"
    contents = json.loads((ios / "Contents.json").read_text())
    generated = set()
    for entry in contents["images"]:
        filename = entry.get("filename")
        if not filename or filename in generated:
            continue
        points = float(entry["size"].split("x")[0])
        scale = float(entry["scale"].removesuffix("x"))
        size = round(points * scale)
        master.resize((size, size), Image.Resampling.LANCZOS).save(
            ios / filename, optimize=True,
        )
        generated.add(filename)

    for density, size in {
        "mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192,
    }.items():
        path = app / f"android/app/src/main/res/mipmap-{density}/ic_launcher.png"
        master.resize((size, size), Image.Resampling.LANCZOS).save(path, optimize=True)

    master.save(app / "assets/brand/app-logo.png", optimize=True)
    master.save(demo / "src/assets/app-icon.png", optimize=True)
    if args.export_icon:
        master.save(args.export_icon, optimize=True)

print(f"已生成 {len(generated)} 个 iOS 图标、5 个 Android 图标及原生/网页 Logo")
