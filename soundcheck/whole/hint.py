import json,sys,glob,os,re
cov={'nr_cover_pump':'ep_waterpump','nr_cover_train':'ns4_train_roll|ep_cross_signal','nr_dome_finn':'ep_factory','nr_door_ease':'ep_bell_air','nr_three_doors':'vault_drier','nr_ward_soft':'zzz'}
for f in sorted(glob.glob(sys.argv[1]+'/*.log'),key=lambda f:int(os.path.basename(f)[:-4]) if os.path.basename(f)[:-4].isdigit() else 99):
    R=[]
    for l in open(f,errors='ignore'):
        if l[0]=='{':
            try:j=json.loads(l)
            except Exception:continue
            if 'sources' in j:R.append(j)
    for h,c in cov.items():
        I=[i for i,j in enumerate(R) if any(s[0]=='v_'+h for s in j['sources'])]
        if not I:continue
        on=[R[i]['t'] for i in I if any(re.match(c,s[0]) for s in R[i]['sources'])]
        q0=next((j['t'] for j in R[:I[0]+1][::-1] if (j['world'] or {}).get('phase','quiet')!='quiet'),None)
        print(os.path.basename(f),h,'said at',R[I[0]]['t'],'to',R[I[-1]]['t'],'samples',len(I),'with the noise on',on,'| noise before:',[j['t'] for j in R[max(0,I[0]-14):I[0]] if any(re.match(c,s[0]) for s in j['sources'])],'after:',[j['t'] for j in R[I[-1]+1:I[-1]+12] if any(re.match(c,s[0]) for s in j['sources'])])
