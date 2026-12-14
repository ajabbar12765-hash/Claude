# Subtitle cues (same timing rule as the page): from events.json (narration times) + voices/dur.json → subtitles_en.srt
import json, os, subprocess, re
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.environ.get('LIB', '/root/lemo-opuscar')
E = json.load(open(os.path.join(HERE, 'events.json'))); D = json.load(open(os.path.join(HERE, 'voices/dur.json')))
src = open(os.path.join(HERE, 'story.js')).read()
LINES = {k: v.encode().decode('unicode_escape') for k, v in re.findall(r"(v\d\d): ['\"](.+?)['\"],\n", src)}
vo = [e for e in E['ev'] if e['type'] == 'vo']
cues = []
for i, e in enumerate(vo):
    nxt = vo[i + 1]['t'] - .12 if i + 1 < len(vo) else E['dur']
    cues.append({'t0': round(e['t'] - .05, 3), 't1': round(min(e['t'] + max(D[e['id']] + .6, 1.8), nxt), 3), 'text': LINES[e['id']].replace('\\n', '\n')})
json.dump(cues, open(os.path.join(HERE, 'cues.json'), 'w'), indent=1, ensure_ascii=False)
subprocess.run([os.path.join(LIB, '.venv/bin/python'), os.path.join(LIB, 'core/render/srt.py'), os.path.join(HERE, 'cues.json'), os.path.join(HERE, 'subtitles_en.srt')], check=True)
