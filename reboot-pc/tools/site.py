# Fabrique le site GitHub Pages (le jeu en appli, sans Claude). Usage : python3 tools/site.py /dossier/de/la/branche-gh-pages
# Seuls les fichiers du jeu sortent d'ici : ni tests, ni outils, ni textures sources. Three.js vient de node_modules (jamais d'un CDN : le jeu marche sans réseau).
import hashlib, json, os, re, shutil, sys
G = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); O = os.path.abspath(sys.argv[1]); T = G+'/node_modules/three'
if os.path.isdir(O) and not os.path.exists(O+'/.git') and os.listdir(O): sys.exit(O+' n’est ni vide ni un dépôt git : rien n’est effacé')
html = open(G+'/index.html',encoding='utf8').read(); cdn = re.search(r'https://cdn\.jsdelivr\.net/npm/three@([\d.]+)/',html)
if json.load(open(T+'/package.json'))['version'] != cdn[1]: sys.exit('mauvaise version de Three.js dans node_modules : '+cdn[1]+' attendue')
os.makedirs(O,exist_ok=True)
for n in os.listdir(O):
    if n != '.git': (shutil.rmtree if os.path.isdir(O+'/'+n) else os.remove)(O+'/'+n)
for d in ('css','js','assets/packs'): shutil.copytree(G+'/'+d,O+'/'+d,ignore=shutil.ignore_patterns('.*'))
shutil.copy(G+'/assets/CREDITS.txt',O+'/CREDITS.txt')
def three(f): # le fichier, et tout ce qu'il appelle
    f = os.path.normpath(f); q = O+'/lib/three/'+f
    if os.path.exists(q): return
    os.makedirs(os.path.dirname(q),exist_ok=True); shutil.copy(T+'/'+f,q)
    for x in re.findall(r"from\s*'(\.[^']+)'",open(q,encoding='utf8').read()): three(os.path.join(os.path.dirname(f),x))
three('build/three.module.js'); shutil.copy(T+'/LICENSE',O+'/lib/three/LICENSE')
for r,_,L in os.walk(G+'/js'):
    for n in L:
        for x in re.findall(r"three/addons/([\w/.]+\.js)",open(r+'/'+n,encoding='utf8').read()): three('examples/jsm/'+x)
for n in ('app.js','app.css','icone-512.png','icone-192.png','icone-180.png','icone-rond-512.png','accueil.jpg'): shutil.copy(G+'/app/'+n,O+'/'+n)
txt = 'Un garage rouillé, des pièces détachées : monte, répare et vends des PC en 3D.'
json.dump({ 'id':'./','name':'REBOOT PC','short_name':'REBOOT PC','description':txt,'lang':'fr','start_url':'./','scope':'./','display':'fullscreen','display_override':['fullscreen','standalone'],'orientation':'landscape','background_color':'#070a12','theme_color':'#070a12','categories':['games'],
  'icons':[{ 'src':f'icone-{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':'any' } for n in (192,512)]+[{ 'src':'icone-rond-512.png','sizes':'512x512','type':'image/png','purpose':'maskable' }] },open(O+'/manifest.webmanifest','w',encoding='utf8'),ensure_ascii=False,indent=1)
html = html.replace(cdn[0],'./lib/three/'); html = re.sub(r'<meta name="claude:search"[^>]*>\n?','',html)
head = f'<meta name="description" content="{txt}"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icone-192.png"><link rel="apple-touch-icon" href="icone-180.png"><meta name="theme-color" content="#070a12"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="REBOOT PC"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta property="og:title" content="REBOOT PC"><meta property="og:description" content="{txt}"><meta property="og:image" content="https://sosocht.github.io/reboot-pc/icone-512.png">\n'
assert html.count('</title>\n')==1 and html.count('<script type="module" src="js/main.js"></script>')==1 and html.count('css/mobile.css">')==1
html = html.replace('</title>\n','</title>\n'+head).replace('css/mobile.css">','css/mobile.css"><link rel="stylesheet" href="app.css">').replace('<script type="module" src="js/main.js"></script>','<script type="module" src="app.js"></script>')
# app.js lui-même introuvable (réseau coupé au mauvais moment) : un message et un bouton, au lieu d'un écran vide
PANNE = '''<script>window.panne=()=>{const d=document.body.appendChild(document.createElement("div"));d.setAttribute("role","alert");d.style.cssText="position:fixed;inset:0;z-index:99;display:grid;place-content:center;justify-items:center;gap:16px;background:#070a12;color:#fff;font:500 18px system-ui;text-align:center;padding:24px";d.innerHTML="<p style=margin:0>Le jeu n’a pas pu se charger.<br>Vérifie ta connexion.</p><button style='font:600 18px system-ui;padding:14px 28px;border:0;border-radius:999px;background:#fff;color:#0b0e16'>Réessayer</button>";d.lastChild.onclick=()=>location.reload();addEventListener("online",()=>location.reload(),{once:true})}</script>'''
# rien de lourd avant que le joueur ait choisi : app.js télécharge puis lance js/main.js
html = re.sub(r'<!-- modules -->.*?<!-- /modules -->\n?','',html,flags=re.S); html = html.replace('<div id="loading">','<div id="loading" hidden>'); assert 'modulepreload' not in html and 'id="loading" hidden' in html
mark = lambda f: [hashlib.sha256(open(f,'rb').read()).hexdigest()[:16],os.path.getsize(f)]
F = {}
for r,_,L in os.walk(O):
    if '/.git' in r: continue
    for n in L:
        f = os.path.relpath(r+'/'+n,O).replace(os.sep,'/')
        if f.endswith(('.js','.css','.png','.jpg','.webmanifest')): F[f] = mark(O+'/'+f)
F = dict(sorted(F.items())); ver = len(re.findall(r"^  '",open(G+'/js/data/version.js',encoding='utf8').read(),re.M))
html = html.replace('<script type="module" src="app.js">',f'<script>window.FICHIERS={json.dumps(F,separators=(",",":"))};window.RELEASE_APP="L{ver}"</script>'+PANNE+'<script type="module" src="app.js" onerror="panne()">'); open(O+'/index.html','w',encoding='utf8').write(html); F['index.html'] = mark(O+'/index.html')
sw = open(G+'/app/sw.js',encoding='utf8').read(); sw = re.sub(r'/\*LISTE\*/.*?/\*FIN\*/',lambda _: json.dumps(F,separators=(',',':')),sw); open(O+'/sw.js','w',encoding='utf8').write(sw)
open(O+'/.nojekyll','w').close()
open(O+'/README.md','w',encoding='utf8').write('# REBOOT PC\n\n'+txt+'\n\n**Jouer : https://sosocht.github.io/reboot-pc/**\n\nSur téléphone : ouvre le lien, touche « Installer le jeu », tourne le téléphone et joue. La partie reste dans l’appareil.\n\nCrédits : `CREDITS.txt`. Three.js : licence MIT, `lib/three/LICENSE`.\n')
print(len(F),'fichiers,',round(sum(os.path.getsize(O+'/'+f) for f in F)/1e6),'Mo')
