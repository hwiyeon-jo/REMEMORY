"""Bake the game's vector-style skill cues as transparent PNG atlases and previews."""
import json
import math
import os
import random
import re
from pathlib import Path

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SIZE = 192
CENTER = SIZE / 2
IMPACT_MS = {"slash": 165, "seal": 205, "shards": 190, "wave": 225, "sigil": 220}
SIGNATURES = {
    "ian": [("card", 3, "burst"), ("card", 2, "gather"), ("card", 6, "orbit")],
    "lea": [("note", 3, "burst"), ("note", 2, "gather"), ("note", 6, "rise")],
    "noah": [("mirror", 4, "burst"), ("mirror", 2, "orbit"), ("mirror", 5, "gather")],
    "vera": [("blade", 2, "burst"), ("blade", 3, "gather"), ("drop", 7, "burst")],
    "sera": [("light", 3, "rise"), ("moon", 3, "gather"), ("light", 7, "rise")],
    "elise": [("moon", 2, "sink"), ("eye", 3, "orbit"), ("moon", 6, "sink")],
    "edwin": [("needle", 3, "rise"), ("cross", 3, "burst"), ("cross", 6, "gather")],
    "mia": [("crane", 3, "orbit"), ("crane", 2, "rise"), ("crane", 7, "rise")],
    "kain": [("cartridge", 3, "burst"), ("crosshair", 2, "gather"), ("cartridge", 5, "burst")],
    "adel": [("scale", 2, "sink"), ("card", 3, "gather"), ("scale", 5, "burst")],
    "garen": [("blade", 2, "burst"), ("shield", 2, "gather"), ("blade", 5, "sink")],
    "rivea": [("chain", 4, "rise"), ("chain", 3, "orbit"), ("chain", 7, "burst")],
    "lucia": [("tome", 2, "orbit"), ("card", 3, "burst"), ("ink", 6, "burst")],
    "moira": [("ink", 4, "burst"), ("tome", 3, "gather"), ("tome", 6, "sink")],
    "sion": [("clock", 3, "burst"), ("clock", 2, "gather"), ("clock", 5, "orbit")],
    "erika": [("mask", 3, "burst"), ("mask", 2, "gather"), ("mask", 6, "orbit")],
}


def point(angle, radius, flatten=1):
    return (CENTER + math.cos(angle) * radius, CENTER + math.sin(angle) * radius * flatten)


def polygon(count, radius, rotation):
    return [point(rotation + math.tau * i / count, radius) for i in range(count)]


