import json, pathlib,subprocess,numpy as np
root=pathlib.Path('/tmp/pb2-night-pass6-runtime')
i=json.load(open('/tmp/pb2-night-pass8-c/audio-index.json'))
keys='ep_waterpump ep_factory ep_rope ep_wind_tower ep_rail_amb ep_bell_air ep_platform_creak ep_hatch ep_clockwork ep_archive_paper ep_comms_static ns6_hatch_locator lw_vault lw_crypt lw_drip ep_water_rise ep_train_pass boot0 boot1 boot2 boot3 boot4 step0 step1 chain tick ep_cross_signal ns3_flag_snap ns4_chain_tension ns4_pressure_high ns4_train_roll ns5_water_steady ns6_radio_carrier tapehiss quad ns3_brace_grip clunk ep_valve_clunk'.split()
packs={}
result=[]
for k in keys:
 p,o,n=i['index'][k]
 if p not in packs:packs[p]=(root/'audio'/f'scene{p+1}.flac').read_bytes()
 b=packs[p][o:o+n]
 if b[:4]!=b'fLaC': print('BAD',k,p,b[:4]);continue
 raw=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-f','flac','-i','pipe:0','-f','f32le','-ar','24000','-ac','1','pipe:1'],input=b)
 a=np.frombuffer(raw,dtype='<f4').astype(np.float64)
 nwin=2400
 env=np.array([np.sqrt(np.mean(a[j:j+nwin]**2)) for j in range(0,len(a),nwin)])
 e=-240 if len(env)==0 else float(20*np.log10(max(env.max(),1e-12)))
 def db(x):return round(float(20*np.log10(max(np.sqrt(np.mean(x*x)),1e-12))),1)
 ac=np.fft.rfft(a*np.hanning(len(a)));s=np.abs(ac)**2;f=np.fft.rfftfreq(len(a),1/24000)
 centroid=round(float((s*f).sum()/max(s.sum(),1e-12)))
 result.append(dict(id=k,duration=round(len(a)/24000,2),declaredLoop=i['loops'].get(k),rms=db(a),first100ms=db(a[:nwin]),last100ms=db(a[-nwin:]),envP10=round(float(np.percentile(20*np.log10(np.maximum(env,1e-12)),10)),1),envP90=round(float(np.percentile(20*np.log10(np.maximum(env,1e-12)),90)),1),centroidHz=centroid,peakDb=round(float(20*np.log10(max(np.abs(a).max(),1e-12))),1),variants=i['variations'].get(k,[])))
print(json.dumps(result,indent=2))
