# Réunit les registres d'audit (une ligne JSON par point) dans audit/registre.jsonl et audit/REGISTRE.md, et compte. Refuse les identifiants en double, signale les titres trop proches.
# Usage : python3 tools/registre.py dossier_des_jsonl
import collections, difflib, glob, json, os, re, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','audit'); CAT = [('bug','1. Bugs avérés'),('perf','2. Performance'),('uiux','3. Interface et expérience'),('architecture','4. Architecture'),('securite','5. Sécurité'),('optimisation','6. Optimisations'),('recommandation','7. Recommandations non faites'),('controle','8. Contrôles réalisés, rien à corriger')]
L, vus, mauvais = [], {}, []
for f in sorted(glob.glob(sys.argv[1]+'/*.jsonl')):
    for n, l in enumerate(open(f,encoding='utf8'),1):
        if not l.strip(): continue
        try: x = json.loads(l)
        except Exception as e: mauvais.append(f'{f}:{n} illisible ({e})'); continue
        if x.get('id') in vus: mauvais.append(f"{x['id']} en double ({f}:{n})"); continue
        if x.get('cat') not in dict(CAT): mauvais.append(f"{x.get('id')} catégorie {x.get('cat')}"); continue
        if x.get('cat')=='recommandation' or x.get('statut')=='recommandation': x['cat'] = 'recommandation'
        vus[x['id']] = x; L.append(x)
norm = lambda s: re.sub(r'\W+',' ',s.lower()).strip(); T = sorted((norm(x['titre']),x['id'],x['cat']) for x in L); proches = [(a[1],b[1]) for i,a in enumerate(T) for b in T[i+1:i+25] if a[2]==b[2] and difflib.SequenceMatcher(None,a[0],b[0]).quick_ratio() > .93 and difflib.SequenceMatcher(None,a[0],b[0]).ratio() > .93]
os.makedirs(OUT,exist_ok=True); open(OUT+'/registre.jsonl','w',encoding='utf8').write(''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in L)); G = ['critique','haute','moyenne','basse']; c = lambda s: re.sub(r'\s+',' ',str(s or '')).replace('|','/')
with open(OUT+'/REGISTRE.md','w',encoding='utf8') as o:
    o.write('# Registre de l’audit\n\nChaque ligne vient d’un essai ou d’une lecture du code. Le détail complet (étapes, attendu, cause, fichiers, essai) est dans `registre.jsonl`.\n\n| Catégorie | Points | Corrigés | À faire |\n|---|---|---|---|\n')
    for k, n in CAT: X = [x for x in L if x['cat']==k]; o.write(f"| {n} | {len(X)} | {sum(x.get('statut')=='corrigé' for x in X)} | {sum(x.get('statut')=='à faire' for x in X)} |\n")
    o.write(f'| **Total** | **{len(L)}** | | |\n')
    for k, n in CAT:
        X = sorted((x for x in L if x['cat']==k),key=lambda x:(G.index(x['gravite']) if x.get('gravite') in G else 9,x['id'])); o.write(f'\n## {n}\n\n| N° | Où | Problème | Gravité | Correction | Vérifié | État |\n|---|---|---|---|---|---|---|\n')
        for x in X: o.write(f"| {x['id']} | {c(x.get('lieu'))} | {c(x['titre'])}{' : '+c(x.get('observe')) if x.get('observe') else ''} | {c(x.get('gravite'))} | {c(x.get('correction'))} | {c(x.get('test'))} | {c(x.get('statut'))} |\n")
print(len(L),'points |',dict(collections.Counter(x['cat'] for x in L)),'|',dict(collections.Counter(x.get('statut') for x in L))); print('à revoir :',mauvais[:20]); print('titres très proches :',proches[:20])
