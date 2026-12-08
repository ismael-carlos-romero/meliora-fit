import pymupdf, bisect
def segs(page):
    V=[];H=[]
    for d in page.get_drawings():
        for it in d['items']:
            if it[0]!='l': continue
            a,b=it[1],it[2]
            if abs(a.x-b.x)<0.3 and abs(a.y-b.y)>1: V.append((round(a.x,1),min(a.y,b.y),max(a.y,b.y)))
            elif abs(a.y-b.y)<0.3 and abs(a.x-b.x)>1: H.append((round(a.y,1),min(a.x,b.x),max(a.x,b.x)))
    xs=sorted(set(v[0] for v in V))
    def near(x): 
        import bisect
        i=bisect.bisect_left(xs,x); return any(abs(xs[j]-x)<0.6 for j in (i-1,i) if 0<=j<len(xs))
    H=[h for h in H if near(h[1]) and near(h[2])]
    return V,H
def cell_of(V,H,x,y):
    L=max([v[0] for v in V if v[0]<=x+0.3 and v[1]-0.5<=y<=v[2]+0.5],default=None)
    R=min([v[0] for v in V if v[0]>=x-0.3 and v[1]-0.5<=y<=v[2]+0.5],default=None)
    T=max([h[0] for h in H if h[0]<=y+0.3 and h[1]-0.5<=x<=h[2]+0.5],default=None)
    B=min([h[0] for h in H if h[0]>=y-0.3 and h[1]-0.5<=x<=h[2]+0.5],default=None)
    return (L,R,T,B)
def cells(page):
    V,H=segs(page); out={}
    for w in page.get_text('words'):
        x=(w[0]+w[2])/2; y=(w[1]+w[3])/2
        c=cell_of(V,H,x,y)
        out.setdefault(c,[]).append(w)
    res=[]
    for c,ws in out.items():
        ws.sort(key=lambda w:(round(w[1]),w[0]))
        res.append({'box':c,'text':' '.join(w[4] for w in ws)})
    imgs=[]
    for info in page.get_image_info(xrefs=True):
        b=info['bbox']; c=cell_of(V,H,(b[0]+b[2])/2,(b[1]+b[3])/2)
        imgs.append({'box':c,'xref':info['xref'],'bbox':b})
    links=[]
    for l in page.get_links():
        if l.get('uri'):
            r=l['from']; links.append({'box':cell_of(V,H,(r.x0+r.x1)/2,(r.y0+r.y1)/2),'uri':l['uri']})
    return res,imgs,links
def cells_spans(page):
    V,H=segs(page); out={}
    for b in page.get_text('dict')['blocks']:
        for ln in b.get('lines',[]):
            for sp in ln['spans']:
                t=sp['text'].strip()
                if not t: continue
                x0,y0,x1,y1=sp['bbox']; c=cell_of(V,H,x0+1.2,(y0+y1)/2)
                out.setdefault(c,[]).append((round(y0),x0,t))
    res=[]
    for c,ws in out.items():
        ws.sort(); res.append({'box':c,'text':' '.join(w[2] for w in ws)})
    links=[]
    for l in page.get_links():
        if l.get('uri'):
            r=l['from']; links.append({'box':cell_of(V,H,r.x0+1.2,(r.y0+r.y1)/2),'uri':l['uri']})
    return res,[],links
