# Sort la lumière d'ambiance (512 × 256, demi-flottants) de assets/packs/models.js et la range en deux images sans perte : couleurs, et exposant commun. 705 Ko -> 235 Ko à télécharger. Une seule fois ; à refaire si models.js est régénéré avec META.env
import base64, io, json, os, re, numpy as np
from PIL import Image
F = os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets/packs/models.js'); s = open(F).read(); D = re.search(r"(DATA\s*=\s*['\"`])([A-Za-z0-9+/=]+)(['\"`])",s); b = base64.b64decode(D.group(2)); E = re.search(r',?"?env"?:(\{[^{}]*\})',s)
if not E: raise SystemExit('déjà fait')
e = json.loads(re.sub(r'([{,])(\w+):',r'\1"\2":',E.group(1)).replace('!0','true')); o, n = e['d']; assert e.get('flip') and o+n*2 >= len(b)-4, 'la lumière doit être à la fin'
a = np.frombuffer(b[o:o+n*2],dtype=np.float16).reshape(e['h'],e['w'],3).astype(np.float32); m = a.max(2); x = np.ceil(np.log2(np.maximum(m,1e-9))).clip(-20,20); rgb = (a*np.exp2(-x)[...,None]*255.99).clip(0,255).astype(np.uint8); ex = (x+128).astype(np.uint8)
back = (rgb+.5)/255.99*np.exp2(x)[...,None]; ecart = (np.abs(back-a)/np.maximum(m[...,None],1e-4)).max(); assert ecart < .005, ecart
def webp(i): f = io.BytesIO(); Image.fromarray(i).convert('RGB').save(f,'WEBP',lossless=True,method=6,exact=True); return base64.b64encode(f.getvalue()).decode()
s = s.replace(E.group(0),'').replace(D.group(0),D.group(1)+base64.b64encode(b[:o]).decode()+D.group(3)); s = s.rstrip()+'\nexport const ENV = '+json.dumps([e['w'],e['h'],webp(rgb),webp(ex)])+';\n'; open(F,'w').write(s); print('écart max',ecart,'| models.js',len(s)//1024,'Ko')
