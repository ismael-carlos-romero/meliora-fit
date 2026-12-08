import sys, re, json, io, unicodedata
sys.path.insert(0,'/tmp/pfdgen'); import pymupdf, cells
from PIL import Image
PDFS=[(1,'/mnt/user-data/uploads/5afa9c6d-1-RUTINAS_FITNESS_ISMA_2022-2023_-_P.F.D.1-D.R.-D.C.pdf','P.F.D.1-D.R.-D.C.','Dominante de rodilla y cadera'),
      (2,'/tmp/pfdall/p2.pdf','P.F.D.2-Empuje-Traccion','Empuje y tracción'),
      (3,'/tmp/pfdall/p3.pdf','P.F.D.3-Atletismo','Atletismo'),
      (4,'/tmp/pfdall/p4.pdf','P.F.D.4-D.C.-D.R.','Dominante de cadera y rodilla'),
      (5,'/tmp/pfdall/p5.pdf','P.F.D.5-Traccion-Empuje','Tracción y empuje')]
OUT='/home/user/meliora/site/img/pfd/'
import os; os.makedirs(OUT,exist_ok=True)
def strip_acc(s): return ''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn')
def slug(s): return re.sub(r'[^a-z0-9]+','-',strip_acc(s.lower())).strip('-')
HEAD=re.compile(r'^\d+\s*[-.]\s*\S')
def is_header(t): return bool(HEAD.match(t)) and ('´' in t or 'BASE' in t.upper()) and not re.search(r'SERIES',t,re.I)
def is_sub(t): return bool(re.match(r'^Amrap\s*\d+\s*´\s*/\s*Descanso',t,re.I))
ALIAS=json.load(open('/tmp/pfdgen/alias.json')) if os.path.exists('/tmp/pfdgen/alias.json') else {}
SMALL={'de','del','la','las','el','los','con','en','y','a','al','to','and','for','of','up'}
def nice_case(s):
    if any(w.isupper() and len(w)>2 and w.isalpha() for w in s.split()):
        ws=s.lower().split(); s=' '.join(w if i and w in SMALL else w[:1].upper()+w[1:] for i,w in enumerate(ws))
        s=s[:1].upper()+s[1:]
    return s
def parse_item(t, kind):
    t=' '.join(t.split()); note=[]; sets=None; reps=None; time=None; rest=None
    t=re.sub(r'(\w)- (\w)',r'\1\2',t) if re.search(r'[A-Z]{3,}- [A-Z]',t) else t
    t=re.sub(r'PROGRESSIO NS','PROGRESSIONS',t); t=re.sub(r'COMPRESSIO N','COMPRESSION',t); t=re.sub(r'PIK E','PIKE',t); t=re.sub(r'flexibi lity','flexibility',t)
    m=re.search(r'(\d+)?\s*SERIES:\s*(.*)$',t,re.I)
    if m:
        ser=m.group(2).replace(' ',''); n=m.group(1); t=t[:m.start()].strip()
        mt=re.match(r'(\d+)"[xX](\d+)"(\(.*\))?',ser)
        if mt: time=int(mt.group(1)); rest=int(mt.group(2)); sets=int(n) if n else None; note.append(f'Series: {mt.group(1)}" × {mt.group(2)}"'+(f' {mt.group(3)}' if mt.group(3) else ''))
        else:
            parts=[p for p in re.split(r'-',ser) if p.isdigit()]
            if parts: sets=len(parts); reps=int(parts[0]); note.append('Series '+'-'.join(parts))
            if n and not parts: sets=int(n)
    m=re.match(r'^(\d+)\s*[xX]\s*(\d+)\s+(.*)$',t)
    if m: sets=int(m.group(1)); reps=int(m.group(2)); t=m.group(3); note.append(f'{sets}×{reps}')
    m=re.match(r'^(\d+)-(\d+)\s+(.*)$',t)
    if m: reps=round((int(m.group(1))+int(m.group(2)))/2); note.append(f'{m.group(1)} a {m.group(2)} reps'); t=m.group(3)
    m=re.match(r'^(\d+)\s*[-.]\s*(?=[A-Za-zÁÉÍÓÚÑ])(.*)$',t)
    if m and not re.match(r'^\d+\s+',t): t=m.group(2)
    m=re.match(r'^(\d+)\s+(.*)$',t)
    if m and reps is None: reps=int(m.group(1)); t=m.group(2)
    m=re.search(r'\s+(\d+)\s*(EACH SIDE\d?|REPS)\s*$',t,re.I)
    if m:
        if 'SIDE' in m.group(2).upper(): note.append(f'{m.group(1)} por lado')
        t=t[:m.start()]
    t=re.sub(r'^(The|yoga)\s+','',t,flags=re.I); t=re.sub(r'^P\.\s*','Postura ',t)
    for a,b in [('Enrollamient o','Enrollamiento'),('No- Hands','No-hands'),('Muscle- Up','Muscle-up'),('Toes- to','Toes-to'),('flexi bility','flexibility'),('strech','stretch')]: t=t.replace(a,b)
    t=re.sub(r'(Pie)\s+[12]$',r'\1',t,flags=re.I)
    t=t.strip(' -|'); t=nice_case(t)
    t=re.sub(r'\s*\|\s*',' · ',t)
    return t, sets, reps, time, rest, note
