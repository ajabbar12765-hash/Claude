import json,secrets,urllib.request,urllib.error,random,time
from concurrent.futures import ThreadPoolExecutor
import sys
B=sys.argv[1]; CODE=sys.argv[2]
def call(m,p,body=None,key=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(body).encode() if body else None,headers={'content-type':'application/json','user-agent':'curl/8',**({'x-key':key} if key else {})})
    try:
        with urllib.request.urlopen(r,timeout=60) as x: return x.status,json.load(x)
    except urllib.error.HTTPError as e: return e.code,e.read().decode()[:200]
base=[1,3,1,2,2,1,3,1,4,1,0,2]
def join(key,first,ans,code=CODE,room='7K'): return call('POST','join',dict(first=first,initial='T',room=room,code=code,answers=ans,key=key))
print('wrong code',join(secrets.token_hex(16),'Test',base,code='nope'))
keys=[secrets.token_hex(16) for _ in range(32)]
try:
    s,me=join(keys[0],'Testa',base); print('first',s,me if s!=200 else (me['count'],me['twin']))
    t=time.time()
    with ThreadPoolExecutor(30) as ex: rs=list(ex.map(lambda k:join(k,'Testb',[random.randrange(4) for _ in base],room=random.choice(['7K','7G'])),keys[1:31]))
    print('30 at once',[r[0] for r in rs],round(time.time()-t,1),'s',[r[1] for r in rs if r[0]!=200][:2])
    s,r=call('GET','results?min=31',key=keys[0]); print('results',s,r['count'],r['twin']['common'],r['unique']); old=r['twin']
    near=base[:]; near[0]=0
    print('better twin joins',join(keys[31],'Testc',near)[0])
    s,r=call('GET',f"results?min=32&twin={old['id']}",key=keys[0]); print('after',s,r['count'],r['twin']['name'],r['twin']['common'],'class',r['room']['twin']['name'])
finally:
    with ThreadPoolExecutor(8) as ex: print('cleanup',set(ex.map(lambda k:call('DELETE','join',key=k)[0],keys)))
    s,r=join(keys[0],'Testa',base); print('left over besides me:',r['count']-1 if s==200 else r); print(call('DELETE','join',key=keys[0]))
