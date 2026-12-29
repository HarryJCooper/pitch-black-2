"""What real rain sounds like on each surface, for pb3d/rain.js.   python realism/rain.py FOLDER_OF_FSD50K_CLIPS
41 clips from FSD50K (Fonseca et al. 2022, zenodo.org/records/4060432), all CC0 or CC BY, chosen by what their makers said the rain fell on. FOLDER holds them as ID.wav.
Prints each octave beside 1 kHz, how far the loudest hundredth stands above the usual (lump), and how much it varies. Used for checking and for the figures in rain.js; no recording is shipped.
What it can't say: how loud one surface is beside another, since nobody noted their recording level. Below 500 Hz many clips hold wind and traffic, so those figures were taken from the quieter ones."""
import sys,numpy as np,soundfile as sf
from pathlib import Path
from scipy.signal import stft
CLIPS=dict(metal='415236 120352 23087 390270 413833 194904',leaves='423148 390251 328995 34073 387225 338372 86344 68719',stone='243971 119500 34069 34068 398738',water='369494',wood='136690',glass='236292 243774 54964 202636 352419',car='73260 369492 259627',cloth='348024 117625 141440 403205 84682',grass='398739 379340 123987',roof='397409 136691 268674')
O=[125,250,500,1000,2000,4000,8000,16000]
def look(x,sr):
    x=x.mean(1) if x.ndim>1 else x;f,_,Z=stft(x,sr,nperseg=1024,noverlap=768);P=abs(Z)**2
    m=[10*np.log10(np.median(P[(f>o/1.41)&(f<o*1.41)].sum(0))+1e-20) for o in O];b=10*np.log10(P[(f>2000)&(f<8000)].sum(0)+1e-20)
    return [*[v-m[3] for v in m],np.percentile(b,99)-np.median(b),np.std(b)]
if __name__=='__main__':
    print('            '+' '.join('%6d'%o for o in O)+'   lump     sd')
    for k,ids in CLIPS.items():
        R=[look(*sf.read(p)) for i in ids.split() if (p:=Path(sys.argv[1])/f'{i}.wav').exists()]
        if R:print('%-8s %2d '%(k,len(R)),' '.join('%6.1f'%v for v in np.median(R,0)))