def block_kind(h):
    u=strip_acc(h.lower())
    if 'cardio' in u: return 'cardio'
    if 'amrap' in u: return 'amrap'
    if re.search(r'calor|estiramiento|stretching|yoga|base',u): return 'mob'
    return 'series'
def cardio_clock(h):
    hh=h.replace('´',"'").replace('"','"')
    seq=[]
    for n,w,wu,r,ru in re.findall(r"(\d+)\s*X\s*(\d+)\s*(['\"])\s*X\s*(\d+)\s*(['\"])",hh,re.I):
        W=int(w)*(60 if wu=="'" else 1); R=int(r)*(60 if ru=="'" else 1)
        for _ in range(int(n)): seq += [{'l':'A fondo','s':W,'k':'work'},{'l':'Suave','s':R,'k':'rest'}]
    if not seq:
        m=re.search(r"(\d+)'\s*(\d+)\"\s*x\s*(\d+)\"",hh,re.I)
        if m:
            W=int(m.group(2)); R=int(m.group(3)); n=int(m.group(1))*60//(W+R)
            return {'name':re.sub(r'^\d+\s*-\s*','',h).split('(')[0].strip(),'work':W,'rest':R,'rounds':n}
        return None
    return {'name':re.sub(r'^\d+\s*-\s*','',h).split('(')[0].strip(),'seq':seq,'rounds':1}
EX={}; IMGDONE={}
def add_ex(name, src, img=None, video=''):
    k='pfd-'+slug(name)
    a=ALIAS.get(k)
    if a: name=a['name']; k='pfd-'+slug(name)
    e=EX.get(k)
    if not e:
        e={'name':name,'muscles':[],'secondary':[],'equipment':[],'tags':[],'zone':'','pattern':'','video':'','sources':[],'origin':'pfd'}
        if a: e.update({x:a[x] for x in a if x!='name'})
        EX[k]=e
    if src not in e['sources']: e['sources'].append(src)
    if video and not e['video']: e['video']=video
    if img and not e.get('img'):
        doc,xref=img
        key=(id(doc),xref)
        if key not in IMGDONE:
            d=doc.extract_image(xref); im=Image.open(io.BytesIO(d['image'])).convert('RGB'); im.thumbnail((480,480))
            fn=k[4:]+'.jpg'; im.save(OUT+fn,'JPEG',quality=76,optimize=True); IMGDONE[key]='img/pfd/'+fn
        e['img']=IMGDONE[key]
    return k
