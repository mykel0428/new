# Bawat linya ng lines.txt: pangalan|damdamin|salita|boses na susundan|seed
import sys,os,time;sys.path.insert(0,os.environ.get('VOXCPM_SRC','VoxCPM/src'))
import tqdm;import torch,soundfile as sf;torch.set_num_threads(int(os.environ.get('TH','4')))
from voxcpm.core import VoxCPM
t=time.time();m=VoxCPM(os.environ.get('VOXCPM_MODEL','openbmb-VoxCPM2'),zipenhancer_model_path=None,enable_denoiser=False,optimize=False,device='cpu');print('load',round(time.time()-t),flush=True)
for l in open(sys.argv[1]):
    if not l.strip():continue
    n,d,x,r,s=l.rstrip('\n').split('|');t=time.time()
    w=m.generate(text=(f'({d})' if d else '')+x,reference_wav_path=r or None,cfg_value=2.0,inference_timesteps=10,seed=int(s),retry_badcase=False,max_len=400)
    sf.write(f'{n}.wav',w,m.tts_model.sample_rate);print(n,round(len(w)/m.tts_model.sample_rate,2),'s, took',round(time.time()-t),flush=True)
