#!/usr/bin/env python3
"""Downloads booster pack photos and set logos for the start-screen carousel from mtg.wiki.

    python3 scripts/fetch-pack-art.py        (needs Pillow: pip install pillow)

Writes public/packs/<CODE>.webp (pack photo) or public/packs/<CODE>-logo.webp (set logo,
for sets with no pack photo on the wiki) plus public/packs/index.json, which the app reads.
Images are Wizards of the Coast product art, used under the Fan Content Policy.
Edit ART below to change or add sets: the value is the mtg.wiki file title.
"""
import io, json, os, ssl, urllib.parse, urllib.request
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'packs')
UA = {'User-Agent': 'NostalgiaMTG-fan-site/1.0 (static fan project)'}
CA = os.path.expanduser('~/.ccr/ca-bundle.crt')
CTX = ssl.create_default_context(cafile=CA) if os.path.exists(CA) else ssl.create_default_context()

# (kind, mtg.wiki file title). kind "pack" = booster photo, "logo" = set logo on the Deco wrapper.
ART = {
    'LEA': ('pack', 'Alpha booster.jpg'),
    'ARN': ('pack', 'Arabian Nights booster.jpg'),
    'LEG': ('pack', 'Legends booster.jpg'),
    'ICE': ('pack', 'ICE booster.jpg'),
    'MIR': ('pack', 'MIR booster.jpg'),
    'TMP': ('pack', 'TMP booster 1.jpeg'),
    'USG': ('logo', 'Urzas Saga logo.png'),
    'INV': ('pack', 'INV booster 1.jpg'),
    'ODY': ('logo', 'ODY logo.png'),
    'ONS': ('logo', 'ONS logo.png'),
    'MRD': ('logo', 'MRD logo.png'),
    'RAV': ('logo', 'RAV logo.jpg'),
    'TSP': ('logo', 'TSP logo.jpg'),
    'LRW': ('logo', 'LRW logo.png'),
    'ALA': ('logo', 'ALA logo.png'),
    'ZEN': ('pack', 'ZEN 6-card booster.jpg'),
    'ISD': ('pack', 'INN 6 card booster.jpg'),
    'RTR': ('pack', 'RTR Booster 1.jpg'),
    'KTK': ('logo', 'Logo Khans of Tarkir.png'),
    'DOM': ('pack', 'DOM booster Jaya.png'),
    'ELD': ('pack', 'ELD booster.png'),
    'MH2': ('pack', 'MH2 Booster.png'),
    'NEO': ('logo', 'Neon Dynasty logo.png'),
    '2X2': ('pack', '2X2 Draft Booster.png'),
    'DMU': ('logo', 'Dominaria United Logo.png'),
    'BLB': ('pack', 'BLB Play Booster.png'),
    'MKM': ('pack', 'MKM Play Booster.png'),
    'TRK': ('pack', 'TRK Play Booster 1.png'),
}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), context=CTX).read()

def file_url(title):
    q = urllib.parse.urlencode(dict(action='query', titles='File:' + title, prop='imageinfo', iiprop='url', format='json'))
    pages = json.loads(get('https://mtg.wiki/api.php?' + q))['query']['pages']
    info = next(iter(pages.values())).get('imageinfo')
    if not info:
        raise RuntimeError('not on mtg.wiki: ' + title)
    return info[0]['url']

def main():
    os.makedirs(OUT, exist_ok=True)
    index = {}
    for code, (kind, title) in ART.items():
        try:
            img = Image.open(io.BytesIO(get(file_url(title))))
            img = img.convert('RGBA')
            box = (400, 700) if kind == 'pack' else (480, 240)
            img.thumbnail(box, Image.LANCZOS)
            name = f'{code}.webp' if kind == 'pack' else f'{code}-logo.webp'
            img.save(os.path.join(OUT, name), 'WEBP', quality=82, method=6)
            index[code] = {kind: 'packs/' + name, 'source': 'https://mtg.wiki/page/File:' + title.replace(' ', '_')}
            print(f'{code}: {kind} {img.size[0]}x{img.size[1]}')
        except Exception as e:
            print(f'{code}: FAILED {e}')
    with open(os.path.join(OUT, 'index.json'), 'w') as f:
        json.dump(index, f, indent=1, sort_keys=True)

if __name__ == '__main__':
    main()