TEMPLATES=[]
def build(num, path, tab, sub):
    doc=pymupdf.open(path)
    routines=[]  # {range:(L,R), title, blocks:[]}
    for pi,page in enumerate(doc):
        cs,imgs,links=cells.cells(page)
        cs=[c for c in cs if None not in c['box'] and not re.fullmatch(r'(S[1-5]\s*)+',c['text'])]
        for c in list(cs):
            if HEAD.match(c['text']) and not is_header(c['text']) and re.fullmatch(r'\d+\s*-\s*[A-Za-z]+',c['text']):
                nb=[d for d in cs if d is not c and abs(d['box'][2]-c['box'][2])<1 and abs(d['box'][0]-c['box'][1])<1 and '´' in d['text']]
                if nb:
                    d=nb[0]; d['text']=c['text']+' '+d['text']; d['box']=(c['box'][0],d['box'][1],d['box'][2],d['box'][3]); cs.remove(c)
        for c in cs:
            if c['text'].startswith('Plenitud Fisica') and pi==0:
                routines.append({'L':c['box'][0],'R':c['box'][1],'title':c['text'],'blocks':[]})
        if not routines: raise SystemExit('no routines '+path)
        def rout(box):
            mid=(box[0]+box[1])/2
            best=min(routines,key=lambda r: 0 if r['L']-1<=mid<=r['R']+1 else min(abs(mid-r['L']),abs(mid-r['R'])))
            return best
        ev=[]
        for c in cs: ev.append((c['box'][2],0,c))
        for im in imgs:
            if None not in im['box']: ev.append((im['box'][2],1,im))
        ev.sort(key=lambda e:(e[0],e[1],e[2]['box'][0]))
        linkmap={}
        for l in links: linkmap.setdefault(l['box'],l['uri'])
        for _,kind,o in ev:
            box=o['box']; r=rout(box)
            if kind==0:
                t=o['text']
                if t.startswith('Plenitud Fisica') or t.startswith('Maquinas'): continue
                if is_header(t):
                    r['blocks'].append({'head':t,'L':box[0],'R':box[1],'subs':[],'items':[],'img':None}); continue
                # find block of this routine with x containing cell (last such)
                blk=next((b for b in reversed(r['blocks']) if b['L']-1<=box[0] and box[1]<=b['R']+1),None)
                if not blk: print('huérfano',num,t); continue
                if is_sub(t): blk['subs'].append({'head':t,'L':box[0],'R':box[1]}); continue
                prev=next((i for i in reversed(blk['items']) if abs(i['L']-box[0])<1 and abs(i['R']-box[1])<1),None)
                if prev and not prev['img'] and box[2]-prev['B']<2:
                    prev['text']+=' '+t; prev['B']=box[3]; prev['video']=prev['video'] or linkmap.get(box,''); continue
                blk['items'].append({'text':t,'L':box[0],'R':box[1],'B':box[3],'video':linkmap.get(box,''),'img':None})
            else:
                blk=next((b for b in reversed(r['blocks']) if b['L']-1<=box[0] and box[1]<=b['R']+1),None)
                if not blk: continue
                it=next((i for i in reversed(blk['items']) if abs(i['L']-box[0])<1 and abs(i['R']-box[1])<1),None)
                if it and not it['img']: it['img']=(doc,o['xref'])
                elif not blk['items'] and not blk['img']: blk['img']=(doc,o['xref'])
    out=[]
    for ri,r in enumerate(routines):
        blocks=[]
        for b in r['blocks']:
            kind=block_kind(b['head']); hname=re.sub(r'^(\d+)\s*[-.]\s*',r'\1 · ',b['head']).split('(')[0].strip()
            hname=nice_case(re.sub(r'\s+',' ',hname))
            tl=re.search(r'(\d+)\s*´',b['head']); tl=int(tl.group(1)) if tl else None
            src={'tab':tab,'row':0}
            def mkitems(items):
                res=[]; seen={}
                for i in items:
                    nm,sets,reps,time,rest,note=parse_item(i['text'],kind)
                    if not nm: continue
                    k=add_ex(nm,src,i['img'],i['video'])
                    if k in seen: 
                        if 'Ambos lados' not in seen[k]['note']: seen[k]['note']=(seen[k]['note']+' · ' if seen[k]['note'] else '')+'Ambos lados'
                        continue
                    mob=kind=='mob'
                    it={'exId':k,'exName':EX[k]['name'],'sets':sets or (1 if mob or kind=='amrap' else 3),'mode':'time' if (time or (mob and not reps)) else 'reps',
                        'reps':None if (time or (mob and not reps)) else (reps or 10),'time':time or ((45 if 'BASE' in b['head'].upper() else 30) if mob and not reps else None),
                        'load':None,'rest':rest if rest is not None else (0 if mob or kind=='amrap' else 60),'note':' · '.join(note)}
                    seen[k]=it; res.append(it)
                return res
            if kind=='cardio':
                eq='Bicicleta' if re.search(r'bici',b['head'],re.I) else 'Cinta de correr' if re.search(r'cinta',b['head'],re.I) else ''
                nm='Cardio intensivo en '+('bicicleta' if eq=='Bicicleta' else 'cinta de correr' if eq else 'máquina')
                k=add_ex(nm,src,b['img'],'')
                clk=cardio_clock(b['head']); tot=0
                if clk: tot=sum(x['s'] for x in clk['seq']) if clk.get('seq') else clk['rounds']*(clk['work']+clk['rest'])
                det=b['head'].split('´',1)[1].strip() if '´' in b['head'] else ''
                blocks.append({'name':hname,'type':'series','timeLimitMin':None,'targetRounds':None,'restAfterSec':0,
                    'items':[{'exId':k,'exName':EX[k]['name'],'sets':1,'mode':'time','reps':None,'time':(tl or 10)*60,'load':None,'rest':0,'note':(det+' · ' if det else '')+'Usá «Reloj del bloque».'}],**({'clock':clk} if clk else {})})
            elif b['subs']:
                for si,s in enumerate(b['subs']):
                    its=[i for i in b['items'] if s['L']-1<=i['L'] and i['R']<=s['R']+1]
                    m=re.search(r'Amrap\s*(\d+)\s*´\s*/\s*Descanso\s*(\d+)',s['head'],re.I)
                    blocks.append({'name':f"{hname} · {chr(65+si)}",'type':'amrap','timeLimitMin':int(m.group(1)) if m else 5,'targetRounds':None,
                        'restAfterSec':(int(m.group(2))*60 if m else 120) if si<len(b['subs'])-1 else 0,'items':mkitems(its)})
            else:
                its=mkitems(b['items'])
                if not its: continue
                blocks.append({'name':hname,'type':'amrap' if kind=='amrap' else 'series','timeLimitMin':tl if kind=='amrap' else None,'targetRounds':None,'restAfterSec':0,'items':its})
        for bi,b in enumerate(blocks):
            b['id']=f'b{bi+1}'
            for ii,x in enumerate(b['items']): x['id']=f'i{bi+1}-{ii+1}'
        title=r['title']; dur=re.search(r'(\d+)\s*´\s*$',title)
        eq=sorted({q for b in blocks for x in b['items'] for q in EX[x['exId']].get('equipment',[])})
        if ri==0:
            t={'id':f'pfd{num}','name':f'Plenitud Física Día {num} · {sub}'+(f' ({dur.group(1)}´)' if dur else ''),'objective':'Entrenamiento híbrido tipo CrossFit: movilidad, gimnasia, core, fuerza, potencia, resistencia y cardio'}
        else:
            t={'id':f'pfd{num}-capoeira','name':'Capoeira y calistenia','objective':'Entrenamiento híbrido: fundamentos de capoeira, gimnasia y calistenia'}
        t.update({'fixedGoal':'acondicionamiento','format':'hibrido','level':'Intermedio','builtin':True,'equipment':eq,'source':{'tab':tab},'blocks':blocks})
        out.append(t)
    return out
