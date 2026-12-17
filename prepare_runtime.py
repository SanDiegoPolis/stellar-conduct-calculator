"""Extract only the pinned public game calculation assets, never browser headers or user data."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
import re,sys,json,gzip,hashlib
def templates(folder):
    names=['米提亚','安娜丝塔夏','奥黛塔','达妮卡','桑多涅','瓦列里','砂糖','阿罗夏']
    yae_name='八重神子'
    name_to_id={name:i for i,name in enumerate(names)}
    name_to_id[yae_name]=11
    teams=[]
    yae_teams=[]
    for lead,file in [(0,'mitia'), (1,'anastasya'),(4,'sandrone')]:
        meta=json.loads((folder/(file+'.json')).read_bytes())['meta']
        assert meta['calculatorBuild']=='20261388'
        for team in meta['teams']:
            if any(n not in name_to_id for n in team['members']): continue
            ids=[name_to_id[n] for n in team['members']]
            assert ids[0]==lead
            slots=[]
            for i,n,b,wset,art in zip(ids,team['members'],team['bases']['hidden'],team['setIds'],team['sets']):
                base=[b['id'],b['name'],b['refine']]
                if i in (0,11):base=[14437,'凝雪沉心',5]
                if i==1 and lead!=1:base=[15437,'柔风游弦',5]
                signature=meta['signatures'][n]['id'] if i<5 and (i!=1 or lead==1) else 0
                slots.append([i,n,*base,signature,wset,art])
            target=yae_teams if 11 in ids else teams
            target.append(dict(tid=team['id'],slots=slots))
    return dict(teams=teams+yae_teams,danica=meta['danicaLoadout'])

def cache_engine(folder):
    origin='https://tcs.gensri.wiki'
    records=json.loads((folder/'calc73.har').read_bytes())['log']['entries']
    contents={}
    for record in records:
        url=record['request']['url']
        if not url.startswith(origin+'/') or record['response']['status']!=200:continue
        path=url[len(origin):]
        if path!='/anastasya/' and not path.startswith(('/js/','/data/')):continue
        blob=record['response']['content']
        assert not blob.get('encoding')
        contents[path]=blob['text']
    sources=[]
    for url in re.findall(r'<script src="([^"]+)"',contents['/anastasya/']):
        path=urlsplit(url).path
        if not path.startswith(('/js/core/','/js/data/','/js/characters/','/js/dev/','/js/ui/config.js')):continue
        if any(ex in path for ex in ['test-notice','picker','manual-','/rotation.js','/xlsx.js','/export.js','custom-panel']):continue
        sources.append('// '+origin+url+'\n'+contents[url])
    data={unquote(k):json.loads(v) for k,v in contents.items() if re.fullmatch(r'/data/[a-zA-Z0-9_/@.%\-]+\.json',k)}
    assert '/data/manifest.json' in data and '/data/weapons/14437.json' in data
    lib=';\n'.join(sources)
    # Only the physics scripts and public numerical data go in the local bundle.
    payload='self.window=self;\nconst tables='+json.dumps(data,separators=(',',':'),ensure_ascii=False)+""";
self.fetch=async url=>{
 const key=decodeURIComponent(String(url));
 if (!Object.hasOwn(tables,key)) return {ok:false,status:404};
 return {ok:true,status:200,json:async()=>structuredClone(tables[key])};
};
""" + lib
    dest=Path('.cache')
    dest.mkdir(exist_ok=True)
    body=payload.encode('utf8')
    digest=hashlib.sha256(body).hexdigest()
    print('runtime',len(sources),'scripts',len(data),'public tables',digest)
    (dest/'engine.gz').write_bytes(gzip.compress(body,compresslevel=6,mtime=0))
    Path('templates.json').write_text(json.dumps(templates(folder),ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')

if __name__=='__main__':cache_engine(Path(sys.argv[1]))
