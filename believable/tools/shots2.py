import shots_make as s,json,pickle,os,sys
D=pickle.load(open('big/ix.pkl','rb'));P=json.load(open('big/pick.json'));s.path=lambda i:f'big/a/{i}'
M={'door_heavy':'door_heavy','hatch':'hatch','keys':'keys','chain':'chain','rubble':'rubble','pail':'pail','pour':'gurgle','latch':'latch','hatch':'hatch'}
s.LIM['latch']=(.35,.08,3);s.T['latch']=('latch','','',3,0,'chapel_key and locks')
for n,k,l in(('coins','coins',(.35,.15,3)),('smallbell','small bell',(.8,.4,7)),('pipe_tap','pipe tap',(.25,.08,2.5)),('cloth','cloth',(.3,.2,1.6)),('shutter','gate',(.5,.4,6)),('train','train',(2,4,40)),('siren','alarm',(2,3,60)),('roller','gate',(1.,1.2,15)),('paper','paper',(.35,.3,4)),('tape','coin/tape',(.25,.05,1.2)),('crunch','metal',(.12,.08,.8)),('scuff','steps hard',(.15,.1,1.0))):
    M[n]=n;s.LIM[n]=l;s.T[n]=(k,'','',3,0,n)
for n in sys.argv[1:]:
    ids=[str(i) for i in P[M[n]] if os.path.exists(f'big/a/{i}')]
    for i in ids:s.C[i]=dict(uploader=D[int(i)][2],title=D[int(i)][1])
    s.cand[n]=ids;s.main(n)
