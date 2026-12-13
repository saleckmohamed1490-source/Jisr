#!/usr/bin/env python3
"""Build one campaign day: 4 videos (1080x1920 mp4) + 4 images (1080x1350 jpg), one per language, plus plan.json.
Usage: python3 make_day.py YYYY-MM-DD '{"XOF":13.33,"SLE":0.54,"USD":42.3}' [--start 2026-12-11] [--only images|videos]
Output: ads/campaign/out/<date>/  (media are NOT committed; deploy.py hosts them on Vercel)."""
import os, sys, json, subprocess, datetime, random, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); SK = os.path.join(HERE, '..', 'skit', 'out')
sys.path.insert(0, os.path.join(HERE, '..', 'daily')); sys.path.insert(0, HERE)
from iphone import iphone, CSS
import content as K
date = sys.argv[1]; rates = json.loads(sys.argv[2])
start = sys.argv[sys.argv.index('--start') + 1] if '--start' in sys.argv else '2026-12-11'
only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
day = (datetime.date.fromisoformat(date) - datetime.date.fromisoformat(start)).days % 30
OUT = os.path.join(HERE, 'out', date); os.makedirs(OUT, exist_ok=True)
css = CSS.replace('<style>', '').replace('</style>', '')
DEF = {'hook': 3, 'arc': 3.6, 'rate': 4.6, 'calc': 5, 'chat': 5.5, 'phone': 7, 'stamp': 3.4, 'code': 5, 'list': 5, 'watch': 4.4, 'cta': 4.6, 'quiz': 5.6, 'pov': 6, 'versus': 5.6, 'board': 5.2, 'myth': 4.8}
VPH = {s: iphone(f'cap/{s}.png', 0, 0, 440) for s in ('amt3', 'benef', 'pay', 'done')}
IPH = {'amt3': iphone('cap/amt3.png', 0, 0, 400, 6), **{f's_{s}': iphone(f'cap/{s}.png', 0, 0, 230) for s in ('amt3', 'benef', 'pay', 'done')}}

def music(path, starts, dur, seed):
    rnd = random.Random(seed); per = rnd.choice([0.5, 0.55, 0.6]); roots = rnd.choice([(261.6, 220), (293.7, 261.6), (246.9, 196), (220, 174.6)])
    third = lambda f: f * 1.26; fifth = lambda f: f * 1.5; bar = per * 8
    ch = lambda f: f'(sin(2*PI*{f:.1f}*t)+sin(2*PI*{third(f):.1f}*t)+sin(2*PI*{fifth(f):.1f}*t))'
    beat = (f"aevalsrc='0.9*sin(2*PI*(52+85*exp(-28*mod(t,{per})))*mod(t,{per}))*exp(-8*mod(t,{per}))"
            f"+0.10*(random(0)-0.5)*exp(-35*mod(t+{per/2},{per/2}))"
            f"+0.08*{ch(roots[0])}*exp(-3*mod(t,{per*2}))*lt(mod(t,{bar}),{bar/2})"
            f"+0.08*{ch(roots[1])}*exp(-3*mod(t,{per*2}))*gte(mod(t,{bar}),{bar/2})"
            f"+0.2*sin(2*PI*({roots[0]/4:.1f}*lt(mod(t,{bar}),{bar/2})+{roots[1]/4:.1f}*gte(mod(t,{bar}),{bar/2}))*t)*exp(-4*mod(t,{per}))'"
            f":d={dur + .5}:s=44100")
    ding = "aevalsrc='0.6*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-5*t)':d=1.2:s=44100"
    n = len(starts)
    fc = (f'[1]asplit={n}' + ''.join(f'[d{i}]' for i in range(n)) + ';' +
          ';'.join(f'[d{i}]volume=0.3,adelay={int((s + .3) * 1000)}|{int((s + .3) * 1000)}[D{i}]' for i, s in enumerate(starts)) + ';' +
          f'[2]highpass=f=800,afade=t=in:d=0.3,afade=t=out:st=0.3:d=0.3,asplit={n}' + ''.join(f'[w{i}]' for i in range(n)) + ';' +
          ';'.join(f'[w{i}]volume=0.22,adelay={int(max(0, s - .3) * 1000)}|{int(max(0, s - .3) * 1000)}[W{i}]' for i, s in enumerate(starts)) + ';' +
          f'[0]volume=0.8,afade=t=in:d=0.3,afade=t=out:st={dur - 2.2:.2f}:d=2.2[m];[m]' + ''.join(f'[D{i}]' for i in range(n)) + ''.join(f'[W{i}]' for i in range(n)) +
          f'amix=inputs={2 * n + 1}:normalize=0,atrim=0:{dur:.2f},loudnorm=I=-14:TP=-1.5,atrim=start=0.2,asetpts=PTS-STARTPTS[o]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', beat, '-f', 'lavfi', '-i', ding, '-f', 'lavfi', '-i', 'anoisesrc=c=pink:a=0.6:d=0.6:r=44100',
                    '-filter_complex', fc, '-map', '[o]', '-ar', '44100', '-ac', '2', path], check=True)

