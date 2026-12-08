import json,sys
sys.path.insert(0,'/tmp/seed'); from grid import grid
U='/mnt/project-files/uploads/hearth/'
J=lambda f,t:{'title':t,'rows':[[{'v':v,'link':None} for v in r] for r in json.load(open(f))]}
pla=grid(U+'7a85f3d0-7d83-427d-be7e-e0d97f86d1fd','Planilla de Entrenamiento')
pla['rows']=[[None]+r for r in pla['rows']]
R=pla['rows']; v=lambda i:(R[i][1] or {}).get('v','')
assert v(155)=='RESUMEN' and 'MENÚ' in v(138) and v(142)=='Bloque', (v(155),v(138),v(142))
pla['rows']=R[:138]+R[143:156]
json.dump([J('biblioteca.json','Biblioteca de ejercicios'),J('plantillas.json','Plantillas por objetivo'),pla],open('grids.json','w'),ensure_ascii=False)
import pymupdf, glob
yp=glob.glob('/mnt/user-data/uploads/*YOGA.pdf')[0]
d=pymupdf.open(yp); items=[]
for p in d:
    for l in sorted([l for l in p.get_links() if 'uri' in l and l['from'].x0<140], key=lambda l:(l['from'].y0)):
        t=' '.join(p.get_textbox(l['from']).split())
        if 'tummee' in l['uri']: continue
        if items and items[-1][1]==l['uri']: items[-1][0]+=' '+t
        else: items.append([t,l['uri']])
seen=set(); rows=[[] for _ in range(8)]
for t,u in items:
    t=t.strip()
    if not t or t.upper() in seen: continue
    seen.add(t.upper()); rows.append([None,None,{'v':t.capitalize(),'link':u}])
yo={'title':'YOGA','rows':rows}
G=json.load(open('grids.json')); G.append(yo); json.dump(G,open('grids.json','w'),ensure_ascii=False)
print(len(rows)-8,'posturas:',[r[2]['v'] for r in rows[8:]])
