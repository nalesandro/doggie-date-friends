"""Copy a read-only snapshot of the dog data from a local clone of nalesandro/doggie-date.

Usage: python3 scripts/sync_dogs.py /path/to/doggie-date
Writes data/pets.json (dogs with a name and photo only, slimmed) and photos/ (up to 3 per dog).
Nothing is written to doggie-date.
"""
import json, shutil, sys, pathlib
src = pathlib.Path(sys.argv[1]); dst = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((src / 'data/pets.json').read_text())
DROP = {'page_text', 'meta', 'photo_urls', 'listing_card_text', 'record_hash', 'first_seen', 'last_seen', 'capture'}
pets = []
(dst / 'photos').mkdir(exist_ok=True)
for f in (dst / 'photos').glob('*.jpg'): f.unlink()
for p in d['pets']:
    if not (p.get('name') and p.get('photos')): continue  # rule: never show dogs without photos
    p = {k: v for k, v in p.items() if k not in DROP}
    p['photos'] = p['photos'][:3]
    for ph in p['photos']: shutil.copy(src / ph, dst / ph)
    pets.append(p)
out = {'updated': d['updated'], 'shelters': d['shelters'], 'count': len(pets), 'pets': pets, 'snapshot_of': 'nalesandro/doggie-date data/pets.json'}
(dst / 'data').mkdir(exist_ok=True)
(dst / 'data/pets.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(pets), 'dogs,', sum(len(p['photos']) for p in pets), 'photos')
