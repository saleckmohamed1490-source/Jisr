#!/usr/bin/env python3
"""Upload ads/daily/out/<date>/ media (jpg/mp4) to the Vercel project 'minassa-media'.
Public URLs: https://minassa-media.vercel.app/<date>/<file>
Auth is injected by the session proxy for api.vercel.com (no token in code)."""
import hashlib, json, os, sys, urllib.request, time
day = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, 'out', day)
API = 'https://api.vercel.com'
def req(method, path, data=None, headers=None):
    r = urllib.request.Request(API + path, data=data, method=method, headers={'Authorization': 'Bearer x', **(headers or {})})
    with urllib.request.urlopen(r, timeout=600) as f: return json.loads(f.read() or b'{}')
files = []
for n in sorted(os.listdir(D)):
    if not n.endswith(('.jpg', '.mp4')): continue
    b = open(os.path.join(D, n), 'rb').read(); sha = hashlib.sha1(b).hexdigest()
    for k in range(4):
        try: req('POST', '/v2/files', b, {'Content-Type': 'application/octet-stream', 'x-vercel-digest': sha, 'Content-Length': str(len(b))}); break
        except Exception as e:
            if k == 3: raise
            time.sleep(3 * (k + 1))
    files.append({'file': f'{day}/{n}', 'sha': sha, 'size': len(b)})
    print('uploaded', n, len(b))
body = {'name': 'minassa-media', 'project': 'minassa-media', 'target': 'production', 'files': files, 'projectSettings': {'framework': None}}
r = req('POST', '/v13/deployments?skipAutoDetectionConfirmation=1', json.dumps(body).encode(), {'Content-Type': 'application/json'})
dep = r['id']; print('deployment', dep, r.get('url'))
for _ in range(60):
    s = req('GET', f'/v13/deployments/{dep}'); st = s.get('readyState')
    if st in ('READY', 'ERROR', 'CANCELED'): break
    time.sleep(5)
print('state', st)
if st != 'READY': sys.exit(1)
plan = json.load(open(os.path.join(D, 'plan.json'), encoding='utf-8'))
for p in plan['posts']: p['url'] = f'https://minassa-media.vercel.app/{day}/{p["file"]}'
json.dump(plan, open(os.path.join(D, 'plan.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps([p['url'] for p in plan['posts']]))