def draw_signature(draw, motif, x, y, size, angle, tint, light):
    def vertex(px, py):
        return (x + size * (px * math.cos(angle) - py * math.sin(angle)),
                y + size * (px * math.sin(angle) + py * math.cos(angle)))

    def stroke(points, width=2):
        draw.line([vertex(*p) for p in points], fill=light, width=width)

    def fill(points):
        draw.polygon([vertex(*p) for p in points], fill=tint, outline=light, width=2)

    if motif in ("card", "tome", "shield"):
        bottom = .88 if motif != "shield" else .48
        fill([(-.58, -.86), (.58, -.86), (.58, bottom), (0, .92), (-.58, bottom)])
        if motif == "card":
            stroke([(0, -.52), (.3, 0), (0, .51), (-.3, 0), (0, -.52)])
        elif motif == "tome":
            stroke([(0, -.84), (0, .84)])
            for h in (-.45, -.13, .18):
                stroke([(-.39, h), (-.11, h)], 1)
                stroke([(.11, h), (.39, h)], 1)
        else:
            stroke([(-.3, -.25), (0, .1), (.3, -.25)])
    elif motif in ("blade", "needle", "cartridge"):
        fill([(-.21, -.5), (0, -.95), (.21, -.5), (.21, .58), (-.21, .58)])
        stroke([(-.44, .58), (.44, .58)])
        stroke([(0, .6), (0, .97)])
        if motif != "blade":
            stroke([(-.18, -.27), (.18, -.27)])
    elif motif in ("mirror", "drop", "ink", "light"):
        fill([(0, -.9), (.62, -.17), (.36, .66), (0, .9), (-.46, .5), (-.6, -.2)])
        stroke([(0, -.9), (0, .85), (.6, -.15)])
        if motif == "light":
            stroke([(-.8, 0), (.8, 0)])
    elif motif == "crane":
        fill([(-.95, -.38), (-.22, .15), (.35, -.7), (.72, -.47), (.98, -.59), (.55, -.06),
              (.06, .77), (-.16, .38)])
        stroke([(-.22, .15), (.4, -.14), (.72, -.47)])
    elif motif in ("clock", "crosshair", "eye", "moon", "mask", "chain"):
        if motif in ("eye", "mask"):
            fill([(-.95, -.42), (0, -.63), (.95, -.42), (.66, .38), (0, .68), (-.66, .38)])
            stroke([(-.7, -.05), (-.22, .13), (.22, .13), (.7, -.05)])
        elif motif == "moon":
            fill([(-.1, -.95), (-.69, -.46), (-.6, .3), (0, .83), (.72, .45), (.25, .29), (-.04, -.17), (-.1, -.95)])
        else:
            outline = [(math.cos(i * math.tau / 20) * (.92 if motif != "chain" else .53),
                        math.sin(i * math.tau / 20) * .8) for i in range(21)]
            stroke(outline, 3)
            if motif == "clock":
                stroke([(0, -.53), (0, 0), (.53, .27)])
            elif motif == "crosshair":
                stroke([(-.92, 0), (.92, 0)])
                stroke([(0, -.82), (0, .82)])
    elif motif in ("scale", "cross", "note"):
        stroke([(0, -.92), (0, .61)], 3)
        if motif == "scale":
            stroke([(-.85, -.5), (.85, -.5)])
            for x_pos in (-.64, .64):
                fill([(x_pos - .24, .12), (x_pos, .46), (x_pos + .24, .12)])
        elif motif == "note":
            fill([(-.61, .54), (0, .38), (0, .66), (-.51, .91)])
            stroke([(0, -.92), (.61, -.6), (.61, -.17)], 3)
        else:
            stroke([(-.62, -.16), (.62, -.16)], 4)


