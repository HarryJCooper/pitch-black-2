# Plain sight on every map, four at a time, so that one slow map cannot hold up the rest.   sh soundcheck/sight-each.sh WORLD_JS MAPS.json
python3 - "$1" "$2" <<'P'
import json,sys,subprocess,concurrent.futures as c
W,M=sys.argv[1:];J=json.load(open(M))
def one(k):
    f='/tmp/s1-'+''.join(x if x.isalnum() else '_' for x in M+k)+'.json';json.dump({k:J[k]},open(f,'w'))
    try:r=subprocess.run(['node','sight.cjs',W,f],capture_output=True,text=True,timeout=150);return k,r.stdout.strip().split('\n')[-1][:80]
    except subprocess.TimeoutExpired:return k,'TIMED OUT'
R=list(c.ThreadPoolExecutor(4).map(one,J));bad=[r for r in R if 'clear' not in r[1]];print(M,len(R),'maps, not clear:',bad)
P
