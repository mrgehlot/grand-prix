# Overture extract through plain HTTPS range reads
import pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa, requests, io, re, json, sys, os, time, pickle
from concurrent.futures import ThreadPoolExecutor
import shapely
B='https://overturemaps-us-west-2.s3.amazonaws.com/'; REL='release/2026-12-16.0/'
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_connections=32,pool_maxsize=32,max_retries=5))
class F(io.RawIOBase):
    def __init__(s,k,size): s.k=k;s.size=size;s.p=0
    def readable(s): return True
    def seekable(s): return True
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.size+o; return s.p
    def tell(s): return s.p
    def read(s,n=-1):
        if n<0: n=s.size-s.p
        if n==0: return b''
        r=S.get(B+s.k,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=120); r.raise_for_status(); s.p+=len(r.content); return r.content
def ls(pre):
    out=[];t=''
    while 1:
        x=S.get(B,params={'list-type':2,'prefix':pre,**({'continuation-token':t} if t else {})}).text
        out+=[(k,int(z)) for k,z in re.findall(r'<Key>([^<]+\.parquet)</Key>.*?<Size>(\d+)</Size>',x)]
        m=re.search(r'<NextContinuationToken>([^<]+)',x)
        if not m: return out
        t=m[1]
def meta(a):
    k,z=a; f='/tmp/w/meta/'+k.replace('/','_')+'.pkl'
    if os.path.exists(f): return pickle.load(open(f,'rb'))
    m=pq.ParquetFile(F(k,z)).metadata; g=[]
    for i in range(m.num_row_groups):
        r=m.row_group(i); st={}
        for c in range(r.num_columns):
            q=r.column(c); 
            if q.path_in_schema.startswith('bbox.'): st[q.path_in_schema[5:]]=(q.statistics.min,q.statistics.max)
        g.append(st)
    o=(k,z,g); pickle.dump(o,open(f,'wb')); return o
os.makedirs('/tmp/w/meta',exist_ok=True)
T={'segment':'theme=transportation/type=segment/','building':'theme=buildings/type=building/','land':'theme=base/type=land/','land_use':'theme=base/type=land_use/','infrastructure':'theme=base/type=infrastructure/','water':'theme=base/type=water/'}
BOX=json.load(open('/tmp/w/box.json'))
if __name__=='__main__':
  for ty,pre in T.items():
    t=time.time(); L=ls(REL+pre)
    with ThreadPoolExecutor(24) as ex: M=list(ex.map(meta,L))
    jobs=[(k,z,i,n) for k,z,g in M for i,s in enumerate(g) for n,b in BOX.items() if s['xmin'][0]<b[2] and s['xmax'][1]>b[0] and s['ymin'][0]<b[3] and s['ymax'][1]>b[1]]
    print(ty,len(L),'files',len(jobs),'groups',round(time.time()-t),'s',flush=True)
    def run(j):
        k,z,i,n=j; b=BOX[n]; f=pq.ParquetFile(F(k,z),buffer_size=0); want=[c for c in ['id','geometry','bbox','subtype','class','names','height','num_floors','level','surface','width','road_surface','road_flags','level_rules','source_tags','roof_shape','facade_color'] if c in f.schema_arrow.names]
        t=f.read_row_group(i,columns=want); q=t['bbox'].combine_chunks(); m=pc.and_(pc.and_(pc.less(q.field('xmin'),b[2]),pc.greater(q.field('xmax'),b[0])),pc.and_(pc.less(q.field('ymin'),b[3]),pc.greater(q.field('ymax'),b[1])))
        o=[]
        for r in t.filter(m).to_pylist(): r['geometry']=json.loads(shapely.to_geojson(shapely.from_wkb(r['geometry']))); r.pop('bbox'); nm=r.pop('names',None); r['name']=(nm or {}).get('primary'); r['type']=ty; o.append(r)
        return n,o
    with ThreadPoolExecutor(6) as ex: R=list(ex.map(run,jobs))
    for n in BOX:
        o=[r for m,x in R if m==n for r in x]; json.dump(o,open(f'/tmp/w/ov_{n}_{ty}.json','w'),default=str)
        print(' ',n,len(o),flush=True)
