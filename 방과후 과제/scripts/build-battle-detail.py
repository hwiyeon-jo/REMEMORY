"""Build compact enhanced battle sprite sheets without changing their poses."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path('public/assets')
MANIFESTS = Path('src/data/sprite-manifests')
DESTINATION = ROOT / 'battle/detail'
COLUMNS = 6
PAGE_SIZE = 24


def enhanced_frame(sheet, box, size):
    frame = sheet.crop((box['x'], box['y'], box['x'] + box['w'], box['y'] + box['h']))
    # Premultiplied resizing keeps transparent edges clean.
    frame = frame.convert('RGBa').resize((size, size), Image.Resampling.LANCZOS).convert('RGBA')
    channels = frame.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.15, percent=56, threshold=3))
    channels.putalpha(frame.getchannel('A'))
    return channels


def build(spec):
    key, manifest_path, source, size = spec
    rows = json.loads(manifest_path.read_text(encoding='utf8'))['frame_layout']['rows']
    destination = DESTINATION / key
    destination.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as original:
        sheet = original.convert('RGBA')
        idle = rows.get('side_idle') or rows.get('idle')
        rect = idle[0]
        alpha = sheet.crop((rect['x'], rect['y'], rect['x'] + rect['w'], rect['y'] + rect['h'])).getchannel('A')
        ground = alpha.point(lambda value: 255 if value > 52 else 0).getbbox()
        for name, row in rows.items():
            for page, start in enumerate(range(0, len(row), PAGE_SIZE)):
                frames = row[start:start + PAGE_SIZE]
                result = Image.new('RGBA', (min(COLUMNS, len(frames)) * size, ((len(frames) + COLUMNS - 1) // COLUMNS) * size))
                for index, rect in enumerate(frames):
                    result.paste(enhanced_frame(sheet, rect, size), (index % COLUMNS * size, index // COLUMNS * size))
                result.save(destination / f'{name}-{page}.webp', quality=93, method=3)
    print(key, flush=True)
    return key, round(ground[3] / alpha.height, 4) if ground else .94


if __name__ == '__main__':
    specs = []
    for manifest in sorted(MANIFESTS.glob('*.3d.json')):
        hero = manifest.name.removesuffix('.3d.json')
        specs.append((hero, manifest, ROOT / 'characters' / hero / 'render-3d/sprite-sheet.png', 384))
    for manifest in sorted(MANIFESTS.glob('monster.*.hd.json')):
        key = manifest.name.removesuffix('.hd.json')
        enemy = key.removeprefix('monster.')
        specs.append((key, manifest, ROOT / 'enemies' / enemy / 'sprite-sheet-hd.webp', 640))
    with ThreadPoolExecutor(max_workers=4) as pool:
        feet = dict(pool.map(build, specs))
    Path('src/data/battle-sprite-feet.json').write_text(json.dumps(feet, indent=2) + '\n', encoding='utf8')
