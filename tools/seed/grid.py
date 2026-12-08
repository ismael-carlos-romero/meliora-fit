import sys, json
sys.path.insert(0,'/tmp/pfdgen'); import pymupdf, cells
def grid(path, title):
    doc=pymupdf.open(path); rows_all=[]
    for page in doc:
        cs,imgs,links=cells.cells_spans(page)
        cs=[c for c in cs if None not in c['box']]
        if not cs: continue
        xs=sorted(set(round(c['box'][0],0) for c in cs)); ys=sorted(set(round(c['box'][2],0) for c in cs))
        # merge near values
        def norm(vals):
            out=[]
            for v in vals:
                if not out or v-out[-1]>1.5: out.append(v)
            return out
        xs=norm(xs); ys=norm(ys)
        idx=lambda arr,v: min(range(len(arr)),key=lambda i:abs(arr[i]-v))
        lm={}
        for l in links: lm.setdefault(l['box'],l['uri'])
        page_rows=[[None]*len(xs) for _ in ys]
        for c in cs:
            r=idx(ys,c['box'][2]); k=idx(xs,c['box'][0])
            prev=page_rows[r][k]
            v=c['text'] if not prev else prev['v']+' '+c['text']
            page_rows[r][k]={'v':v,'link':lm.get(c['box']) or (prev and prev['link']) or None}
        rows_all += page_rows
    return {'title':title,'rows':rows_all}
if __name__=='__main__':
    g=grid(sys.argv[1],sys.argv[2])
    for r in g['rows'][:int(sys.argv[3]) if len(sys.argv)>3 else 8]: print([ (c['v'][:30] if c else None) for c in r])
    print(len(g['rows']),'filas')
