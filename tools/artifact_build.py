"""Copy dist/ to an artifact folder: the artifact host can't serve .glb/.gltf, so convert them to embedded glTF JSON (.json) and patch the JS."""
import sys, os, shutil, json, struct, base64, glob, re
src, dst = 'C:/repo/portfolio-3d/dist', sys.argv[1]
shutil.rmtree(dst, ignore_errors=True); shutil.copytree(src, dst)
ren = {}
for p in glob.glob(dst + '/**/*.glb', recursive=True):
    b = open(p, 'rb').read(); n, = struct.unpack('<I', b[12:16]); j = json.loads(b[20:20 + n]); o = 20 + n
    bl, = struct.unpack('<I', b[o:o + 4]); j['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(b[o + 8:o + 8 + bl]).decode()
    binb = b[o + 8:o + 8 + bl]
    for im in j.get('images', []):
        if 'bufferView' in im:
            bv = j['bufferViews'][im.pop('bufferView')]; data = binb[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
            im['uri'] = f"data:{im.pop('mimeType', 'image/jpeg')};base64," + base64.b64encode(data).decode()
    q = p[:-4] + '.gltf.json'; open(q, 'w').write(json.dumps(j, separators=(',', ':'))); os.remove(p); ren[os.path.basename(p)] = os.path.basename(q)
for p in glob.glob(dst + '/**/*.gltf', recursive=True):
    os.rename(p, p + '.json'); ren[os.path.basename(p)] = os.path.basename(p) + '.json'
for p in glob.glob(dst + '/assets/*.js'):
    s = open(p, encoding='utf-8').read()
    s = s.replace('.glb"', '.gltf.json"').replace(".glb'", ".gltf.json'").replace('.glb`', '.gltf.json`')
    s = re.sub(r'(models/\$\{[a-zA-Z_$]+\})\.gltf`', r'\1.gltf.json`', s)
    s = s.replace('.gltf`', '.gltf.json`')
    open(p, 'w', encoding='utf-8').write(s)
print('renamed', len(ren)); print([f for f in glob.glob(dst + '/**/*', recursive=True) if os.path.isfile(f) and f.rsplit('.', 1)[-1] in ('glb', 'gltf', 'hdr')])
