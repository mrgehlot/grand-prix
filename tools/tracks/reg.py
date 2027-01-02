import json,math,numpy as np,csv
from scipy.spatial import cKDTree
from scipy.optimize import least_squares
ids={'monaco':'mc-1929','monza':'it-1922','silverstone':'gb-1948','suzuka':'jp-1962','interlagos':'br-1940'}
tum={'monza':'Monza','silverstone':'Silverstone','suzuka':'Suzuka','interlagos':'SaoPaulo'}
G={f['properties']['id']:np.array(f['geometry']['coordinates'])[:,:2] for f in json.load(open('circuits.geojson'))['features']}
def dens(p,st=2):
    p=np.vstack([p,p[:1]]) if np.hypot(*(p[0]-p[-1]))>1e-9 else p
    o=[]
    for a,b in zip(p[:-1],p[1:]):
        k=max(1,int(np.hypot(*(b-a))/st)); o+= [a+(b-a)*t/k for t in range(k)]
    return np.array(o)
out={}
for n,i in ids.items():
    g=G[i]; lon0,lat0=(g.max(0)+g.min(0))/2; mla=111132.95-559.85*math.cos(2*math.radians(lat0)); mlo=111412.9*math.cos(math.radians(lat0))-93.5*math.cos(3*math.radians(lat0))
    q=np.c_[(g[:,0]-lon0)*mlo,-(g[:,1]-lat0)*mla]; d=dens(q)
    L=lambda p:np.hypot(*(np.roll(p,-1,0)-p).T).sum()
    o=dict(lat=lat0,lon=lon0,mLat=mla,mLon=mlo,geo=q.round(2).tolist())
    if n in tum:
        t=np.array([[float(v) for v in r] for r in csv.reader(open(tum[n]+'.csv')) if r[0][0]!='#']); p=np.c_[t[:,0],-t[:,1]]
        T=cKDTree(d); c0=d.mean(0)-p.mean(0); best=None
        def app(v): c,s=math.cos(v[2]),math.sin(v[2]); m=p.mean(0); return ((p-m)@np.array([[c,s],[-s,c]]))*v[3]+m+v[:2]
        r=least_squares(lambda v:T.query(app(v))[0],[*c0,0,1],loss='soft_l1',f_scale=3); v=r.x; e=T.query(app(v))[0]
        print(n,'len geo',L(q),'tum',L(p),'rot',math.degrees(v[2]),'scale',v[3],'err mean',e.mean(),'p95',np.percentile(e,95),'max',e.max(),'widths',(t[:,2]+t[:,3]).min(),np.median(t[:,2]+t[:,3]),(t[:,2]+t[:,3]).max())
        v2=v.copy(); v2[3]=1; o['line']=np.c_[app(v2),t[:,2],t[:,3]].round(3).tolist()
    else: print(n,L(q))
    out[n]=o
json.dump(out,open('reg.json','w'))
