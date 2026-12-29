"""Puts real recordings into the game in place of sounds that were made in code or didn't sound like what they are.

Reads the sounds from a folder (branch believable-sounds: believable/sounds and credits.json, all CC0):
    python3 pass11/real.py output/real/src/believable
SAME: a new sound under the old name, at the old loudness, so every place that plays it keeps its balance.
NEW:  sounds the game didn't have. Put a line back to `None` to keep the old sound. Safe to run again.
"""
import hashlib,json,re,subprocess,sys
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];SRC=Path(sys.argv[1]).resolve();D=R/'data.js'
SAME={
 'bell0':'bell0','bell1':'bell1','bell2':'bell2','ep_bell_air':'bell1','memorial_bell':('bell2',5),
 'warden_keys0':('keys_jangle0',1.6),'warden_keys1':('keys_jangle1',1.6),'warden_keys2':('keys_jangle2',1.6),
 **{f'boot{i}':f'guard_leather{i}' for i in range(10)},
 'radio_open':'radio_open0','radio_cut':'radio_cut0',
 'chain':'chain_rattle','cistern_run':'water_run','draft':'draught',
 'ep_hatch':'hatch_metal0','ep_hatch_var1':'hatch_metal2','ep_hatch_var2':'hatch_metal3',
 'ep_shutter':'shutter_shop','ep_archive_paper':'paper0','ep_archive_paper_var1':'paper1','ep_archive_paper_var2':'paper2',
 'clerk_bell0':'desk_bell','clerk_bell1':'desk_bell_angry0','coins':'coins_drop',
 'crash':'bricks_fall','siren':'siren0','bar':'bar_crowd0','ward_gate':'gate_metal0',
 'air_alarm':'siren1','air_rail':'train_pass0','air_rain':'rain_street','air_turbine':'turbine','air_howl':'wire_howl0',
}
SAME.update({**{f'cistern_knock{i}':f'knock_door{i}' for i in range(3)},'chapel_tap0':'knock_door3','chapel_tap1':'knock_door4'})
# 1.16: what a listener took for something else (soundcheck/results/named-ep2-1.15.1.md). (sound, seconds, where in it to start)
SAME.update({
 'pipe_close':'hatch_metal2','ns_relay_chatter':'radio_open1','ep_alarm_distant':('siren2',4.6),
 'safe_clock':('watch',.18,1.73),'ward_clock':'watch','lw_drip':'drip','ns_pipe_drip':('drip',.55,3.78),
 'ns3_brass_key':'lock_key','bolt_toss':'cloth_move0','bolt_strike0':('coin_metal',1,.3),'bolt_strike1':('coin_metal',.6,.7),'coin_roll0':('coin_wood',.7),
 'key_touch0':'tape_button0','key_touch1':'tape_button1','key_touch2':'bolt3','tapeon':'tape_button2',
 'key_bar0':'bolt0','key_bar1':'bolt1','key_bar2':'bolt2','worker_knock0':'pipe_tap1','worker_knock1':'pipe_tap3',
 'cart_passing':'cart_pass0','whistle':'lost_whistle1',**{f'valve_turn{i}':f'valve_pull{i}' for i in range(3)},'ns3_wheel_ratchet':'wheel_ratchet0',
 **{f'timber{i}':f'timber_strain{i}' for i in range(3)},**{f'safe_tooth{i}':f'safe_click{i%5}' for i in range(6)},
 'courier_keys0':'keys_jangle3','courier_keys1':('keys_jangle0',.9,2.2),'courier_keys2':('keys_jangle1',.8,1.55),'courier_keys3':('keys_jangle2',.8,0),
})
NEW={**{f'whistle_{k}{i}':f'whistle_{k}{i}' for k,n in(('f',5),('g',10),('h',10)) for i in range(n)},
 **{f'hum_a{i}':f'hum_a{i}' for i in range(5)},
 'radio_hiss':'radio_hiss',**{f'talk_button{i}':f'talk_button{i}' for i in range(3)},
 'safe_handle':('metal_unlock',1.5,.12),
}
LOOP={'ward_clock','lw_drip','cistern_run','draft','bar','air_rail','air_rain','air_turbine','air_howl','radio_hiss'}
s=D.read_text();s=re.sub(r'\n// pass 11\n.*?// end pass 11\n','\n',s,flags=re.S)
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);reg=json.loads((R/'rights/asset-register.json').read_text())
credits=json.loads((SRC/'credits.json').read_text());by={f:c for c in credits for f in c['files']}
LEVELS=R/'pass11/old-levels.json';was=json.loads(LEVELS.read_text()) if LEVELS.exists() else {}
def pcm(b):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-ac','1','-ar','48000','-f','f32le','-'],input=b,capture_output=True,check=True).stdout,'<f4').astype(float)
def loud(x):
    # A-weighted, the loudest fifth of a second: what a short sound is heard as
    X=np.fft.rfft(x);f=np.maximum(np.fft.rfftfreq(len(x),1/48000),1)**2
    y=np.fft.irfft(X*1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)),len(x))
    c=np.cumsum(np.r_[0,y*y]);n=min(9600,len(x));return float(10*np.log10((c[n:]-c[:-n]).max()/n+1e-12))