for num,path,tab,sub in PDFS:
    TEMPLATES += build(num,path,tab,sub)
# dedupe capoeira variants
caps=[t for t in TEMPLATES if t['id'].endswith('capoeira')]; sig={}; keep=[]
for t in TEMPLATES:
    if t['id'].endswith('capoeira'):
        s=json.dumps([[x['exId'] for x in b['items']] for b in t['blocks']])
        if s in sig: sig[s]['source']['tab']+=', '+t['source']['tab']; continue
        sig[s]=t
    keep.append(t)
ci=0
for t in keep:
    if t['id'].endswith('capoeira'):
        t['name']=f"Plenitud Física · Capoeira y calistenia {chr(65+ci)}"; ci+=1
json.dump({'exercises':EX,'templates':keep},open('/tmp/pfdgen/out.json','w'),ensure_ascii=False,indent=1)
print(len(EX),'ejercicios',len(keep),'plantillas', sum(1 for e in EX.values() if e.get('img')),'con imagen',sum(1 for e in EX.values() if e.get('video')),'con video')
for t in keep:
    print('\n##',t['name'],'|',t['source']['tab'])
    for b in t['blocks']:
        print('  ',b['name'],b['type'],b.get('timeLimitMin'),('CLOCK' if b.get('clock') else ''),'|', '; '.join(f"{x['exName']}{' ['+x['note']+']' if x['note'] else ''} {x['sets']}x{x['reps'] or str(x['time'])+'s'}{'' if EX[x['exId']].get('img') else ' (sin img)'}" for x in b['items']))
