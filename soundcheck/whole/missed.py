"""The names of the lines a transcriber missed: python3 missed.py REPO SAID.txt"""
import json,re,glob,sys
n=lambda s:re.sub(r"[^a-z0-9 ]",'',s.lower().replace("'",'')).split()
ids={}
def walk(j,key=None):
    if isinstance(j,dict):
        k=next((j[q] for q in('id','name','key','sound','file') if isinstance(j.get(q),str)),key)
        for q,v in j.items():
            if isinstance(v,str):
                c=k if not q.startswith('v_') else q
                if c and 'v_' in c:ids.setdefault(' '.join(n(v)),re.search(r'v_\w+',c)[0])
            else:walk(v,q if q.startswith('v_') else k)
    elif isinstance(j,list):
        for v in j:walk(v,key)
for f in glob.glob(''+sys.argv[1]+'/**/*.json',recursive=True):
    if 'node_modules' in f or '/ios/' in f:continue
    try:walk(json.load(open(f)))
    except Exception:pass
for f in glob.glob(''+sys.argv[1]+'/*.js'):
    t=open(f).read()
    for m in re.finditer(r"""(v_\w+)['"]?\s*[:,]\s*\[?\s*(?:['"][A-Za-z ]*['"]\s*,\s*)?(['"`])(.*?)(?<!\\)\2""",t):ids.setdefault(' '.join(n(m[3].replace("\\",''))),m[1])
def load(f):
    o=[]
    for l in open(f):
        m=re.match(r'\s*(\d+)%\s+part (\d+) (\S+)\s+(.*?)\s+\| heard: (.*)',l)
        if m:
            t=m[4];a,b=t.split(': ',1);k=None
            for c in(b,a+' '+b,a.rstrip(',')+' '+b):
                k=k or ids.get(' '.join(n(c)))
            heard=n(m[5]);want=n(b);cut=0
            # cut: the first half of the line came through, the second did not
            h=want[:max(2,len(want)//2)];e=want[len(want)//2:]
            fr=lambda q:sum(x in heard for x in q)/max(1,len(q))
            o.append((k or '?',int(m[1]),m[2],m[3],t,m[5],fr(h)-fr(e)>.35))
    return o
for x in load(sys.argv[2]):print(x[0],str(x[1])+'%','chapter '+x[2],x[3],'| heard:',x[5][:90],'| cut' if x[6] else '')
