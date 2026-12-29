"""Copies every finished sound into the repo as FLAC with its credit."""
import json,glob,os,subprocess,pickle,re
D=pickle.load(open('big/ix.pkl','rb'));F=json.load(open('meta/fsd.json'));O='/home/user/pb-believable/believable/'
W={}
for f in('loops','loops2'):
    for n,r in json.load(open(f'new/final/{f}.json')).items():W[n]=(r['id'],f"{r['secs']:.0f} seconds from {r['at']:.0f} s, joined end to end")
for n,r in json.load(open('new/final/whistles.json')).items():W[n]=(r['id'],f"One phrase from {r['at']} s, rumble below 420 Hz taken out")
for n,r in json.load(open('new/final/steps.json')).items():
    for k in range(10):W[f'{n}{k}']=(r['id'],'Single steps, levels evened a little')
for k in range(4):W[f'keys_jangle{k}']=(157916,'One jangle, trimmed')
for k in range(3):W[f'talk_button{k}']=(267459,'One press, trimmed');W[f'radio_open{k}']=((235431,267459),'Button and a moment of hiss');W[f'radio_cut{k}']=((235431,267459),'Hiss cut off, then the button')
W['radio_hiss']=(235431,'Joined end to end')
if os.path.exists('new/final/more.json'):W.update({k:(v['id'],v['edit']) for k,v in json.load(open('new/final/more.json')).items()})
C=json.load(open(O+'credits.json'));C=[c for c in C if c['files'][0].startswith('bell')];G={}
for n,(ids,ed) in sorted(W.items()):
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'new/final/{n}.wav','-ac','1','-ar','48000','-sample_fmt','s16','-c:a','flac',O+f'sounds/{n}.flac'],check=True)
    for i in(ids if isinstance(ids,tuple) else(ids,)):
        i=int(i);g=G.setdefault(i,dict(files=[],freesound_id=i));g['files'].append(n);g['edit']=ed
for i,g in G.items():
    if i in D:r=D[i];t,u,l,src=r[1],r[2],r[3],'https://huggingface.co/datasets/benjamin-paine/freesound-laion-640k'
    else:r=F[str(i)];t,u,l,src=r['title'],r['uploader'],'CC0 1.0' if 'zero/1.0' in r['license'] else r['license'],'FSD50K, https://zenodo.org/records/4060432'
    l={'CC0-1.0':'CC0 1.0'}.get(l,l);assert l=='CC0 1.0',(i,l)
    C.append(dict(files=g['files'],freesound_id=i,title=t,by=u,licence=l,link=f'https://freesound.org/people/{u.replace(" ","%20")}/sounds/{i}/',got_from=src,edit=g['edit']))
json.dump(C,open(O+'credits.json','w'),indent=1,ensure_ascii=False);print(len(W),'sounds',len(C),'sources')