def render(owner, shape, glyph, color, index, count, slot, seed):
    t = index / (count - 1)
    alpha = round(252 * min(1, .72 + t * 3) * ((1 - t) ** .48))
    radius = (29 + 43 * t) * (1.14 if slot == 3 else 1)
    rgb = ImageColor.getrgb(color)
    ink = Image.new("RGBA", (SIZE, SIZE))
    draw = ImageDraw.Draw(ink)
    tint = (*rgb, alpha)
    light = tuple(round(c * .34 + 255 * .66) for c in rgb) + (alpha,)
    rng = random.Random(seed)
    angle = seed % 60 / 50 + t
    box = (CENTER - radius, CENTER - radius, CENTER + radius, CENTER + radius)
    if shape == "slash":
        for lane in range(4 + (slot == 3)):
            start = math.degrees(angle) + lane * 34 + 155
            offset = lane * 7
            bounds = tuple(v + (offset if i < 2 else -offset) for i, v in enumerate(box))
            draw.arc(bounds, start, start + 105 - lane * 8, tint, 7 if lane == 0 else 3)
            draw.arc(bounds, start + 17, start + 58, light, 3)
    elif shape == "wave":
        for lane in range(3):
            wave = radius + lane * 5
            flat = .35 + .09 * lane
            draw.ellipse((CENTER - wave, CENTER - wave * flat - lane * 9,
                          CENTER + wave, CENTER + wave * flat - lane * 9), outline=tint, width=2)
    elif shape == "shards":
        for shard in range(7 + slot * 2):
            a = shard * math.tau / (7 + slot * 2) + angle
            r = radius * (.52 + rng.random() * .46)
            vertices = [point(a, r + 8), point(a + .075, r - 5), point(a + .05, r - 20), point(a - .08, r - 7)]
            draw.polygon(vertices, fill=(*rgb, alpha // 2), outline=light)
    else:
        sides = (4 + seed % 3) if shape == "seal" else (6 + seed % 3)
        points = polygon(sides, radius * .9, angle)
        draw.line([*points, points[0]], fill=light, width=2)
        draw.ellipse(box, outline=tint, width=2)
        for i, outer in enumerate(polygon(sides * 2, radius, angle)):
            inner = point(angle + math.tau * i / (sides * 2), radius - 7)
            draw.line([inner, outer], fill=tint, width=2)
    for _ in range(15 + slot * 5):
        a, r = rng.uniform(0, math.tau), radius * rng.uniform(.45, 1.17)
        x, y = point(a + t * .38, r)
        draw.ellipse((x - 1.4, y - 1.4, x + 1.4, y + 1.4), fill=light)
    if slot == 3:
        for a in range(0, 360, 45):
            direction = math.radians(a) + angle
            draw.line([point(direction, radius + 1), point(direction, radius + 10)], fill=light, width=2)
    motif, pieces, path = SIGNATURES[owner][slot - 1]
    for part in range(pieces):
        a = math.tau * part / pieces + angle
        if path == "orbit":
            a += t * 2.3
        spread = (65 - t * 44) if path == "gather" else (25 + t * 42)
        x, y = point(a, spread, .77)
        if path in ("rise", "sink"):
            y += (1 if path == "sink" else -1) * 19 * t
        size = 14 + ((seed + part) % 4) + 3 * (slot == 3)
        draw_signature(draw, motif, x, y, size, a * .38 + t * 1.2, (*rgb, alpha * 3 // 4), light)
    font = ImageFont.truetype(os.environ.get("VFX_FONT", "seguisym.ttf"), 29 + 3 * slot)
    draw.text((CENTER, CENTER), glyph, font=font, fill=light, anchor="mm", stroke_width=1, stroke_fill=tint)
    glow = Image.new("RGBA", ink.size, (*rgb, 0))
    glow.putalpha(ink.getchannel("A").filter(ImageFilter.GaussianBlur(6)).point(lambda a: min(130, a * 2)))
    return Image.alpha_composite(glow, ink)


def bake():
    source = (ROOT / "src/data/skillVisuals.ts").read_text(encoding="utf-8")
    roster = re.findall(r"^  (\w+): \{ color: '(#[0-9a-f]+)', skills: \[(.+)] \},$", source, re.MULTILINE)
    registry = {}
    for hero_index, (owner, color, cues) in enumerate(roster):
        for slot, (shape, glyph) in enumerate(re.findall(r"\['(\w+)', '([^']+)'\]", cues), 1):
            skill = f"skill{slot}"
            count, fps = (12, 16) if slot == 3 else (10, 15)
            frames = [
                render(owner, shape, glyph, color, i, count, slot, hero_index * 17 + slot * 13)
                for i in range(count)
            ]
            assert all(picture.getchannel("A").getextrema()[0] == 0 for picture in frames)
            assert all(ImageChops.difference(a, b).getbbox(alpha_only=False) for a, b in zip(frames, frames[1:]))
            columns = 4 if slot == 3 else 5
            atlas = Image.new("RGBA", (columns * SIZE, math.ceil(count / columns) * SIZE))
            rects = []
            for index, frame in enumerate(frames):
                x, y = index % columns * SIZE, index // columns * SIZE
                atlas.paste(frame, (x, y))
                rects.append({"x": x, "y": y})
            folder = ROOT / "public/assets/vfx" / owner / skill
            folder.mkdir(parents=True, exist_ok=True)
            atlas.save(folder / "sprite.png", optimize=True)
            manifest = {
                "frameWidth": SIZE, "frameHeight": SIZE, "frameCount": count,
                "sheetWidth": atlas.width, "sheetHeight": atlas.height,
                "fps": fps, "frames": rects, "loop": False,
                "origin": {"x": .5, "y": .5}, "impactMs": IMPACT_MS[shape],
                "assetId": f"vfx_{owner}_{skill}",
            }
            (folder / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
            frames[0].save(folder / "preview.gif", save_all=True, append_images=frames[1:],
                           duration=[round((i + 1) * 100 / fps) * 10 - round(i * 100 / fps) * 10 for i in range(count)],
                           disposal=2)
            registry[f"{owner}_{skill}"] = manifest
    assert len(registry) == 48
    (ROOT / "src/data/vfx-manifests.json").write_text(json.dumps(registry, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Baked {len(registry)} skill VFX with PNG, JSON and GIF.")


if __name__ == "__main__":
    bake()
