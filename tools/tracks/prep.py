import json,math,os,numpy as np,rasterio
from scipy.ndimage import map_coordinates,gaussian_filter1d,percentile_filter,minimum_filter
from shapely.geometry import shape,Polygon,MultiPolygon,box,LineString,MultiLineString
from shapely import affinity
R=json.load(open('reg.json')); F={'monaco':['N43_00_E007'],'monza':['N45_00_E009'],'silverstone':['N52_00_W002','N52b'],'suzuka':['N34_00_E136'],'interlagos':['S24_00_W047']}
OUT='/home/user/grand-prix/tools/tracks/raw/'; os.makedirs(OUT,exist_ok=True)
for n,o in R.items():
    T=[]
    for f in F[n]:
        with rasterio.open(f'dem_{f}.tif') as s: T.append((s.read(1),~s.transform,s.shape))
    def H(x,z,fl=None):
        lo,la=o['lon']+x/o['mLon'],o['lat']-z/o['mLat']; out=None
        for a,t,sh in T:
            a=fl(a) if fl else a; c,r=t*(lo,la); v=map_coordinates(a,[r-.5,c-.5],order=1,mode='nearest'); ok=(c>=-.5)&(c<sh[1]+.5); out=v if out is None else np.where(ok,v,out)
        return out
    p=np.array(o.get('line') or [q+[5.,5.] for q in o['geo']]); M=(p[:,0].min(),p[:,1].min(),p[:,0].max(),p[:,1].max())
    q=np.vstack([p,p[:1]]); s=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))]; u=np.arange(0,s[-1],10); X=np.interp(u,s,q[:,0]);Z=np.interp(u,s,q[:,1])
    a=[H(X+dx,Z+dz) for dx in(-24,-12,0,12,24) for dz in(-24,-12,0,12,24)]; lo=np.percentile(a,25,axis=0); lo=percentile_filter(lo,30,size=9,mode='wrap'); h=gaussian_filter1d(lo,3,mode='wrap')
    print(n,'rise',round(h.max()-h.min(),1))
    def grid(m,st,low):
        x0,z0=M[0]-m,M[1]-m; nx=int((M[2]+m-x0)/st)+2; nz=int((M[3]+m-z0)/st)+2; gx,gz=np.meshgrid(x0+np.arange(nx)*st,z0+np.arange(nz)*st)
        v=H(gx,gz,(lambda a:percentile_filter(a,30,size=3)) if low else None); return dict(x0=round(x0,1),z0=round(z0,1),nx=nx,nz=nz,st=st,h=[round(float(k),1) for k in v.ravel()])
    clip=box(M[0]-820,M[1]-820,M[2]+820,M[3]+820); L=LineString(q[:,:2])
    P={k:[] for k in['build','wood','scrub','water','sand','green','bare','tree','wall','bridge']}
    def xz(g): return affinity.affine_transform(g,[o['mLon'],0,0,-o['mLat'],-o['lon']*o['mLon'],o['lat']*o['mLat']])
    def parts(g): return [g] if g.geom_type in('Polygon','LineString') else list(getattr(g,'geoms',[]))
    rd=lambda c:[[round(a[0],1),round(a[1],1)] for a in c]
    for ty in['building','land','land_use','water','infrastructure']:
        for r in json.load(open(f'ov_{n}_{ty}.json')):
            try: g=xz(shape(r['geometry'])); g=g if g.is_valid else g.buffer(0)
            except Exception: continue
            c=r.get('class') or ''; sub=r.get('subtype') or ''
            if ty=='building':
                for a in parts(g):
                    if a.geom_type!='Polygon' or not a.intersects(clip): continue
                    a=a.simplify(.6); d=a.distance(L); A=a.area
                    if A<25 or len(a.exterior.coords)<4: continue
                    P['build'].append(dict(p=rd(a.exterior.coords[:-1]),c=c or sub,h=round(r['height'] or 0,1),f=r['num_floors'] or 0,d=round(d,1),n=r['name'] or ''))
            elif g.geom_type=='Point':
                if c=='tree' and g.within(clip): P['tree'].append([round(g.x,1),round(g.y,1)])
            else:
                k={'forest':'wood','wood':'wood','scrub':'scrub','shrubbery':'scrub','sand':'sand','beach':'sand','ocean':'water','lake':'water','water':'water','pond':'water','reservoir':'water','river':'water','grass':'green','garden':'green','park':'green','meadow':'green','farmland':'green','grassland':'green','orchard':'green','golf_course':'green','flowerbed':'green','bare_rock':'bare','cliff':'bare','wall':'wall','guard_rail':'wall','retaining_wall':'wall','tree_row':'row','swimming_pool':'pool','pier':'pier'}.get(c)
                if not k or (ty=='water' and g.geom_type.endswith('LineString')): continue
                g=g.intersection(clip) if 'Poly' in g.geom_type else g
                for a in parts(g):
                    if a.geom_type=='Polygon':
                        a=a.simplify(.8 if k in('sand','water') else 1.5)
                        if a.area>(15 if k in('pool','sand') else 60): P.setdefault(k,[]).append([rd(a.exterior.coords[:-1])]+[rd(i.coords[:-1]) for i in a.interiors if Polygon(i).area>200])
                    elif a.geom_type=='LineString' and a.intersects(clip) and k in('wall','row','bare','pier'): P.setdefault(k,[]).append([rd(a.simplify(.5).coords)])
    out=dict(id=n,lat=o['lat'],lon=o['lon'],line=p.round(2).tolist(),h=h.round(2).tolist(),grid=grid(800,30,1),far=grid(7000,200,0),polys=P)
    json.dump(out,open(OUT+n+'.json','w'),separators=(',',':')); print({k:len(v) for k,v in P.items()},os.path.getsize(OUT+n+'.json')//1024,'KB')
