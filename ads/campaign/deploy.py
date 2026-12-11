#!/usr/bin/env python3
"""Host a campaign day's media on the Vercel project 'minassa-media' and add public URLs to out/<date>/plan.json.
Every deployment re-lists ALL campaign files uploaded so far (manifest.json, committed), so older URLs keep working.
Public URL: https://minassa-media.vercel.app/c/<date>/<file>. Auth is injected by the session proxy for api.vercel.com."""
import hashlib, json, os, sys, time, urllib.request
day = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, 'out', day)
MAN = os.path.join(HERE, 'manifest.json'); API = 'https://api.vercel.com'
def req(method, path, data=None, headers=None):
    r = urllib.request.Request(API + path, data=data, method=method, headers={'Authorization': 'Bearer x', **(headers or {})})
    with urllib.request.urlopen(r, timeout=600) as f: return json.loads(f.read() or b'{}')
man = json.load(open(MAN)) if os.path.exists(MAN) else {}
for n in sorted(os.listdir(D)):
    if not n.endswith(('.jpg', '.mp4')): continue
    b = open(os.path.join(D, n), 'rb').read(); sha = hashlib.sha1(b).hexdigest(); key = f'c/{day}/{n}'
    if man.get(key, {}).get('sha') == sha: continue
    for k in range(4):
        try: req('POST', '/v2/files', b, {'Content-Type': 'application/octet-stream', 'x-vercel-digest': sha, 'Content-Length': str(len(b))}); break
        except Exception as e:
            if k == 3: raise
            time.sleep(3 * (k + 1))
    man[key] = {'sha': sha, 'size': len(b)}; print('uploaded', key, len(b))
files = [{'file': k, 'sha': v['sha'], 'size': v['size']} for k, v in sorted(man.items())]
body = {'name': 'minassa-media', 'project': 'minassa-media', 'target': 'production', 'files': files, 'projectSettings': {'framework': None}}
r = req('POST', '/v13/deployments?skipAutoDetectionConfirmation=1', json.dumps(body).encode(), {'Content-Type': 'application/json'})
dep = r['id']; print('deployment', dep)
for _ in range(90):
    st = req('GET', f'/v13/deployments/{dep}').get('readyState')
    if st in ('READY', 'ERROR', 'CANCELED'): break
    time.sleep(5)
print('state', st)
if st != 'READY': sys.exit(1)
json.dump(man, open(MAN, 'w'), indent=0)
pp = os.path.join(D, 'plan.json'); plan = json.load(open(pp, encoding='utf8'))
for p in plan['posts']: p['url'] = f'https://minassa-media.vercel.app/c/{day}/{p["file"]}'
json.dump(plan, open(pp, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
for p in plan['posts']: print(p['time'], p['kind'], p['lang'], p['url'])
