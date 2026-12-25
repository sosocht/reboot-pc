# Annonce tous les modules dès index.html : le navigateur les demande ensemble au lieu de les découvrir un par un. À relancer après avoir ajouté ou retiré un fichier de js/.
import os, re
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); html = open(root+'/index.html', encoding='utf8').read(); base = re.search(r'"three/addons/":"([^"]+)"', html)[1]; core = re.search(r'"three":"([^"]+)"', html)[1]
seen, addons = [], set()
def walk(f):
    f = os.path.normpath(f)
    if f in seen: return
    seen.append(f)
    for x in re.findall(r"(?:^|\n)\s*(?:import|export)[^'\"\n]*?from\s*'([^']+)'|(?:^|\n)import\s*'([^']+)'", open(root+'/'+f, encoding='utf8').read()):
        x = x[0] or x[1]
        if x.startswith('three/addons/'): addons.add(base+x[len('three/addons/'):])
        elif x.startswith('.'): walk(os.path.join(os.path.dirname(f), x))
walk('js/main.js'); L = ['assets/packs/models.js','assets/packs/debut.js',core,*sorted(seen),*sorted(addons)]
block = '<!-- modules -->'+''.join(f'<link rel="modulepreload" href="{x}">' for x in L)+'<!-- /modules -->'
html = re.sub(r'<!-- modules -->.*?<!-- /modules -->\n?', '', html, flags=re.S); html = re.sub(r'(<script type="importmap">.*?</script>)', lambda m: m[1]+'\n'+block, html, count=1, flags=re.S)
open(root+'/index.html', 'w', encoding='utf8').write(html); print(len(L), 'modules,', len(seen), 'du jeu')
