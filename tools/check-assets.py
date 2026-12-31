"""Check runtime assets and repository boundaries without rendering."""
from pathlib import Path
import hashlib, json
manifest=json.loads(Path('tools/assets.json').read_text(encoding='utf-8'))
actual={f.as_posix() for f in Path('assets').rglob('*') if f.is_file()}
if actual!=set(manifest):
    raise SystemExit('Mismatched asset list: '+str(actual^set(manifest)))
for name,sha in manifest.items():
    p=Path(name)
    if not p.resolve().is_relative_to(Path('assets').resolve()) or p.stat().st_size>23*1024*1024:
        raise SystemExit('Unexpected asset: '+name)
    if hashlib.sha256(p.read_bytes()).hexdigest()!=sha:
        raise SystemExit('Digest mismatch: '+name)
print(len(actual),'assets verified')
