"""Render original Simon MP3 files named FR001.mp3 through FR600.mp3."""
import argparse
import array
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import wave

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('sources', type=Path)
parser.add_argument('--partial', action='store_true', help='Allow a local preview with missing clips')
parser.add_argument('--output', type=Path, default=root / 'public/audio/presenter/fr')
args = parser.parse_args()
catalogue = json.loads((root / 'lang/fr/presenter.json').read_text())
if not args.sources.is_dir() or args.sources.resolve() == args.output.resolve():
    parser.error('Choose a separate input directory')
files = {p.stem: p for p in args.sources.glob('FR*.mp3')}
if not files or files.keys() - catalogue.keys():
    parser.error('No clips or unknown clip IDs')
missing = catalogue.keys() - files.keys()
if missing and not args.partial:
    parser.error(f'Missing {len(missing)} clips, starting with {min(missing)}')
manifest = {}
seen = set()
ffmpeg = os.getenv('FFMPEG', 'ffmpeg')


def audio(*options):
    subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-xerror', '-y', *options], check=True)


args.output.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(dir=args.output.parent) as temp:
    tmp = Path(temp)
    source, pitched = tmp / 'source.wav', tmp / 'pitched.wav'
    for key, path in sorted(files.items()):
        digest = hashlib.sha256(path.read_bytes()).digest()
        if digest in seen:
            raise ValueError(f'{key} duplicates another recording')
        seen.add(digest)
        audio('-i', path, '-ac', '1', '-ar', '44100', source)
        subprocess.run(['rubberband', '-q', '-3', '-p', '3', source, pitched], check=True)
        with wave.open(str(source)) as a, wave.open(str(pitched)) as b:
            frames = b.getnframes()
            samples = array.array('h', b.readframes(frames))
            if frames != a.getnframes() or not samples or max(map(abs, samples)) < 1000:
                raise ValueError(f'{key} is silent or duration changed')
        clip = tmp / path.name
        audio('-i', pitched, '-b:a', '192k', clip)
        audio('-i', clip, '-f', 'null', '-')
        manifest[key] = dict(text=catalogue[key], durationMs=round(frames * 1000 / 44100))
    index = tmp / 'manifest.json'
    index.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    for clip in tmp.glob('*.mp3'):
        clip.replace(args.output / clip.name)
    index.replace(args.output / index.name)
print(f'{len(manifest)} clips verified, {len(missing)} missing')
