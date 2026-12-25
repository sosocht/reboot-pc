# Une personne = un fichier assets/packs/p_<nom>.js (corps + textures WebP). Usage : pack-people.py <dossier json/bin> <dossier webp>
import base64, json, os, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'packs'); b64 = lambda p: base64.b64encode(open(p,'rb').read()).decode()
for k in ['m06','m07','m17','f12','f14']:
    img = {f'mod/pp_{k}_{t}': b64(f'{sys.argv[2]}/{k}_{t}.webp') for t in ['hc','hn','hr','bc','bn','op'] if os.path.exists(f'{sys.argv[2]}/{k}_{t}.webp')}
    out = f'{root}/p_{k}.js'; open(out,'w').write('// Microsoft Rocketbox (MIT), voir CREDITS.txt. Généré : ne pas modifier.\nexport const META = '+open(f'{sys.argv[1]}/{k}.json').read()+';\nexport const DATA = "'+b64(f'{sys.argv[1]}/{k}.bin')+'";\nexport const IMG = '+json.dumps(img,separators=(',',':'))+';\n'); print(k, os.path.getsize(out)//1024, 'Ko', list(img))