# ---- metadata por reglas (inferida del nombre) ----
RULES=[
 (r'cardio|bicicleta|cinta','Cardio',['Cuádriceps','glúteos'],['Gemelos'],'Cardio interválico'),
 (r'ginga|molejo|cocorinha|esquiva|quebrada|rol[eê]|aú|carro|capoeira','Cuerpo completo',['Cuádriceps','glúteos'],['Hombros','Zona media'],'Capoeira'),
 (r'marcha|skipping|high knees|talón|rusos|impulsion|batidas|bounds|jump|salto|knee drive','Tren inferior',['Cuádriceps','gemelos','glúteos'],['Zona media'],'Técnica de carrera y pliometría'),
 (r'perro|guirnalda|corredor|niño|flexión hacia|silla|triángulo|dedo gordo|cobra|parivrtta|montaña|monstruo|rana|mariposa|arco|árbol|guerrero|anahatasana|pinza|bebé|rodillas al pecho|gato|ángulo lateral','Movilidad',['Isquiotibiales','glúteos','erectores espinales'],['Cadera','Columna'],'Postura de yoga / estiramiento'),
 (r'flexión de cadera|lagarto|bretzel|rotación cruzada|molino|puente supino|split walk|mobility','Cadera',['Flexores de cadera','glúteos','aductores'],['Columna'],'Movilidad articular dinámica'),
 (r'clean|snatch|jerk|despegues','Cuerpo completo',['Glúteos','isquiotibiales','cuádriceps','deltoides'],['Trapecio','Zona media'],'Levantamiento olímpico'),
 (r'peso muerto|hip thrust|puente de glúteos|swing|mule kick|extensión lumbar','Tren inferior',['Glúteos','isquiotibiales','lumbares'],['Zona lumbar'],'Bisagra / extensión de cadera'),
 (r'sentadilla|squat|pistol|estocada|cajón|stand up|búlgara','Tren inferior',['Cuádriceps','glúteos'],['Isquiotibiales','Zona media'],'Dominante de rodilla'),
 (r'dominada|pull-up|pull up|remo|ring row|muscle up|muscle-up|front lever|kip|pendulum|glide','Tracción',['Dorsales','bíceps'],['Antebrazos','Zona media'],'Tracción'),
 (r'fondos|press plano|flexiones|push|press|handstand|pike|lift offs|straddle|forward roll|back roll|shift','Empuje',['Deltoides','tríceps','pectorales'],['Zona media'],'Empuje'),
 (r'cien|hundred|tijeras|enrollamiento|mecedora|estiramiento de una pierna|plancha|plank|crab|leg pull|leg extension|leg-lifts|toes to bar|l-sit|compression|spider|burpee|slides|leg lift|what also','Zona media',['Recto abdominal','oblicuos','transverso'],['Flexores de cadera'],'Core'),
]
EQ=[(r'anillas|rings|ring ','Anillas'),(r'barra|bar |bar$|toes to bar|t2b|pull-up|dominada|muscle up|kip|pendulum|glide|front lever','Barra fija' ),(r'con barra|clean|snatch|jerk|sentadilla frontal|arranque|sentadilla$|despegues|press plano|peso muerto sumo|remo con barra','Barra olímpica'),
    (r'mancuerna|dumbbell','Mancuernas'),(r'kettlebell|swing','Kettlebell'),(r'cajón|box','Cajón'),(r'banda|goma|banded','Banda elástica'),(r'paralelas','Paralelas'),(r'wall|pared','Pared'),(r'bicicleta','Bicicleta'),(r'cinta','Cinta de correr'),
    (r'postura|yoga|cien|tijeras|enrollamiento|mecedora|estiramiento|pinza|bebé|gato|ángulo|guerrero|árbol|anahatasana|parivrtta','Colchoneta')]
import re as _re
for k,e in EX.items():
    n=e['name'].lower()
    if not e['muscles']:
        for rx,zone,mus,sec,pat in RULES:
            if _re.search(rx,n):
                e.update(zone=zone,muscles=mus,secondary=sec,pattern=pat,inferred=True); break
    if not e['equipment']:
        eq=[q for rx,q in EQ if _re.search(rx,n)]
        if 'Barra olímpica' in eq and 'Barra fija' in eq and not _re.search(r'pull|dominada|muscle|kip|toes',n): eq.remove('Barra fija')
        e['equipment']=eq or ['Peso corporal']
    e['tags']=[e['pattern']] if e['pattern'] else []
for t in keep:
    t['equipment']=sorted({q for b in t['blocks'] for x in b['items'] for q in EX[x['exId']]['equipment']})
    for b in t['blocks']:
        for x in b['items']: x['exName']=EX[x['exId']]['name']
js="/* Rutinas híbridas Plenitud Física (pestañas P.F.D.1 a P.F.D.5), con imágenes y enlaces de la planilla. Generado desde los PDF exportados. */\nwindow.MelioraHybrid = "+json.dumps({'exercises':EX,'templates':keep},ensure_ascii=False,separators=(',',':'))+";\n"
open('/home/user/meliora/site/hybrid.js','w').write(js)
print('sin músculos:',[e['name'] for e in EX.values() if not e['muscles']])
