#!/usr/bin/env python3
"""Can you tell each guard from yourself?  guards.py CUES.jsonl [--out LIST.json]
   CUES.jsonl comes from cues-hush.cjs or cues-live.js: every sound, who made it, and where you were.
   Your own steps and a guard's are both footsteps, so a guard needs something only they do: whistling, humming, talking, a radio.
   For each guard, over the time they are within 16 m of you and moving about, this asks: how much of it had such a sound in the last 6 seconds,
   and what is the longest you wait for one? Keys count for little: they are short, quiet and come with the steps.
   FAIL  steps (and keys) only, or a voice only once they have heard you.   WEAK  something, but under half the time or a wait of over 12 s."""
import json,sys,re,collections as C
STEP=re.compile(r'^(boot\d|guard_leather|slap\d|st_|step\d)');KEYS=re.compile(r'^(warden_keys|keys_jangle|warden_turn)');FRESH,WAIT=6,12;NEAR=float(sys.argv[sys.argv.index('--near')+1]) if '--near' in sys.argv else 16
def load(f):
    runs=C.defaultdict(list)
    for l in open(f):
        r=json.loads(l);runs[(r['lv'],r['seed'])].append(r)
    return runs
def ident(n):return bool(re.match(r'v:|v_',n) or re.search(r'whistle|hum|radio|dog|cough|static|chatter',n))
def grp(w):return re.sub(r' \d+$','',w)   # episode 2: the same place, whichever warden
def study(runs):
    G=C.defaultdict(lambda:C.Counter());meta={};waits=C.defaultdict(list);kinds=C.defaultdict(C.Counter)
    for (lv,seed),R in runs.items():
        R.sort(key=lambda r:r['t']);last={};lastboot={};lastown=-9;gap={};calm=C.defaultdict(lambda:'patrol')
        for r in R:
            if r['k']=='play':
                n,w=r['n'],r.get('who')
                if r.get('own') and STEP.match(n):lastown=r['t']
                if not w:continue
                if STEP.match(n):lastboot[w]=r['t'];G[lv,grp(w)]['steps']+=1
                elif KEYS.match(n):kinds[lv,grp(w)]['keys']+=1
                elif ident(n):
                    end=r['t']+(r.get('dur') or 1);
                    if not r.get('loop'):last[w]=max(last.get(w,-99),end);kinds[lv,grp(w)][('alarmed ' if calm[w] in('alert','search','caught') else 'calm ')+'voice']+=1
            else:
                meta[lv]=r.get('title') or str(lv)
                for id_,d,room,state,sing,who in r['guards']:
                    calm[id_]=state
                    if sing>.2:last[id_]=r['t'];kinds[lv,grp(id_)]['tune']+=1
                    if d>NEAR or r['t']-lastboot.get(id_,-99)>1.6:continue
                    c=G[lv,grp(id_)];c['near']+=1;ok=r['t']-last.get(id_,-99)<FRESH;c['told']+=ok
                    if r['t']-lastown<1:c['both']+=1;c['bothblind']+=not ok
                    gap[id_]=0 if ok else gap.get(id_,0)+.25;waits[lv,grp(id_)].append(gap[id_])
    out=[]
    for (lv,w),c in sorted(G.items(),key=lambda q:(q[0][0],q[0][1])):
        if c['near']<(16 if len(runs)<26 else 40):continue   # hardly met: under 4 s in one play, 10 s in three
        k=kinds[lv,w];share=c['told']/c['near'];calmv=k['calm voice']+k['tune'];wait=max(waits[lv,w])+FRESH
        v='FAIL' if not calmv or share<.1 else 'WEAK' if share<.5 or wait>WAIT*2 else 'ok'
        out.append(dict(place=meta[lv],lv=lv,guard=w,verdict=v,seconds=c['near']/4,told=round(share,2),longest=round(wait),you_walking_too=round(c['both']/c['near'],2),kinds=dict(k)))
    return out
if __name__=='__main__':
    o=study(load(sys.argv[1]))
    for r in o:print(f"{r['verdict']:5}{r['lv']:>3} {r['place'][:24]:25}{r['guard'][:12]:13} heard near {r['seconds']:5.0f} s  told by more than steps {r['told']*100:3.0f}%  longest wait {r['longest']:4} s  you walking too {r['you_walking_too']*100:3.0f}%  {r['kinds']}")
    if '--out' in sys.argv:json.dump(o,open(sys.argv[sys.argv.index('--out')+1],'w'),indent=1)
