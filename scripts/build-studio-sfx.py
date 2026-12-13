"""Build the local stage sound sprite. Source archives and layout in public/audio/sfx/README.md."""
from array import array
import json
from pathlib import Path
import subprocess
import sys

bank = Path(sys.argv[1])
rate = 44100
clips = {}
sprite = array('f')
pcm = ['-ar', str(rate), '-ac', '1', '-f', 'f32le']


def take(name, duration, level=1, delay=0, speed=1, start=0):
    path = name if '.' in name else 'Audio/' + name + '.ogg'
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', str(start),
                                   '-i', bank / path, '-af',
                                   f'aresample={rate},asetrate={round(rate*speed)},highpass=f=85',
                                   *pcm, '-'])
    data = array('f', raw)
    threshold = max(map(abs, data)) * .025
    first = next(i for i, x in enumerate(data) if abs(x) > threshold)
    data = data[max(0, first - 110):first + round(duration * rate)]
    scale = level / max(map(abs, data))
    fade = rate * (.62 if name == 'applause.wav' else .04)
    return [0.] * round(delay * rate) + [
        x * scale * min(1, i / 70, (len(data)-i) / fade) for i, x in enumerate(data)]


def sound(key, *layers, peak=.75):
    mix = [0.] * max(map(len, layers))
    for layer in layers:
        for i, x in enumerate(layer):
            mix[i] += x
    # Keep MP3 frame padding and neighbouring tails out of the selected region.
    sprite.extend([0.] * 4410)
    clips[key] = [round(len(sprite)/rate-.008, 5), round(len(mix)/rate+.024, 5)]
    scale = min(peak / max(map(abs, mix)), .115 / (sum(x*x for x in mix)/len(mix))**.5)
    sprite.extend(x * scale for x in mix)
    print(key, clips[key], round(max(map(abs,mix))*scale,2))


wood = 'sfx100v2_wood_hit_01.ogg'
paper = 'paper_02.ogg'
sound('join', take('drop_001', .28), take('pluck_001', .36, .72, .089, 1.5))
sound('ready', take('toggle_001', .2), take('pluck_001', .25, .6, .05))
sound('set', take('switch_001', .18), peak=.5)
sound('panels', take('swishes/swish-3.wav', .28, speed=1.15), take(wood, .14, .68, .266))
sound('round', take(paper, .47), take('open_001', .32, .78, .115))
sound('page', take(paper, .38, speed=1.2), peak=.48)
sound('pencil', take('pencil_write.flac', .37), peak=.34)
sound('erase', take('pencil_erase.flac', .38), peak=.36)
sound('found', take('glass_001', .4), take('glass_001', .4, .72, .095, 1.5))
sound('vote', take('click_001', .17), take('confirmation_001', .4, .8, .075))
sound('floor', take('swishes/swish-5.wav', .24), take('toggle_001', .12, .5, .15), peak=.42)
sound('gavel', take(wood, .36, speed=.82), take('sfx100v2_wood_hit_02.ogg', .45, .86, .205),
      take(wood, .42, .24, .26, .76))
sound('correct', take('confirmation_001', .52), take('glass_001', .46, .64, .145, 1.25))
sound('miss', take('error_001', .58, speed=.86), take('error_001', .48, .54, .16, .64))
sound('wheel', *(take('tick_001', .1, 1-i*.035, .049*i+.006*i*i, 1.3-i*.055) for i in range(11)))
sound('crowd', take('applause.wav', 3.05))
sprite.extend([0.] * 4410)
subprocess.run(['ffmpeg','-v','error','-y', *pcm, '-i','-', '-c:a','libmp3lame',
                '-b:a','112k','public/audio/sfx/studio.mp3'], input=sprite.tobytes(),check=True)
Path('resources/js/lib/studio-samples.json').write_text('{\n' + ',\n'.join(f'    "{name}": {json.dumps(span)}' for name, span in clips.items()) + '\n}'+'\n')
