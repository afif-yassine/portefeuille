"""Download Google Photorealistic 3D Tiles around a point (one session), rebase each GLB to local ENU metres.
usage: python fetch_tiles.py lat lon radius_m k outdir
refine rule: open a tile while geometricError > k * distance(target, tile box)."""
import sys, json, struct, math, os, urllib.request, urllib.parse, numpy as np
lat, lon, RADIUS, K, OUT = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
FOCUS = [tuple(map(float, f.split(','))) for f in sys.argv[6:]]  # extra lat,lon focus points (same K)
KEY = open(r'C:/repo/portfolio-3d/raw/google_key.txt', encoding='utf-8-sig').read().strip()
os.makedirs(OUT, exist_ok=True)
a, e2 = 6378137.0, 6.69437999014e-3
def ecef(la, lo, h=0.0):
    la, lo = math.radians(la), math.radians(lo); n = a / math.sqrt(1 - e2 * math.sin(la) ** 2)
    return np.array([(n + h) * math.cos(la) * math.cos(lo), (n + h) * math.cos(la) * math.sin(lo), (n * (1 - e2) + h) * math.sin(la)])
C = ecef(lat, lon, 0.0)
FOC = [C] + [ecef(f[0], f[1], f[2] if len(f) > 2 else 0.0) for f in FOCUS]
sl, cl, so, co = math.sin(math.radians(lat)), math.cos(math.radians(lat)), math.sin(math.radians(lon)), math.cos(math.radians(lon))
R = np.array([[-so, co, 0], [-sl * co, -sl * so, cl], [cl * co, cl * so, sl]])  # rows: east, north, up
L = np.eye(4); L[:3, :3] = R; L[:3, 3] = -R @ C           # ECEF -> ENU
Y2Z = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)  # glTF y-up -> z-up
BASE = 'https://tile.googleapis.com'; session = None; stats = {'json': 0, 'glb': 0, 'bytes': 0}
copyrights = set()
def get(uri):
    global session
    u = urllib.parse.urljoin(BASE, uri); q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(u).query))
    if 'session' in q and session is None: session = q['session']
    if session and 'session' not in q: u += ('&' if '?' in u else '?') + 'session=' + session
    req = urllib.request.Request(u, headers={'X-Goog-Api-Key': KEY})
    with urllib.request.urlopen(req, timeout=60) as r: return r.read()
def box_dist(box, P=None):
    P = C if P is None else P
    c = np.array(box[:3], float); ax = np.array(box[3:], float).reshape(3, 3)
    d = P - c; p = c.copy()
    for v in ax:
        l = np.linalg.norm(v); u = v / l; t = np.clip(d @ u, -l, l); p += u * t
    return np.linalg.norm(P - p)
def rebase(glb, path):
    mlen, = struct.unpack('<I', glb[12:16]); js = json.loads(glb[20:20 + mlen]); rest = glb[20 + mlen:]
    cr = js.get('asset', {}).get('copyright'); 
    if cr: copyrights.update(s.strip() for s in cr.split(';'))
    for si in js['scenes'][js.get('scene', 0)]['nodes']:
        n = js['nodes'][si]
        if 'matrix' in n: N = np.array(n['matrix'], float).reshape(4, 4).T
        else:
            N = np.eye(4)
            if 'translation' in n: N[:3, 3] = n['translation']
            if 'rotation' in n or 'scale' in n: raise SystemExit('unexpected TRS')
        M = np.linalg.inv(Y2Z) @ L @ Y2Z @ N
        n.pop('translation', None); n['matrix'] = M.T.flatten().tolist()
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * ((4 - len(j) % 4) % 4)
    body = struct.pack('<I', len(j)) + b'JSON' + j + rest
    open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + len(body)) + body)
def walk(node, depth=0):
    bv = node.get('boundingVolume', {}).get('box')
    dist = box_dist(bv) if bv else 0.0
    if dist > RADIUS: return
    ge = node.get('geometricError', 0)
    fd = min(box_dist(bv, P) for P in FOC) if bv else 0.0
    kids = node.get('children', [])
    refine = ge > K * max(fd, 1.0) and (kids or 'content' in node)
    content = node.get('content', {}).get('uri')
    if content and content.split('?')[0].endswith('.json'):
        stats['json'] += 1; sub = json.loads(get(content)); walk(sub['root'], depth + 1); return
    if refine and kids:
        for c in kids: walk(c, depth + 1)
        return
    if content and content.split('?')[0].endswith('.glb'):
        name = f"t{stats['glb']:05d}.glb"; data = get(content); stats['glb'] += 1; stats['bytes'] += len(data)
        rebase(data, os.path.join(OUT, name))
        if stats['glb'] % 50 == 0: print('glb', stats['glb'], round(stats['bytes'] / 1e6), 'MB', flush=True)
        return
    for c in kids: walk(c, depth + 1)
root = json.loads(get('/v1/3dtiles/root.json'))
walk(root['root'])
json.dump({'lat': lat, 'lon': lon, 'radius': RADIUS, 'k': K, 'copyright': sorted(copyrights), **stats}, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print('DONE', stats, sorted(copyrights)[:8])
