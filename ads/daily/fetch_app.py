#!/usr/bin/env python3
"""Download the live Minassa web app (Vercel project 'alhawal', production) into ads/daily/realapp/
so capture.js can screenshot the REAL app. Not committed (public repo). Auth via session proxy."""
import base64, json, os, urllib.request
API = 'https://api.vercel.com'; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'realapp')
get = lambda p: json.loads(urllib.request.urlopen(urllib.request.Request(API + p, headers={'Authorization': 'Bearer x'}), timeout=120).read())
proj = get('/v9/projects/alhawal'); dep = proj['targets']['production']['id']
def walk(nodes, pre=''):
    for n in nodes:
        q = pre + '/' + n['name']
        if n['type'] == 'directory': yield from walk(n.get('children', []), q)
        else: yield q, n['uid']
for path, uid in walk(get(f'/v6/deployments/{dep}/files')):
    if not path.startswith('/src/'): continue
    rel = path[5:]
    if rel.split('/')[0] in ('w',) or rel.startswith('.'): continue
    os.makedirs(os.path.join(OUT, os.path.dirname(rel)), exist_ok=True)
    open(os.path.join(OUT, rel), 'wb').write(base64.b64decode(get(f'/v7/deployments/{dep}/files/{uid}')['data']))
print('fetched', dep)
