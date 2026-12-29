import shots_make as s,json,pickle,os,sys
D=pickle.load(open('big/ix.pkl','rb'));P=json.load(open('big/pick.json'));s.path=lambda i:f'big/a/{i}'
M={'door_heavy':'door_heavy','hatch':'hatch','keys':'keys','chain':'chain','rubble':'rubble','pail':'pail','pour':'gurgle','latch':'latch','hatch':'hatch'}
s.LIM['latch']=(.35,.08,3);s.T['latch']=('latch','','',3,0,'chapel_key and locks')
for n in sys.argv[1:]:
    ids=[str(i) for i in P[M[n]] if os.path.exists(f'big/a/{i}')]
    for i in ids:s.C[i]=dict(uploader=D[int(i)][2],title=D[int(i)][1])
    s.cand[n]=ids;s.main(n)
