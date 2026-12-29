import json,re,requests,time,urllib.parse as U,os
o=[x['path'] for x in json.load(open('rad/ss.json'))]
P=r"^Skidmore College Orchestra - (X\.|Promenade)"
for n in o:
    if not re.search(P,n):continue
    f='rad/src/'+re.sub(r'[^A-Za-z0-9]+','_',n[:-4])[:80]+'.mp3'
    if os.path.exists(f):continue
    for k in range(5):
        r=requests.get('https://huggingface.co/datasets/SoundSafari/Public-Domain-Music/resolve/main/'+U.quote(n),timeout=40)
        if r.ok:open(f,'wb').write(r.content);break
        time.sleep(8)
    else:print('no',n,r.status_code)
