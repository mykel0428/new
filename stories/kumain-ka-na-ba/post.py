# putulin ang katahimikan, pantayin ang lakas, isulat bilang l00..l25
import soundfile as sf,numpy as np,wave,glob,sys
for f in sorted(glob.glob('x??.wav')):
    y,sr=sf.read(f);n=sr//100;e=np.array([np.sqrt((y[i:i+n]**2).mean()) for i in range(0,len(y)-n,n)]);m=e.max();k=np.where(e>m*.02)[0]
    y=y[max(0,k[0]*n-int(.04*sr)):min(len(y),k[-1]*n+int(.16*sr))].copy();v=e[e>m*.1];y*=min(.115/np.sqrt((v**2).mean()),.95/abs(y).max());f0=int(.05*sr);y[-f0:]*=np.linspace(1,0,f0);y[:480]*=np.linspace(0,1,480)
    w=wave.open('l'+f[1:],'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((y*32767).astype('<i2').tobytes());print(f[:3],round(len(y)/sr,2),end=' ')