def cut(n):
    i,o,l=idx[n];b=(R/f'audio/scene{i+1}.flac').read_bytes();return b[o:o+l]
new={}
for n,src in (*SAME.items(),*NEW.items()):
    if src is None:continue
    src,secs,start=(*src,0)[:3] if isinstance(src,tuple) else (src,None,0)
    x=pcm((SRC/f'sounds/{src}.flac').read_bytes())
    if start:x=x[int(start*48000):].copy();x[:96]*=np.linspace(0,1,96)
    if secs and len(x)>secs*48000:
        x=x[:int(secs*48000)].copy();k=int(min(1.2,secs*.35)*48000);x[-k:]*=np.cos(np.linspace(0,np.pi/2,k))**2
    if n in SAME:
        if n not in was:was[n]=round(loud(pcm(cut(n))),2)
        want=was[n]
    else:want=-20 if n.startswith(('whistle','hum')) else -32 if n=='radio_hiss' else -22
    g=10**((want-loud(x))/20);over=np.abs(x).max()*g/.92
    if over>1:g=min(g,.92*10**(8/20)/np.abs(x).max());x=.92*np.tanh(x*g/.92)   # the sharpest crackles are rounded off, by 8 dB at the most
    else:x=x*g
    raw=np.clip(np.round(x*32767),-32768,32767).astype('<i2').tobytes()
    b=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','48000','-ac','1','-i','-','-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8','-f','flac','-'],input=raw,capture_output=True,check=True).stdout
    b=bytearray(b);b[21]=(b[21]&0xf0)|((len(raw)//2)>>32&0xf);b[22:26]=((len(raw)//2)&0xffffffff).to_bytes(4,'big');b[26:42]=hashlib.md5(raw).digest();b=bytes(b)   # a pipe can't be rewound, so the length and check are put in here
    c=by[src];new[n]=(b,{'made_by':'pass11/real.py','rate':48000,'channels':1,'frames':len(x),'duration':round(len(x)/48000,3),'manifest':'rights/believable-credits.json','class':'CC0 recorded Foley, edited and mixed','replaces_unverified':False,
      'source':[{'id':str(c.get('freesound_id') or c.get('link')),'title':c.get('title'),'creator':c.get('by'),'license':'CC0-1.0','url':c.get('link'),'file':src}],'source_sha256':hashlib.sha256((SRC/f'sounds/{src}.flac').read_bytes()).hexdigest()})
    short=loud(x)-want
    if short<-1:print(f'{n}: {short:.1f} dB under what it replaces')
touched={};last=max(v[0] for v in idx.values());home={}
def pack(i):
    if i not in touched:
        b=(R/f'audio/scene{i+1}.flac').read_bytes();touched[i]=[(n,b[o:o+l]) for n,(p,o,l) in sorted(((n,v) for n,v in idx.items() if v[0]==i),key=lambda q:q[1][1])]
    return touched[i]
for n,(b,row) in new.items():
    if n in idx:
        i=idx[n][0];touched[i]=[(k,b if k==n else x) for k,x in pack(i)]
    else:
        h=re.sub(r'\d+$','',n);h=h if h.startswith('whistle') else 'guards'
        if h not in home:last+=1;home[h]=last;touched[last]=[]
        i=home[h];touched[i].append((n,b));idx[n]=[i,0,len(b)]
    row['source_pack']=i+1;row['encoded_sha256']=hashlib.sha256(b).hexdigest();reg[n]=row
for i,rows in touched.items():
    out=bytearray()
    for n,b in rows:idx[n]=[i,len(out),len(b)];out+=b
    (R/f'audio/scene{i+1}.flac').write_bytes(out)
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]
sizes=[(R/f'audio/scene{i+1}.flac').stat().st_size for i in range(max(v[0] for v in idx.values())+1)]
s,k=re.subn(r'PB\.packSizes=\[[^\]]*\];',lambda _:'PB.packSizes='+json.dumps(sizes,separators=(',',':'))+';',s);assert k==1
loops=''.join(f'PB.loops["{n}"] = {round(new[n][1]["duration"]-.24,3)};\n' for n in sorted(LOOP) if n in new)
D.write_text(s.rstrip('\n')+'\n\n// pass 11\n'+loops+'// end pass 11\n')
(R/'rights/asset-register.json').write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n');(R/'rights/believable-credits.json').write_text(json.dumps(credits,indent=1,ensure_ascii=False)+'\n');LEVELS.write_text(json.dumps(was,indent=1)+'\n')
print(len(new),'real sounds in;',len(idx),'in the game;',len(sizes),'packs; largest',max(sizes))
