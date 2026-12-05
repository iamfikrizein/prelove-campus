"""Cari kandidat foto barang berlisensi bebas (CC0 / domain publik / CC BY) di Openverse.
Tahap 1 (tanpa argumen): unduh 4 kandidat per barang + lembar kontak untuk dipilih.
Tahap 2 (argumen pilihan, mis. p1=2 p2=0 ...): simpan foto terpilih ke img/ dan tulis CREDITS.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).parent
CAND = ROOT / 'build' / 'photos'
SITE_IMG = ROOT.parent / 'img'
UA = {'User-Agent': 'PreloveCampusPrototype/1.0 (student project)'}

QUERIES = {
    'p1': 'wooden folding table', 'p2': 'wireless computer mouse', 'p3': 'varsity jacket',
    'p4': 'calculus textbook', 'p5': 'shoe rack', 'p6': 'bluetooth keyboard',
    'p7': 'scientific calculator', 'p8': 'kalimba', 'p9': 'drawing tablet pen',
    'p10': 'desk lamp', 'p11': 'white dress shirt', 'p12': 'portable blender',
    'p13': 'computer monitor', 'p14': 'lab manual notebook', 'p15': 'laptop backpack',
    'p16': 'full length mirror', 'rice': 'rice cooker',
}


def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:  # jaringan lambat: coba lagi
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def stage1():
    CAND.mkdir(parents=True, exist_ok=True)
    # RETRY="p4=math textbook;p7=calculator" mencari ulang barang tertentu dengan kata kunci baru
    retry = dict(x.split('=', 1) for x in os.environ.get('RETRY', '').split(';') if '=' in x)
    queries = retry or QUERIES
    meta = json.loads((CAND / 'meta.json').read_text()) if retry and (CAND / 'meta.json').exists() else {}
    tiles = []
    for pid, q in queries.items():
        url = 'https://api.openverse.org/v1/images/?' + urllib.parse.urlencode(
            {'q': q, 'license': 'cc0,pdm,by', 'page_size': 12, 'mature': 'false'})
        try:
            results = json.loads(get(url))['results']
        except Exception as e:
            print(pid, q, 'GAGAL', e, flush=True)
            continue
        meta[pid] = []
        for r in results:
            if len(meta[pid]) == 4:
                break
            try:
                img = Image.open(BytesIO(get(r['thumbnail']))).convert('RGB')
            except Exception:
                continue
            i = len(meta[pid])
            img.save(CAND / f'{pid}-{i}.jpg')
            meta[pid].append({k: r.get(k) for k in ('url', 'title', 'creator', 'license', 'license_version', 'foreign_landing_url', 'width', 'height')})
            t = img.copy(); t.thumbnail((240, 180))
            tiles.append((pid, i, t))
        print(pid, q, len(meta[pid]), flush=True)
    (CAND / 'meta.json').write_text(json.dumps(meta, indent=1))
    # lembar kontak: satu baris per barang
    rows = list(queries)
    sheet = Image.new('RGB', (110 + 4 * 250, len(rows) * 200), 'white')
    d = ImageDraw.Draw(sheet)
    for pid, i, t in tiles:
        y = rows.index(pid) * 200
        sheet.paste(t, (110 + i * 250, y + 10))
        d.text((110 + i * 250, y + 188), str(i), fill='red')
    for pid in rows:
        d.text((8, rows.index(pid) * 200 + 90), f'{pid}\n{queries[pid][:14]}', fill='black')
    sheet.save(CAND / ('sheet-retry.jpg' if retry else 'sheet.jpg'), quality=80)


def stage2(choices):
    meta = json.loads((CAND / 'meta.json').read_text())
    SITE_IMG.mkdir(parents=True, exist_ok=True)
    credits = ['# Kredit foto', '', 'Foto barang diambil dari Openverse (openverse.org), berlisensi CC0, domain publik, atau CC BY.', '']
    for pid, idx in choices.items():
        m = meta[pid][idx]
        try:
            img = Image.open(BytesIO(get(m['url']))).convert('RGB')
        except Exception:
            img = Image.open(CAND / f'{pid}-{idx}.jpg').convert('RGB')  # cadangan: thumbnail
        # potong jadi 4:3 di tengah, lalu kecilkan
        w, h = img.size
        tw, th = (w, int(w * 3 / 4)) if w * 3 / 4 <= h else (int(h * 4 / 3), h)
        img = img.crop(((w - tw) // 2, (h - th) // 2, (w + tw) // 2, (h + th) // 2))
        img.thumbnail((800, 600))
        name = 'rice-cooker.jpg' if pid == 'rice' else f'{pid}.jpg'
        dest = (ROOT / 'assets' / name) if pid == 'rice' else (SITE_IMG / name)
        img.save(dest, quality=82)
        lic = (m['license'] or '').upper() + (f" {m['license_version']}" if m.get('license_version') else '')
        credits.append(f"- `{name}` — “{m['title']}” oleh {m['creator'] or 'tidak diketahui'}, {lic}. Sumber: {m['foreign_landing_url']}")
        print('saved', name, flush=True)
    (SITE_IMG / 'CREDITS.md').write_text('\n'.join(credits) + '\n')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        stage2({a.split('=')[0]: int(a.split('=')[1]) for a in sys.argv[1:]})
    else:
        stage1()
