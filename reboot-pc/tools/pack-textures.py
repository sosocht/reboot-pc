# Regroupe assets/mod et assets/tex (WebP) dans assets/packs/texN.js. À relancer après tout changement de texture.
import base64, glob, json, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); files = sorted(glob.glob(root+'/tex/*.webp')+glob.glob(root+'/mod/*.webp'), key=os.path.getsize, reverse=True)
N = 4; packs = [{} for _ in range(N)]; size = [0]*N
for f in files:
    i = size.index(min(size)); packs[i][os.path.relpath(f, root)[:-5]] = base64.b64encode(open(f,'rb').read()).decode(); size[i] += os.path.getsize(f)
for i, p in enumerate(packs): open(f'{root}/packs/tex{i}.js','w').write('export default '+json.dumps(p, separators=(',',':'))+';\n')
print(len(files), size)

# debut.js : ce que l'écran titre attend. Les mêmes images en 512 px (celles du corps de base restent entières) ; js/core/assets.js pose les vraies ensuite
import subprocess, tempfile
tmp = tempfile.mkdtemp(); light = {}
for f in files:
    name = os.path.relpath(f, root)[:-5]
    if name.startswith('mod/pp_'): continue
    if not name.startswith('mod/av_'):
        out = os.path.join(tmp, name.replace('/', '_')+'.webp'); subprocess.run(['cwebp','-quiet','-q','62','-alpha_q','70','-resize','512','0',f,'-o',out], check=True); f = out if os.path.getsize(out) < os.path.getsize(f) else f
    light[name] = base64.b64encode(open(f,'rb').read()).decode()
# corps.js : les images du corps de base, demandées derrière l'écran titre (personne n'y apparaît)
corps = {k:light.pop(k) for k in list(light) if k.startswith('mod/av_')}; open(f'{root}/packs/corps.js','w').write('export default '+json.dumps(corps, separators=(',',':'))+';\n')
open(f'{root}/packs/debut.js','w').write('export default '+json.dumps(light, separators=(',',':'))+';\n')
print('debut', len(light), os.path.getsize(f'{root}/packs/debut.js'))