vtpl = open(os.path.join(HERE, 'video.html'), encoding='utf8').read().replace('/*IPH_CSS*/', css)
itpl = open(os.path.join(HERE, 'image.html'), encoding='utf8').read().replace('/*IPH_CSS*/', css)
posts, jobs, shots = [], [], []
for i, (hm, kind, lang, off) in enumerate(K.SLOTS):
    if only and not kind.startswith(only[:-1]): continue
    tag = f'{date}_{i}_{kind}_{lang}'
    if kind == 'video':
        name, x, spec = K.video(lang, day, rates, off)
        html = vtpl.replace('const S=/*SPEC*/{};', 'const S=' + json.dumps(spec, ensure_ascii=False) + ';').replace('const PH=/*PHONES*/{};', 'const PH=' + json.dumps(VPH) + ';')
        t0, starts = 0, []
        for sc in spec['scenes']:
            starts.append(t0); t0 += sc.get('d', DEF[sc['t']]) - .25
        dur = t0 + .25
        wav = os.path.join(SK, f'c_{tag}.wav'); music(wav, starts, dur, zlib.crc32(tag.encode()))
        open(os.path.join(SK, f'c_{tag}.html'), 'w', encoding='utf8').write(html)
        jobs.append((tag, wav)); fn = f'{i}_{kind}_{lang}.mp4'
    else:
        name, x, spec = K.image(lang, day, rates, date, off)
        html = itpl.replace('const S=/*SPEC*/{};', 'const S=' + json.dumps(spec, ensure_ascii=False) + ';').replace('const PH=/*PHONES*/{};', 'const PH=' + json.dumps(IPH) + ';')
        open(os.path.join(SK, f'c_{tag}.html'), 'w', encoding='utf8').write(html)
        shots.append(tag); fn = f'{i}_{kind}_{lang}.jpg'
    posts.append(dict(time=f'{date}T{hm}:00Z', kind=kind, lang=lang, script=name, file=fn, caption=K.caption(lang, kind, name, x)))
    print(kind, lang, name, x['name'])

if shots:
    js = ("const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();for(const [src,out] of JSON.parse(process.argv[1])){"
          "const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});p.on('pageerror',e=>{console.error('ERR',src,e.message);process.exitCode=1});"
          "await p.goto('file://'+src);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({path:out,type:'jpeg',quality:92});await p.close()}await b.close()})();")
    arg = json.dumps([[os.path.abspath(os.path.join(SK, f'c_{t}.html')), os.path.join(OUT, t.split('_', 1)[1] + '.jpg')] for t in shots])
    subprocess.run(['node', '-e', js, arg], check=True, cwd=SK)
procs = []
for tag, wav in jobs:
    raw = os.path.join(SK, f'c_{tag}.mp4'); final = os.path.join(OUT, tag.split('_', 1)[1] + '.mp4')
    cmd = (f'DSF=1 node ../../daily/render_page.js c_{tag}.html c_{tag}.mp4 c_{tag}.wav && '
           f'ffmpeg -v error -y -i c_{tag}.mp4 -c:v libx264 -crf 23 -preset medium -c:a aac -b:a 160k -movflags +faststart {final} && rm -f c_{tag}.mp4')
    procs.append(subprocess.Popen(cmd, shell=True, cwd=SK))
bad = [p.wait() for p in procs]
if any(bad): sys.exit('video render failed')
plan_path = os.path.join(OUT, 'plan.json')
old = json.load(open(plan_path)) if os.path.exists(plan_path) else {'posts': []}
keep = {p['file']: p for p in old['posts']}
for p in posts: keep[p['file']] = p
json.dump({'date': date, 'day': day, 'rates': rates, 'posts': sorted(keep.values(), key=lambda p: p['time'])}, open(plan_path, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('done', OUT)
