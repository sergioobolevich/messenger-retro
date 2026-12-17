"""Read only the display list of the 15 archival clips. No ActionScript.
Usage: python3 scripts/wink-frames.py <folder of .swf files>
Generates data for the small canvas timeline player in src/wink-player.ts.
"""
from pathlib import Path
from collections import defaultdict,Counter
import sys,struct,zlib,json,base64,hashlib
from functools import lru_cache
base=Path(__file__).resolve().parents[1]
dest=base/'public/assets/winks'
dest.mkdir(exist_ok=True)
class Bits:
    def __init__(self, data):
        self.d=data
        self.n=0
    def u(self,count=1):
        i=self.n; self.n+=count
        b=self.d[i//8:(self.n+7)//8]
        return (int.from_bytes(b,'big')>>(-self.n%8))&((1<<count)-1)
    def s(self,k):
        v=self.u(k)
        return v-(1<<k) if k and v>>(k-1) else v
    def align(self):
        self.n=(self.n+7)//8*8
    def raw(self,n):
        self.align(); i=self.n//8;self.n+=n*8
        assert self.n<=len(self.d)*8
        return self.d[i:i+n]
    def byte(self):return self.raw(1)[0]
    def word(self):return int.from_bytes(self.raw(2),'little')
    def long(self):return int.from_bytes(self.raw(4),'little')
    def rect(self):
        k=self.u(5);v=[self.s(k) for i in range(4)]
        self.align();return v
    def matrix(self):
        a=d=1;b=c=0
        if self.u():
            k=self.u(5);a=self.s(k)/65536;d=self.s(k)/65536
        if self.u():
            k=self.u(5);b=self.s(k)/65536;c=self.s(k)/65536
        k=self.u(5);xy=[self.s(k),self.s(k)]
        self.align()
        return [a,b,c,d]+xy
    def cx(self):
        add,mult,k=self.u(),self.u(),self.u(4)
        out=([self.s(k) for i in range(4)] if mult else [256]*4)+([self.s(k) for i in range(4)] if add else [0]*4)
        self.align()
        return out
    def count(self):
        v=self.byte()
        return self.word() if v==255 else v
    def color(self,alpha):
        return list(self.raw(4)) if alpha else list(self.raw(3))+[255]
def tags(data):
    b=Bits(data)
    while b.n//8+2<=len(data):
        code=b.word();size=code&63
        if size==63:size=b.long()
        yield code>>6,b.raw(size)
        if code>>6==0:return
def styles(b,alpha,morph=False):
    fills=[];lines=[]
    for _ in range(b.count()):
        t=b.byte()
        if t==0:
            fill=[0,b.color(alpha)]
            if morph:fill.append(b.color(True))
        elif t in [16,18]:
            fill=[t,b.matrix()]
            if morph:fill.append(b.matrix())
            points=[]
            for k in range(b.byte()&15):
                p=[b.byte(),b.color(alpha)]
                if morph:p.extend([b.byte(),b.color(True)])
                points.append(p)
            fill.append(points)
        elif t in range(64,68):
            fill=[t,b.word(),b.matrix()]
            if morph:fill.append(b.matrix())
        else:raise ValueError(('unsupported paint',t))
        fills.append(fill)
    for _ in range(b.count()):
        lines.append([b.word(),b.word(),b.color(True),b.color(True)] if morph else [b.word(),b.color(alpha)])
    return fills,lines
def records(b,alpha,fills,lines):
    x=y=f0=f1=ln=fb=lb=0
    fs,ls=b.u(4),b.u(4)
    edges=[]
    while True:
        if not b.u():
            flags=b.u(5)
            if not flags:break
            if flags&1:
                k=b.u(5);x=b.s(k);y=b.s(k)
            if flags&2:
                f0=b.u(fs);f0+=fb if f0 else 0
            if flags&4:
                f1=b.u(fs);f1+=fb if f1 else 0
            if flags&8:
                ln=b.u(ls);ln+=lb if ln else 0
            if flags&16:
                b.align();fb,lb=len(fills),len(lines)
                a,c=styles(b,alpha);fills+=a;lines+=c
                fs,ls=b.u(4),b.u(4)
            continue
        straight,n=b.u(),b.u(4)+2
        start=(x,y)
        if straight:
            if b.u():x+=b.s(n);y+=b.s(n)
            elif b.u():y+=b.s(n)
            else:x+=b.s(n)
            ctrl=None
        else:
            cx,cy=x+b.s(n),y+b.s(n)
            ctrl=(cx,cy)
            x,y=cx+b.s(n),cy+b.s(n)
        edges.append((f0,f1,ln,start,ctrl,(x,y)))
    b.align()
    return edges
def curve(t):
    _,_,_,a,c,d=t
    return c or ((a[0]+d[0])/2,(a[1]+d[1])/2)
def paths(segment):
    out=[]
    while segment:
        a,c,z=segment.pop()
        out.extend(['M',*a])
        while True:
            out.extend(['Q',*c,*z] if c else ['L',*z])
            if not segment: break
            if segment[-1][0]==z:j=-1
            else:
                j=next((j for j,e in enumerate(segment) if e[0]==z),None)
                if j is None:break
            a,c,z=segment.pop(j)
    return out
def shape(b,tag):
    morph=tag==46
    alpha=tag in [32,46]
    b.rect()
    if morph:b.rect();offset=b.long();end=b.n+8*offset
    fills,lines=styles(b,alpha,morph)
    edges=records(b,alpha,fills,lines)
    paints=defaultdict(list)
    if morph:
        assert b.n==end
        endEdges=records(b,True,[],[])
        assert len(endEdges)==len(edges)
    for j,t in enumerate(edges):
        l,r,ln,a,c,d=t
        if morph:
            e=endEdges[j];a+=e[3];d+=e[5];c=curve(t)+curve(e) if c or e[4] else None
        if l and l!=r:paints[l].append((d,c,a))
        if r and l!=r:paints[r].append((a,c,d))
        if ln:paints[-ln].append((a,c,d))
    assert b.n==len(b.d)*8,(b.n,len(b.d)*8)
    return [int(morph),[[fills[id-1] if id>0 else [-1,*lines[-id-1]], paths(paints[id][::-1])] for id in sorted(paints,key=lambda i:(i<0,abs(i)))]]
def inline(raw):return base64.b64encode(raw).decode()
def png(w,h,raw,ch=4):
    def block(tag,p):return struct.pack('>I',len(p))+tag+p+struct.pack('>I',zlib.crc32(tag+p))
    stride=w*ch;assert len(raw)==h*stride
    return inline(b'\x89PNG\r\n\x1a\n'+block(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6 if ch==4 else 0,0,0,0))+block(b'IDAT',zlib.compress(b''.join(b'\0'+raw[i:i+stride] for i in range(0,len(raw),stride)),9))+block(b'IEND',b''))
