import json,wave,numpy as np;from story import L
sr=48000;rng=np.random.default_rng(3)
def rd(f):
    w=wave.open(f);a=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768;r=w.getframerate();n=int(len(a)*sr/r);return np.interp(np.arange(n)*r/sr,np.arange(len(a)),a)
t=1.0;out=[];V=[]
for i,(w,d,p,s,g) in enumerate(L):
    a=rd(f'l{i:02}.wav');n=sr//30;e=[float(np.sqrt((a[k:k+n]**2).mean())) for k in range(0,len(a),n)];m=max(e);out.append(dict(who=w,text=d,at=round(t,3),d=round(len(a)/sr,3),env=[round(min(1,x/m*1.3),2) for x in e]));V.append((t,a,w));t+=len(a)/sr+g*1.3
film=t;tot=film+4.2;N=int(tot*sr);json.dump(dict(film=round(film,3),total=round(tot,3),lines=out),open('tl.json','w'))
vo=np.zeros(N);mu=np.zeros(N+sr*8);fx=np.zeros(N+sr*4)
def add(b,at,a,g=1):
    i=int(at*sr);j=min(len(b),i+len(a));b[i:j]+=a[:j-i]*g
for at,a,w in V:
    e=a.copy()
    if w=='M' and at>out[20]['at']:
        for d,g in((.09,.3),(.17,.2),(.28,.12)):
            q=np.zeros(len(a)+int(d*sr));q[int(d*sr):]=a*g;e=np.pad(e,(0,len(q)-len(e)))+q if len(q)>len(e) else e+q
    add(vo,at,e)
def pno(f,d,v):
    x=np.arange(int(d*sr))/sr;return v*sum(np.sin(2*np.pi*f*k*(1+.0004*k*k)*x)*a*np.exp(-x*(1.1+.7*k)) for k,a in((1,1),(2,.42),(3,.18),(4,.08)))*np.minimum(1,x/.006)
hz=lambda n:440*2**((n-69)/12)
A=[(57,60,64,69),(53,57,60,65),(48,55,60,64),(55,59,62,67)];mel=[76,74,72,71,72,69,67,69,72,71,69,67,69,64,65,67]
def pad(ns,d,v):
    x=np.arange(int(d*sr))/sr;e=np.minimum(1,x/1.3)*np.minimum(1,(d-x)/1.3);return v*e*sum(np.sin(2*np.pi*hz(n)*c*x+n) for n in ns for c in(1,1.004,.997))/12
sadt=out[12]['at'];rev=out[16]['at'];bar=3.2;k=0;q=0.
while q<tot:
    c=A[k%4];late=q>rev;quiet=sadt-1<q<out[14]['at'];v=.05 if quiet else .1 if not late else .13
    for i,s in enumerate([0,1,2,3,2,1] if not quiet else [0,3]):add(mu,q+i*bar/(6 if not quiet else 2),pno(hz(c[s]),3.2,v))
    if not quiet and (late or k%2==0):
        add(mu,q+.02,pno(hz(mel[(k*2)%16]+(0 if not late else 0)),3.4,v*1.1));add(mu,q+bar/2,pno(hz(mel[(k*2+1)%16]),3,v*.9))
    if late:add(mu,q,pad([n+12 for n in c[1:]],bar+1.3,.26))
    add(mu,q,pad([c[0]-12],bar+1,.2));q+=bar;k+=1
def buzz(at,d=.42):
    x=np.arange(int(d*sr))/sr;add(fx,at,(np.sin(2*np.pi*165*x)*.5+np.sign(np.sin(2*np.pi*82*x))*.12)*np.minimum(1,np.minimum(x,d-x)/.02),.32)
def ding(at):
    for f,o in((880,0),(1318,.11)):add(fx,at+o,pno(f,1.0,.2))
def thud(at):
    x=np.arange(int(.35*sr))/sr;add(fx,at,np.sin(2*np.pi*(90-90*x)*x)*np.exp(-x*14)+rng.normal(0,.25,len(x))*np.exp(-x*40),.7)
buzz(.1);buzz(.7);ding(out[0]['at']+out[0]['d']*.55+.05)
for i in range(8):
    x=np.arange(int(.06*sr))/sr;add(fx,out[2]['at']+.05+i*.26,np.sin(2*np.pi*(700+i*40)*x)*np.exp(-x*60),.22)
thud(out[4]['at']+out[4]['d']*.45+.42)
c=out[13]['at']+.1;buzz(c-.05);buzz(c+.5);ding(out[13]['at']+out[13]['d']*.75+.1)
thud(out[16]['at']+out[16]['d']*1.28+.32)
x=np.arange(int((out[19]['at']-sadt)*sr))/sr;cr=np.sin(2*np.pi*4300*x)*(np.sin(2*np.pi*31*x)>0)*(np.sin(2*np.pi*.9*x)>.2)*.012;add(fx,sadt,cr)
x=np.arange(int(3*sr))/sr;y=out[9]['at']+out[9]['d']*.55;nz=rng.normal(0,1,len(x));nz=np.convolve(nz,np.ones(6)/6,'same');add(fx,y,nz*np.minimum(1,x/.1)*np.exp(-x*1.5)*(1+.5*np.sin(2*np.pi*13*x)),.12)
mu=mu[:N];fx=fx[:N]
e=np.convolve(np.abs(vo),np.ones(9600)/9600,'same');duck=1-.45*np.minimum(1,e/.05)
f=np.minimum(1,(tot-np.arange(N)/sr)/1.8);m=vo*.95+mu*duck*1.0*f+fx;m=np.tanh(m*1.05)*.93
w=wave.open('mix.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((m*32767).astype('<i2').tobytes());print('film',film,'total',tot)
