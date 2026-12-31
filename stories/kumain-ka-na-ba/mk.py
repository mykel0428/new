import sys,json;from tts import *;from story import L
W={'N':({'em_alex':.6,'am_michael':.4},1.0),'M':({'ef_dora':.6,'pf_dora':.4},.95),'R':({'if_sara':.5,'ef_dora':.5},.88)}
k=int(sys.argv[1]);
for i,(w,d,p,sp,_) in enumerate(L):
    if i%4!=k or (len(sys.argv)>2 and str(i) not in sys.argv[2:]):continue
    m,pt=W[w];a=say(g2p(p),m,sp/pt)
    e=np.abs(a)>.004;q=np.flatnonzero(e);a=a[max(0,q[0]-600):q[-1]+2400].copy();a[-2000:]*=np.linspace(1,0,2000)
    save(f'l{i:02}.wav',a*.8/np.abs(a).max(),round(24000*pt));print(i,w,round(len(a)/24000/pt,2),'|',d,'|',flush=True)
