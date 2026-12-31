import json,re,numpy as np,onnxruntime as ort,wave,glob,os
# KOKORO: folder na may k.onnx (Kokoro q8) at voices/*.bin (galing sa npm kokoro-js)
S=os.environ.get('KOKORO','kokoro')+'/'
V=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../demo/vocab.json')))
o=ort.SessionOptions();o.intra_op_num_threads=int(os.environ.get('T','2'))
_s=None
def sess():
    global _s
    if _s is None:_s=ort.InferenceSession(S+'k.onnx',o)
    return _s
AC={'á':'a','é':'e','í':'i','ó':'o','ú':'u'}
FIX={'ng':'náng','mga':'mangá','ay':'ay','si':'si','ni':'ni'}
WEAK=set('ang ng sa si ni at ay na pa ko mo ka ba po may kung mga nang ko lang din rin ha'.split())
SY=re.compile(r"(ng|ch|[bkdghlmnprstwyjfvz'’])?([aeiouáéíóú])((?:ng|[bkdghlmnprstwyjfvz])(?![aeiouáéíóú]))*")
M={'r':'ɾ','y':'j','j':'ʤ','e':'ɛ','g':'ɡ',"'":'ʔ','c':'k','q':'k','v':'v','f':'f','z':'z','ñ':'nj'}
def word(w):
    w=FIX.get(w,w);strong=any(c in AC for c in w);b=w.replace('ng','ŋ').replace('ch','ʧ').replace('ts','ʧ') if w not in() else w
    vs=[i for i,c in enumerate(b) if c in 'aeiouáéíóú']
    if not vs:return ''
    st=[i for i in vs if b[i] in AC] or ([] if (w in WEAK) else [vs[-2] if len(vs)>1 else vs[-1]])
    out='';prev=''
    if st and st[0]+1<len(b) and b[st[0]]!=b[min(st[0]+1,len(b)-1)] and st[0]+1 in vs:st=st+[st[0]+1]
    for i,c in enumerate(b):
        if i in vs and i in st:out+='ˈ'
        if i in vs and prev and prev in 'aeiouáéíóú' and not out.endswith('ˈ'):out+=''
        c=AC.get(c,c);out+=M.get(c,c);prev=b[i]
    return out
def g2p(t):
    t=t.lower().replace('-','');out=''
    for x in re.findall(r"[a-záéíóúñ'’]+|[.,!?…]",t):
        out+=x if x in '.,!?…' else (' ' if out else '')+word(x)
    return out
def vox(mix):
    v=0
    for n,w in mix.items():v=v+w*np.fromfile(S+f'voices/{n}.bin',np.float32).reshape(-1,1,256)
    return v
def say(ph,mix,speed=1.):
    ids=[V[c] for c in ph if c in V];miss={c for c in ph if c not in V}
    if miss:print('kulang',miss)
    st=vox(mix)[min(len(ids),509)]
    s=sess();n=[i.name for i in s.get_inputs()]
    a=s.run(None,{n[0]:np.array([[0,*ids,0]],np.int64),n[1]:st.astype(np.float32),n[2]:np.array([speed],np.float32)})[0].reshape(-1)
    return a
def save(f,a,sr=24000):
    w=wave.open(f,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes());w.close()
