"""Sound embeddings from LAION CLAP. cache by path."""
import os,hashlib,numpy as np
os.environ.setdefault('HF_HUB_DISABLE_XET','1')
import torch;torch.set_num_threads(4)
_m=None
def model():
    global _m
    if _m is None:
        from transformers import ClapModel,ClapProcessor
        n='laion/clap-htsat-unfused';_m=(ClapModel.from_pretrained(n).eval(),ClapProcessor.from_pretrained(n))
    return _m
def nrm(t):
    t=getattr(t,'pooler_output',t);return (t/t.norm(dim=-1,keepdim=True)).numpy()
def text(T):
    m,p=model()
    with torch.no_grad():return nrm(m.get_text_features(**p(text=T,return_tensors='pt',padding=True)))
def audio(W,bs=16):
    m,p=model();o=[]
    with torch.no_grad():
        for a in range(0,len(W),bs):o.append(nrm(m.get_audio_features(**p(audio=[np.asarray(w,np.float32) for w in W[a:a+bs]],sampling_rate=48000,return_tensors='pt'))))
    return np.concatenate(o)