def bitmap(b,tag):
    if tag==36:
        assert b.byte()==3
        w,h,n=b.word(),b.word(),b.byte()+1
        raw=zlib.decompress(b.d[b.n//8:])
        pal=[]
        for i in range(n):
            r,g,bl,a=raw[i*4:4*i+4];pal.append(bytes([min(255,round(c*255/(a or 255))) for c in (r,g,bl)]+[a]))
        stride=(w+3)//4*4
        pixels=b''.join(pal[x] for j in range(h) for x in raw[n*4+j*stride:n*4+j*stride+w])
        return [0,png(w,h,pixels)]
    jpg=b.raw(b.long())
    # Some older DefineBitsJPEG3 tags split the tables and the frame
    # with an extra EOI/SOI pair. Join before decoding the embedded stream.
    jpg=jpg.replace(bytes.fromhex('ffd9ffd8'),b'',1)
    assert jpg.startswith(bytes.fromhex('ffd8')) and jpg.endswith(bytes.fromhex('ffd9'))
    alpha=zlib.decompress(b.d[b.n//8:])
    for sof in (0xc0,0xc1,0xc2):
        pos=jpg.find(bytes([255,sof]))
        if pos>=0:break
    assert pos>=0
    h,w=struct.unpack('>HH',jpg[pos+5:pos+9])
    pixels=bytearray(w*h*4);pixels[3::4]=alpha
    return [1,inline(jpg),png(w,h,pixels)]
def timeline(data,out):
    frames=[];display={}
    for tag,buf in tags(data):
        b=Bits(buf)
        if tag in (2,22,32,46):
            id=b.word()
            out['shapes'][id]=shape(b,tag)
        elif tag in (35,36):
            id=b.word()
            out['images'][id]=bitmap(b,tag)
        elif tag==39:
            id=b.word();cnt=b.word()
            out['sprites'][id]=timeline(buf[4:],out)
            assert len(out['sprites'][id])==cnt
        elif tag==26:
            flags=b.byte();depth=b.word()
            entry=list(display[depth]) if flags&1 else [depth,None,[1,0,0,1,0,0],None,0,0,0]
            if flags&2:entry[1]=b.word();entry[6]=len(frames)
            if flags&4:entry[2]=b.matrix()
            if flags&8:entry[3]=b.cx()
            if flags&16:entry[4]=b.word()
            if flags&32:
                while b.byte():pass
            if flags&64:entry[5]=b.word()
            assert b.n==len(buf)*8
            display[depth]=entry
        elif tag==28:display.pop(b.word(),None)
        elif tag==1:frames.append([display[i] for i in sorted(display)])
        elif tag not in [0,9,12,14,15,18,19,24,45]:raise ValueError('Unexpected tag '+str(tag))
    return frames
def decode(path):
    raw=path.read_bytes()
    data=zlib.decompress(raw[8:]) if raw[:3]==b'CWS' else raw[8:]
    b=Bits(data)
    rect=b.rect();fps=b.word()/256;count=b.word()
    out=dict(rect=rect,fps=fps,shapes={},sprites={},images={})
    out['frames']=timeline(data[b.n//8:],out)
    assert len(out['frames'])==count
    if count==1:out['frames']*=max(len(i) for i in out['sprites'].values())
    print(path.stem,rect,len(out['frames']),fps,sorted({p[0][0] for _,paths in out['shapes'].values() for p in paths}),len(out['images']))
    (dest/(path.stem+'.json')).write_text(json.dumps(out,separators=(',',':')))
if __name__=='__main__':
    for file in sorted(Path(sys.argv[1]).glob('*.swf')):decode(file)
