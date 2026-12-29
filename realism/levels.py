"""How loud is a room next to the voice in it?   python realism/levels.py [ENGINE_ROOT] [--out DIR]
Fifteen real rooms whose length and width are published (sizes.json), two of them with their height too; the others are on the same floors, so 2.8 or 2.9 m, which could be 0.3 dB out.
The decay is copied, so what is compared is the level alone: the sound straight from the loudspeaker against everything after it. Above nought means our rooms are too loud."""
import json,os,sys
import numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from score import run,USE
# name: length, width, height, where the loudspeaker stood along the length and across, metres
SIZE=dict(corridor_second_floor=(18.36,4.52,2.8),corridor_second_floor_2=(13.62,3.05,2.8),cyclops_meeting_room=(4.68,4.64,2.8),doppelganger_meeting_room=(4.68,4.45,2.8),cerberus_meeting_room=(8.62,5.97,2.8),
  karjalainen_lecture_room=(8.77,6.34,2.8),martikainen_meeting_room=(4.63,4.35,2.9),mermaid_meeting_room=(4.87,4.5,2.8),morso_meeting_room=(6.51,4.57,2.8),science_lounge_second_floor=(6.75,4.36,2.8),
  kitchen_akulab=(13.9,4.35,2.9),office_third_floor=(13.9,4.35,2.9),office_third_floor_2=(13.9,4.33,2.9),E306a_meeting_room=(2.7,2.11,2.9),toilet_second_floor=(2.61,2.23,2.8))
GENELEC=[0,-1,-2,-3.5,-4.5,-5.5,-7,-8.5,-10.5]
def main():
    a=sys.argv[1:];out='/tmp/realism'
    if '--out' in a:i=a.index('--out');out=a[i+1];del a[i:i+2]
    root=os.path.abspath(a[0]) if a else os.path.dirname(H);os.makedirs(out,exist_ok=True);R=json.load(open(H+'/measured.json'));P={}
    for k,(l,w,h) in SIZE.items():
        d=min(2,l-1.1);z=(l-d)/2
        if None in R['building_'+k]['T']:continue
        P[k]=dict(ref='building_'+k,world=dict(rooms=dict(r=dict(x=[0,w],z=[0,l],high=h,wall='plaster',floor='carpet',out=GENELEC,lasts=R['building_'+k]['T']))),push=0,secs=3,**{'from':dict(x=w*.47,z=z,y=1.7)},ear=dict(x=w*.5,z=z+d,h=0))
    got=run(P,root,out,'levels',R);D=[];C=[]
    print(f"{'':30s}"+''.join(f'{f:>7}' for f in(125,250,500,'1k','2k','4k','8k'))+'   clarity, ours less real')
    for k in P:
        d=np.array(R['building_'+k]['drr'])[USE]-np.array(got[k]['drr'])[USE];c=got[k]['C50']-R['building_'+k]['C50'];D.append(d);C.append(c);print(f'{k:30s}'+''.join(f'{v:+7.1f}' for v in d)+f'   {c:+5.1f}')
    D=np.array(D);print(f"{'middle room':30s}"+''.join(f'{v:+7.1f}' for v in np.median(D,0))+f'   {np.median(C):+5.1f}');print(f"{'typical miss':30s}"+''.join(f'{v:7.1f}' for v in np.abs(D).mean(0))+f'   {np.abs(C).mean():5.1f}')
if __name__=='__main__':main()
