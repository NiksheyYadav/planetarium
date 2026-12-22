"""Rebuild data/*.json and img/*.jpg from their public sources.

    pip install numpy pillow OpenEXR
    python tools/build_data.py

Downloads about 80 MB into tools/cache/ the first time and reuses it after that.
"""
import csv,json,os,tarfile,urllib.request
import numpy as np,OpenEXR
from PIL import Image

out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
cache=os.path.join(out,'tools','cache','')
SOURCES={
    'hyg.csv':'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv',
    'd3-celestial.tgz':'https://registry.npmjs.org/d3-celestial/-/d3-celestial-0.7.35.tgz',
    'milkyway.exr':'https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/milkyway_2020_4k.exr',
    'moon.jpg':'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_1k.jpg',
}
os.makedirs(cache,exist_ok=True)
for name,url in SOURCES.items():
    if not os.path.exists(cache+name):
        print('fetching',url); urllib.request.urlretrieve(url,cache+name+'.part'); os.replace(cache+name+'.part',cache+name)

# --- stars
rows=[r for r in csv.DictReader(open(cache+'hyg.csv',encoding='utf-8')) if r['id']!='0' and r['mag'] and float(r['mag'])<=7.0]
rows.sort(key=lambda r:float(r['mag']))
G=dict(zip('Alp Bet Gam Del Eps Zet Eta The Iot Kap Lam Mu Nu Xi Omi Pi Rho Sig Tau Ups Phi Chi Psi Ome'.split(),'αβγδεζηθικλμνξοπρστυφχψω'))
def f(x,n): 
    v=round(float(x),n); return int(v) if v==int(v) else v
s=[[f(float(r['ra'])*15,3),f(r['dec'],3),f(r['mag'],2),f(r['ci'] or .5,2)] for r in rows]
open(out+'data/stars.json','w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(x,separators=(',',':')) for x in s)+'\n]')
named=[]
for r in rows:
    m=float(r['mag']);b=r['bayer']
    if (r['proper'] and m<=5.2) or (b and m<=4.0):
        d=float(r['dist']);ly=round(d*3.26156,1) if d<90000 else None
        bs=''
        if b:
            p=b.split('-');bs=G.get(p[0],p[0])+(p[1] if len(p)>1 else '')
        named.append(dict(n=r['proper'],b=bs,c=r['con'],ra=f(float(r['ra'])*15,4),d=f(r['dec'],4),m=f(r['mag'],2),k=f(r['ci'] or .5,2),ly=ly,sp=r['spect'],hip=int(r['hip'] or 0)))
open(out+'data/named.json','w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in named)+'\n]')
print(len(s),'stars,',len(named),'named')
# --- constellations
tar=tarfile.open(cache+'d3-celestial.tgz')
load=lambda n:json.load(tar.extractfile('package/data/'+n))['features']
C=load('constellations.json');L=load('constellations.lines.json')
lines={}
for l in L: lines.setdefault(l['id'],[]).extend(l['geometry']['coordinates'])
con=[]
for c in C:
    p=c['properties'];x=c['geometry']['coordinates']
    con.append(dict(id=c['id'],n=p['name'],en=p['en'],r=int(p['rank']),ra=x[0]%360,d=x[1],l=[[f(v,2) for pt in seg for v in (pt[0]%360,pt[1])] for seg in lines.get(c['id'],[])]))
open(out+'data/constellations.json','w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in con)+'\n]')
print(len(con),'constellation records')
# --- milky way
c=OpenEXR.File(cache+'milkyway.exr').channels();k=list(c)[0]
p=c[k].pixels.astype(np.float32) if len(c)==1 else np.stack([c[x].pixels for x in 'RGB'],-1).astype(np.float32)
p=p.reshape(1024,2,2048,2,3).mean((1,3))
from numpy.fft import fft2,ifft2
def blur(a,s):
    h,w=a.shape[:2];y=np.fft.fftfreq(h)[:,None];x=np.fft.fftfreq(w)[None]
    g=np.exp(-2*(np.pi*s)**2*(x*x+y*y));return np.stack([np.real(ifft2(fft2(a[...,i])*g)) for i in range(3)],-1)
b1=blur(p,1.0);b6=blur(p,6)
lum=b6.mean(-1,keepdims=True);k=np.clip((lum-.012)/.05,0,1)
q=b6*(1-k)+b1*k
q=np.clip(q-.006,0,1)
im=(np.clip(q/.55,0,1)**(1/2.2)*255).astype('uint8')
Image.fromarray(im).save(out+'img/milkyway.jpg',quality=84,optimize=True)
Image.open(cache+'moon.jpg').convert('L').save(out+'img/moon.jpg',quality=82,optimize=True)
fix={'Ant':'Air pump','Aps':'Bird of paradise','Aqr':'Water carrier','Ari':'Ram','Boo':'Herdsman','Cae':"Engraver's chisel",'Cam':'Giraffe','CVn':'Hunting dogs','CMa':'Great dog','CMi':'Little dog','Cap':'Sea goat','Car':"Ship's keel",'Cas':'Queen Cassiopeia','Cep':'King Cepheus','Cet':'Whale','Cha':'Chameleon','Cir':"Draughtsman's compass",'Com':"Berenice's hair",'CrA':'Southern crown','CrB':'Northern crown','Cru':'Southern cross','Dor':'Goldfish','Equ':'Foal','Eri':'River','Her':'Hercules the hero','Hor':'Pendulum clock','Hya':'Water serpent','Hyi':'Water snake','Ind':'Indian','LMi':'Little lion','Men':'Table Mountain','Nor':"Carpenter's square",'Oct':'Octant','Oph':'Serpent bearer','Ori':'Hunter','Peg':'Winged horse','Per':'Hero Perseus','And':'Princess Andromeda','Phe':'Phoenix','Pic':"Painter's easel",'Psc':'Fishes','PsA':'Southern fish','Pup':"Ship's stern",'Pyx':"Ship's compass",'Ret':'Eyepiece crosshair','Scl':"Sculptor's workshop",'TrA':'Southern triangle','UMa':'Great bear','UMi':'Little bear','Vel':"Ship's sails",'Vir':'Maiden','Vol':'Flying fish','Vul':'Little fox','Lib':'Scales','Mic':'Microscope','Crt':'Cup','Crv':'Crow','Sgr':'Archer','Sco':'Scorpion','Sct':'Shield','Sge':'Arrow','Lep':'Hare','Lup':'Wolf','Tuc':'Toucan'}
nm={'CrA':'Corona Australis'}
for c in con:
    c['en']=fix.get(c['id'],c['en'].replace('\u2005',' ')); c['n']=nm.get(c['id'],c['n'])
open(out+'data/constellations.json','w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in con)+'\n]')
