import json,math,urllib.request,urllib.parse,zlib,struct
d=json.load(open('osm.json'))['elements']
LAT0,LON0=60.8025,26.757
KX=111320*math.cos(math.radians(LAT0)); KY=111400
P=lambda la,lo:(round((lo-LON0)*KX,1),round((la-LAT0)*KY,1))
ways={e['id']:e for e in d if e['type']=='way'}
karttenniementie,junction_to_bridge,jokisillantie_end=22740671,22740672,152308022
beyond_bridge=[(p['lat'],p['lon']) for p in ways[karttenniementie]['geometry']]
beyond_bridge=[p for p in beyond_bridge if math.dist(P(*p),P(*beyond_bridge[-1]))<430]
main=beyond_bridge+[(p['lat'],p['lon']) for i in (junction_to_bridge,jokisillantie_end) for p in ways[i]['geometry']][:-1]
main+=[(p['lat'],p['lon']) for i in (276220168,1308873778) for p in ways[i]['geometry']]
road=[P(*p) for p in main][::-1]
L=[0]
for a,b in zip(road,road[1:]): L.append(L[-1]+math.dist(a,b))
print('road length',round(L[-1]),'points',len(road))
def png(f):
    b=open(f,'rb').read(); i=8; idat=b''
    while i<len(b):
        n,=struct.unpack('>I',b[i:i+4]); t=b[i+4:i+8]; c=b[i+8:i+8+n]
        if t==b'IHDR': w,h,bd,ct=struct.unpack('>IIBB',c[:10])
        if t==b'IDAT': idat+=c
        i+=12+n
    raw=zlib.decompress(idat); ch={2:3,6:4}[ct]; st=w*ch; out=[]; prev=bytearray(st); j=0
    for y in range(h):
        ft=raw[j]; row=bytearray(raw[j+1:j+1+st]); j+=1+st
        for x in range(st):
            a=row[x-ch] if x>=ch else 0; u=prev[x]; ul=prev[x-ch] if x>=ch else 0
            if ft==1: row[x]=(row[x]+a)&255
            elif ft==2: row[x]=(row[x]+u)&255
            elif ft==3: row[x]=(row[x]+(a+u)//2)&255
            elif ft==4:
                p=a+u-ul; pa,pb,pc=abs(p-a),abs(p-u),abs(p-ul); row[x]=(row[x]+(a if pa<=pb and pa<=pc else u if pb<=pc else ul))&255
        out.append(row); prev=row
    return w,ch,out
T={(x,y):png(f'dem_{x}_{y}.png') for x in range(9407,9412) for y in range(4680,4688)}
def height(la,lo):
    n=2**14; fx=(lo+180)/360*n; fy=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
    def s(px,py):
        t=T.get((px//256,py//256)); 
        if not t: return 0
        w,ch,r=t; q=r[py%256]; o=(px%256)*ch; return q[o]*256+q[o+1]+q[o+2]/256-32768
    X,Y=fx*256-.5,fy*256-.5; i,j=int(X),int(Y); a,b=X-i,Y-j
    return (s(i,j)*(1-a)+s(i+1,j)*a)*(1-b)+(s(i,j+1)*(1-a)+s(i+1,j+1)*a)*b
ll=main[::-1]; prof=[round(height(*p),1) for p in ll]
print('road height min/max',min(prof),max(prof)); print('profile',prof[::12])
cells=[]; seen=set(); steps=max(1,len(ll)//14); boxes=[]
for k in range(0,len(ll),steps):
    seg=ll[k:k+steps+1]; boxes.append((min(p[0] for p in seg)-.0035,min(p[1] for p in seg)-.0085,max(p[0] for p in seg)+.0035,max(p[1] for p in seg)+.0085))
props='GEOMETRY,DEVELOPMENTCLASS,LASERHEIGHT,LASERDENSITY,STEMCOUNTPINE,MEANHEIGHTPINE,STEMCOUNTSPRUCE,MEANHEIGHTSPRUCE,STEMCOUNTDECIDUOUS,MEANHEIGHTDECIDUOUS,DOMINANTHEIGHT'
for b in boxes:
    start=0
    while True:
        q=dict(service='WFS',version='2.0.0',request='GetFeature',typeNames='v1:gridcell',count=5000,startIndex=start,srsName='EPSG:4326',propertyName=props,bbox=','.join(f'{v:.5f}' for v in b)+',urn:ogc:def:crs:EPSG::4326',outputFormat='application/json')
        r=urllib.request.Request('https://avoin.metsakeskus.fi/rajapinnat/v1/gridcell/ows?'+urllib.parse.urlencode(q),headers={'User-Agent':'generic-client'})
        fs=json.loads(urllib.request.urlopen(r,timeout=120).read())['features']
        for f in fs:
            if f['id'] in seen: continue
            seen.add(f['id']); c=f['geometry']['coordinates'][0]; p=f['properties']; x,y=P(sum(q[1] for q in c[:4])/4,sum(q[0] for q in c[:4])/4)
            cells.append([x,y,p['STEMCOUNTPINE'] or 0,p['MEANHEIGHTPINE'] or 0,p['STEMCOUNTSPRUCE'] or 0,p['MEANHEIGHTSPRUCE'] or 0,p['STEMCOUNTDECIDUOUS'] or 0,p['MEANHEIGHTDECIDUOUS'] or 0,p['LASERHEIGHT'] or 0])
        if len(fs)<5000: break
        start+=5000
print('forest cells',len(cells),'with trees',sum(1 for c in cells if c[2]+c[4]+c[6]>0))
poly=lambda e:[P(q['lat'],q['lon']) for q in e['geometry']]
out={'road':road,'length':L[-1],'profile':prof,'cells':cells,'areas':[],'lines':[],'buildings':[],'river':[]}
for e in d:
    t=e.get('tags',{})
    if e['type']=='relation' and t.get('water')=='river': out['river']+=[{'role':m['role'],'pts':[P(q['lat'],q['lon']) for q in m['geometry'] if q]} for m in e['members'] if m.get('geometry')]
    if e['type']!='way' or 'geometry' not in e: continue
    k=t.get('landuse') or t.get('natural')
    if 'building' in t: out['buildings'].append({'id':e['id'],'kind':t['building'],'pts':poly(e)})
    elif k in('farmland','meadow','farmyard','residential','wood','forest','scrub','wetland','grass','water','grassland'): out['areas'].append({'kind':k,'pts':poly(e)})
    elif 'highway' in t: out['lines'].append({'kind':t['highway'],'pts':poly(e)})
    elif t.get('power')=='line' or k=='tree_row': out['lines'].append({'kind':t.get('power') and 'power' or 'tree_row','pts':poly(e)})
    elif t.get('waterway') in('ditch','stream'): out['lines'].append({'kind':'ditch','pts':poly(e)})
near=lambda pts:min(math.dist(pts[0],r) for r in road[::3])
bs=[b for b in out['buildings'] if near(b['pts'])<120]; print('buildings within 120 m',len(bs),'river parts',len(out['river']))
json.dump(out,open('route.json','w'),separators=(',',':'))
